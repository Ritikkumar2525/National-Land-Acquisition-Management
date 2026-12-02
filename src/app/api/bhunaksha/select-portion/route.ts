import { NextRequest, NextResponse } from "next/server";
import { selectPortionInBbox } from "@/lib/bhunaksha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseBbox(
  minLonRaw: unknown,
  minLatRaw: unknown,
  maxLonRaw: unknown,
  maxLatRaw: unknown,
  bboxStr?: string | null
): [number, number, number, number] | null {
  if (bboxStr) {
    const parts = bboxStr.split(",").map((s) => Number(s.trim()));
    if (parts.length === 4 && parts.every(Number.isFinite)) {
      return [
        Math.min(parts[0], parts[2]),
        Math.min(parts[1], parts[3]),
        Math.max(parts[0], parts[2]),
        Math.max(parts[1], parts[3]),
      ];
    }
  }
  const nums = [minLonRaw, minLatRaw, maxLonRaw, maxLatRaw].map(Number);
  if (nums.every(Number.isFinite)) {
    return [
      Math.min(nums[0], nums[2]),
      Math.min(nums[1], nums[3]),
      Math.max(nums[0], nums[2]),
      Math.max(nums[1], nums[3]),
    ];
  }
  return null;
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const bbox = parseBbox(
    sp.get("minLon"),
    sp.get("minLat"),
    sp.get("maxLon"),
    sp.get("maxLat"),
    sp.get("bbox")
  );
  if (!bbox) {
    return NextResponse.json(
      { error: "Provide ?bbox=minLon,minLat,maxLon,maxLat or minLon/minLat/maxLon/maxLat" },
      { status: 400 }
    );
  }
  const gridSize = Number(sp.get("gridSize") || "6");
  const maxPlots = Number(sp.get("maxPlots") || "150");
  const excludeMismatch = sp.get("excludeMismatch") === "true";
  const resolvePolygons = sp.get("resolvePolygons") !== "false";
  const includeLive = sp.get("includeLive") !== "false";

  try {
    const result = await selectPortionInBbox(bbox, {
      gridSize,
      maxPlots,
      excludeMismatch,
      resolvePolygons,
      includeLive,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to query selected portion", detail: String(err) },
      { status: 502 }
    );
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const bbox = Array.isArray(body?.bbox) && body.bbox.length === 4
    ? parseBbox(body.bbox[0], body.bbox[1], body.bbox[2], body.bbox[3])
    : parseBbox(body?.minLon, body?.minLat, body?.maxLon, body?.maxLat);

  if (!bbox) {
    return NextResponse.json(
      { error: "Provide bbox: [minLon, minLat, maxLon, maxLat]" },
      { status: 400 }
    );
  }

  try {
    const result = await selectPortionInBbox(bbox, {
      gridSize: Number(body?.gridSize || 6),
      maxPlots: Number(body?.maxPlots || 150),
      excludeMismatch: Boolean(body?.excludeMismatch),
      resolvePolygons: body?.resolvePolygons === undefined ? true : Boolean(body.resolvePolygons),
      includeLive: body?.includeLive === undefined ? true : Boolean(body.includeLive),
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to query selected portion", detail: String(err) },
      { status: 502 }
    );
  }
}
