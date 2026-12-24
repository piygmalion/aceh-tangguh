import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import {
  detectMimeFromMagic,
  extensionForMime,
  isAllowedUploadField,
} from "@/lib/security/magic-bytes";
import { bacaFormTerbatas, BATAS_BODY } from "@/lib/security/batas-body";
import { guardPublicPost } from "@/lib/security/public-post";
import {
  isReencodableImageMime,
  reencodeImageWithoutMeta,
} from "@/lib/laporan/strip-image-meta";
import { bersihkanMetadataVideo } from "@/lib/laporan/strip-video-meta";

export const dynamic = "force-dynamic";

const MAX_BYTES = 10 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const blocked = await guardPublicPost(req, "laporan-upload", 20);
  if (blocked) return blocked;

  const supabase = createServiceClient();
  if (!supabase) {
    return NextResponse.json({ error: "Layanan unggah belum siap. Coba lagi nanti." }, { status: 503 });
  }

  const body = await bacaFormTerbatas(req, BATAS_BODY.unggah);
  if (body.terlaluBesar) return body.terlaluBesar;
  const form = body.data;
  if (!form) {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }
  const file = form.get("file");
  const laporanTipe = String(form.get("laporan_tipe") ?? "").trim();
  const fieldKey = String(form.get("field_key") ?? "").trim();

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Berkas wajib dipilih." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Berkas lebih dari 10 MB." }, { status: 400 });
  }
  if (!isAllowedUploadField(laporanTipe, fieldKey)) {
    return NextResponse.json({ error: "Field unggahan tidak dikenal." }, { status: 400 });
  }

  const original = Buffer.from(await file.arrayBuffer());
  const sniffed = detectMimeFromMagic(original);
  if (!sniffed) {
    return NextResponse.json({ error: "Jenis berkas tidak dikenali. Gunakan JPG, PNG, WebP, atau MP4." }, { status: 400 });
  }
  if (sniffed === "image/heic") {
    return NextResponse.json(
      {
        error:
          "Foto HEIC belum bisa diproses. Ubah format kamera ke JPG (\"Paling kompatibel\"), atau kirim tangkapan layar foto itu.",
      },
      { status: 400 },
    );
  }
  if (fieldKey === "foto" && !sniffed.startsWith("image/")) {
    return NextResponse.json({ error: "Foto harus berupa gambar (JPG, PNG, atau WebP)." }, { status: 400 });
  }
  if (fieldKey === "video" && !sniffed.startsWith("video/")) {
    return NextResponse.json({ error: "Video harus berupa berkas MP4 atau MOV." }, { status: 400 });
  }

  let uploadBuffer = original;
  let uploadMime = sniffed;
  if (isReencodableImageMime(sniffed) || fieldKey === "foto") {
    const stripped = await reencodeImageWithoutMeta(original, sniffed);
    if (!stripped) {
      return NextResponse.json({ error: "Gambar tidak bisa diproses. Coba foto lain." }, { status: 400 });
    }
    uploadBuffer = Buffer.from(stripped.buffer);
    uploadMime = stripped.mime;
  } else if (sniffed.startsWith("video/")) {
    const bersih = bersihkanMetadataVideo(original);
    if (!bersih.ok) {
      return NextResponse.json({ error: "Video tidak bisa diproses. Coba video lain." }, { status: 400 });
    }
    uploadBuffer = Buffer.from(bersih.buffer);
  }

  const ext = extensionForMime(uploadMime);
  const path = `${laporanTipe}/${fieldKey}/${randomUUID()}.${ext}`;

  const { error } = await supabase.storage.from("laporan-media").upload(path, uploadBuffer, {
    contentType: uploadMime,
    upsert: false,
  });

  if (error) {
    console.error("[laporan/upload] gagal menyimpan", error.message);
    return NextResponse.json({ error: "Berkas gagal disimpan. Coba lagi." }, { status: 502 });
  }

  return NextResponse.json({
    path,
    bucket: "laporan-media",
    size: uploadBuffer.length,
    mime: uploadMime,
  });
}
