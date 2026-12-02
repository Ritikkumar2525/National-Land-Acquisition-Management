import { NextRequest, NextResponse } from "next/server";
import { locateAndHighlightAtXY } from "@/lib/bhunaksha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleXYQuery(
  gisCode: string | null,
  xRaw: string | number | null,
  yRaw: string | number | null,
  coordType: string
) {
  const xNum = typeof xRaw === "number" ? xRaw : Number(xRaw);
  const yNum = typeof yRaw === "number" ? yRaw : Number(yRaw);
  if (!Number.isFinite(xNum) || !Number.isFinite(yNum)) {
    return NextResponse.json(
      { error: "Valid numeric x (lon/easting) and y (lat/northing) are required" },
      { status: 400 }
    );
  }

  const normalizedType = coordType.toLowerCase() === "utm43n" ? "utm43n" : "wgs84";
  try {
    const result = await locateAndHighlightAtXY(xNum, yNum, normalizedType, gisCode);
    if (!result) {
      return NextResponse.json(
        { error: "Coordinates fall outside indexed Haryana villages", gisCode, x: xNum, y: yNum },
        { status: 404 }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to resolve clicked location", detail: String(err) },
      { status: 502 }
    );
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  return handleXYQuery(
    searchParams.get("gisCode"),
    searchParams.get("x") ?? searchParams.get("lon"),
    searchParams.get("y") ?? searchParams.get("lat"),
    searchParams.get("coordType") || "wgs84"
  );
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  return handleXYQuery(
    body?.gisCode ?? null,
    body?.x ?? body?.lon ?? null,
    body?.y ?? body?.lat ?? null,
    body?.coordType || "wgs84"
  );
}
