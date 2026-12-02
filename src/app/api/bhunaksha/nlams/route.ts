import { promises as fs } from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { resolveDataDir } from "@/lib/bhunaksha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const dataset = request.nextUrl.searchParams.get("dataset") || "parcels";
  const dataDir = resolveDataDir();

  const fileMap: Record<string, string> = {
    parcels: path.join(dataDir, "nlams", "parcels.json"),
    discrepancies: path.join(dataDir, "nlams", "discrepancies.json"),
    districts: path.join(dataDir, "districts.json"),
    derivedLayers: path.join(dataDir, "derived_layers.json"),
    index: path.join(dataDir, "index.json"),
    allVillagesSummary: path.join(dataDir, "all_villages_summary.json"),
    tehsilsBounds: path.join(dataDir, "tehsils_bounds.geojson"),
    villagesIndex: path.join(dataDir, "villages_index.json"),
    villagesBounds: path.join(dataDir, "villages_bounds.geojson"),
  };

  const target = fileMap[dataset];
  if (!target) {
    return NextResponse.json(
      {
        error:
          "Invalid dataset. Use parcels, discrepancies, districts, derivedLayers, index, allVillagesSummary, tehsilsBounds, villagesIndex, or villagesBounds.",
      },
      { status: 400 }
    );
  }

  try {
    const raw = await fs.readFile(target, "utf-8");
    return new NextResponse(raw, {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: `Local dataset '${dataset}' not found`, detail: String(err) },
      { status: 404 }
    );
  }
}
