import { NextRequest, NextResponse } from "next/server";
import { requireStaffApi } from "@/lib/auth/admin";
import { kabKatalog } from "@/lib/sik/kab-scope";
import { canAccessModule, isDesaRole, isKabScoped, scopeDesa, scopeKabupaten } from "@/lib/sik/roles";
import { authorizePkdAksi, authorizePkdEnsureTugas, type PkdAksi, type PkdTugasRef } from "@/lib/sik/pkd-access";
import { hitungIndeksKetangguhan, hitungYaPerIndikator } from "@/lib/sik/pkd";
import { rejectCrossOrigin } from "@/lib/security/origin";
import { createServerClient, createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UNIQUE_VIOLATION = "23505";

export async function GET(req: NextRequest) {
  const year = Number(req.nextUrl.searchParams.get("tahun") ?? new Date().getFullYear());
  const auth = await requireStaffApi();
  if (!auth.ok) return auth.response;
  if (!canAccessModule(auth.profile, "destana", auth.roleModules)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data: tahunRow } = await auth.supabase
    .from("pkd_tahun")
    .select("*")
    .eq("tahun", year)
    .maybeSingle();

  if (!tahunRow) {
    // Tahun belum dibuka: jangan jatuh ke tugas semua tahun (C4/P2-06).
    const { data: pertanyaan } = await auth.supabase
      .from("pkd_pertanyaan")
      .select("*")
      .order("indikator_nomor")
      .order("nomor");
    return NextResponse.json({ tahun: null, tugas: [], pertanyaan: pertanyaan ?? [], jawaban: [] });
  }

  let tugasQuery = auth.supabase
    .from("pkd_tugas")
    .select("*")
    .eq("tahun_id", tahunRow.id)
    .order("nama_desa");
  const desaKode = scopeDesa(auth.profile);
  if (desaKode) tugasQuery = tugasQuery.eq("kode_desa_kelurahan", desaKode);
  if (isKabScoped(auth.profile)) {
    // Profil kab lama bisa berisi nama saja; pkd_tugas menyimpan kode katalog.
    const kab = kabKatalog(scopeKabupaten(auth.profile));
    if (!kab) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    tugasQuery = tugasQuery.eq("kode_kabupaten", kab.kode);
  }

  const [{ data: tugas }, { data: pertanyaan }] = await Promise.all([
    tugasQuery,
    auth.supabase.from("pkd_pertanyaan").select("*").order("indikator_nomor").order("nomor"),
  ]);
  const tugasIds = (tugas ?? []).map((row) => String(row.id)).filter(Boolean);
  const { data: jawaban } =
    tugasIds.length > 0
      ? await auth.supabase.from("pkd_jawaban").select("*").in("tugas_id", tugasIds)
      : { data: [] };

  return NextResponse.json({
    tahun: tahunRow,
    tugas: tugas ?? [],
    pertanyaan: pertanyaan ?? [],
    jawaban: jawaban ?? [],
  });
}

export async function POST(req: NextRequest) {
  const originErr = rejectCrossOrigin(req);
  if (originErr) return originErr;
  const auth = await requireStaffApi();
  if (!auth.ok) return auth.response;
  if (!canAccessModule(auth.profile, "destana", auth.roleModules)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const json = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!json) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const action = String(json.action ?? "");

  if (action === "ensure-tugas") {
    const publicClient = createServerClient();
    const kodeDiminta = isDesaRole(auth.profile)
      ? scopeDesa(auth.profile)
      : String(json.kode_desa_kelurahan ?? "").trim();
    const desa =
      publicClient && kodeDiminta
        ? (
            await publicClient
              .from("profil_desa")
              .select("nama, kabupaten, kode_kabupaten")
              .eq("kode_desa_kelurahan", kodeDiminta)
              .maybeSingle()
          ).data
        : null;
    const decided = authorizePkdEnsureTugas(auth.profile, kodeDiminta, desa);
    if (!decided.ok) return NextResponse.json({ error: decided.error }, { status: decided.status });
    const kode = decided.kode;
    const year = Number(json.tahun ?? new Date().getFullYear());
    let { data: tahunRow } = await auth.supabase
      .from("pkd_tahun")
      .select("*")
      .eq("tahun", year)
      .maybeSingle();
    if (!tahunRow) {
      const inserted = await auth.supabase
        .from("pkd_tahun")
        .insert({ tahun: year, aktif: true, metode: "by_system" })
        .select("*")
        .single();
      tahunRow = inserted.data;
      if (!tahunRow && inserted.error?.code === UNIQUE_VIOLATION) {
        // Permintaan lain membuat tahun yang sama lebih dulu.
        tahunRow = (await auth.supabase.from("pkd_tahun").select("*").eq("tahun", year).maybeSingle()).data;
      }
    }
    if (!tahunRow) return NextResponse.json({ error: "tahun missing" }, { status: 500 });

    const existing = await auth.supabase
      .from("pkd_tugas")
      .select("*")
      .eq("tahun_id", tahunRow.id)
      .eq("kode_desa_kelurahan", kode)
      .maybeSingle();
    if (existing.data) return NextResponse.json({ item: existing.data });

    const { data, error } = await auth.supabase
      .from("pkd_tugas")
      .insert({
        tahun_id: tahunRow.id,
        kode_desa_kelurahan: kode,
        nama_desa: desa?.nama ?? auth.profile.desa,
        kabupaten: desa?.kabupaten ?? auth.profile.kabupaten,
        kode_kabupaten: desa?.kode_kabupaten ?? auth.profile.kodeKabupaten,
        status: "draft",
      })
      .select("*")
      .single();
    if (error?.code === UNIQUE_VIOLATION) {
      // Dua klik atau dua tab bersamaan: kembalikan tugas yang sudah dibuat (P2-09).
      const again = await auth.supabase
        .from("pkd_tugas")
        .select("*")
        .eq("tahun_id", tahunRow.id)
        .eq("kode_desa_kelurahan", kode)
        .maybeSingle();
      if (again.data) return NextResponse.json({ item: again.data });
    }
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ item: data }, { status: 201 });
  }

  const gate = async (aksi: PkdAksi, tugasId: string) => {
    if (!tugasId) {
      return { response: NextResponse.json({ error: "tugas_id required" }, { status: 400 }) };
    }
    const { data: tugas, error } = await auth.supabase
      .from("pkd_tugas")
      .select("id, kode_desa_kelurahan, kode_kabupaten, kabupaten, status")
      .eq("id", tugasId)
      .maybeSingle();
    if (error) return { response: NextResponse.json({ error: error.message }, { status: 500 }) };
    if (!tugas) return { response: NextResponse.json({ error: "not found" }, { status: 404 }) };
    const decision = authorizePkdAksi(auth.profile, aksi, tugas as PkdTugasRef);
    if (!decision.ok) {
      return { response: NextResponse.json({ error: decision.error }, { status: decision.status }) };
    }
    // Status yang dibaca dipakai sebagai kunci optimistik pada UPDATE berikutnya.
    return { response: null, status: String(tugas.status) };
  };
  const statusBerubah = NextResponse.json(
    { error: "status tugas tidak mengizinkan aksi ini" },
    { status: 409 },
  );

  if (action === "jawab") {
    const tugasId = String(json.tugas_id ?? "");
    const pertanyaanId = String(json.pertanyaan_id ?? "");
    const ya = Boolean(json.ya);
    const bukti = typeof json.bukti_url === "string" ? json.bukti_url : null;
    if (!tugasId || !pertanyaanId) {
      return NextResponse.json({ error: "tugas/pertanyaan required" }, { status: 400 });
    }
    const gated = await gate("jawab", tugasId);
    if (gated.response) return gated.response;
    const { data, error } = await auth.supabase
      .from("pkd_jawaban")
      .upsert(
        { tugas_id: tugasId, pertanyaan_id: pertanyaanId, ya, bukti_url: bukti, evaluasi: "pending" },
        { onConflict: "tugas_id,pertanyaan_id" }
      )
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ item: data });
  }

  if (action === "submit") {
    const tugasId = String(json.tugas_id ?? "");
    const gated = await gate("submit", tugasId);
    if (gated.response) return gated.response;
    const { data, error } = await auth.supabase
      .from("pkd_tugas")
      .update({ status: "submitted", submitted_at: new Date().toISOString() })
      .eq("id", tugasId)
      .eq("status", gated.status)
      .select("id");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data || data.length === 0) return statusBerubah;
    return NextResponse.json({ ok: true });
  }

  if (action === "kunci" || action === "buka") {
    const tugasId = String(json.tugas_id ?? "");
    const gated = await gate(action, tugasId);
    if (gated.response) return gated.response;
    const status = action === "kunci" ? "locked" : "returned";
    const { data, error } = await auth.supabase
      .from("pkd_tugas")
      .update({ status })
      .eq("id", tugasId)
      .eq("status", gated.status)
      .select("id");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data || data.length === 0) return statusBerubah;
    return NextResponse.json({ ok: true });
  }

  if (action === "evaluasi") {
    const id = String(json.jawaban_id ?? "");
    if (!id) return NextResponse.json({ error: "jawaban_id required" }, { status: 400 });
    const { data: jawabanRow, error: jawabanError } = await auth.supabase
      .from("pkd_jawaban")
      .select("tugas_id")
      .eq("id", id)
      .maybeSingle();
    if (jawabanError) return NextResponse.json({ error: jawabanError.message }, { status: 500 });
    if (!jawabanRow) return NextResponse.json({ error: "not found" }, { status: 404 });
    const gated = await gate("evaluasi", String(jawabanRow.tugas_id ?? ""));
    if (gated.response) return gated.response;
    const evaluasi = json.evaluasi === "tolak" ? "tolak" : "terima";
    const rekomendasi = typeof json.rekomendasi === "string" ? json.rekomendasi : null;
    const { error } = await auth.supabase
      .from("pkd_jawaban")
      .update({ evaluasi, rekomendasi })
      .eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "final") {
    const tugasId = String(json.tugas_id ?? "");
    const gated = await gate("final", tugasId);
    if (gated.response) return gated.response;
    const [{ data: jawaban }, { data: pertanyaan }] = await Promise.all([
      auth.supabase.from("pkd_jawaban").select("ya, pertanyaan_id, evaluasi").eq("tugas_id", tugasId),
      auth.supabase.from("pkd_pertanyaan").select("id, indikator_nomor"),
    ]);
    const scored = hitungIndeksKetangguhan(
      hitungYaPerIndikator(
        (jawaban ?? []) as Array<{ ya: boolean | null; pertanyaan_id: string | null; evaluasi?: string | null }>,
        (pertanyaan ?? []) as Array<{ id: string | null; indikator_nomor: number | string | null }>,
      ),
    );
    const { data: tugas, error } = await auth.supabase
      .from("pkd_tugas")
      .update({
        status: "final",
        indeks: scored.indeks,
        level: scored.level,
        finalized_at: new Date().toISOString(),
      })
      .eq("id", tugasId)
      .eq("status", gated.status)
      .select("*")
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!tugas) return statusBerubah;
    const kodeDesa =
      typeof tugas.kode_desa_kelurahan === "string" ? tugas.kode_desa_kelurahan : null;
    if (kodeDesa) {
      // RLS profil_desa hanya mengizinkan UPDATE oleh super_admin, jadi finalisasi oleh
      // provinsi/penilai dulu diam-diam tidak menulis apa pun. Aksi sudah diotorisasi di atas.
      const writer = createServiceClient() ?? auth.supabase;
      // Tahun Destana = tahun penilaian tugas, bukan tahun saat finalisasi.
      // Hasil tahun lama tidak boleh menimpa hasil tahun yang lebih baru (B12).
      const { data: tahunTugas } = await auth.supabase
        .from("pkd_tahun")
        .select("tahun")
        .eq("id", String(tugas.tahun_id))
        .maybeSingle();
      const tahunPenilaian = Number(tahunTugas?.tahun) || new Date().getFullYear();
      const { error: profilError } = await writer
        .from("profil_desa")
        .update({
          destana_level: scored.level,
          destana_indeks: scored.indeks,
          destana_tahun: tahunPenilaian,
        })
        .eq("kode_desa_kelurahan", kodeDesa)
        .or(`destana_tahun.is.null,destana_tahun.lte.${tahunPenilaian}`);
      if (profilError) console.error("[sik/pkd] gagal memperbarui profil_desa", profilError.message);
    }
    return NextResponse.json({ item: tugas, scored });
  }

  return NextResponse.json({ error: "unknown action" }, { status: 400 });
}
