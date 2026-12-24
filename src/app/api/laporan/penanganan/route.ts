import { NextRequest, NextResponse } from "next/server";
import { penangananSubmitSchema } from "@/lib/laporan/schemas";
import { pesanValidasi } from "@/lib/laporan/api-error";
import { LaporanConfigError, submitPenanganan } from "@/lib/laporan/service";
import { bacaJsonTerbatas, BATAS_BODY } from "@/lib/security/batas-body";
import { guardPublicPost } from "@/lib/security/public-post";
import { LokasiDiLuarAcehError } from "@/lib/laporan/crypto";
import { validasiJawaban } from "@/lib/laporan/validasi-jawaban";
import { getPenangananFields } from "@/lib/laporan/definitions";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const blocked = await guardPublicPost(req, "laporan-penanganan", 8);
  if (blocked) return blocked;

  const body = await bacaJsonTerbatas(req, BATAS_BODY.laporan);
  if (body.terlaluBesar) return body.terlaluBesar;
  const json = body.data;
  if (json === undefined) {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = penangananSubmitSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: pesanValidasi(parsed.error) }, { status: 400 });
  }

  const cekJawaban = validasiJawaban(getPenangananFields(), parsed.data.jawaban, "penanganan");
  if (!cekJawaban.ok) {
    return NextResponse.json({ error: cekJawaban.pesan }, { status: 400 });
  }
  parsed.data.jawaban = cekJawaban.jawaban;

  try {
    const result = await submitPenanganan(parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof LaporanConfigError) {
      console.error("[laporan] konfigurasi belum lengkap", err.message);
      return NextResponse.json(
        { error: "Layanan laporan sedang tidak tersedia. Coba lagi nanti, atau hubungi 112 bila darurat." },
        { status: 503 },
      );
    }
    if (err instanceof LokasiDiLuarAcehError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    // Galat Postgres mentah tidak dikirim ke warga (B10).
    console.error("[laporan] gagal menyimpan", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Laporan gagal disimpan. Coba lagi beberapa saat lagi, atau hubungi 112 bila darurat." },
      { status: 500 },
    );
  }
}
