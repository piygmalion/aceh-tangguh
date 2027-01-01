import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceClient } from "@/lib/supabase/server";
import { loadPublishedFaqCms } from "@/lib/panduan/faq-cms";
import { loadKejadianOperasiPublik } from "@/lib/sik/public";
import { tarikhFromWaktu } from "@/lib/sik/juklak";
import { permintaanPelatihanSchema } from "@/lib/sik/schemas";
import { bacaJsonTerbatas, BATAS_BODY } from "@/lib/security/batas-body";
import { guardPublicPost } from "@/lib/security/public-post";
import { rateLimitAsync } from "@/lib/security/rate-limit";

/** Batas total permintaan pelatihan publik per hari (semua IP), penahan bila IP dirotasi. */
const PELATIHAN_BATAS_HARIAN = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const kind = req.nextUrl.searchParams.get("kind") ?? "stats";
  const client = createServerClient();

  if (kind === "nomor-penting") {
    if (!client) return NextResponse.json({ items: [] });
    const { data, error } = await client.from("nomor_penting").select("*").order("urutan");
    // Galat basis data tidak boleh tampil sebagai "belum ada nomor".
    if (error) return NextResponse.json({ error: "nomor_penting_gagal" }, { status: 502 });
    return NextResponse.json({ items: data ?? [] });
  }

  if (kind === "pelatihan") {
    if (!client) return NextResponse.json({ items: [] });
    const { data } = await client
      .from("pelatihan")
      .select("*")
      .order("tanggal", { ascending: false });
    return NextResponse.json({ items: data ?? [] });
  }

  if (kind === "mitra") {
    if (!client) return NextResponse.json({ items: [] });
    const { data } = await client.from("mitra_halaman").select("*");
    return NextResponse.json({ items: data ?? [] });
  }

  if (kind === "destana") {
    if (!client) return NextResponse.json({ items: [], counts: {} });
    const kab = req.nextUrl.searchParams.get("kabupaten")?.trim() ?? "";
    let q = client
      .from("profil_desa")
      .select("id, nama, kabupaten, kecamatan, kode_desa_kelurahan, destana_level, destana_indeks, destana_tahun")
      .order("nama")
      .limit(2000);
    if (kab) q = q.eq("kabupaten", kab);
    // Hitungan dari count di database, bukan dari satu halaman daftar: daftar
    // dibatasi 1.000-2.000 baris padahal Aceh punya ~6.500 desa (B-P2-05).
    const hitung = (level: string | null) => {
      let c = client.from("profil_desa").select("id", { count: "exact", head: true });
      if (kab) c = c.eq("kabupaten", kab);
      if (level) c = c.eq("destana_level", level);
      return c;
    };
    const [{ data }, total, pratama, madya, utama] = await Promise.all([
      q,
      hitung(null),
      hitung("pratama"),
      hitung("madya"),
      hitung("utama"),
    ]);
    const items = data ?? [];
    let counts: Record<string, number>;
    if ([total, pratama, madya, utama].every((r) => !r.error && typeof r.count === "number")) {
      const p = pratama.count ?? 0;
      const m = madya.count ?? 0;
      const u = utama.count ?? 0;
      counts = { belum: Math.max(0, (total.count ?? 0) - p - m - u), pratama: p, madya: m, utama: u };
    } else {
      counts = { belum: 0, pratama: 0, madya: 0, utama: 0 };
      for (const row of items) {
        const level = (row.destana_level as string | null) ?? "belum";
        counts[level] = (counts[level] ?? 0) + 1;
      }
    }
    return NextResponse.json({ items, counts });
  }

  if (kind === "disabilitas") {
    if (!client) return NextResponse.json({ items: [] });
    const { data } = await client.from("disabilitas_agregat").select("*");
    return NextResponse.json({ items: data ?? [] });
  }

  if (kind === "panduan-faq") {
    return NextResponse.json({ items: await loadPublishedFaqCms() });
  }

  const ops = await loadKejadianOperasiPublik();
  const tahun = req.nextUrl.searchParams.get("tahun");
  const kabupaten = req.nextUrl.searchParams.get("kabupaten")?.trim() ?? "";
  const jenis = req.nextUrl.searchParams.get("jenis")?.trim() ?? "";
  if (tahun && !/^\d{4}$/.test(tahun.trim())) {
    return NextResponse.json({ error: "tahun tidak valid" }, { status: 400 });
  }
  const year = tahun ? tahun.trim() : tarikhFromWaktu(new Date().toISOString()).slice(0, 4);
  const filtered = ops.filter((row) => {
    let y: string;
    try {
      y = tarikhFromWaktu(row.waktu_kejadian).slice(0, 4);
    } catch {
      return false;
    }
    if (y !== year) return false;
    if (kabupaten && row.kabupaten !== kabupaten) return false;
    if (jenis && row.jenis_bencana !== jenis && String(row.kode_jenis) !== jenis) return false;
    return true;
  });
  const byJenis = new Map<string, number>();
  for (const row of filtered) {
    byJenis.set(row.jenis_bencana, (byJenis.get(row.jenis_bencana) ?? 0) + 1);
  }
  return NextResponse.json({
    total: filtered.length,
    byJenis: Array.from(byJenis.entries()).map(([jenisBencana, count]) => ({
      jenis: jenisBencana,
      count,
    })),
    items: filtered.slice(0, 12),
    year: Number(year),
  });
}

export async function POST(req: NextRequest) {
  const blocked = await guardPublicPost(req, "sik-public-pelatihan", 8);
  if (blocked) return blocked;
  const body = await bacaJsonTerbatas(req, BATAS_BODY.kecil);
  if (body.terlaluBesar) return body.terlaluBesar;
  const parsed = permintaanPelatihanSchema.safeParse(body.data ?? null);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const harian = await rateLimitAsync("sik-public-pelatihan:global", PELATIHAN_BATAS_HARIAN, DAY_MS);
  if (!harian.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  // Insert anon langsung ke tabel dicabut (20261201071600_permintaan_pelatihan_terbatas.sql); hanya rute ini.
  const client = createServiceClient();
  if (!client) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data, error } = await client
    .from("permintaan_pelatihan")
    .insert({
      judul: parsed.data.judul,
      desa: parsed.data.desa,
      tanggal_rencana: parsed.data.tanggal_rencana,
      kontak_nama: parsed.data.kontak_nama,
      kontak_email: parsed.data.kontak_email || null,
      kontak_telepon: parsed.data.kontak_telepon || null,
      alamat: parsed.data.alamat,
    })
    .select("id")
    .single();
  if (error) {
    console.error("[sik-public] permintaan pelatihan insert failed:", error.message);
    return NextResponse.json({ error: "gagal menyimpan" }, { status: 500 });
  }
  return NextResponse.json({ id: data.id }, { status: 201 });
}
