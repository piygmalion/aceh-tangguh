import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const SQL = readFileSync(
  join(process.cwd(), "supabase/migrations/20261201071700_laporan_media_gc_pg_cron.sql"),
  "utf8",
);

describe("pg_cron GC media laporan", () => {
  it("memanggil hanya rute GC dengan secret dari Vault", () => {
    assert.match(SQL, /'laporan-media-gc-daily',\s*'0 20 \* \* \*'/);
    assert.match(SQL, /https:\/\/aceh-tangguh\.vercel\.app\/api\/cron\/laporan-media-gc'/);
    assert.equal(SQL.includes("laporan-wa"), false, "job tidak boleh memanggil cron WhatsApp");
    assert.match(SQL, /vault\.decrypted_secrets where name = 'laporan_cron_secret'/);
  });

  it("tidak memanggil apa pun bila secret Vault kosong", () => {
    assert.match(SQL, /btrim\(decrypted_secret\) <> ''[\s\S]*return;/);
  });

  it("tidak menyimpan nilai bearer di berkas", () => {
    assert.equal(/Bearer [A-Za-z0-9]/.test(SQL), false);
  });
});
