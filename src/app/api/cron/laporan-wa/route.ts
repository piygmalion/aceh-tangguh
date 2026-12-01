import { NextResponse } from "next/server";
import { decryptPii } from "@/lib/laporan/crypto";
import {
  buildWhatsAppMessage,
  sendWhatsAppGateway,
  type WaQueueRow,
} from "@/lib/laporan/whatsapp";
import { bearerMatches } from "@/lib/security/bearer";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BATCH = 25;
/**
 * Klaim baris sebelum kirim, supaya dua pemanggilan cron yang tumpang tindih tidak
 * mengirim pesan yang sama dua kali. Tabel hanya mengenal status pending/sent/failed/
 * skipped, jadi klaim memakai sent_at sebagai sewa: baris pending dengan sent_at terisi
 * sedang dikirim. Sewa yang lebih tua dari batas ini dianggap macet dan boleh diambil lagi.
 */
const SEWA_KLAIM_MS = 10 * 60 * 1000;

function filterBelumDiklaim(nowMs: number): string {
  const batas = new Date(nowMs - SEWA_KLAIM_MS).toISOString();
  return `sent_at.is.null,sent_at.lt.${batas}`;
}

export async function POST(request: Request) {
  const secret = process.env.LAPORAN_CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "LAPORAN_CRON_SECRET not configured" }, { status: 503 });
  }
  if (!bearerMatches(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase service role missing" }, { status: 503 });
  }

  const { data, error } = await supabase
    .from("notifikasi_wa")
    .select("id, laporan_tipe, laporan_id, nomor_tujuan_enc, template_kode, payload_json, status, created_at, sent_at")
    .eq("status", "pending")
    .or(filterBelumDiklaim(Date.now()))
    .order("created_at", { ascending: true })
    .limit(BATCH);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 502 });
  }

  const rows = (data ?? []) as WaQueueRow[];
  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  let skippedClaimed = 0;

  for (const row of rows) {
    const { data: klaim, error: klaimError } = await supabase
      .from("notifikasi_wa")
      .update({ sent_at: new Date().toISOString() })
      .eq("id", row.id)
      .eq("status", "pending")
      .or(filterBelumDiklaim(Date.now()))
      .select("id");
    if (klaimError) {
      failed += 1;
      errors.push(`${row.id}: klaim gagal: ${klaimError.message}`);
      continue;
    }
    if (!klaim?.length) {
      skippedClaimed += 1;
      continue;
    }

    try {
      let phone: string | null = null;
      try {
        phone = decryptPii(row.nomor_tujuan_enc);
      } catch {
        if (process.env.NODE_ENV !== "production") {
          await supabase
            .from("notifikasi_wa")
            .update({ status: "skipped" })
            .eq("id", row.id);
          continue;
        }
        throw new Error("Gagal dekripsi nomor tujuan");
      }

      const payload =
        typeof row.payload_json === "object" && row.payload_json !== null
          ? (row.payload_json as Record<string, unknown>)
          : {};
      const message = buildWhatsAppMessage(row.template_kode, payload);
      await sendWhatsAppGateway(phone!, message);

      sent += 1;
      const tandai = () =>
        supabase
          .from("notifikasi_wa")
          .update({ status: "sent", sent_at: new Date().toISOString() })
          .eq("id", row.id);
      const { error: tandaiError } = await tandai();
      if (tandaiError) {
        const ulang = await tandai();
        if (ulang.error) {
          console.error("[laporan-wa] pesan terkirim tetapi status gagal ditandai", row.id, ulang.error.message);
          errors.push(`${row.id}: terkirim, status gagal ditandai: ${ulang.error.message}`);
        }
      }
    } catch (err) {
      failed += 1;
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${row.id}: ${msg}`);
      await supabase.from("notifikasi_wa").update({ status: "failed" }).eq("id", row.id);
    }
  }

  const body = {
    processed: rows.length,
    sent,
    failed,
    skipped_claimed: skippedClaimed,
    errors: errors.slice(0, 10),
  };
  // Bila semua gagal, kembalikan galat supaya penjadwal/monitor melihatnya.
  if (failed > 0 && sent === 0) {
    return NextResponse.json(body, { status: 502 });
  }
  return NextResponse.json(body);
}
