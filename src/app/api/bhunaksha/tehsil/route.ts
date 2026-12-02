import { promises as fs } from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { loadVillagesIndex, readDataFileSafe, resolveDataDir } from "@/lib/bhunaksha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  let file = searchParams.get("file");
  const districtCode = searchParams.get("districtCode");
  const tehsilCode = searchParams.get("tehsilCode");
  const includeReports = searchParams.get("includeReports") === "true";

  if (!file && districtCode && tehsilCode) {
    if (!/^[0-9]{2}$/.test(districtCode) || !/^[0-9]{3}$/.test(tehsilCode)) {
      return NextResponse.json({ error: "Invalid districtCode or tehsilCode" }, { status: 400 });
    }
    const entries = await fs.readdir(resolveDataDir(), { withFileTypes: true });
    const prefix = `${districtCode}_`;
    const middle = `__${tehsilCode}_`;
    const match = entries.find(
      (e) => e.isFile() && e.name.startsWith(prefix) && e.name.includes(middle) && e.name.endsWith(".json")
    );
    file = match?.name || null;
  }

  if (!file) {
    return NextResponse.json(
      { error: "Specify ?file=<tehsil_file.json> or ?districtCode=01&tehsilCode=001" },
      { status: 400 }
    );
  }

  try {
    const raw = await readDataFileSafe(file);
    if (!raw) {
      return NextResponse.json({ error: "Invalid tehsil filename" }, { status: 400 });
    }
    if (includeReports) {
      return new NextResponse(raw, {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const data = JSON.parse(raw);
    const compactVillages = (data.villages || []).map((v: Record<string, unknown>) => ({
      ...v,
      mapTypes: Array.isArray(v.mapTypes)
        ? v.mapTypes.map((mt: Record<string, unknown>) => {
            const rep = mt.reports as Record<string, unknown> | null;
            return {
              ...mt,
              reports: rep ? { summary: rep.summary, blankNullKhasraCounts: rep.blankNullKhasraCounts } : null,
            };
          })
        : [],
    }));

    return NextResponse.json({
      ...data,
      tehsil: {
        ...data.tehsil,
        rorPlotNumbersCount: data.tehsil?.rorPlotNumbers?.uniqueCount ?? null,
        rorPlotNumbers: undefined,
      },
      villages: compactVillages,
    });
  } catch {
    // Serve dynamically from Gurugram villages index when pre-scraped tehsil JSON is omitted
    const allVillages = await loadVillagesIndex().catch(() => []);
    const matchedVillages = allVillages.filter((v) =>
      file
        ? v.tehsilFile === file
        : v.districtCode === districtCode && v.tehsilCode === tehsilCode
    );
    if (matchedVillages.length === 0) {
      return NextResponse.json({ error: "Tehsil not found in Gurugram index" }, { status: 404 });
    }
    const sample = matchedVillages[0];
    return NextResponse.json({
      source: "gurugram-live-index",
      district: { code: sample.districtCode, name: sample.districtName },
      tehsil: {
        code: sample.tehsilCode,
        name: sample.tehsilName,
        villageCount: matchedVillages.length,
      },
      villages: matchedVillages,
    });
  }
}
