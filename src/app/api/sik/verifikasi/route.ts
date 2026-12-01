import { NextRequest, NextResponse } from "next/server";
import { requireOpsApi } from "@/lib/auth/admin";
import { verifikasiSchema } from "@/lib/sik/schemas";
import { rejectCrossOrigin } from "@/lib/security/origin";
import { createServiceClient } from "@/lib/supabase/server";
import { toDisasterJenisLabel } from "@/lib/sik/jenis-bencana";
import { findKabupaten, mapLaporanSlugToJenis } from "@/lib/sik/juklak";
import { allocateKib, resolveTarikh } from "@/lib/sik/kejadian-write";
import { authorizeLaporanModerasi } from "@/lib/sik/laporan-scope";
import type { Json } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

function asRecord(value: Json | null): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

export async function POST(req: NextRequest) {
  const originErr = rejectCrossOrigin(req);
  if (originErr) return originErr;
  const auth = await requireOpsApi();
  if (!auth.ok) return auth.response;

  const json = await req.json().catch(() => null);
  const parsed = verifikasiSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "laporan_id required" }, { status: 400 });
  }

  const service = createServiceClient();
  const client = service ?? auth.supabase;

  const { data: laporan, error } = await client
    .from("laporan_kejadian")
    .select("*")
    .eq("id", parsed.data.laporan_id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!laporan) return NextResponse.json({ error: "not found" }, { status: 404 });
  const scope = authorizeLaporanModerasi(auth.profile, { kabupaten_kota: laporan.kabupaten_kota });
  if (!scope.ok) return NextResponse.json({ error: scope.error }, { status: scope.status });
  if (laporan.kejadian_id) {
    return NextResponse.json({ kejadian_id: laporan.kejadian_id, existing: true });
  }

  const jawaban = asRecord(laporan.jawaban_json);
  const deskripsi =
    typeof jawaban.deskripsi_kejadian === "string"
      ? jawaban.deskripsi_kejadian
      : laporan.addendum;
  const mapped = mapLaporanSlugToJenis(laporan.jenis_bencana);
  const jenisLabel = mapped?.jenis ?? toDisasterJenisLabel({ jenis: laporan.jenis_bencana });
  const kab = findKabupaten(laporan.kabupaten_kota);
  const waktu = laporan.submitted_at;
  const tarikh = resolveTarikh(waktu);
  let kib: string | null = null;
  let kibIndex: number | null = null;
  try {
    const allocated = await allocateKib(auth.supabase, {
      kodeKabupaten: kab?.kode ?? null,
      kodeJenis: mapped?.kode ?? null,
      tarikh,
    });
    if (allocated) {
      kib = allocated.kib;
      kibIndex = allocated.kib_index;
    }
  } catch {
    kib = null;
  }

  const { data: kejadian, error: insertErr } = await auth.supabase
    .from("kejadian_operasi")
    .insert({
      kode_jenis: mapped?.kode ?? null,
      jenis_bencana: jenisLabel,
      nama_kejadian: mapped?.nama
        ? `${mapped.nama} ${laporan.desa ?? laporan.kabupaten_kota}`
        : `${jenisLabel} ${laporan.desa ?? laporan.kabupaten_kota}`,
      slug_nama: mapped?.slugNama ?? null,
      waktu_kejadian: waktu,
      tarikh,
      kib,
      kib_index: kibIndex,
      kode_provinsi: "11",
      fase_data: "dinamis",
      deskripsi: deskripsi ?? null,
      kronologi: deskripsi ?? null,
      kabupaten: kab?.nama ?? laporan.kabupaten_kota,
      kode_kabupaten: kab?.kode ?? null,
      kecamatan: laporan.kecamatan,
      desa_ringkas: laporan.desa,
      latitude: laporan.latitude,
      longitude: laporan.longitude,
      sumber_informasi: "Laporan masyarakat",
      laporan_id: laporan.id,
      status: "aktif",
      // Kejadian baru dari laporan belum punya dampak atau status darurat, jadi
      // belum memenuhi ambang bencana. Default kolom (true) tidak boleh dipakai.
      is_bencana: false,
      created_by: auth.profile.userId,
    })
    .select("id")
    .single();

  if (insertErr || !kejadian) {
    return NextResponse.json({ error: insertErr?.message ?? "insert failed" }, { status: 500 });
  }

  const { data: linked, error: linkError } = await client
    .from("laporan_kejadian")
    .update({
      kejadian_id: kejadian.id,
      status: "approved",
      tampil_di_peta: true,
      disetujui_at: new Date().toISOString(),
      moderator_id: auth.profile.userId,
    })
    .eq("id", laporan.id)
    .is("kejadian_id", null)
    .select("id");
  if (linkError || !linked || linked.length === 0) {
    // Verifikasi lain menautkan laporan ini lebih dulu: buang kejadian ganda.
    const { error: cleanupError } = await auth.supabase
      .from("kejadian_operasi")
      .delete()
      .eq("id", kejadian.id);
    if (cleanupError) console.error("[sik/verifikasi] gagal menghapus kejadian ganda", cleanupError.message);
    if (linkError) return NextResponse.json({ error: linkError.message }, { status: 500 });
    const { data: current } = await client
      .from("laporan_kejadian")
      .select("kejadian_id")
      .eq("id", laporan.id)
      .maybeSingle();
    return NextResponse.json({ kejadian_id: current?.kejadian_id ?? null, existing: true });
  }

  if (laporan.desa || laporan.kecamatan) {
    await auth.supabase.from("kejadian_lokasi").insert({
      kejadian_id: kejadian.id,
      desa: laporan.desa,
      kecamatan: laporan.kecamatan,
      kabupaten: laporan.kabupaten_kota,
      latitude: laporan.latitude,
      longitude: laporan.longitude,
      deskripsi: deskripsi ?? null,
    });
  }

  return NextResponse.json({ kejadian_id: kejadian.id, existing: false }, { status: 201 });
}
