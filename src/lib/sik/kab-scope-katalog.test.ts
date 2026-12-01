import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { AdminProfile } from "@/lib/auth/types";
import { kabScopeOrFilter, kodeKabKatalog } from "@/lib/sik/kab-scope";
import { authorizeLaporanList, laporanKabOrFilter, matchesLaporanKabScope } from "@/lib/sik/laporan-scope";
import { authorizeDestanaProgramRead } from "@/lib/sik/destana-program";
import { authorizeResourceRow } from "@/lib/sik/resource-scope";

function profil(role: AdminProfile["role"], kode: string | null, nama: string | null): AdminProfile {
  return {
    userId: "u",
    role,
    kodeKabupaten: kode,
    kabupaten: nama,
    kodeDesaKelurahan: role === "admin_desa" ? "1106010001" : null,
  } as AdminProfile;
}

describe("kodeKabKatalog sama dengan SQL sik_kab_kode", () => {
  it("mengenali kode, kode bertitik, nama, dan awalan Kab./Kabupaten/Kota", () => {
    assert.equal(kodeKabKatalog("1106"), "1106");
    assert.equal(kodeKabKatalog("11.06"), "1106");
    assert.equal(kodeKabKatalog("ACEH BESAR"), "1106");
    assert.equal(kodeKabKatalog("Kab. Aceh Besar"), "1106");
    assert.equal(kodeKabKatalog("Kabupaten Aceh Besar"), "1106");
    assert.equal(kodeKabKatalog("Kota Banda Aceh"), "1171");
    assert.equal(kodeKabKatalog("Medan"), null);
    assert.equal(kodeKabKatalog(""), null);
  });
});

describe("filter daftar per kab", () => {
  it("mencocokkan kode dan nama katalog tanpa peduli huruf", () => {
    const f = kabScopeOrFilter("aceh besar");
    assert.match(f, /kode_kabupaten\.eq\.1106/);
    assert.match(f, /kabupaten\.ilike\."Aceh Besar"/);
    assert.match(f, /kabupaten\.ilike\."Kab\. Aceh Besar"/);
  });

  it("scope kosong tidak cocok dengan baris mana pun", () => {
    assert.equal(kabScopeOrFilter(null), "id.is.null");
  });

  it("laporan BANDA ACEH masuk antrean kab 1171 (B1)", () => {
    const kab = profil("admin_kabkota", "1171", "Banda Aceh");
    assert.equal(matchesLaporanKabScope(kab, "BANDA ACEH"), true);
    assert.equal(matchesLaporanKabScope(kab, "Kota Banda Aceh"), true);
    const list = authorizeLaporanList(kab);
    assert.ok(list.ok && list.filter);
    if (list.ok && list.filter) assert.match(laporanKabOrFilter(list.filter), /kabupaten_kota\.ilike\."Banda Aceh"/);
  });
});

describe("laporan hanya untuk operator provinsi dan kab (P3-05)", () => {
  it("admin_desa dan penilai ditolak walau diberi modul moderasi", () => {
    assert.equal(authorizeLaporanList(profil("admin_desa", "1106", "Aceh Besar")).ok, false);
    assert.equal(authorizeLaporanList(profil("penilai_pkd", null, null)).ok, false);
    assert.equal(matchesLaporanKabScope(profil("admin_rr", null, null), "Aceh Besar"), false);
  });

  it("operator provinsi tanpa filter", () => {
    const list = authorizeLaporanList(profil("admin_provinsi", null, null));
    assert.deepEqual(list, { ok: true, filter: null });
  });
});

describe("baca program Destana per kab (P2-07)", () => {
  it("profil kab berisi nama saja tetap dibatasi ke desa kabnya", () => {
    const kab = profil("admin_kabkota", null, "Aceh Selatan");
    assert.equal(authorizeDestanaProgramRead(kab, "1101010001").ok, true);
    assert.equal(authorizeDestanaProgramRead(kab, "1171010001").ok, false);
  });

  it("kode pendek seperti 11 tidak membuka seluruh Aceh", () => {
    assert.equal(authorizeDestanaProgramRead(profil("admin_kabkota", "11", null), "1171010001").ok, false);
  });
});

describe("baris logistik yang hanya berisi nama kab (B1)", () => {
  it("admin kab 1106 boleh menulis peralatan bernama kab Aceh Besar", () => {
    const kab = profil("admin_kabkota", "1106", "Aceh Besar");
    assert.equal(authorizeResourceRow(kab, "row_kab", { row: { kabupaten: "Aceh Besar" } }).ok, true);
    assert.equal(authorizeResourceRow(kab, "row_kab", { row: { kabupaten: "Pidie" } }).ok, false);
  });
});

describe("rute memakai gerbang yang benar", () => {
  const baca = (p: string) => readFileSync(p, "utf8");

  it("PATCH resource menilai kejadian_id null yang dikirim eksplisit (C3)", () => {
    assert.match(baca("src/app/api/sik/resource/route.ts"), /"kejadian_id" in payload \?/);
  });

  it("PATCH kejadian menolak penggantian laporan_id (P1-06)", () => {
    assert.match(baca("src/app/api/sik/kejadian/[id]/route.ts"), /laporan_id tidak bisa diubah/);
  });

  it("GET PKD memakai kode katalog kab", () => {
    assert.match(baca("src/app/api/sik/pkd/route.ts"), /kabKatalog\(scopeKabupaten\(auth\.profile\)\)/);
  });
});
