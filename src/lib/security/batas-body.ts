import { NextResponse } from "next/server";

const KB = 1024;

/** Batas ukuran body rute publik, dalam byte. Isian sah jauh di bawah angka ini. */
export const BATAS_BODY = {
  /** Laporan warga: deskripsi maksimal 5.000 karakter ditambah jawaban formulir. */
  laporan: 128 * KB,
  /** Pertanyaan panduan, permintaan pelatihan, dan metadata unggahan. */
  kecil: 16 * KB,
  /** Berkas 10 MB ditambah pembungkus multipart. */
  unggah: 11 * KB * KB,
} as const;

/**
 * Membaca body sampai `maksimal` byte. Mengembalikan null bila lebih besar.
 * Content-Length hanya dipakai untuk menolak lebih awal; klien bisa tidak
 * mengirimnya atau berbohong, jadi byte yang masuk tetap dihitung.
 */
async function bacaBytes(req: Request, maksimal: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(req.headers.get("content-length")) > maksimal) return null;
  if (!req.body) return new Uint8Array();

  const reader = req.body.getReader();
  const potongan: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maksimal) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    potongan.push(value);
  }

  const hasil = new Uint8Array(total);
  let posisi = 0;
  for (const p of potongan) {
    hasil.set(p, posisi);
    posisi += p.byteLength;
  }
  return hasil;
}

type HasilBody<T> = { data: T; terlaluBesar?: undefined } | { terlaluBesar: NextResponse };

function tolakTerlaluBesar(): { terlaluBesar: NextResponse } {
  return { terlaluBesar: NextResponse.json({ error: "Kiriman terlalu besar." }, { status: 413 }) };
}

/** JSON dari body; `undefined` bila body kosong, terputus, atau bukan JSON. */
export async function bacaJsonTerbatas(req: Request, maksimal: number): Promise<HasilBody<unknown>> {
  try {
    const bytes = await bacaBytes(req, maksimal);
    if (!bytes) return tolakTerlaluBesar();
    return { data: JSON.parse(new TextDecoder().decode(bytes)) };
  } catch {
    return { data: undefined };
  }
}

/** FormData dari body; `null` bila body bukan formulir yang sah. */
export async function bacaFormTerbatas(req: Request, maksimal: number): Promise<HasilBody<FormData | null>> {
  try {
    const bytes = await bacaBytes(req, maksimal);
    if (!bytes) return tolakTerlaluBesar();
    const headers = { "content-type": req.headers.get("content-type") ?? "" };
    return { data: await new Response(bytes, { headers }).formData() };
  } catch {
    return { data: null };
  }
}
