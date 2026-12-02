import { NextRequest, NextResponse } from "next/server";
import { findPlotWithFallback } from "@/lib/bhunaksha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handlePlotQuery(gisCode: string | null, plotNo: string | null) {
  if (!gisCode || !plotNo) {
    return NextResponse.json(
      { error: "Both gisCode and plotNo are required (e.g. gisCode=0502601178R&plotNo=1//1)" },
      { status: 400 }
    );
  }

  try {
    const result = await findPlotWithFallback(gisCode, plotNo);
    if (!result) {
      return NextResponse.json(
        { error: "Plot not found locally or upstream", gisCode, plotNo },
        { status: 404 }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to lookup plot", detail: String(err) },
      { status: 502 }
    );
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  return handlePlotQuery(searchParams.get("gisCode"), searchParams.get("plotNo"));
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  return handlePlotQuery(body?.gisCode ?? null, body?.plotNo ?? null);
}
