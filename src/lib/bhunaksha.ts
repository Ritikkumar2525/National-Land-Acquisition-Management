import https from "node:https";
import tls from "node:tls";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  type CachedPlotPolygonEntry,
  type PlotGeoJsonGeometry,
  readVillagePolygonCache,
  resolveVillagePlotPolygons,
} from "./bhunaksha-polygon";

export const BHUNAKSHA_HOST = "maps.revenueharyana.gov.in";
export const BHUNAKSHA_PREFIX = "/bhunakshaserver";
export const BHUNAKSHA_BASE_URL = `https://${BHUNAKSHA_HOST}${BHUNAKSHA_PREFIX}`;

/**
 * Official AIA intermediate certificate (`emSign SSL CA - G1`,
 * http://repository.emsign.com/certs/emSignSSLCAG1.crt) omitted by the server
 * TLS handshake, combined with Node's default root store so TLS stays strictly verified.
 */
const EMSIGN_SSL_CA_G1_PEM = `-----BEGIN CERTIFICATE-----
MIIEgjCCA2qgAwIBAgIKIXrVixxxPAAgkTANBgkqhkiG9w0BAQsFADBnMQswCQYD
VQQGEwJJTjETMBEGA1UECxMKZW1TaWduIFBLSTElMCMGA1UEChMcZU11ZGhyYSBU
ZWNobm9sb2dpZXMgTGltaXRlZDEcMBoGA1UEAxMTZW1TaWduIFJvb3QgQ0EgLSBH
MTAeFw0xODAyMTgxODMwMDBaFw0zMzAyMTgxODMwMDBaMGYxCzAJBgNVBAYTAklO
MRMwEQYDVQQLEwplbVNpZ24gUEtJMSUwIwYDVQQKExxlTXVkaHJhIFRlY2hub2xv
Z2llcyBMaW1pdGVkMRswGQYDVQQDExJlbVNpZ24gU1NMIENBIC0gRzEwggEiMA0G
CSqGSIb3DQEBAQUAA4IBDwAwggEKAoIBAQCU1fhvfUV6OJOhMHAzBZDvxxpa5bvT
S1x6S4rVQmP/+125Wj2gpxvtII2RyqXQFlZd3qAKMLgqgHGzeJcyjw6CXbzJHmri
liVGWmuLn/NUKjKJgP9zd6eGOHe6mT1WjB9ZZEFLsDYoXBthTwcHdLWK2quJrHgS
3hZiJnpkX+hmaY7DX89oUMI1uvCQaPljgTvtiR9vtmeg/GgyePX8K5EUMozX8ElR
DMWkzdFUYv0DVcSQcbN1R/IDhWW1vPHzU8kexAMO4B/E5sj6FGrAeMM36/uZ3AmF
4mt/0Ia2BKPsW/K2T3hkaNSTr2BKlUm6bRccONcNAyzyN258xcUcX+RJAgMBAAGj
ggEvMIIBKzAfBgNVHSMEGDAWgBT77w2GnrDj3am58SEXfz788HcrGjAdBgNVHQ4E
FgQUNNH3OTJFQEqZK32JaldprZWv4zcwDgYDVR0PAQH/BAQDAgEGMB0GA1UdJQQW
MBQGCCsGAQUFBwMBBggrBgEFBQcDAjA9BgNVHSAENjA0MDIGBFUdIAAwKjAoBggr
BgEFBQcCARYcaHR0cDovL3JlcG9zaXRvcnkuZW1zaWduLmNvbTASBgNVHRMBAf8E
CDAGAQH/AgEAMDIGCCsGAQUFBwEBBCYwJDAiBggrBgEFBQcwAYYWaHR0cDovL29j
c3AuZW1zaWduLmNvbTAzBgNVHR8ELDAqMCigJqAkhiJodHRwOi8vY3JsLmVtc2ln
bi5jb20/Um9vdENBRzEuY3JsMA0GCSqGSIb3DQEBCwUAA4IBAQAaBDZfBK+cP9Zk
lI7QN3mkpgD+mYfp/03P51cUNlfAFoYd1G/4lU468rg7JLTwqFXcDzcmrWt8lmdi
AMflxwLGeNObNS9RkpdiMDCdRItCHq00IMbbzj5rz+HSzAn6WsbLn9efn9WhO1MO
72d1SsEbVOTw/Z3sfPpWS8DSp91TRZuRKReVmD967QnsQGYNKUG6esTV73dOigHC
ndwglIXCUkaxTroFn7wT6Sqt9pklaqxBkEx/yzp0HxpZtC8uK6aOFx624S9yF8nk
6U7rbscn4kJYOF+0U9JshFkQ4+cx5kKd3cGNtmaTzemoZSGn+Aty6H6/oDPteLpE
cUPckzSa
-----END CERTIFICATE-----`;

const bhunakshaAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 24,
  ca: [...tls.rootCertificates, EMSIGN_SSL_CA_G1_PEM],
});

export interface Wgs84Corners {
  sw: [number, number];
  se: [number, number];
  ne: [number, number];
  nw: [number, number];
}

export interface Wgs84Extent {
  corners: Wgs84Corners;
  cornersList: [number, number][];
  bbox: [number, number, number, number];
  center: [number, number];
}

export interface ParsedOwner {
  name: string;
  shareRaw: string | null;
  shareValue: number | null;
  shareUnit: string | null;
}

export interface ParsedPlotInfo {
  raw: string;
  totalArea: { value: number; unit: string } | null;
  owners: ParsedOwner[];
}

export interface PlotBboxResponse {
  minx: number;
  miny: number;
  maxx: number;
  maxy: number;
  id?: string;
  kide?: string;
  bhucode?: string;
}

export interface LocalPlotRecord {
  plotNo: string;
  plotId: string | null;
  gisCode: string;
  districtCode: string;
  districtName: string;
  tehsilCode: string;
  tehsilName: string;
  villageCode: string;
  villageName: string;
  mapPlotArea: string | null;
  rorPlotArea: string | null;
  rorPlotNo: string | null;
  areaMismatch: boolean;
  areaAcres: number | null;
  boundsEpsg32643: {
    xmin: number;
    ymin: number;
    xmax: number;
    ymax: number;
    crs: string;
  } | null;
  wgs84: Wgs84Extent | null;
  totalArea: { value: number; unit: string } | null;
  owners: ParsedOwner[];
  rawOwnerInfo: string;
}

export interface LocalVillagePlotsFile {
  schemaVersion: string;
  source: string;
  fetchedAt: string;
  district: { code: string; name: string };
  tehsil: { code: string; name: string };
  village: { code: string; name: string; rawName: string; censusCode: string | null };
  gisCode: string;
  extent: Record<string, unknown> | null;
  wgs84: Record<string, unknown> | null;
  wmsTileParams: Record<string, unknown> | null;
  reportsSummary: Record<string, unknown> | null;
  missingPlotsInMap: string[] | null;
  missingPlotsInROR: string[] | null;
  duplicatePlotsInMap: string[] | null;
  geometryNote: string;
  plotCount: number;
  mappedCornerCount: number;
  plots: LocalPlotRecord[];
  geojson: {
    type: "FeatureCollection";
    features: Array<{
      type: "Feature";
      id: string;
      properties: Record<string, unknown>;
      geometry: { type: "Polygon"; coordinates: [number, number][][] };
    }>;
  };
}

export interface VillagesIndexEntry {
  gisCode: string;
  districtCode: string;
  districtName: string;
  tehsilCode: string;
  tehsilName: string;
  tehsilFile: string;
  villageCode: string;
  villageName: string;
  rawName: string;
  censusCode: string | null;
  mapTypeCode: string;
  hasData: boolean;
  hasCachedPlots: boolean;
  ulpinCount: number | null;
  rorPlotCount: number | null;
  comparisonCount: number | null;
  missingPlotsInMapCount: number | null;
  missingPlotsInRORCount: number | null;
  bboxWgs84: [number, number, number, number] | null;
  centerWgs84: [number, number] | null;
  boundsEpsg32643: {
    xmin: number;
    ymin: number;
    xmax: number;
    ymax: number;
    crs: string;
  } | null;
  wmsTileParams: Record<string, unknown> | null;
}

let cachedVillagesIndex: VillagesIndexEntry[] | null = null;

export function utm43nToWgs84(easting: number, northing: number): [number, number] {
  const a = 6378137.0;
  const f = 1.0 / 298.257223563;
  const e2 = 2.0 * f - f * f;
  const ep2 = e2 / (1.0 - e2);
  const k0 = 0.9996;
  const lon0 = ((43 - 1) * 6 - 180 + 3) * (Math.PI / 180.0);

  const x = easting - 500000.0;
  const y = northing;

  const M = y / k0;
  const mu = M / (a * (1.0 - e2 / 4.0 - (3.0 * e2 ** 2) / 64.0 - (5.0 * e2 ** 3) / 256.0));
  const e1 = (1.0 - Math.sqrt(1.0 - e2)) / (1.0 + Math.sqrt(1.0 - e2));

  const phi1 =
    mu +
    ((3.0 * e1) / 2.0 - (27.0 * e1 ** 3) / 32.0) * Math.sin(2.0 * mu) +
    ((21.0 * e1 ** 2) / 16.0 - (55.0 * e1 ** 4) / 32.0) * Math.sin(4.0 * mu) +
    ((151.0 * e1 ** 3) / 96.0) * Math.sin(6.0 * mu) +
    ((1097.0 * e1 ** 4) / 512.0) * Math.sin(8.0 * mu);

  const sinPhi1 = Math.sin(phi1);
  const cosPhi1 = Math.cos(phi1);
  const tanPhi1 = Math.tan(phi1);

  const N1 = a / Math.sqrt(1.0 - e2 * sinPhi1 ** 2);
  const T1 = tanPhi1 ** 2;
  const C1 = ep2 * cosPhi1 ** 2;
  const R1 = (a * (1.0 - e2)) / (1.0 - e2 * sinPhi1 ** 2) ** 1.5;
  const D = x / (N1 * k0);

  const lat =
    phi1 -
    ((N1 * tanPhi1) / R1) *
      (D ** 2 / 2.0 -
        ((5.0 + 3.0 * T1 + 10.0 * C1 - 4.0 * C1 ** 2 - 9.0 * ep2) * D ** 4) / 24.0 +
        ((61.0 + 90.0 * T1 + 298.0 * C1 + 45.0 * T1 ** 2 - 252.0 * ep2 - 3.0 * C1 ** 2) * D ** 6) / 720.0);

  const lon =
    lon0 +
    (D -
      ((1.0 + 2.0 * T1 + C1) * D ** 3) / 6.0 +
      ((5.0 - 2.0 * C1 + 28.0 * T1 - 3.0 * C1 ** 2 + 8.0 * ep2 + 24.0 * T1 ** 2) * D ** 5) / 120.0) /
      cosPhi1;

  return [Number(((lon * 180.0) / Math.PI).toFixed(7)), Number(((lat * 180.0) / Math.PI).toFixed(7))];
}

export function wgs84ToUtm43n(lonDeg: number, latDeg: number): [number, number] {
  const a = 6378137.0;
  const f = 1.0 / 298.257223563;
  const e2 = 2.0 * f - f * f;
  const ep2 = e2 / (1.0 - e2);
  const k0 = 0.9996;
  const lon0 = ((43 - 1) * 6 - 180 + 3) * (Math.PI / 180.0);

  const phi = (latDeg * Math.PI) / 180.0;
  const lam = (lonDeg * Math.PI) / 180.0;

  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const tanPhi = Math.tan(phi);

  const N = a / Math.sqrt(1.0 - e2 * sinPhi ** 2);
  const T = tanPhi ** 2;
  const C = ep2 * cosPhi ** 2;
  const A = cosPhi * (lam - lon0);

  const M =
    a *
    ((1.0 - e2 / 4.0 - (3.0 * e2 ** 2) / 64.0 - (5.0 * e2 ** 3) / 256.0) * phi -
      ((3.0 * e2) / 8.0 + (3.0 * e2 ** 2) / 32.0 + (45.0 * e2 ** 3) / 1024.0) * Math.sin(2.0 * phi) +
      ((15.0 * e2 ** 2) / 256.0 + (45.0 * e2 ** 3) / 1024.0) * Math.sin(4.0 * phi) -
      ((35.0 * e2 ** 3) / 3072.0) * Math.sin(6.0 * phi));

  const easting =
    500000.0 +
    k0 *
      N *
      (A +
        ((1.0 - T + C) * A ** 3) / 6.0 +
        ((5.0 - 18.0 * T + T ** 2 + 72.0 * C - 58.0 * ep2) * A ** 5) / 120.0);

  const northing =
    k0 *
    (M +
      N *
        tanPhi *
        (A ** 2 / 2.0 +
          ((5.0 - T + 9.0 * C + 4.0 * C ** 2) * A ** 4) / 24.0 +
          ((61.0 - 58.0 * T + T ** 2 + 600.0 * C - 330.0 * ep2) * A ** 6) / 720.0));

  return [Number(easting.toFixed(4)), Number(northing.toFixed(4))];
}

export function extentToWgs84Corners(
  minx: number,
  miny: number,
  maxx: number,
  maxy: number
): Wgs84Extent | null {
  if (!(maxx > minx && maxy > miny)) return null;
  const sw = utm43nToWgs84(minx, miny);
  const se = utm43nToWgs84(maxx, miny);
  const ne = utm43nToWgs84(maxx, maxy);
  const nw = utm43nToWgs84(minx, maxy);
  const center = utm43nToWgs84((minx + maxx) / 2.0, (miny + maxy) / 2.0);
  return {
    corners: { sw, se, ne, nw },
    cornersList: [sw, se, ne, nw],
    bbox: [Math.min(sw[0], nw[0]), Math.min(sw[1], se[1]), Math.max(se[0], ne[0]), Math.max(nw[1], ne[1])],
    center,
  };
}

export function marlaToAcres(areaStrOrMarla: unknown): number | null {
  if (typeof areaStrOrMarla === "number" && Number.isFinite(areaStrOrMarla)) {
    return Number((areaStrOrMarla / 160.0).toFixed(4));
  }
  if (typeof areaStrOrMarla !== "string") return null;
  const km = areaStrOrMarla.match(/(\d+(?:\.\d+)?)\s*Kanal\s*(\d+(?:\.\d+)?)\s*Marla/i);
  if (km) {
    const totalMarla = Number.parseFloat(km[1]) * 20.0 + Number.parseFloat(km[2]);
    return Number((totalMarla / 160.0).toFixed(4));
  }
  const mm = areaStrOrMarla.match(/(\d+(?:\.\d+)?)\s*Marla/i);
  if (mm) {
    return Number((Number.parseFloat(mm[1]) / 160.0).toFixed(4));
  }
  return null;
}

export function parsePlotInfo(rawText: string): ParsedPlotInfo {
  const raw = (rawText || "").trim();
  if (!raw || raw.startsWith("{")) {
    return { raw, totalArea: null, owners: [] };
  }

  const areaMatch = raw.match(/Total\s+Area\s*:\s*([0-9.]+)\s*\(([^)]+)\)/i);
  const totalArea = areaMatch
    ? { value: Number.parseFloat(areaMatch[1]), unit: areaMatch[2].trim() }
    : null;

  const owners: ParsedOwner[] = [];
  const ownersMatch = raw.match(/Owners\s*:\s*([\s\S]*)$/i);
  if (ownersMatch) {
    const parts = ownersMatch[1].trim().split(/(?<=\))\s*,\s*/);
    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const m = trimmed.match(/^(.*?)\(([^()]+)\)\s*$/);
      if (m) {
        const shareRaw = m[2].trim();
        const sm = shareRaw.match(/:\s*([0-9.]+)\s*(.*)$/);
        owners.push({
          name: m[1].trim(),
          shareRaw,
          shareValue: sm ? Number.parseFloat(sm[1]) : null,
          shareUnit: sm && sm[2].trim() ? sm[2].trim() : null,
        });
      } else {
        owners.push({ name: trimmed, shareRaw: null, shareValue: null, shareUnit: null });
      }
    }
  }

  return { raw, totalArea, owners };
}

function bhunakshaRequestBuffer(
  method: "GET" | "POST",
  apiPath: string,
  options?: { form?: Record<string, string>; jsonBody?: unknown }
): Promise<{ status: number; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = {};
    let payload = "";
    if (options?.form) {
      payload = new URLSearchParams(options.form).toString();
      headers["Content-Type"] = "application/x-www-form-urlencoded;charset=UTF-8";
      headers["Content-Length"] = String(Buffer.byteLength(payload));
    } else if (options?.jsonBody !== undefined) {
      payload = JSON.stringify(options.jsonBody);
      headers["Content-Type"] = "application/json";
      headers["Content-Length"] = String(Buffer.byteLength(payload));
    }

    const req = https.request(
      {
        hostname: BHUNAKSHA_HOST,
        port: 443,
        path: `${BHUNAKSHA_PREFIX}${apiPath}`,
        method,
        agent: bhunakshaAgent,
        headers,
        timeout: 20000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          resolve({ status: res.statusCode || 500, body: Buffer.concat(chunks) });
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("Bhunaksha upstream request timed out"));
    });
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function bhunakshaRequest(
  method: "GET" | "POST",
  apiPath: string,
  options?: { form?: Record<string, string>; jsonBody?: unknown }
): Promise<{ status: number; body: string }> {
  const { status, body } = await bhunakshaRequestBuffer(method, apiPath, options);
  return { status, body: body.toString("utf-8") };
}

export async function fetchBhunakshaWmsPng(apiPathWithQuery: string): Promise<Buffer | null> {
  const { status, body } = await bhunakshaRequestBuffer("GET", apiPathWithQuery);
  if (status !== 200 || body.length < 24 || body.readUInt32BE(0) !== 0x89504e47) {
    return null;
  }
  return body;
}

export async function fetchPlotByPlotNo(gisCode: string, plotNo: string): Promise<PlotBboxResponse | null> {
  const { status, body } = await bhunakshaRequest("POST", "/MapInfo/getPlotByPlotNo", {
    form: { giscode: gisCode, plotno: plotNo },
  });
  if (status !== 200) return null;
  const parsed = JSON.parse(body) as PlotBboxResponse;
  return parsed && parsed.id ? parsed : null;
}

export async function fetchPlotAtXY(
  gisCode: string,
  x: number,
  y: number,
  plotNo = ""
): Promise<PlotBboxResponse | null> {
  const { status, body } = await bhunakshaRequest("POST", "/MapInfo/getPlotAtXY", {
    form: { giscode: gisCode, x: String(x), y: String(y), plotno: plotNo },
  });
  if (status !== 200) return null;
  const parsed = JSON.parse(body) as PlotBboxResponse;
  return parsed && parsed.id ? parsed : null;
}

export async function fetchPlotInfo(
  gisCode: string,
  plotNo: string
): Promise<{ status: number; parsed: ParsedPlotInfo }> {
  const { status, body } = await bhunakshaRequest("POST", "/MapInfo/getPlotInfo", {
    jsonBody: { gisCode, plotNo },
  });
  if (status !== 200) {
    return { status, parsed: { raw: body, totalArea: null, owners: [] } };
  }
  return { status, parsed: parsePlotInfo(body) };
}

export function resolveDataDir(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), "data");
}

export async function readDataFileSafe(relFile: string): Promise<string | null> {
  if (!/^[0-9]{2}_[a-z0-9_]+__[0-9]{3}_[a-z0-9_]+\.json$/.test(relFile)) {
    return null;
  }
  const dataDir = resolveDataDir();
  const target = path.resolve(dataDir, relFile);
  if (!target.startsWith(dataDir + path.sep)) return null;
  return fs.readFile(target, "utf-8");
}

export async function readVillagePlotsLocal(gisCode: string): Promise<LocalVillagePlotsFile | null> {
  if (!/^[0-9]{10}[A-Za-z0-9]+$/.test(gisCode)) {
    return null;
  }
  const dataDir = resolveDataDir();
  const target = path.resolve(dataDir, "villages", `${gisCode}.json`);
  if (!target.startsWith(path.join(dataDir, "villages") + path.sep)) return null;
  try {
    const raw = await fs.readFile(target, "utf-8");
    return JSON.parse(raw) as LocalVillagePlotsFile;
  } catch {
    return null;
  }
}

export async function loadVillagesIndex(): Promise<VillagesIndexEntry[]> {
  if (cachedVillagesIndex) return cachedVillagesIndex;
  const idxPath = path.join(resolveDataDir(), "villages_index.json");
  const raw = await fs.readFile(idxPath, "utf-8");
  const parsed = JSON.parse(raw) as { villages?: VillagesIndexEntry[] };
  cachedVillagesIndex = parsed.villages || [];
  return cachedVillagesIndex;
}

export function findVillagesAtPoint(
  villages: VillagesIndexEntry[],
  lon: number,
  lat: number
): VillagesIndexEntry[] {
  const hits = villages.filter((v) => {
    if (!v.bboxWgs84) return false;
    const [minLon, minLat, maxLon, maxLat] = v.bboxWgs84;
    return lon >= minLon && lon <= maxLon && lat >= minLat && lat <= maxLat;
  });
  hits.sort((a, b) => {
    const ca = a.centerWgs84 || [lon, lat];
    const cb = b.centerWgs84 || [lon, lat];
    const da = (ca[0] - lon) ** 2 + (ca[1] - lat) ** 2;
    const db = (cb[0] - lon) ** 2 + (cb[1] - lat) ** 2;
    return da - db;
  });
  return hits;
}

export function findVillagesInBbox(
  villages: VillagesIndexEntry[],
  bbox: [number, number, number, number]
): VillagesIndexEntry[] {
  const [qMinLon, qMinLat, qMaxLon, qMaxLat] = bbox;
  return villages.filter((v) => {
    if (!v.bboxWgs84) return false;
    const [minLon, minLat, maxLon, maxLat] = v.bboxWgs84;
    return !(maxLon < qMinLon || minLon > qMaxLon || maxLat < qMinLat || minLat > qMaxLat);
  });
}

export function buildVillageFeature(v: VillagesIndexEntry) {
  if (!v.bboxWgs84) return null;
  const [minLon, minLat, maxLon, maxLat] = v.bboxWgs84;
  return {
    type: "Feature" as const,
    id: v.gisCode,
    properties: {
      gisCode: v.gisCode,
      districtCode: v.districtCode,
      districtName: v.districtName,
      tehsilCode: v.tehsilCode,
      tehsilName: v.tehsilName,
      villageCode: v.villageCode,
      villageName: v.villageName,
      censusCode: v.censusCode,
      ulpinCount: v.ulpinCount,
      rorPlotCount: v.rorPlotCount,
      comparisonCount: v.comparisonCount,
      hasCachedPlots: v.hasCachedPlots,
      centerWgs84: v.centerWgs84,
      wmsTileParams: v.wmsTileParams,
    },
    geometry: {
      type: "Polygon" as const,
      coordinates: [
        [
          [minLon, minLat],
          [maxLon, minLat],
          [maxLon, maxLat],
          [minLon, maxLat],
          [minLon, minLat],
        ],
      ],
    },
  };
}

function pointInRing(lon: number, lat: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-18) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPlotGeometry(
  lon: number,
  lat: number,
  geom: PlotGeoJsonGeometry | null | undefined
): boolean {
  if (!geom?.coordinates) return false;
  if (geom.type === "Polygon") {
    const outer = geom.coordinates[0];
    if (!outer || !pointInRing(lon, lat, outer)) return false;
    for (let h = 1; h < geom.coordinates.length; h++) {
      if (pointInRing(lon, lat, geom.coordinates[h])) return false;
    }
    return true;
  }
  for (const poly of geom.coordinates) {
    const outer = poly[0];
    if (!outer || !pointInRing(lon, lat, outer)) continue;
    let inHole = false;
    for (let h = 1; h < poly.length; h++) {
      if (pointInRing(lon, lat, poly[h])) {
        inHole = true;
        break;
      }
    }
    if (!inHole) return true;
  }
  return false;
}

function extractPolygonRingCoords(geom: PlotGeoJsonGeometry | null | undefined): [number, number][] {
  if (!geom?.coordinates) return [];
  if (geom.type === "Polygon") {
    return geom.coordinates[0] || [];
  }
  return geom.coordinates[0]?.[0] || [];
}

function computePolygonCentroid(ring: [number, number][]): [number, number] | null {
  if (!ring.length) return null;
  const closed =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1];
  const pts = closed ? ring.slice(0, -1) : ring;
  if (!pts.length) return null;
  const sum = pts.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1]], [0, 0]);
  return [Number((sum[0] / pts.length).toFixed(7)), Number((sum[1] / pts.length).toFixed(7))];
}

function buildCoordinateSummary(
  feature: ReturnType<typeof buildPlotFeature>,
  plot: LocalPlotRecord
) {
  const props = feature?.properties;
  const ring = (props?.polygonCoordinatesWgs84 as [number, number][] | undefined) || [];
  return {
    crs: "EPSG:4326",
    shapeType: props?.shapeType || "rectangle",
    vertexCount: props?.vertexCount || Math.max(0, ring.length - 1),
    centerWgs84: props?.centerWgs84 || plot.wgs84?.center || null,
    bboxWgs84: plot.wgs84?.bbox || null,
    polygonCoordinatesWgs84: ring,
    cornersWgs84: props?.cornersWgs84 || plot.wgs84?.corners || null,
  };
}

export interface ComparisonReportRow {
  mapPlotNo?: string;
  mapPlotArea?: string;
  rorPlotArea?: string;
  rorPlotNo?: string;
}

const comparisonListCache = new Map<string, { expiresAt: number; rows: ComparisonReportRow[] }>();
const COMPARISON_CACHE_TTL_MS = 10 * 60 * 1000;

export async function fetchVillageComparisonList(gisCode: string): Promise<ComparisonReportRow[]> {
  const cached = comparisonListCache.get(gisCode);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.rows;
  }
  try {
    const { status, body } = await bhunakshaRequest(
      "POST",
      `/Reports/mapAndRORAreaComparisonList?gisCode=${encodeURIComponent(gisCode)}`,
      {}
    );
    if (status === 200) {
      const parsed = JSON.parse(body) as ComparisonReportRow[];
      if (Array.isArray(parsed)) {
        comparisonListCache.set(gisCode, {
          expiresAt: Date.now() + COMPARISON_CACHE_TTL_MS,
          rows: parsed,
        });
        return parsed;
      }
    }
  } catch {
    // Non-fatal optional comparison metadata
  }
  return [];
}

export async function fetchVillageMissingInRor(gisCode: string): Promise<string[]> {
  try {
    const { status, body } = await bhunakshaRequest(
      "POST",
      `/Reports/missingPlotsInROR?gisCode=${encodeURIComponent(gisCode)}`,
      {}
    );
    if (status === 200) {
      const parsed = JSON.parse(body);
      if (Array.isArray(parsed)) return parsed.map(String);
    }
  } catch {
    // Ignore optional report failure
  }
  return [];
}

async function lookupComparisonRowForPlot(
  _tehsilFile: string | undefined,
  gisCode: string,
  plotNo: string
): Promise<ComparisonReportRow | null> {
  const rows = await fetchVillageComparisonList(gisCode);
  return rows.find((r) => r.mapPlotNo === plotNo || r.rorPlotNo === plotNo) || null;
}

export function buildPlotFeature(
  plot: LocalPlotRecord,
  savedFeature?: LocalVillagePlotsFile["geojson"]["features"][number] | null,
  resolvedPolygon?: CachedPlotPolygonEntry | null
) {
  const owners = plot.owners || [];
  const ownerName = owners.map((o) => o.name).filter(Boolean).join(", ");

  const geometry: PlotGeoJsonGeometry | null =
    resolvedPolygon?.geometry ||
    (savedFeature?.geometry?.coordinates?.length
      ? (savedFeature.geometry as PlotGeoJsonGeometry)
      : plot.wgs84
        ? {
            type: "Polygon" as const,
            coordinates: [
              [
                plot.wgs84.cornersList[0],
                plot.wgs84.cornersList[1],
                plot.wgs84.cornersList[2],
                plot.wgs84.cornersList[3],
                plot.wgs84.cornersList[0],
              ],
            ],
          }
        : null);

  if (!geometry) return null;

  const exteriorVertices =
    geometry.type === "Polygon"
      ? Math.max(0, (geometry.coordinates[0]?.length || 1) - 1)
      : geometry.coordinates.reduce(
          (acc, poly) => acc + Math.max(0, (poly[0]?.length || 1) - 1),
          0
        );
  const vertexCount = resolvedPolygon?.vertexCount ?? exteriorVertices;
  const shapeType: "polygon" | "rectangle" =
    resolvedPolygon?.shapeType ??
    (geometry.type === "MultiPolygon" || exteriorVertices > 4 ? "polygon" : "rectangle");

  return {
    type: "Feature" as const,
    id: savedFeature?.id || plot.plotId || plot.plotNo,
    properties: {
      ...(savedFeature?.properties || {}),
      gisCode: plot.gisCode,
      plotNo: plot.plotNo,
      plotId: plot.plotId,
      districtCode: plot.districtCode,
      districtName: plot.districtName,
      tehsilCode: plot.tehsilCode,
      tehsilName: plot.tehsilName,
      villageCode: plot.villageCode,
      villageName: plot.villageName,
      mapPlotArea: plot.mapPlotArea,
      rorPlotArea: plot.rorPlotArea,
      areaMismatch: plot.areaMismatch,
      areaAcres: plot.areaAcres,
      totalArea: plot.totalArea,
      owners,
      ownerName,
      rawOwnerInfo: plot.rawOwnerInfo,
      shapeType,
      vertexCount,
      polygonCoordinatesWgs84: extractPolygonRingCoords(geometry),
      cornersWgs84:
        (savedFeature?.properties?.cornersWgs84 as Wgs84Corners | undefined) ||
        plot.wgs84?.corners ||
        null,
      centerWgs84:
        computePolygonCentroid(extractPolygonRingCoords(geometry)) ||
        (savedFeature?.properties?.centerWgs84 as [number, number] | undefined) ||
        plot.wgs84?.center ||
        null,
      boundsEpsg32643: plot.boundsEpsg32643 || null,
    },
    geometry,
  };
}

function makeLivePlotRecord(
  gisCode: string,
  plotNo: string,
  bboxRes: PlotBboxResponse | null,
  infoParsed: ParsedPlotInfo,
  villageMeta: VillagesIndexEntry | null,
  compRow?: { mapPlotArea?: string; rorPlotArea?: string; rorPlotNo?: string } | null
): LocalPlotRecord {
  const wgs84 = bboxRes
    ? extentToWgs84Corners(bboxRes.minx, bboxRes.miny, bboxRes.maxx, bboxRes.maxy)
    : null;
  const mapPlotArea = compRow?.mapPlotArea ?? null;
  const rorPlotArea = compRow?.rorPlotArea ?? null;
  const areaMismatch = Boolean(rorPlotArea && mapPlotArea && rorPlotArea !== "NA" && rorPlotArea !== mapPlotArea);

  return {
    plotNo: bboxRes?.kide || plotNo,
    plotId: bboxRes?.id || null,
    gisCode,
    districtCode: villageMeta?.districtCode || gisCode.slice(0, 2),
    districtName: villageMeta?.districtName || "",
    tehsilCode: villageMeta?.tehsilCode || gisCode.slice(2, 5),
    tehsilName: villageMeta?.tehsilName || "",
    villageCode: villageMeta?.villageCode || gisCode.slice(5, 10),
    villageName: villageMeta?.villageName || "",
    mapPlotArea,
    rorPlotArea,
    rorPlotNo: compRow?.rorPlotNo ?? null,
    areaMismatch,
    areaAcres: marlaToAcres(infoParsed.totalArea?.value) ?? marlaToAcres(mapPlotArea),
    boundsEpsg32643: bboxRes
      ? {
          xmin: bboxRes.minx,
          ymin: bboxRes.miny,
          xmax: bboxRes.maxx,
          ymax: bboxRes.maxy,
          crs: "EPSG:32643",
        }
      : null,
    wgs84,
    totalArea: infoParsed.totalArea,
    owners: infoParsed.owners,
    rawOwnerInfo: infoParsed.raw,
  };
}

function findSavedFeatureForPlot(
  villageData: LocalVillagePlotsFile,
  plot: LocalPlotRecord
) {
  return (
    villageData.geojson?.features?.find(
      (f) =>
        (plot.plotId && f.id === plot.plotId) ||
        f.properties?.plotNo === plot.plotNo
    ) || null
  );
}

export async function findPlotLocally(gisCode: string, plotNo: string) {
  const [villageData, initialPolyCache] = await Promise.all([
    readVillagePlotsLocal(gisCode),
    readVillagePolygonCache(gisCode),
  ]);
  if (!villageData) return null;

  const plot = villageData.plots.find((p) => p.plotNo === plotNo || p.rorPlotNo === plotNo);
  if (!plot) return null;

  const savedFeature = findSavedFeatureForPlot(villageData, plot);
  let resolvedPoly = initialPolyCache[plot.plotNo];
  const savedVerts = extractPolygonRingCoords(savedFeature?.geometry as PlotGeoJsonGeometry | undefined).length;
  if (!resolvedPoly && savedVerts <= 5) {
    const updatedCache = await resolveVillagePlotPolygons(gisCode, [plot], {
      fetchMissing: true,
      maxFetch: 1,
    });
    resolvedPoly = updatedCache[plot.plotNo];
  }

  const feature = buildPlotFeature(plot, savedFeature, resolvedPoly);
  return {
    ...plot,
    source: "local-storage",
    coordinates: buildCoordinateSummary(feature, plot),
    feature,
  };
}

export async function findPlotWithFallback(gisCode: string, plotNo: string) {
  try {
    const [bboxRes, infoRes, villages] = await Promise.all([
      fetchPlotByPlotNo(gisCode, plotNo),
      fetchPlotInfo(gisCode, plotNo),
      loadVillagesIndex().catch(() => [] as VillagesIndexEntry[]),
    ]);
    if (bboxRes || infoRes.status === 200) {
      const resolvedPlotNo = bboxRes?.kide || plotNo;
      const villageMeta = villages.find((v) => v.gisCode === gisCode) || null;
      const compRow = await lookupComparisonRowForPlot(villageMeta?.tehsilFile, gisCode, resolvedPlotNo);
      const record = makeLivePlotRecord(gisCode, plotNo, bboxRes, infoRes.parsed, villageMeta, compRow);
      const polyCache = await resolveVillagePlotPolygons(gisCode, [record], {
        fetchMissing: true,
        maxFetch: 1,
      });
      const feature = buildPlotFeature(record, null, polyCache[record.plotNo]);
      return {
        ...record,
        source: "live-bhunaksha",
        ownerInfoStatus: infoRes.status,
        coordinates: buildCoordinateSummary(feature, record),
        feature,
      };
    }
  } catch {
    // Fall back to any cached local village file if upstream is unreachable
  }

  return findPlotLocally(gisCode, plotNo);
}

export async function findPlotAtXYLocally(
  gisCode: string,
  x: number,
  y: number,
  coordType: "wgs84" | "utm43n" = "wgs84"
) {
  const villageData = await readVillagePlotsLocal(gisCode);
  if (!villageData) return null;

  const [lon, lat] = coordType === "utm43n" ? utm43nToWgs84(x, y) : [x, y];
  const [utmX, utmY] = coordType === "wgs84" ? wgs84ToUtm43n(x, y) : [x, y];

  const polyCache = await readVillagePolygonCache(gisCode);
  const candidates = villageData.plots.filter((p) => {
    if (!p.wgs84) return false;
    const [minLon, minLat, maxLon, maxLat] = p.wgs84.bbox;
    return lon >= minLon && lon <= maxLon && lat >= minLat && lat <= maxLat;
  });

  let matched: LocalPlotRecord | null = null;
  let matchType: "polygon-hit" | "bbox-hit" | "nearest" = "bbox-hit";

  if (candidates.length > 0) {
    const exactPolyHits = candidates.filter((c) => {
      const geom =
        polyCache[c.plotNo]?.geometry ||
        (findSavedFeatureForPlot(villageData, c)?.geometry as PlotGeoJsonGeometry | undefined);
      return geom ? pointInPlotGeometry(lon, lat, geom) : false;
    });
    const poolToPick = exactPolyHits.length > 0 ? exactPolyHits : candidates;
    if (exactPolyHits.length > 0) matchType = "polygon-hit";
    matched = poolToPick.reduce((best, cur) => {
      const b = best.wgs84!.bbox;
      const c = cur.wgs84!.bbox;
      const bestArea = (b[2] - b[0]) * (b[3] - b[1]);
      const curArea = (c[2] - c[0]) * (c[3] - c[1]);
      return curArea < bestArea ? cur : best;
    });
  } else {
    matchType = "nearest";
    let bestDist = Infinity;
    for (const p of villageData.plots) {
      if (!p.wgs84) continue;
      const [cx, cy] = p.wgs84.center;
      const d = (cx - lon) ** 2 + (cy - lat) ** 2;
      if (d < bestDist) {
        bestDist = d;
        matched = p;
      }
    }
  }

  if (!matched) return null;
  const savedFeature = findSavedFeatureForPlot(villageData, matched);
  let resolvedPoly = polyCache[matched.plotNo];
  const savedVerts = extractPolygonRingCoords(savedFeature?.geometry as PlotGeoJsonGeometry | undefined).length;
  if (!resolvedPoly && savedVerts <= 5) {
    const updatedCache = await resolveVillagePlotPolygons(gisCode, [matched], {
      fetchMissing: true,
      maxFetch: 1,
    });
    resolvedPoly = updatedCache[matched.plotNo];
  }
  const feature = buildPlotFeature(matched, savedFeature, resolvedPoly);
  return {
    source: "local-storage",
    matchType,
    query: { gisCode, inputX: x, inputY: y, coordType, wgs84Lon: lon, wgs84Lat: lat, utm43nX: utmX, utm43nY: utmY },
    ...matched,
    coordinates: buildCoordinateSummary(feature, matched),
    feature,
  };
}

export async function locateAndHighlightAtXY(
  x: number,
  y: number,
  coordType: "wgs84" | "utm43n" = "wgs84",
  explicitGisCode?: string | null
) {
  const [lon, lat] = coordType === "utm43n" ? utm43nToWgs84(x, y) : [x, y];
  const [utmX, utmY] = coordType === "wgs84" ? wgs84ToUtm43n(x, y) : [x, y];
  const allVillages = await loadVillagesIndex().catch(() => [] as VillagesIndexEntry[]);

  let candidates: VillagesIndexEntry[];
  if (explicitGisCode) {
    const match = allVillages.find((v) => v.gisCode === explicitGisCode);
    candidates = match ? [match] : [];
  } else {
    candidates = findVillagesAtPoint(allVillages, lon, lat);
  }

  // 1. Query live Bhunaksha /MapInfo/getPlotAtXY + /MapInfo/getPlotInfo + WMS polygon first
  const probeList = explicitGisCode
    ? [explicitGisCode]
    : candidates.slice(0, 6).map((v) => v.gisCode);

  for (const gc of probeList) {
    try {
      const xyRes = await fetchPlotAtXY(gc, utmX, utmY, "");
      if (xyRes && xyRes.kide) {
        const infoRes = await fetchPlotInfo(gc, xyRes.kide);
        const villageMeta = allVillages.find((v) => v.gisCode === gc) || null;
        const compRow = await lookupComparisonRowForPlot(villageMeta?.tehsilFile, gc, xyRes.kide);
        const record = makeLivePlotRecord(gc, xyRes.kide, xyRes, infoRes.parsed, villageMeta, compRow);
        const polyCache = await resolveVillagePlotPolygons(gc, [record], {
          fetchMissing: true,
          maxFetch: 1,
        });
        const feature = buildPlotFeature(record, null, polyCache[record.plotNo]);
        return {
          source: "live-bhunaksha",
          matchedPlot: true,
          matchType: "live-xy",
          query: { gisCode: gc, inputX: x, inputY: y, coordType, wgs84Lon: lon, wgs84Lat: lat, utm43nX: utmX, utm43nY: utmY },
          village: villageMeta,
          villageFeature: villageMeta ? buildVillageFeature(villageMeta) : null,
          candidateVillages: candidates,
          ...record,
          ownerInfoStatus: infoRes.status,
          coordinates: buildCoordinateSummary(feature, record),
          feature,
        };
      }
    } catch {
      // Continue to fallback below if upstream fails transiently
    }
  }

  // 2. Offline fallback: check local village cache if present
  for (const v of candidates) {
    const localHit = await findPlotAtXYLocally(v.gisCode, lon, lat, "wgs84");
    if (localHit && (localHit.matchType === "bbox-hit" || localHit.matchType === "polygon-hit" || explicitGisCode)) {
      return {
        matchedPlot: true,
        village: v,
        villageFeature: buildVillageFeature(v),
        candidateVillages: candidates,
        ...localHit,
      };
    }
  }

  // 3. Even if no specific plot hit (e.g., blank road/boundary), return intersecting village highlight
  if (candidates.length > 0) {
    const primary = candidates[0];
    return {
      source: "local-index",
      matchedPlot: false,
      matchType: "village-area",
      query: { gisCode: primary.gisCode, inputX: x, inputY: y, coordType, wgs84Lon: lon, wgs84Lat: lat, utm43nX: utmX, utm43nY: utmY },
      gisCode: primary.gisCode,
      districtCode: primary.districtCode,
      districtName: primary.districtName,
      tehsilCode: primary.tehsilCode,
      tehsilName: primary.tehsilName,
      villageCode: primary.villageCode,
      villageName: primary.villageName,
      village: primary,
      villageFeature: buildVillageFeature(primary),
      candidateVillages: candidates,
      feature: buildVillageFeature(primary),
    };
  }

  return null;
}

async function runLimited<T, R>(items: T[], concurrency: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await fn(items[cur]);
    }
  }
  const runners = Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, () => worker());
  await Promise.all(runners);
  return results;
}

export async function fetchLiveVillagePlots(
  gisCode: string,
  options?: { search?: string; areaMismatchOnly?: boolean; limit?: number }
) {
  const allVillages = await loadVillagesIndex().catch(() => [] as VillagesIndexEntry[]);
  const villageMeta = allVillages.find((v) => v.gisCode === gisCode) || null;
  if (!villageMeta) return null;

  const [compRows, missingInRor] = await Promise.all([
    fetchVillageComparisonList(gisCode),
    fetchVillageMissingInRor(gisCode),
  ]);

  const compByPlot = new Map<string, ComparisonReportRow>();
  const orderedPlotNos: string[] = [];
  const seen = new Set<string>();

  for (const row of compRows) {
    const pno = row.mapPlotNo;
    if (pno && pno !== "NA") {
      compByPlot.set(pno, row);
      if (!seen.has(pno)) {
        seen.add(pno);
        orderedPlotNos.push(pno);
      }
    }
  }
  for (const pno of missingInRor) {
    if (pno && pno !== "NA" && !seen.has(pno)) {
      seen.add(pno);
      orderedPlotNos.push(pno);
    }
  }

  let candidatePlotNos = orderedPlotNos;
  if (options?.areaMismatchOnly) {
    candidatePlotNos = candidatePlotNos.filter((pno) => {
      const r = compByPlot.get(pno);
      return Boolean(r?.rorPlotArea && r?.mapPlotArea && r.rorPlotArea !== "NA" && r.rorPlotArea !== r.mapPlotArea);
    });
  }

  const searchLower = (options?.search || "").trim().toLowerCase();
  if (searchLower && /^[\d/\-a-z]+$/i.test(searchLower)) {
    const plotNoHits = candidatePlotNos.filter((pno) => {
      const r = compByPlot.get(pno);
      return pno.toLowerCase().includes(searchLower) || (r?.rorPlotNo || "").toLowerCase().includes(searchLower);
    });
    if (plotNoHits.length > 0) {
      candidatePlotNos = plotNoHits;
    }
  }

  const maxLimit = Math.max(1, Math.min(150, options?.limit && options.limit > 0 ? options.limit : 40));
  const targetPlotNos = candidatePlotNos.slice(0, maxLimit);

  const liveRecords = await runLimited(targetPlotNos, 12, async (pno) => {
    const [bboxRes, infoRes] = await Promise.all([
      fetchPlotByPlotNo(gisCode, pno).catch(() => null),
      fetchPlotInfo(gisCode, pno).catch(() => ({ status: 502, parsed: { raw: "", totalArea: null, owners: [] } })),
    ]);
    if (!bboxRes && infoRes.status !== 200) return null;
    return makeLivePlotRecord(gisCode, pno, bboxRes, infoRes.parsed, villageMeta, compByPlot.get(pno));
  });

  let plots = liveRecords.filter((r): r is LocalPlotRecord => r !== null);
  if (searchLower) {
    plots = plots.filter(
      (p) =>
        p.plotNo.toLowerCase().includes(searchLower) ||
        (p.rorPlotNo || "").toLowerCase().includes(searchLower) ||
        p.rawOwnerInfo.toLowerCase().includes(searchLower)
    );
  }

  const polyMap = await resolveVillagePlotPolygons(gisCode, plots, {
    fetchMissing: true,
    maxFetch: maxLimit,
  });
  const features = plots
    .map((p) => buildPlotFeature(p, null, polyMap[p.plotNo]))
    .filter((f): f is NonNullable<typeof f> => Boolean(f));

  return {
    schemaVersion: "2.0.0",
    source: "live-bhunaksha",
    fetchedAt: new Date().toISOString(),
    district: { code: villageMeta.districtCode, name: villageMeta.districtName },
    tehsil: { code: villageMeta.tehsilCode, name: villageMeta.tehsilName },
    village: {
      code: villageMeta.villageCode,
      name: villageMeta.villageName,
      rawName: villageMeta.rawName,
      censusCode: villageMeta.censusCode,
    },
    gisCode,
    wmsTileParams: villageMeta.wmsTileParams,
    totalVillagePlots: orderedPlotNos.length,
    filteredCount: plots.length,
    plots,
    geojson: {
      type: "FeatureCollection" as const,
      features,
    },
  };
}

export async function selectPortionInBbox(
  bbox: [number, number, number, number],
  options?: {
    gridSize?: number;
    maxPlots?: number;
    excludeMismatch?: boolean;
    resolvePolygons?: boolean;
    includeLive?: boolean;
  }
) {
  const [qMinLon, qMinLat, qMaxLon, qMaxLat] = bbox;
  const gridSize = Math.max(2, Math.min(8, options?.gridSize ?? 6));
  const maxPlots = Math.max(1, Math.min(500, options?.maxPlots ?? 150));
  const excludeMismatch = Boolean(options?.excludeMismatch);
  const resolvePolygons = options?.resolvePolygons ?? true;

  const allVillages = await loadVillagesIndex();
  const intersecting = findVillagesInBbox(allVillages, bbox);

  const plots: LocalPlotRecord[] = [];
  const collected: Array<{
    plot: LocalPlotRecord;
    savedFeature?: LocalVillagePlotsFile["geojson"]["features"][number];
  }> = [];
  const seenKeys = new Set<string>();
  const cachedGisCodes = new Set<string>();
  let cachedVillagesCount = 0;
  let liveSampledVillagesCount = 0;

  // 1. Collect from saved local village JSON files first (regardless of stale index flag)
  const uncachedVillages: VillagesIndexEntry[] = [];
  for (const v of intersecting) {
    const vData = await readVillagePlotsLocal(v.gisCode);
    if (vData) {
      cachedVillagesCount += 1;
      cachedGisCodes.add(v.gisCode);
      const savedByKey = new Map<string, LocalVillagePlotsFile["geojson"]["features"][number]>();
      for (const gf of vData.geojson?.features || []) {
        if (gf.id) savedByKey.set(gf.id, gf);
        const pno = gf.properties?.plotNo;
        if (typeof pno === "string" && pno) savedByKey.set(pno, gf);
      }

      for (const p of vData.plots) {
        if (excludeMismatch && p.areaMismatch) continue;
        if (!p.wgs84) continue;
        const [pMinLon, pMinLat, pMaxLon, pMaxLat] = p.wgs84.bbox;
        if (!(pMaxLon < qMinLon || pMinLon > qMaxLon || pMaxLat < qMinLat || pMinLat > qMaxLat)) {
          const key = `${v.gisCode}:${p.plotNo}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            plots.push(p);
            const savedFeature =
              (p.plotId ? savedByKey.get(p.plotId) : undefined) || savedByKey.get(p.plotNo);
            collected.push({ plot: p, savedFeature });
            if (plots.length >= maxPlots) break;
          }
        }
      }
      if (plots.length >= maxPlots) break;
      continue;
    }
    uncachedVillages.push(v);
  }

  // 2. For uncached intersecting villages (up to 6 closest), grid-sample via live getPlotAtXY
  // Skip slow live edge-village probing once saved local village JSON files already cover the viewport.
  if (
    plots.length < maxPlots &&
    uncachedVillages.length > 0 &&
    (cachedVillagesCount === 0 || options?.includeLive)
  ) {
    const cx = (qMinLon + qMaxLon) / 2;
    const cy = (qMinLat + qMaxLat) / 2;
    const sortedUncached = [...uncachedVillages].sort((a, b) => {
      const ca = a.centerWgs84 || [cx, cy];
      const cb = b.centerWgs84 || [cx, cy];
      return (ca[0] - cx) ** 2 + (ca[1] - cy) ** 2 - ((cb[0] - cx) ** 2 + (cb[1] - cy) ** 2);
    });

    const sampleVillages = sortedUncached.slice(0, 6);
    const tehsilCompCache = new Map<string, Map<string, { mapPlotArea?: string; rorPlotArea?: string; rorPlotNo?: string }>>();

    for (const v of sampleVillages) {
      if (plots.length >= maxPlots || !v.bboxWgs84) break;
      liveSampledVillagesCount += 1;
      const iMinLon = Math.max(qMinLon, v.bboxWgs84[0]);
      const iMinLat = Math.max(qMinLat, v.bboxWgs84[1]);
      const iMaxLon = Math.min(qMaxLon, v.bboxWgs84[2]);
      const iMaxLat = Math.min(qMaxLat, v.bboxWgs84[3]);
      if (!(iMaxLon > iMinLon && iMaxLat > iMinLat)) continue;

      const sampleCoords: [number, number][] = [];
      for (let gx = 0; gx < gridSize; gx++) {
        const lon = iMinLon + ((gx + 0.5) / gridSize) * (iMaxLon - iMinLon);
        for (let gy = 0; gy < gridSize; gy++) {
          const lat = iMinLat + ((gy + 0.5) / gridSize) * (iMaxLat - iMinLat);
          sampleCoords.push(wgs84ToUtm43n(lon, lat));
        }
      }

      const xyHits = await runLimited(sampleCoords, 16, ([ux, uy]) => fetchPlotAtXY(v.gisCode, ux, uy, ""));
      const discovered = new Map<string, PlotBboxResponse>();
      for (const hit of xyHits) {
        if (hit && hit.kide && !seenKeys.has(`${v.gisCode}:${hit.kide}`) && !discovered.has(hit.kide)) {
          discovered.set(hit.kide, hit);
        }
      }

      if (discovered.size > 0 && !tehsilCompCache.has(v.gisCode)) {
        const compRows = await fetchVillageComparisonList(v.gisCode);
        const cmap = new Map<string, { mapPlotArea?: string; rorPlotArea?: string; rorPlotNo?: string }>();
        for (const row of compRows) {
          if (row.mapPlotNo) cmap.set(row.mapPlotNo, row);
        }
        tehsilCompCache.set(v.gisCode, cmap);
      }

      const compMap = tehsilCompCache.get(v.gisCode);
      const discoveredEntries = Array.from(discovered.entries()).slice(0, maxPlots - plots.length);

      const enriched = await runLimited(discoveredEntries, 16, async ([pno, bboxRes]) => {
        const infoRes = await fetchPlotInfo(v.gisCode, pno);
        return makeLivePlotRecord(v.gisCode, pno, bboxRes, infoRes.parsed, v, compMap?.get(pno));
      });

      for (const rec of enriched) {
        if (excludeMismatch && rec.areaMismatch) continue;
        const key = `${v.gisCode}:${rec.plotNo}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          plots.push(rec);
          collected.push({ plot: rec });
        }
      }
    }
  }

  // Resolve cached/extracted true polygon geometries grouped by village
  const plotsByGis = new Map<string, LocalPlotRecord[]>();
  for (const item of collected) {
    const arr = plotsByGis.get(item.plot.gisCode) || [];
    arr.push(item.plot);
    plotsByGis.set(item.plot.gisCode, arr);
  }

  const polygonMapsByGis = new Map<string, Record<string, CachedPlotPolygonEntry>>();
  await Promise.all(
    Array.from(plotsByGis.entries()).map(async ([gisCode, villagePlots]) => {
      const polyMap = await resolveVillagePlotPolygons(gisCode, villagePlots, {
        fetchMissing: resolvePolygons,
        maxFetch: 400,
      });
      polygonMapsByGis.set(gisCode, polyMap);
    })
  );

  const plotFeatures = collected
    .map((item) => {
      const resolved = polygonMapsByGis.get(item.plot.gisCode)?.[item.plot.plotNo] || null;
      return buildPlotFeature(item.plot, item.savedFeature, resolved);
    })
    .filter((f): f is NonNullable<typeof f> => Boolean(f));

  const districtNames = Array.from(new Set(intersecting.map((v) => v.districtName).filter(Boolean)));
  const tehsilNames = Array.from(new Set(intersecting.map((v) => `${v.tehsilName} (${v.districtName})`).filter(Boolean)));
  const totalVillagePlots = intersecting.reduce((acc, v) => acc + (v.comparisonCount || v.ulpinCount || 0), 0);
  const totalRorPlots = intersecting.reduce((acc, v) => acc + (v.rorPlotCount || 0), 0);

  return {
    bbox,
    location: {
      districts: districtNames,
      tehsils: tehsilNames,
      villages: intersecting.map((v) => ({
        gisCode: v.gisCode,
        villageName: v.villageName,
        tehsilName: v.tehsilName,
        districtName: v.districtName,
        totalPlots: v.comparisonCount || v.ulpinCount || 0,
        rorPlotCount: v.rorPlotCount || 0,
        hasCachedPlots: v.hasCachedPlots || cachedGisCodes.has(v.gisCode),
        wmsTileParams: v.wmsTileParams,
      })),
    },
    totals: {
      intersectingVillages: intersecting.length,
      totalVillagePlots,
      totalRorPlots,
      returnedPlots: plots.length,
      cachedVillagesCount,
      liveSampledVillagesCount,
    },
    plots,
    plotsGeoJson: {
      type: "FeatureCollection" as const,
      features: plotFeatures,
    },
    villagesGeoJson: {
      type: "FeatureCollection" as const,
      features: intersecting.map(buildVillageFeature).filter(Boolean),
    },
  };
}
