import { NextRequest, NextResponse } from "next/server";
import { fetchLiveVillagePlots, readVillagePlotsLocal } from "@/lib/bhunaksha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const gisCode = searchParams.get("gisCode");
  const search = (searchParams.get("search") || "").trim().toLowerCase();
  const areaMismatchOnly = searchParams.get("areaMismatchOnly") === "true";
  const format = searchParams.get("format") || "full";
  const limitParam = Number(searchParams.get("limit") || "0");

  if (!gisCode) {
    return NextResponse.json({ error: "gisCode is required (e.g. ?gisCode=0502601178R)" }, { status: 400 });
  }

  const localVillage = await readVillagePlotsLocal(gisCode);
  if (!localVillage) {
    const liveVillage = await fetchLiveVillagePlots(gisCode, {
      search,
      areaMismatchOnly,
      limit: limitParam > 0 ? limitParam : 40,
    });
    if (!liveVillage) {
      return NextResponse.json({ error: "Village not found in Gurugram index", gisCode }, { status: 404 });
    }
    if (format === "geojson") {
      return NextResponse.json(liveVillage.geojson);
    }
    return NextResponse.json(liveVillage);
  }

  const village = localVillage;

  let plots = village.plots;
  if (search) {
    plots = plots.filter(
      (p) =>
        p.plotNo.toLowerCase().includes(search) ||
        p.rawOwnerInfo.toLowerCase().includes(search)
    );
  }
  if (areaMismatchOnly) {
    plots = plots.filter((p) => p.areaMismatch);
  }
  if (limitParam > 0) {
    plots = plots.slice(0, limitParam);
  }

  if (format === "geojson") {
    const allowedIds = new Set(plots.map((p) => p.plotId || p.plotNo));
    return NextResponse.json({
      type: "FeatureCollection",
      features: village.geojson.features.filter((f) => allowedIds.has(f.id)),
    });
  }

  return NextResponse.json({
    ...village,
    filteredCount: plots.length,
    plots,
    geojson:
      search || areaMismatchOnly || limitParam > 0
        ? {
            type: "FeatureCollection",
            features: village.geojson.features.filter((f) =>
              plots.some((p) => (p.plotId || p.plotNo) === f.id)
            ),
          }
        : village.geojson,
  });
}
