import { NextRequest, NextResponse } from "next/server";
import { requireOpsApi } from "@/lib/auth/admin";
import { canLockStatis, matchesKabScope } from "@/lib/sik/roles";
import { faseDataSchema } from "@/lib/sik/schemas";
import { rejectCrossOrigin } from "@/lib/security/origin";
import { buildRekapStatis } from "@/lib/sik/kejadian-write";
import { evaluateKunciStatis } from "@/lib/sik/kunci-statis";
import type { KejadianOperasiRow } from "@/lib/sik/db-tables";
import type { Json } from "@/lib/supabase/json";
import type { AuthSupabaseClient } from "@/lib/supabase/ssr";

export const dynamic = "force-dynamic";

type SdbValidasiInsert = {
  kejadian_id: string;
  status: "diterima" | "dikembalikan";
  catatan?: string | null;
  created_by: string | null;
};

function insertSdbValidasi(supabase: AuthSupabaseClient, row: SdbValidasiInsert) {
  return (
    supabase as unknown as {
      from(table: "sdb_validasi"): {
        insert(values: SdbValidasiInsert): Promise<{ error: { message: string } | null }>;
      };
    }
  )
    .from("sdb_validasi")
    .insert(row);
}

function catatanDariBody(json: unknown): string {
  if (!json || typeof json !== "object" || !("catatan" in json)) return "";
  const value = (json as { catatan: unknown }).catatan;
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const originErr = rejectCrossOrigin(req);
  if (originErr) return originErr;
  const auth = await requireOpsApi();
  if (!auth.ok) return auth.response;

  const json = await req.json().catch(() => null);
  const parsed = faseDataSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "fase_data required" }, { status: 400 });
  }

  const { data } = await auth.supabase
    .from("kejadian_operasi")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();
  if (!data) return NextResponse.json({ error: "not found" }, { status: 404 });
  const item = data as KejadianOperasiRow;
  if (!matchesKabScope(auth.profile, item)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const next = parsed.data.fase_data;
  if (item.fase_data === "statis" && next === "statis") {
    // Mengunci ulang dulu membangun ulang rekap dan menambah baris "diterima" kedua.
    return NextResponse.json({ error: "Kejadian sudah terkunci statis" }, { status: 409 });
  }
  if (next === "statis" && !canLockStatis(auth.profile)) {
    return NextResponse.json({ error: "Hanya walidata provinsi yang mengunci data statis" }, { status: 403 });
  }
  if (item.fase_data === "statis" && next !== "statis" && !canLockStatis(auth.profile)) {
    return NextResponse.json({ error: "Hanya walidata yang membuka kunci" }, { status: 403 });
  }

  if (next === "statis") {
    const { data: dampakRows, error: dampakError } = await auth.supabase
      .from("kejadian_dampak")
      .select("id")
      .eq("kejadian_id", params.id);
    if (dampakError) {
      return NextResponse.json({ error: dampakError.message }, { status: 500 });
    }
    const checked = evaluateKunciStatis(item, dampakRows ?? []);
    if (!checked.ok) {
      return NextResponse.json(
        { error: "checklist kunci statis gagal", errors: checked.errors },
        { status: 400 }
      );
    }
  }

  const patch: Partial<KejadianOperasiRow> = {
    fase_data: next,
    updated_at: new Date().toISOString(),
  };
  if (next === "statis") {
    const rekap = await buildRekapStatis(auth.supabase, params.id);
    patch.rekap_statis = (rekap ?? {}) as Json;
  } else if (item.fase_data === "statis") {
    patch.rekap_statis = null;
  }

  const { data: updated, error } = await auth.supabase
    .from("kejadian_operasi")
    .update(patch)
    .eq("id", params.id)
    // Hanya bila fase belum diubah orang lain sejak dibaca, supaya audit tidak ganda.
    .eq("fase_data", item.fase_data)
    .select("*")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  // RLS bisa menyaring UPDATE menjadi 0 baris tanpa error; jangan laporkan sukses.
  if (!updated) {
    const { data: kini } = await auth.supabase
      .from("kejadian_operasi")
      .select("fase_data")
      .eq("id", params.id)
      .maybeSingle();
    if (kini && kini.fase_data !== item.fase_data) {
      return NextResponse.json({ error: "Fase kejadian baru saja diubah. Muat ulang." }, { status: 409 });
    }
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (next === "statis") {
    const { error: validasiError } = await insertSdbValidasi(auth.supabase, {
      kejadian_id: params.id,
      status: "diterima",
      created_by: auth.profile.userId,
    });
    if (validasiError) {
      return NextResponse.json(
        { error: `fase sudah statis tetapi sdb_validasi gagal: ${validasiError.message}` },
        { status: 500 }
      );
    }
  } else if (item.fase_data === "statis") {
    // Setiap buka kunci dicatat, termasuk statis→dinamis dari tombol "Buka kunci".
    const { error: validasiError } = await insertSdbValidasi(auth.supabase, {
      kejadian_id: params.id,
      status: "dikembalikan",
      catatan: catatanDariBody(json) || "dibuka dari statis",
      created_by: auth.profile.userId,
    });
    if (validasiError) {
      return NextResponse.json(
        { error: `fase sudah dibuka tetapi sdb_validasi gagal: ${validasiError.message}` },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ item: updated });
}
