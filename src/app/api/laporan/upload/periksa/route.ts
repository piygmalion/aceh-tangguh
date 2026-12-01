import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { detectMimeFromMagic } from "@/lib/security/magic-bytes";
import { guardPublicPost } from "@/lib/security/public-post";
import { MAKS_BYTE_VIDEO, pathVideoLangsungValid } from "@/lib/laporan/unggah-langsung";

export const dynamic = "force-dynamic";

/**
 * Periksa video yang diunggah lewat URL bertanda tangan. Bucket hanya
 * mencocokkan Content-Type yang dikirim klien, jadi isi berkas dicek dengan
 * magic bytes di sini. Berkas yang bukan video dihapus.
 */
export async function POST(req: NextRequest) {
  const blocked = await guardPublicPost(req, "laporan-upload-periksa", 40);
  if (blocked) return blocked;

  const supabase = createServiceClient();
  if (!supabase) {
    return NextResponse.json({ error: "Layanan unggah belum siap. Coba lagi nanti." }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as { path?: unknown } | null;
  const path = body?.path;
  if (!pathVideoLangsungValid(path)) {
    return NextResponse.json({ error: "Berkas tidak valid." }, { status: 400 });
  }

  const bucket = supabase.storage.from("laporan-media");
  const { data, error } = await bucket.download(path);
  if (error || !data) {
    return NextResponse.json({ error: "Berkas belum terunggah. Coba lagi." }, { status: 404 });
  }

  const bytes = new Uint8Array(await data.arrayBuffer());
  const sniffed = detectMimeFromMagic(bytes);
  if (!sniffed || !sniffed.startsWith("video/") || bytes.length > MAKS_BYTE_VIDEO) {
    const { error: hapusGalat } = await bucket.remove([path]);
    if (hapusGalat) console.error("[laporan/upload/periksa] gagal menghapus", hapusGalat.message);
    return NextResponse.json({ error: "Video harus berupa berkas MP4 atau MOV." }, { status: 400 });
  }

  return NextResponse.json({ path, bucket: "laporan-media", size: bytes.length, mime: sniffed });
}
