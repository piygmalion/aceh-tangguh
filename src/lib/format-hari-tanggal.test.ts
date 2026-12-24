import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatHariTanggal } from "./format-hari-tanggal";

describe("formatHariTanggal", () => {
  it("memformat pola Hari, YYYY-MM-DD ke tanggal panjang id", () => {
    assert.equal(formatHariTanggal("Senin, 2026-12-14", "id"), "Senin, 14 Desember 2026");
    assert.equal(formatHariTanggal("Sabtu, 2025-11-01", "id"), "Sabtu, 1 November 2025");
    assert.equal(formatHariTanggal("Jumat, 2024-02-09", "id"), "Jumat, 9 Februari 2024");
  });

  it("memformat pola Hari, YYYY-MM-DD ke tanggal panjang en", () => {
    assert.equal(formatHariTanggal("Senin, 2026-12-14", "en"), "Monday, 14 December 2026");
    assert.equal(formatHariTanggal("Minggu, 2025-11-30", "en"), "Sunday, 30 November 2025");
  });

  it("mengabaikan spasi tepi dan besar-kecil huruf nama hari", () => {
    assert.equal(formatHariTanggal("  senin,2026-12-14 ", "id"), "Senin, 14 Desember 2026");
    assert.equal(formatHariTanggal("SENIN,  2026-12-14", "en"), "Monday, 14 December 2026");
  });

  it("mengembalikan apa adanya untuk string yang bukan tanggal", () => {
    for (const raw of ["November-Desember 2025", "Juni 2024", "Januari 2025", "Mei 2024"]) {
      assert.equal(formatHariTanggal(raw, "id"), raw);
      assert.equal(formatHariTanggal(raw, "en"), raw);
    }
  });

  it("string kosong menjadi string kosong", () => {
    assert.equal(formatHariTanggal("", "id"), "");
    assert.equal(formatHariTanggal("", "en"), "");
  });

  it("tidak memformat pola yang mirip tetapi bukan Hari, YYYY-MM-DD", () => {
    for (const raw of [
      "2026-12-14",
      "Senin 2026-12-14",
      "Senin, 14-12-2026",
      "Senin, 2026-12-14 10:00",
      "Senin, 2026-12-14T03:00:00Z",
      "Monday, 2026-12-14",
      "Hari ini, 2026-12-14",
      "Senin, 2026-1-4",
    ]) {
      assert.equal(formatHariTanggal(raw, "id"), raw, raw);
      assert.equal(formatHariTanggal(raw, "en"), raw, raw);
    }
  });

  it("tidak memformat tanggal kalender yang tidak ada", () => {
    for (const raw of ["Senin, 2026-02-31", "Senin, 2026-13-01", "Senin, 2026-00-10", "Senin, 2025-02-29"]) {
      assert.equal(formatHariTanggal(raw, "id"), raw, raw);
      assert.equal(formatHariTanggal(raw, "en"), raw, raw);
    }
  });

  it("menerima 29 Februari pada tahun kabisat", () => {
    assert.equal(formatHariTanggal("Kamis, 2024-02-29", "en"), "Thursday, 29 February 2024");
  });

  it("nama hari yang tidak cocok dengan tanggal dibiarkan apa adanya", () => {
    // 2026-12-14 adalah Senin. Sumber yang menulis Selasa tidak ditebak mana yang benar.
    assert.equal(formatHariTanggal("Selasa, 2026-12-14", "id"), "Selasa, 2026-12-14");
    assert.equal(formatHariTanggal("Selasa, 2026-12-14", "en"), "Selasa, 2026-12-14");
  });

  it("nilai bukan string tidak melempar", () => {
    assert.equal(formatHariTanggal(undefined as unknown as string, "id"), "");
    assert.equal(formatHariTanggal(null as unknown as string, "en"), "");
  });
});
