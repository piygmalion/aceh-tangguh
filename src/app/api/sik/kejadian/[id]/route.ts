import { NextRequest, NextResponse } from "next/server";
import { requireOpsApi } from "@/lib/auth/admin";
import { authorizeKejadianDelete, matchesKabScope } from "@/lib/sik/roles";
import { kejadianWizardSchema } from "@/lib/sik/schemas";
import { rejectCrossOrigin } from "@/lib/security/origin";
import { allocateKib, recomputeIsBencana, resolveTarikh } from "@/lib/sik/kejadian-write";
import { kibPerluAlokasiUlang, resolveKejadianKabWrite } from "@/lib/sik/kejadian-scope";
import type { KejadianDampakRow, KejadianLokasiRow, KejadianOperasiRow } from "@/lib/sik/db-tables";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireOpsApi();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("kejadian_operasi")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "not found" }, { status: 404 });
  const item = data as KejadianOperasiRow;
  if (!matchesKabScope(auth.profile, item)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const [{ data: lokasi }, { data: dampak }] = await Promise.all([
    auth.supabase.from("kejadian_lokasi").select("*").eq("kejadian_id", params.id),
    auth.supabase
      .from("kejadian_dampak")
      .select("*")
      .eq("kejadian_id", params.id)
      .order("tanggal", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  return NextResponse.json({
    item,
    lokasi: (lokasi ?? []) as KejadianLokasiRow[],
    dampak: (dampak ?? []) as KejadianDampakRow[],
  });
}

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const originErr = rejectCrossOrigin(req);
  if (originErr) return originErr;
  const auth = await requireOpsApi();
  if (!auth.ok) return auth.response;

  const json = await req.json().catch(() => null);
  const parsed = kejadianWizardSchema.partial().safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { lokasi, fase_data: _fase, is_bencana: _flag, ...header } = parsed.data;
  const { data: existing } = await auth.supabase
    .from("kejadian_operasi")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();
  if (!existing) return NextResponse.json({ error: "not found" }, { status: 404 });
  const current = existing as KejadianOperasiRow;
  if (!matchesKabScope(auth.profile, current)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (current.fase_data === "statis") {
    return NextResponse.json({ error: "Data statis terkunci. Buka kunci lewat walidata." }, { status: 409 });
  }

  // Tautan laporan hanya dibuat saat POST atau verifikasi, yang memeriksa kab
  // laporan dan menautkan dua arah. PATCH tidak boleh menggantinya (P1-06).
  if (
    header.laporan_id !== undefined &&
    (header.laporan_id ?? null) !== (current.laporan_id ?? null)
  ) {
    return NextResponse.json({ error: "laporan_id tidak bisa diubah" }, { status: 400 });
  }
  const { laporan_id: _laporan, ...headerTanpaLaporan } = header;
  const update: Record<string, unknown> = { ...headerTanpaLaporan };
  if ("kode_kabupaten" in header || "kabupaten" in header) {
    const kabDecision = resolveKejadianKabWrite(auth.profile, header);
    if (!kabDecision.ok) {
      return NextResponse.json({ error: kabDecision.error }, { status: kabDecision.status });
    }
    if (kabDecision.kab) {
      update.kode_kabupaten = kabDecision.kab.kode;
      update.kabupaten = kabDecision.kab.nama;
    }
  }

  if (header.waktu_kejadian !== undefined || header.tarikh !== undefined) {
    try {
      update.tarikh = resolveTarikh(header.waktu_kejadian ?? current.waktu_kejadian, header.tarikh);
    } catch {
      return NextResponse.json({ error: "waktu_kejadian tidak valid" }, { status: 400 });
    }
  }

  const nextKib = {
    kode_kabupaten: update.kode_kabupaten as string | null | undefined,
    kode_jenis: update.kode_jenis as number | null | undefined,
    tarikh: update.tarikh as string | undefined,
  };
  const currentKib = {
    ...current,
    tarikh: current.tarikh ?? safeTarikh(current.waktu_kejadian),
  };
  if (kibPerluAlokasiUlang(currentKib, nextKib)) {
    let allocated: { kib: string; kib_index: number } | null = null;
    const tarikhKib = nextKib.tarikh ?? currentKib.tarikh;
    try {
      if (!tarikhKib) throw new Error("tarikh tidak tersedia");
      allocated = await allocateKib(auth.supabase, {
        kodeKabupaten: nextKib.kode_kabupaten ?? current.kode_kabupaten,
        kodeJenis: nextKib.kode_jenis === undefined ? current.kode_jenis : nextKib.kode_jenis,
        tarikh: tarikhKib,
        excludeId: params.id,
      });
    } catch {
      allocated = null;
    }
    update.kib = allocated?.kib ?? null;
    update.kib_index = allocated?.kib_index ?? null;
  }

  const { data, error } = await auth.supabase
    .from("kejadian_operasi")
    .update({ ...update, updated_at: new Date().toISOString() })
    .eq("id", params.id)
    .select("*")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "not found" }, { status: 404 });

  if (lokasi) {
    await auth.supabase.from("kejadian_lokasi").delete().eq("kejadian_id", params.id);
    if (lokasi.length > 0) {
      await auth.supabase.from("kejadian_lokasi").insert(
        lokasi.map((loc) => ({ kejadian_id: params.id, ...loc }))
      );
    }
  }

  let item = data as KejadianOperasiRow;
  if ("status_darurat" in header || "permintaan_bantuan_nasional" in header) {
    // Status darurat dan permintaan bantuan nasional ikut menentukan ambang
    // bencana, jadi is_bencana harus dihitung ulang saat keduanya berubah.
    const isBencana = await recomputeIsBencana(auth.supabase, params.id);
    if (isBencana !== null) item = { ...item, is_bencana: isBencana };
  }

  return NextResponse.json({ item });
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const originErr = rejectCrossOrigin(req);
  if (originErr) return originErr;
  const auth = await requireOpsApi();
  if (!auth.ok) return auth.response;

  const { data: current, error: loadError } = await auth.supabase
    .from("kejadian_operasi")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();
  if (loadError) return NextResponse.json({ error: loadError.message }, { status: 500 });
  if (!current) return NextResponse.json({ error: "not found" }, { status: 404 });

  const decision = authorizeKejadianDelete(auth.profile, current as KejadianOperasiRow);
  if (!decision.ok) {
    return NextResponse.json({ error: decision.error }, { status: decision.status });
  }

  const { data: terhapus, error } = await auth.supabase
    .from("kejadian_operasi")
    .delete()
    .eq("id", params.id)
    .select("id");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!terhapus || terhapus.length === 0) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  return NextResponse.json({ ok: true });
}

function safeTarikh(waktu: string): string | null {
  try {
    return resolveTarikh(waktu);
  } catch {
    return null;
  }
}
