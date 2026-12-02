import { promises as fs } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { resolveDataDir } from "@/lib/bhunaksha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const dataDir = resolveDataDir();
  const indexPath = path.join(dataDir, "index.json");

  try {
    const raw = await fs.readFile(indexPath, "utf-8");
    return new NextResponse(raw, {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch {
    try {
      const entries = await fs.readdir(dataDir, { withFileTypes: true });
      const files = entries
        .filter((e) => e.isFile() && /^[0-9]{2}_.*__[0-9]{3}_.*\.json$/.test(e.name))
        .map((e) => e.name)
        .sort();
      return NextResponse.json({
        partial: true,
        tehsilCount: files.length,
        files,
      });
    } catch (err) {
      return NextResponse.json(
        { error: "Local data directory not readable", detail: String(err) },
        { status: 500 }
      );
    }
  }
}
