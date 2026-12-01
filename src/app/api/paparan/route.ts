import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { PAPARAN_FIXTURE_PATH } from "@/lib/paparan-inarisk";

export const dynamic = "force-dynamic";

export async function GET() {
  const raw = await readFile(path.join(process.cwd(), PAPARAN_FIXTURE_PATH), "utf8");
  return NextResponse.json(
    { ...JSON.parse(raw), source: "fixture" },
    { headers: { "Cache-Control": "public, s-maxage=86400" } },
  );
}
