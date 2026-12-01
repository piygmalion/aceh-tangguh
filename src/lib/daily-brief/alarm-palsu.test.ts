import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { emptyMaritimCard, type PeringatanDiniResponse } from "@/lib/peringatan-dini-types";
import { buildDailyBriefWhatsApp, composeDailyBrief } from "./compose";
import { briefGempaWindowUtc } from "./service";

const t = "2026-09-07T00:00:00.000Z";
const live = { stale: false, source: "live" as const, fetched_at: t, tone: "neutral" as const };
const pos = (uid: string, level: "AMAN" | "WASPADA" | "AWAS") => ({
  uid,
  pos_name: `Pos ${uid}`,
  project: "Aceh",
  logger_kind: "wl" as const,
  sensor: "TMA",
  value: 0.4,
  satuan: "m",
  level,
  time_local: "07:00",
});

function peringatan(highlights: ReturnType<typeof pos>[], alert_count?: number): PeringatanDiniResponse {
  return {
    cuaca: { ...live, kind: "cuaca", empty: true, highlights: [], extra_count: 0, providers: [], href: "#" },
    magma: { ...live, kind: "magma", empty: true, event: null, href: "#" },
    sipongi: { ...live, kind: "sipongi", empty: true, points: [], href: "#" },
    tatonas: { ...live, kind: "tatonas", empty: false, highlights, extra_count: 9, station_count: 12, href: "#", fresh_count: 12, alert_count },
    maritim: emptyMaritimCard(t),
  } as unknown as PeringatanDiniResponse;
}

function brief(p: PeringatanDiniResponse) {
  return composeDailyBrief({
    briefDate: "2026-09-07",
    composedAt: t,
    peringatan: p,
    gempa: { queryOk: true, count: 0 },
    kejadian: { rowOk: true, activeIncidents: 0 },
  });
}

describe("Daily Brief tanpa alarm palsu (A2)", () => {
  it("pos AMAN tidak dihitung melewati ambang", () => {
    const s = brief(peringatan([pos("a", "AMAN"), pos("b", "AMAN"), pos("c", "AMAN")], 0));
    assert.equal(s.feeds.find((f) => f.kind === "tatonas")?.count, 0);
    assert.doesNotMatch(buildDailyBriefWhatsApp(s), /pos melewati ambang/);
  });

  it("memakai alert_count, bukan jumlah sorotan", () => {
    const s = brief(peringatan([pos("a", "AWAS"), pos("b", "WASPADA"), pos("c", "AMAN")], 5));
    assert.equal(s.feeds.find((f) => f.kind === "tatonas")?.count, 5);
  });

  it("tanpa alert_count, hanya sorotan WASPADA/AWAS yang dihitung", () => {
    const s = brief(peringatan([pos("a", "AWAS"), pos("b", "AMAN")]));
    assert.equal(s.feeds.find((f) => f.kind === "tatonas")?.count, 1);
  });

  it("jendela gempa = 24 jam terakhir sebelum brief disusun", () => {
    const cronAt = new Date("2026-12-01T00:00:00Z"); // 07.00 WIB
    const { from, to } = briefGempaWindowUtc("2026-12-01", cronAt);
    assert.equal(from, "2026-11-30T00:00:00.000Z");
    assert.equal(to, "2026-12-01T00:00:00.000Z");
    const gempaSemalam = Date.parse("2026-11-30T13:00:00Z"); // 20.00 WIB
    assert.ok(Date.parse(from) <= gempaSemalam && gempaSemalam < Date.parse(to));
  });

  it("brief tanggal lampau dipotong di akhir tanggal itu", () => {
    const { from, to } = briefGempaWindowUtc("2026-09-07", new Date("2026-12-01T00:00:00Z"));
    assert.equal(to, "2026-09-07T17:00:00.000Z");
    assert.equal(from, "2026-09-06T17:00:00.000Z");
  });

  it("pengiriman WhatsApp melanjutkan antrean, bukan berhenti di 50", () => {
    const src = readFileSync(join(process.cwd(), "src/lib/daily-brief/service.ts"), "utf8");
    assert.match(src, /while \(Date\.now\(\) < batasWaktu\)/);
    assert.match(src, /sudahDiproses/);
  });

  it("anggaran kirim WA muat di maxDuration rute cron dan admin", () => {
    const anggaran = /export const WA_ANGGARAN_MS = ([\d_]+);/.exec(
      readFileSync(join(process.cwd(), "src/lib/daily-brief/service.ts"), "utf8"),
    );
    assert.ok(anggaran, "WA_ANGGARAN_MS tidak ditemukan");
    const anggaranMs = Number(anggaran[1].replaceAll("_", ""));
    for (const rute of ["src/app/api/cron/daily-brief/route.ts", "src/app/api/admin/daily-brief/briefs/route.ts"]) {
      const m = /export const maxDuration = (\d+);/.exec(readFileSync(join(process.cwd(), rute), "utf8"));
      assert.ok(m, `${rute} tanpa maxDuration`);
      // Sisakan minimal 10 detik untuk menyusun brief dan menutup respons.
      assert.ok(anggaranMs + 10_000 <= Number(m[1]) * 1000, `${rute}: anggaran ${anggaranMs} ms melebihi maxDuration`);
    }
  });
});
