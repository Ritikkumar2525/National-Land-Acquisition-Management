import { promises as fs } from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import {
  fetchBhunakshaWmsPng,
  LocalPlotRecord,
  resolveDataDir,
  utm43nToWgs84,
} from "./bhunaksha";

export type PlotGeoJsonGeometry =
  | { type: "Polygon"; coordinates: [number, number][][] }
  | { type: "MultiPolygon"; coordinates: [number, number][][][] };

export interface CachedPlotPolygonEntry {
  plotNo: string;
  plotId: string;
  shapeType: "polygon" | "rectangle";
  vertexCount: number;
  fillRatio: number;
  geometry: PlotGeoJsonGeometry;
}

interface VillagePolygonCacheFile {
  gisCode: string;
  updatedAt: string;
  polygons: Record<string, CachedPlotPolygonEntry>;
}

const PNG_MAGIC = 0x89504e47;
const RASTER_SIZE = 192;
const BBOX_PAD_FRAC = 0.08;
const SIMPLIFY_EPS_PX = 1.6;

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Decode non-interlaced 8-bit PNG into an alpha foreground mask.
 * Supports RGBA (colorType 6), Grayscale+Alpha (4), and Indexed+tRNS (3).
 */
function decodePngAlphaMask(buf: Buffer): {
  width: number;
  height: number;
  mask: Uint8Array;
  fillCount: number;
} | null {
  if (buf.length < 33 || buf.readUInt32BE(0) !== PNG_MAGIC) return null;

  let pos = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idats: Buffer[] = [];
  const paletteAlpha: number[] = [];
  let hasTrns = false;

  while (pos + 12 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    if (pos + 12 + len > buf.length) break;
    const data = buf.subarray(pos + 8, pos + 8 + len);
    pos += 12 + len;

    if (type === "IHDR" && len >= 13) {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === "tRNS") {
      hasTrns = true;
      for (let i = 0; i < len; i++) paletteAlpha[i] = data[i];
    } else if (type === "IDAT") {
      idats.push(data);
    } else if (type === "IEND") {
      break;
    }
  }

  if (!width || !height || bitDepth !== 8 || interlace !== 0 || idats.length === 0) {
    return null;
  }

  const raw = zlib.inflateSync(Buffer.concat(idats));
  const bpp = colorType === 6 ? 4 : colorType === 4 ? 2 : colorType === 2 ? 3 : 1;
  const stride = width * bpp;
  if (raw.length < height * (stride + 1)) return null;

  const recon = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowStart = y * (stride + 1) + 1;
    const outStart = y * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[rowStart + x];
      const a = x >= bpp ? recon[outStart + x - bpp] : 0;
      const b = y > 0 ? recon[outStart - stride + x] : 0;
      const c = x >= bpp && y > 0 ? recon[outStart - stride + x - bpp] : 0;
      let res = val;
      if (filter === 1) res = (val + a) & 0xff;
      else if (filter === 2) res = (val + b) & 0xff;
      else if (filter === 3) res = (val + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) res = (val + paethPredictor(a, b, c)) & 0xff;
      recon[outStart + x] = res;
    }
  }

  const mask = new Uint8Array(width * height);
  let fillCount = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * stride + x * bpp;
      let alpha = 255;
      if (colorType === 6) alpha = recon[idx + 3];
      else if (colorType === 4) alpha = recon[idx + 1];
      else if (colorType === 3 && hasTrns) alpha = paletteAlpha[recon[idx]] ?? 255;
      if (alpha > 20) {
        mask[y * width + x] = 1;
        fillCount++;
      }
    }
  }

  return { width, height, mask, fillCount };
}

interface DirectedEdge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  used: boolean;
}

/** Trace simple closed rings along boundaries between filled and empty pixels. */
function traceMaskPolygons(width: number, height: number, mask: Uint8Array): [number, number][][] {
  const isFilled = (x: number, y: number): boolean =>
    x >= 0 && x < width && y >= 0 && y < height && mask[y * width + x] === 1;

  const edgeMap = new Map<string, DirectedEdge[]>();
  const addEdge = (x1: number, y1: number, x2: number, y2: number) => {
    const key = `${x1},${y1}`;
    let list = edgeMap.get(key);
    if (!list) {
      list = [];
      edgeMap.set(key, list);
    }
    list.push({ x1, y1, x2, y2, used: false });
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isFilled(x, y)) continue;
      if (!isFilled(x, y - 1)) addEdge(x, y, x + 1, y);
      if (!isFilled(x + 1, y)) addEdge(x + 1, y, x + 1, y + 1);
      if (!isFilled(x, y + 1)) addEdge(x + 1, y + 1, x, y + 1);
      if (!isFilled(x - 1, y)) addEdge(x, y + 1, x, y);
    }
  }

  const rings: [number, number][][] = [];
  for (const edges of edgeMap.values()) {
    for (const startEdge of edges) {
      if (startEdge.used) continue;
      const ring: [number, number][] = [[startEdge.x1, startEdge.y1]];
      let cur: DirectedEdge | undefined = startEdge;
      while (cur && !cur.used) {
        cur.used = true;
        ring.push([cur.x2, cur.y2]);
        if (cur.x2 === startEdge.x1 && cur.y2 === startEdge.y1) break;
        const nextEdges: DirectedEdge[] = edgeMap.get(`${cur.x2},${cur.y2}`) || [];
        const candidates: DirectedEdge[] = nextEdges.filter((e: DirectedEdge) => !e.used);
        if (candidates.length === 0) break;
        if (candidates.length === 1) {
          cur = candidates[0];
          continue;
        }
        // Rightmost turn in screen coords keeps outer shells and holes separated cleanly.
        const dx = cur.x2 - cur.x1;
        const dy = cur.y2 - cur.y1;
        candidates.sort((ea: DirectedEdge, eb: DirectedEdge) => {
          const ax = ea.x2 - ea.x1;
          const ay = ea.y2 - ea.y1;
          const bx = eb.x2 - eb.x1;
          const by = eb.y2 - eb.y1;
          const ta = dx * ax + dy * ay === 0 ? (dx * ay - dy * ax > 0 ? 0 : 2) : 1;
          const tb = dx * bx + dy * by === 0 ? (dx * by - dy * bx > 0 ? 0 : 2) : 1;
          return ta - tb;
        });
        cur = candidates[0];
      }
      if (ring.length >= 4 && ring[ring.length - 1][0] === ring[0][0] && ring[ring.length - 1][1] === ring[0][1]) {
        rings.push(ring);
      }
    }
  }
  return rings;
}

function rdpOpen(pts: [number, number][], eps: number): [number, number][] {
  if (pts.length <= 2) return pts;
  const [x1, y1] = pts[0];
  const [x2, y2] = pts[pts.length - 1];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;

  let maxDist = -1;
  let splitIdx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const dist =
      lenSq === 0
        ? Math.hypot(x0 - x1, y0 - y1)
        : Math.abs(dy * x0 - dx * y0 + x2 * y1 - y2 * x1) / Math.sqrt(lenSq);
    if (dist > maxDist) {
      maxDist = dist;
      splitIdx = i;
    }
  }

  if (maxDist > eps) {
    const left = rdpOpen(pts.slice(0, splitIdx + 1), eps);
    const right = rdpOpen(pts.slice(splitIdx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [pts[0], pts[pts.length - 1]];
}

function simplifyClosedRing(ring: [number, number][], eps: number): [number, number][] {
  const open = ring.slice(0, -1);
  if (open.length <= 4) return ring;

  // Split at extremes along bounding diagonals so rectangle/polygon corners stay exact.
  let minIdx = 0;
  let maxIdx = 0;
  let minSum = Infinity;
  let maxSum = -Infinity;
  for (let i = 0; i < open.length; i++) {
    const s = open[i][0] + open[i][1];
    if (s < minSum) {
      minSum = s;
      minIdx = i;
    }
    if (s > maxSum) {
      maxSum = s;
      maxIdx = i;
    }
  }

  if (minIdx === maxIdx) maxIdx = (minIdx + Math.floor(open.length / 2)) % open.length;
  const ordered = [...open.slice(minIdx), ...open.slice(0, minIdx)];
  const relSplit = (maxIdx - minIdx + open.length) % open.length;

  const h1 = rdpOpen(ordered.slice(0, relSplit + 1), eps);
  const h2 = rdpOpen([...ordered.slice(relSplit), ordered[0]], eps);
  const merged = [...h1.slice(0, -1), ...h2.slice(0, -1)];

  // Drop nearly-collinear points on straight edges.
  const cleaned: [number, number][] = [];
  for (let i = 0; i < merged.length; i++) {
    const prev = merged[(i - 1 + merged.length) % merged.length];
    const curr = merged[i];
    const next = merged[(i + 1) % merged.length];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy);
    const crossDist =
      len === 0 ? 0 : Math.abs(dy * curr[0] - dx * curr[1] + next[0] * prev[1] - next[1] * prev[0]) / len;
    if (crossDist > 0.75 || merged.length <= 3) {
      cleaned.push(curr);
    }
  }

  if (cleaned.length < 3) return ring;
  return [...cleaned, cleaned[0]];
}

function signedAreaScreen(ring: [number, number][]): number {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return area / 2;
}

function pointInRing(pt: [number, number], ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function snapCoordToBound(val: number, minVal: number, maxVal: number): number {
  const span = maxVal - minVal;
  if (span <= 0) return val;
  const tol = span * 0.025;
  if (Math.abs(val - minVal) <= tol) return minVal;
  if (Math.abs(val - maxVal) <= tol) return maxVal;
  return Math.max(minVal, Math.min(maxVal, val));
}

function isAxisAlignedRectangle(ring: [number, number][], fillRatio: number): boolean {
  if (ring.length !== 5) return false;
  const expectedRectFill = 1 / (1 + 2 * BBOX_PAD_FRAC) ** 2; // ~0.743
  if (fillRatio < expectedRectFill - 0.03) return false;
  const xs = new Set(ring.slice(0, 4).map(([x]) => Math.round(x)));
  const ys = new Set(ring.slice(0, 4).map(([, y]) => Math.round(y)));
  return xs.size <= 2 && ys.size <= 2;
}

function extractTruePlotGeometry(
  plot: LocalPlotRecord,
  pngBuf: Buffer
): CachedPlotPolygonEntry | null {
  if (!plot.boundsEpsg32643 || !plot.plotId) return null;
  const decoded = decodePngAlphaMask(pngBuf);
  if (!decoded || decoded.fillCount < 9) return null;

  const { width, height, mask, fillCount } = decoded;
  const rawRings = traceMaskPolygons(width, height, mask);
  if (rawRings.length === 0) return null;

  const simplified = rawRings
    .map((r) => simplifyClosedRing(r, SIMPLIFY_EPS_PX))
    .filter((r) => r.length >= 4 && Math.abs(signedAreaScreen(r)) >= 4);
  if (simplified.length === 0) return null;

  const fillRatio = Number((fillCount / (width * height)).toFixed(4));
  // Preserve exact saved 4-corner WGS84 coordinates for true axis-aligned rectangles.
  if (simplified.length === 1 && plot.wgs84 && isAxisAlignedRectangle(simplified[0], fillRatio)) {
    const [sw, se, ne, nw] = plot.wgs84.cornersList;
    return {
      plotNo: plot.plotNo,
      plotId: plot.plotId,
      shapeType: "rectangle",
      vertexCount: 4,
      fillRatio,
      geometry: {
        type: "Polygon",
        coordinates: [[sw, se, ne, nw, sw]],
      },
    };
  }

  const { xmin, ymin, xmax, ymax } = plot.boundsEpsg32643;
  const dx = (xmax - xmin) * BBOX_PAD_FRAC;
  const dy = (ymax - ymin) * BBOX_PAD_FRAC;
  const qMinX = xmin - dx;
  const qMaxX = xmax + dx;
  const qMinY = ymin - dy;
  const qMaxY = ymax + dy;

  const pxRingToWgs84 = (pxRing: [number, number][]): [number, number][] => {
    const converted = pxRing.map(([px, py]) => {
      const rawX = qMinX + (px / width) * (qMaxX - qMinX);
      const rawY = qMaxY - (py / height) * (qMaxY - qMinY);
      const utmX = snapCoordToBound(rawX, xmin, xmax);
      const utmY = snapCoordToBound(rawY, ymin, ymax);
      return utm43nToWgs84(utmX, utmY);
    });
    // Ensure closed ring matches start point identically.
    converted[converted.length - 1] = [...converted[0]];
    return converted;
  };

  // In screen coords (y down), clockwise edges on outer shapes give positive signed area.
  const outers = simplified.filter((r) => signedAreaScreen(r) > 0);
  const holes = simplified.filter((r) => signedAreaScreen(r) < 0);
  if (outers.length === 0) return null;

  // Build GeoJSON Polygon(s) with exterior rings CCW (reversed from screen CW) & holes CW.
  const polygonRingsList: [number, number][][][] = outers.map((outer) => {
    const ccwOuter = [...outer].reverse();
    const myHoles = holes
      .filter((h) => pointInRing(h[0], outer))
      .map((h) => pxRingToWgs84([...h].reverse()));
    return [pxRingToWgs84(ccwOuter), ...myHoles];
  });

  const geometry: PlotGeoJsonGeometry =
    polygonRingsList.length === 1
      ? { type: "Polygon", coordinates: polygonRingsList[0] }
      : { type: "MultiPolygon", coordinates: polygonRingsList };

  const totalVertices = polygonRingsList.reduce(
    (acc, rings) => acc + Math.max(0, rings[0].length - 1),
    0
  );

  return {
    plotNo: plot.plotNo,
    plotId: plot.plotId,
    shapeType: "polygon",
    vertexCount: totalVertices,
    fillRatio,
    geometry,
  };
}

function getPolygonCachePath(gisCode: string): string | null {
  if (!/^[0-9]{10}[A-Za-z0-9]+$/.test(gisCode)) return null;
  const polyDir = path.join(resolveDataDir(), "polygons");
  const target = path.resolve(polyDir, `${gisCode}.json`);
  if (!target.startsWith(polyDir + path.sep)) return null;
  return target;
}

export async function readVillagePolygonCache(
  gisCode: string
): Promise<Record<string, CachedPlotPolygonEntry>> {
  const target = getPolygonCachePath(gisCode);
  if (!target) return {};
  try {
    const raw = await fs.readFile(target, "utf-8");
    const parsed = JSON.parse(raw) as VillagePolygonCacheFile;
    return parsed?.polygons || {};
  } catch {
    return {};
  }
}

async function writeVillagePolygonCache(
  gisCode: string,
  polygons: Record<string, CachedPlotPolygonEntry>
): Promise<void> {
  const target = getPolygonCachePath(gisCode);
  if (!target) return;
  await fs.mkdir(path.dirname(target), { recursive: true });
  const tmp = `${target}.tmp.${process.pid}`;
  const payload: VillagePolygonCacheFile = {
    gisCode,
    updatedAt: new Date().toISOString(),
    polygons,
  };
  await fs.writeFile(tmp, JSON.stringify(payload), "utf-8");
  await fs.rename(tmp, target);
}

async function fetchAndExtractPlotPolygon(
  plot: LocalPlotRecord
): Promise<CachedPlotPolygonEntry | null> {
  if (!plot.boundsEpsg32643 || !plot.plotId) return null;
  const { xmin, ymin, xmax, ymax } = plot.boundsEpsg32643;
  const dx = (xmax - xmin) * BBOX_PAD_FRAC;
  const dy = (ymax - ymin) * BBOX_PAD_FRAC;
  const bbox = `${xmin - dx},${ymin - dy},${xmax + dx},${ymax + dy}`;
  const query =
    `/WMS?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&FORMAT=image%2Fpng&TRANSPARENT=true` +
    `&LAYERS=PLOT_LIST&STYLES=OWNER_PLOTS&state=&gis_code=${encodeURIComponent(plot.gisCode)}` +
    `&overlay_codes=&plot_id=${encodeURIComponent(plot.plotId)}&CRS=&WIDTH=${RASTER_SIZE}&HEIGHT=${RASTER_SIZE}&BBOX=${bbox}`;

  const png = await fetchBhunakshaWmsPng(query);
  if (!png) return null;
  return extractTruePlotGeometry(plot, png);
}

/**
 * Resolve true polygon geometries for a village's plots, persisting newly extracted
 * polygons to data/polygons/<gisCode>.json so subsequent loads run locally with 0 network calls.
 */
export async function resolveVillagePlotPolygons(
  gisCode: string,
  plots: LocalPlotRecord[],
  options?: { fetchMissing?: boolean; maxFetch?: number; concurrency?: number }
): Promise<Record<string, CachedPlotPolygonEntry>> {
  const cache = await readVillagePolygonCache(gisCode);
  if (!options?.fetchMissing) {
    return cache;
  }

  const maxFetch = options.maxFetch ?? 200;
  const concurrency = Math.max(1, Math.min(24, options.concurrency ?? 20));
  const missing = plots
    .filter((p) => p.plotId && p.boundsEpsg32643 && !cache[p.plotNo])
    .slice(0, maxFetch);

  if (missing.length === 0) return cache;

  let idx = 0;
  let dirty = false;
  async function worker() {
    while (idx < missing.length) {
      const plot = missing[idx++];
      try {
        const entry = await fetchAndExtractPlotPolygon(plot);
        if (entry) {
          cache[plot.plotNo] = entry;
          dirty = true;
        }
      } catch {
        // Leave fallback bbox geometry intact on transient failure
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, missing.length) }, () => worker())
  );

  if (dirty) {
    await writeVillagePolygonCache(gisCode, cache).catch(() => undefined);
  }
  return cache;
}
