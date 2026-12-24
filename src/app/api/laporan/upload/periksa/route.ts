import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { detectMimeFromMagic } from "@/lib/security/magic-bytes";
import { bacaJsonTerbatas, BATAS_BODY } from "@/lib/security/batas-body";
import { guardPublicPost } from "@/lib/security/public-post";
import { MAKS_BYTE_VIDEO, pathVideoLangsungValid, pathVideoTerverifikasi } from "@/lib/laporan/unggah-langsung";
import { bersihkanMetadataVideo } from "@/lib/laporan/strip-video-meta";

export const dynamic = "force-dynamic";

/**
 * Periksa video yang diunggah lewat URL bertanda tangan. Bucket hanya
 * mencocokkan Content-Type yang dikirim klien, jadi isi berkas dicek dengan
 * magic bytes di sini. Berkas yang bukan video dihapus; video asli dipindah dari
 * karantina ke folder video, satu-satunya folder yang diterima laporan.
 */
export async function POST(req: NextRequest) {
  const blocked = await guardPublicPost(req, "laporan-upload-periksa", 40);
  if (blocked) return blocked;

  const supabase = createServiceClient();
  if (!supabase) {
    return NextResponse.json({ error: "Layanan unggah belum siap. Coba lagi nanti." }, { status: 503 });
  }

  const body = await bacaJsonTerbatas(req, BATAS_BODY.kecil);
  if (body.terlaluBesar) return body.terlaluBesar;
  const path = (body.data as { path?: unknown } | null | undefined)?.path;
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

  const bersih = bersihkanMetadataVideo(bytes);
  if (!bersih.ok) {
    const { error: hapusGalat } = await bucket.remove([path]);
    if (hapusGalat) console.error("[laporan/upload/periksa] gagal menghapus", hapusGalat.message);
    return NextResponse.json({ error: "Video tidak bisa diproses. Coba video lain." }, { status: 400 });
  }

  const tujuan = pathVideoTerverifikasi(path);
  if (bersih.dikosongkan === 0) {
    const { error: pindahGalat } = await bucket.move(path, tujuan);
    if (pindahGalat) {
      console.error("[laporan/upload/periksa] gagal memindah", pindahGalat.message);
      return NextResponse.json({ error: "Berkas gagal disimpan. Coba lagi." }, { status: 502 });
    }
  } else {
    // Metadata (GPS, perangkat) dibuang: simpan salinan bersih, lalu hapus asli di karantina (P4-06).
    const { error: unggahGalat } = await bucket.upload(tujuan, Buffer.from(bersih.buffer), {
      contentType: sniffed,
      upsert: false,
    });
    if (unggahGalat) {
      console.error("[laporan/upload/periksa] gagal menyimpan", unggahGalat.message);
      return NextResponse.json({ error: "Berkas gagal disimpan. Coba lagi." }, { status: 502 });
    }
    const { error: hapusGalat } = await bucket.remove([path]);
    if (hapusGalat) console.error("[laporan/upload/periksa] gagal menghapus karantina", hapusGalat.message);
  }

  return NextResponse.json({ path: tujuan, bucket: "laporan-media", size: bytes.length, mime: sniffed });
}
