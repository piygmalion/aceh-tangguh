import { keadaan, operasi, permintaan, baca, siapkan, PERSONA, urlModul } from "@/test/route";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const route = () => import(urlModul("src/app/api/admin/users/route.ts"));
const routeId = () => import(urlModul("src/app/api/admin/users/[id]/route.ts"));

const UNDANG = { email: "staf.baru@uji.invalid", role: "admin_provinsi", displayName: "Staf Baru" };

describe("POST /api/admin/users", () => {
  it("401 tanpa login, 403 untuk staf bukan super admin, 403 untuk origin asing", async () => {
    const { POST } = await route();
    siapkan({ sebagai: "anon" });
    assert.equal((await POST(permintaan("/api/admin/users", { body: UNDANG }))).status, 401);
    siapkan({ sebagai: "warga" });
    assert.equal((await POST(permintaan("/api/admin/users", { body: UNDANG }))).status, 403);
    siapkan({ sebagai: "admin_provinsi" });
    assert.equal((await POST(permintaan("/api/admin/users", { body: UNDANG }))).status, 403);
    siapkan({ sebagai: "super_admin" });
    assert.equal((await POST(permintaan("/api/admin/users", { body: UNDANG, asing: true }))).status, 403);
    assert.ok(!operasi().includes("auth.admin.inviteUserByEmail"));
  });

  it("400 untuk payload tidak valid tanpa mengundang siapa pun", async () => {
    const { POST } = await route();
    siapkan({ sebagai: "super_admin" });
    const res = await POST(permintaan("/api/admin/users", { body: { email: "bukan-email", role: "dewa" } }));
    assert.equal(res.status, 400);
    assert.ok(!operasi().includes("auth.admin.inviteUserByEmail"));
  });

  it("mengundang staf baru dan membuat profilnya", async () => {
    const { POST } = await route();
    siapkan({
      sebagai: "super_admin",
      opsi: {
        rpc: {
          "auth.admin.inviteUserByEmail": () => ({
            data: { user: { id: "11111111-1111-4111-8111-111111111111", created_at: new Date().toISOString() } },
            error: null,
          }),
        },
      },
    });
    const { status, json } = await baca(await POST(permintaan("/api/admin/users", { body: UNDANG })));
    assert.equal(status, 201, JSON.stringify(json));
    const profil = keadaan.db.admin_profiles.find((r) => r.user_id === "11111111-1111-4111-8111-111111111111");
    assert.equal(profil?.role, "admin_provinsi");
  });

  it("undang ulang staf pending tidak menghapus akun lama (B7)", async () => {
    const { POST } = await route();
    const LAMA = "22222222-2222-4222-8222-222222222222";
    siapkan({
      sebagai: "super_admin",
      db: { admin_profiles: [{ user_id: LAMA, role: "admin_provinsi", display_name: "Lama" }] },
      opsi: {
        unik: { admin_profiles: [["user_id"]] },
        rpc: {
          "auth.admin.inviteUserByEmail": () => ({
            data: { user: { id: LAMA, created_at: "2026-01-01T00:00:00Z" } },
            error: null,
          }),
        },
      },
    });
    const { status } = await baca(await POST(permintaan("/api/admin/users", { body: UNDANG })));
    assert.equal(status, 409);
    assert.ok(!operasi().includes("auth.admin.deleteUser"), "akun lama terhapus");
  });

  it("slot kab yang sudah terisi ditolak 409", async () => {
    const { POST } = await route();
    siapkan({
      sebagai: "super_admin",
      db: { admin_profiles: [{ user_id: PERSONA.kab_besar.id, role: "admin_kabkota", kode_kabupaten: "1106" }] },
    });
    const res = await POST(
      permintaan("/api/admin/users", {
        body: { email: "kab2@uji.invalid", role: "admin_kabkota", displayName: "Kab 2", kodeKabupaten: "1106" },
      }),
    );
    assert.equal(res.status, 409);
    assert.ok(!operasi().includes("auth.admin.inviteUserByEmail"));
  });
});

describe("PATCH /api/admin/users/[id]", () => {
  const TARGET = PERSONA.kab_besar.id;
  const dbAwal = () => ({
    admin_profiles: [
      { user_id: TARGET, role: "admin_kabkota", display_name: "Kab", kode_kabupaten: "1106", kabupaten: "Aceh Besar" },
    ],
  });

  it("payload tidak valid tidak menangguhkan user (C2)", async () => {
    const { PATCH } = await routeId();
    siapkan({ sebagai: "super_admin", db: dbAwal() });
    const res = await PATCH(
      permintaan(`/api/admin/users/${TARGET}`, { method: "PATCH", body: { suspended: true, role: "dewa" } }),
      { params: { id: TARGET } },
    );
    assert.ok(res.status >= 400 && res.status < 500, `status ${res.status}`);
    assert.ok(!operasi().includes("auth.admin.updateUserById"), "user tetap ditangguhkan");
  });

  it("patch kosong 400, user tidak dikenal 404", async () => {
    const { PATCH } = await routeId();
    siapkan({ sebagai: "super_admin", db: dbAwal() });
    const kosong = await PATCH(permintaan(`/api/admin/users/${TARGET}`, { method: "PATCH", body: {} }), {
      params: { id: TARGET },
    });
    assert.equal(kosong.status, 400);
    const asing = await PATCH(permintaan("/api/admin/users/tidak-ada", { method: "PATCH", body: { suspended: true } }), {
      params: { id: "tidak-ada" },
    });
    assert.equal(asing.status, 404);
  });

  it("penangguhan sah diterapkan", async () => {
    const { PATCH } = await routeId();
    siapkan({ sebagai: "super_admin", db: dbAwal() });
    const res = await PATCH(permintaan(`/api/admin/users/${TARGET}`, { method: "PATCH", body: { suspended: true } }), {
      params: { id: TARGET },
    });
    assert.equal(res.status, 200);
    assert.ok(operasi().includes("auth.admin.updateUserById"));
  });

  it("hanya super admin", async () => {
    const { PATCH } = await routeId();
    siapkan({ sebagai: "admin_provinsi", db: dbAwal() });
    const res = await PATCH(permintaan(`/api/admin/users/${TARGET}`, { method: "PATCH", body: { suspended: true } }), {
      params: { id: TARGET },
    });
    assert.equal(res.status, 403);
  });
});
