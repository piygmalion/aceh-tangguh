import assert from "node:assert/strict";
import { test } from "node:test";
import { parseWaktuUtc, parseWaktuWib, tahunWib, tanggalWib } from "./waktu-wib";
import { presetRange } from "./analisis-url";
import { occurredIso, magmaRawFromPublicQuake } from "./peringatan-dini/magma-parse";

test("waktu lokal tanpa offset dibaca WIB, yang sudah ber-offset dipakai apa adanya", () => {
  assert.equal(parseWaktuWib("2026-12-01 13:00:00"), Date.parse("2026-12-01T06:00:00Z"));
  assert.equal(parseWaktuWib("2026-12-01T13:00:00Z"), Date.parse("2026-12-01T13:00:00Z"));
  assert.equal(parseWaktuWib("2026-12-01T13:00:00+08:00"), Date.parse("2026-12-01T05:00:00Z"));
  assert.equal(parseWaktuWib(""), null);
  assert.equal(parseWaktuWib("bukan waktu"), null);
  assert.equal(parseWaktuUtc("2026-12-01 06:00:00"), Date.parse("2026-12-01T06:00:00Z"));
  assert.equal(parseWaktuUtc("2026-10-27T01:01:01Z"), Date.parse("2026-10-27T01:01:01Z"));
});

test("tanggal dan tahun WIB", () => {
  assert.equal(tanggalWib(new Date("2026-11-30T18:00:00Z")), "2026-12-01");
  assert.equal(tanggalWib(new Date("2026-11-30T16:59:59Z")), "2026-11-30");
  assert.equal(tahunWib(new Date("2026-12-31T17:30:00Z")), 2027);
});

test("MAGMA: waktu UTC yang sudah ber-Z tidak diberi Z ganda (C8)", () => {
  const raw = magmaRawFromPublicQuake({ latitude: 4.7, longitude: 96.8, datetime: "2026-10-27T01:01:01Z" })!;
  assert.equal(occurredIso(raw), "2026-10-27T01:01:01.000Z");
});

test('"Tahun ini" memakai tahun WIB pada dini hari 1 Januari (B-P6-05)', () => {
  const r = presetRange("thisYear", new Date("2026-12-31T18:00:00Z")); // 1 Jan 2027 01.00 WIB
  assert.deepEqual(r, { from: "2027-01-01", to: "2027-12-31" });
});
