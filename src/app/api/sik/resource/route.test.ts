import { baca, keadaan, permintaan, siapkan, urlModul } from "@/test/route";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RESOURCE_SCOPE_MODE } from "@/lib/sik/resource-scope";

const SIK_RESOURCE_KEYS = Object.keys(RESOURCE_SCOPE_MODE);

const route = () => import(urlModul("src/app/api/sik/resource/route.ts"));

describe("GET /api/sik/resource", () => {
  it("401 tanpa login, 403 tanpa profil staf, 400 resource tak dikenal", async () => {
    const { GET } = await route();
    siapkan({ sebagai: "anon" });
    assert.equal((await GET(permintaan("/api/sik/resource?resource=personil"))).status, 401);
    siapkan({ sebagai: "warga" });
    assert.equal((await GET(permintaan("/api/sik/resource?resource=personil"))).status, 403);
    siapkan({ sebagai: "admin_provinsi" });
    assert.equal((await GET(permintaan("/api/sik/resource?resource=admin_profiles"))).status, 400);
  });

  // P2-01/P2-02: kolom urut yang tidak ada di tabel membuat route 500.
  for (const resource of SIK_RESOURCE_KEYS) {
    it(`resource=${resource} tidak 500 untuk admin provinsi`, async () => {
      const { GET } = await route();
      siapkan({ sebagai: "admin_provinsi" });
      const { status, json } = await baca(await GET(permintaan(`/api/sik/resource?resource=${resource}`)));
      assert.notEqual(status, 500, JSON.stringify(json));
      assert.ok(status === 200 || status === 400, `status ${status}: ${JSON.stringify(json)}`);
    });
  }

  it("admin desa ditolak untuk modul logistik", async () => {
    const { GET } = await route();
    siapkan({ sebagai: "admin_desa" });
    assert.equal((await GET(permintaan("/api/sik/resource?resource=personil"))).status, 403);
  });

  it("admin kab hanya menerima baris kabupatennya", async () => {
    const { GET } = await route();
    siapkan({
      sebagai: "kab_besar",
      db: {
        personil: [
          { id: "n1", nama: "BPBD Aceh Besar", kode_kabupaten: "1106", kabupaten: "Aceh Besar", created_at: "2026-01-02" },
          { id: "n2", nama: "BPBD Pidie", kode_kabupaten: "1107", kabupaten: "Pidie", created_at: "2026-01-01" },
        ],
      },
    });
    const { status, json } = await baca(await GET(permintaan("/api/sik/resource?resource=personil")));
    assert.equal(status, 200, JSON.stringify(json));
    const ids = (json?.items as Array<{ id: string }>).map((x) => x.id);
    assert.deepEqual(ids, ["n1"]);
    assert.ok(keadaan.klien.panggilan.some((p) => p.jenis === "personil:select"));
  });
});

describe("POST/PATCH /api/sik/resource", () => {
  const OWN = "33333333-3333-4333-8333-333333333333";

  it("origin asing 403, tanpa login 401, payload kosong 400", async () => {
    const { POST } = await route();
    siapkan({ sebagai: "kab_besar" });
    assert.equal((await POST(permintaan("/api/sik/resource", { body: { resource: "personil", nama: "A" }, asing: true }))).status, 403);
    siapkan({ sebagai: "anon" });
    assert.equal((await POST(permintaan("/api/sik/resource", { body: { resource: "personil", nama: "A" } }))).status, 401);
    siapkan({ sebagai: "kab_besar" });
    assert.equal((await POST(permintaan("/api/sik/resource", { body: "bukan json" }))).status, 400);
  });

  it("formulir yang hanya mengirim nama kab tetap diterima untuk kab sendiri", async () => {
    const { POST } = await route();
    siapkan({ sebagai: "kab_besar" });
    const { status, json } = await baca(
      await POST(permintaan("/api/sik/resource", { body: { resource: "peralatan", nama: "Perahu karet", kabupaten: "Aceh Besar" } })),
    );
    assert.ok(status < 300, `status ${status}: ${JSON.stringify(json)}`);
    assert.equal(keadaan.db.peralatan?.length, 1);
  });

  it("baris untuk kab lain ditolak tanpa menulis", async () => {
    const { POST } = await route();
    siapkan({ sebagai: "kab_besar" });
    const res = await POST(
      permintaan("/api/sik/resource", { body: { resource: "peralatan", nama: "Perahu", kode_kabupaten: "1107", kabupaten: "Pidie" } }),
    );
    assert.equal(res.status, 403);
    assert.equal(keadaan.db.peralatan?.length ?? 0, 0);
  });

  it("kab tidak bisa melepas baris dari kejadiannya dan memindahkannya ke kab lain", async () => {
    const { PATCH } = await route();
    siapkan({
      sebagai: "kab_besar",
      db: {
        kejadian_operasi: [{ id: OWN, kode_kabupaten: "1106", kabupaten: "Aceh Besar" }],
        kerusakan_aset: [{ id: "ka1", kejadian_id: OWN, kode_kabupaten: "1106", kabupaten: "Aceh Besar" }],
      },
    });
    const res = await PATCH(
      permintaan("/api/sik/resource", {
        method: "PATCH",
        body: { resource: "kerusakan", id: "ka1", kejadian_id: null, kode_kabupaten: "1101", kabupaten: "Aceh Selatan" },
      }),
    );
    assert.equal(res.status, 403);
    assert.equal(keadaan.db.kerusakan_aset[0].kode_kabupaten, "1106");
  });
});
