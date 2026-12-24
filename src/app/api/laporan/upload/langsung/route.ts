import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { bacaJsonTerbatas, BATAS_BODY } from "@/lib/security/batas-body";
import { guardPublicPost } from "@/lib/security/public-post";
import { pathKarantinaVideo, periksaPermintaanUnggahLangsung } from "@/lib/laporan/unggah-langsung";

export const dynamic = "force-dynamic";

/**
 * Buat URL unggah bertanda tangan untuk video laporan yang terlalu besar bagi
 * badan permintaan fungsi Vercel. Klien wajib memanggil
 * `/api/laporan/upload/periksa` sesudah mengunggah.
 */
export async function POST(req: NextRequest) {
  const blocked = await guardPublicPost(req, "laporan-upload", 20);
  if (blocked) return blocked;

  const supabase = createServiceClient();
  if (!supabase) {
    return NextResponse.json({ error: "Layanan unggah belum siap. Coba lagi nanti." }, { status: 503 });
  }

  const body = await bacaJsonTerbatas(req, BATAS_BODY.kecil);
  if (body.terlaluBesar) return body.terlaluBesar;
  const cek = periksaPermintaanUnggahLangsung(body.data ?? null);
  if (!cek.ok) return NextResponse.json({ error: cek.pesan }, { status: 400 });

  // Masuk karantina; baru bisa dilampirkan setelah /upload/periksa memindahkannya.
  const path = pathKarantinaVideo(cek.laporanTipe, `${randomUUID()}.${cek.ext}`);
  const { data, error } = await supabase.storage.from("laporan-media").createSignedUploadUrl(path);
  if (error || !data) {
    console.error("[laporan/upload/langsung] gagal membuat URL", error?.message);
    return NextResponse.json({ error: "Berkas gagal disimpan. Coba lagi." }, { status: 502 });
  }

  return NextResponse.json({ path, signedUrl: data.signedUrl, mime: cek.mime });
}
