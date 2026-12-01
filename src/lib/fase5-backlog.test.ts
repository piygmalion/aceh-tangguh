import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { formatRpCompact } from "./anggaran-format";
import { listWindow } from "./list-window";
import {
  MARKER_LAYERS_NONE,
  encodeMarkerLayers,
  resolveMapUrlAliases,
} from "./map-url-aliases";
import { parseViewNumber } from "./map-view-number";
import { parseNasaDate } from "./nasa-nrt/layers";
import { clientIp } from "./security/rate-limit";
import { canAccessModule, overlayFromRows, roleModuleKey } from "./sik/roles";

// Fase 5 rencana perbaikan bug: hal kecil dan backlog.

test("C1: baris admin_provinsi menang atas baris 'admin' lama, apa pun urutannya", () => {
  const persis = { role: "admin_provinsi", module: "master", allowed: false };
  const lama = { role: "admin", module: "master", allowed: true };
  for (const rows of [[persis, lama], [lama, persis]]) {
    const overlay = overlayFromRows(rows);
    assert.equal(overlay.get(roleModuleKey("admin_provinsi", "master")), false);
    assert.equal(
      canAccessModule({ role: "admin_provinsi" } as never, "master", overlay),
      false,
    );
  }
  // Tanpa baris persis, baris lama tetap dipakai (sama dengan sik_can).
  assert.equal(overlayFromRows([lama]).get(roleModuleKey("admin_provinsi", "master")), true);
});

test("C11: migrasi _tmp_profil_sheet_apply dijaga to_regclass untuk replay dari nol", () => {
  const sql = readFileSync(
    "supabase/migrations/20260905034349_tmp_profil_sheet_rls.sql",
    "utf8",
  );
  const sebelumGuard = sql.slice(0, sql.indexOf("to_regclass('public._tmp_profil_sheet_apply')"));
  assert.ok(sql.includes("to_regclass('public._tmp_profil_sheet_apply') is not null"));
  assert.doesNotMatch(sebelumGuard, /alter table public\._tmp_profil_sheet_apply/);
});

test("C16: job pg_cron overlay dan GC media memotong spasi secret Vault di header", () => {
  const sql = readFileSync("supabase/migrations/20261201140100_cron_secret_btrim.sql", "utf8");
  assert.equal((sql.match(/select btrim\(decrypted_secret\) from vault/g) ?? []).length, 2);
  assert.doesNotMatch(sql, /'Bearer ' \|\| \(\s*select decrypted_secret/);
  assert.match(sql, /'overlay-live-refresh'/);
  assert.match(sql, /'laporan-media-gc-daily'/);
});

test("B-P6-03: mematikan lapisan terakhir mengosongkan peta, bukan kembali ke bawaan", () => {
  const encoded = encodeMarkerLayers([]);
  assert.equal(encoded, MARKER_LAYERS_NONE);
  const resolved = resolveMapUrlAliases({
    cluster: null,
    hazard: null,
    layersRaw: encoded,
    disasterJenisRaw: null,
    areaRaw: null,
  });
  assert.deepEqual(resolved.markerLayers, []);
  // Tanpa parameter sama sekali, lapisan bawaan tetap muncul.
  const bawaan = resolveMapUrlAliases({
    cluster: null,
    hazard: null,
    layersRaw: null,
    disasterJenisRaw: null,
    areaRaw: null,
  });
  assert.ok(bawaan.markerLayers.length > 0);
  // Preset cluster tidak menimpa pilihan "kosong" yang eksplisit.
  const denganCluster = resolveMapUrlAliases({
    cluster: "sar",
    hazard: null,
    layersRaw: encoded,
    disasterJenisRaw: null,
    areaRaw: null,
  });
  assert.deepEqual(denganCluster.markerLayers, []);
});

test("B-P6-11: lat/lng/z di luar rentang atau kosong memakai bawaan", () => {
  assert.equal(parseViewNumber("999", 4.5, -85, 85), 4.5);
  assert.equal(parseViewNumber("", 4.5, -85, 85), 4.5);
  assert.equal(parseViewNumber("  ", 4.5, -85, 85), 4.5);
  assert.equal(parseViewNumber(null, 4.5, -85, 85), 4.5);
  assert.equal(parseViewNumber("abc", 4.5, -85, 85), 4.5);
  assert.equal(parseViewNumber("5.55", 4.5, -85, 85), 5.55);
  assert.equal(parseViewNumber("-181", 96, -180, 180), 96);
});

test("B-P6-04: tanggal NASA mustahil memakai tanggal bawaan", () => {
  const now = new Date("2026-12-01T05:00:00Z");
  assert.equal(parseNasaDate("2026-02-30", now), "2026-11-30");
  assert.equal(parseNasaDate("2025-13-45", now), "2026-11-30");
  assert.equal(parseNasaDate("2024-02-29", now), "2024-02-29");
  assert.equal(parseNasaDate("2026-11-15", now), "2026-11-15");
});

test("B-P6-06: pembulatan Rp ringkas naik satuan, bukan '1.000 Juta'", () => {
  assert.equal(formatRpCompact(999_960_000), "Rp 1 Miliar");
  assert.equal(formatRpCompact(999_960_000_000), "Rp 1 Triliun");
  assert.equal(formatRpCompact(176_200_000_000), "Rp 176,2 Miliar");
  assert.equal(formatRpCompact(45_300_000), "Rp 45,3 Juta");
  assert.equal(formatRpCompact(-999_960_000), "-Rp 1 Miliar");
  assert.equal(formatRpCompact(999_999), "Rp 999.999");
});

test("B-P6-10: halaman melewati akhir daftar menampilkan 0–0", () => {
  assert.deepEqual(listWindow(5, 10, 12), { from: 0, to: 0, total: 12 });
  assert.deepEqual(listWindow(2, 10, 12), { from: 11, to: 12, total: 12 });
  assert.deepEqual(listWindow(1, 10, 0), { from: 0, to: 0, total: 0 });
});

test("B-P4-09: clientIp memakai header Vercel dan menolak nilai bukan IP", () => {
  const h = (o: Record<string, string>) => new Headers(o);
  assert.equal(
    clientIp(h({ "x-vercel-forwarded-for": "203.0.113.9", "x-forwarded-for": "1.2.3.4" })),
    "203.0.113.9",
  );
  assert.equal(clientIp(h({ "x-forwarded-for": "global" })), "unknown");
  assert.equal(clientIp(h({ "x-forwarded-for": "global", "x-real-ip": "198.51.100.7" })), "198.51.100.7");
  assert.equal(clientIp(h({ "x-forwarded-for": "2001:db8::1, 10.0.0.1" })), "2001:db8::1");
});
