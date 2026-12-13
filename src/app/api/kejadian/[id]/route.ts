import { NextRequest, NextResponse } from "next/server";
import { findKejadianById, loadKejadian } from "@/lib/kejadian";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const id = decodeURIComponent((await context.params).id ?? "").trim();
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const { data, source } = await loadKejadian();
  const item = findKejadianById(data, id);
  if (!item) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ item, meta: data.metadata ?? {}, source });
}
