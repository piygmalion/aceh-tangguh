import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { ACEH_KABUPATEN } from "@/lib/sik/juklak";
import { defaultModuleAllowed, SIK_MODULES } from "@/lib/sik/roles";
import type { AdminRole } from "@/lib/supabase/types";

const SQL = readFileSync(join(process.cwd(), "supabase/migrations/20261201071500_rls_modul_kab.sql"), "utf8");

function canBody(): string {
  const start = SQL.indexOf("create or replace function public.sik_can(");
  return SQL.slice(start, SQL.indexOf("$$;", start));
}

describe("RLS per modul dan kab (audit backend 2026-12-01)", () => {
  it("katalog kab di SQL sama persis dengan ACEH_KABUPATEN", () => {
    for (const k of ACEH_KABUPATEN) {
      assert.ok(SQL.includes(`('${k.kode}', '${k.nama.replace(/'/g, "''")}')`), `${k.kode} ${k.nama}`);
    }
    const rows = SQL.match(/\('11\d\d', '[^']+'\)/g) ?? [];
    assert.equal(rows.length, ACEH_KABUPATEN.length);
  });

  it("bawaan sik_can sama dengan defaultModuleAllowed untuk setiap peran dan modul", () => {
    const body = canBody();
    const roles: AdminRole[] = ["admin_provinsi", "admin_kabkota", "admin_desa", "penilai_pkd", "admin_rr"];
    for (const mod of SIK_MODULES) {
      const line = body.split("\n").find((l) => l.includes(`when '${mod}' then`));
      const allowedInSql = new Set<string>();
      if (line) {
        if (/then true/.test(line)) roles.forEach((r) => allowedInSql.add(r));
        for (const m of line.match(/'(admin_[a-z]+|penilai_pkd)'/g) ?? []) allowedInSql.add(m.slice(1, -1));
      }
      for (const role of roles) {
        assert.equal(
          allowedInSql.has(role),
          defaultModuleAllowed(role, mod),
          `${role}:${mod}`,
        );
      }
    }
  });

  it("tidak ada lagi kebijakan tulis yang hanya memeriksa is_staff()", () => {
    assert.equal(/using \(public\.is_staff\(\)\)\s*with check/.test(SQL), false);
    assert.equal(/with check \(public\.is_staff\(\)\)/.test(SQL), false);
  });

  it("fungsi pembantu tidak bisa dipanggil anon", () => {
    for (const fn of ["sik_role()", "sik_can(text)", "sik_kab_ok(text, text)", "sik_kejadian_kab_ok(uuid)", "sik_rehab_kab_ok(uuid)", "sik_pkd_tugas_ok(text, text, text)", "sik_pkd_tugas_id_ok(uuid)"]) {
      assert.ok(SQL.includes(`revoke all on function public.${fn} from public, anon;`), fn);
    }
  });

  it("tidak mengubah kebijakan SELECT publik dan tidak menghapus data", () => {
    assert.equal(/drop policy if exists \w+_select_(public|published)/.test(SQL), false);
    assert.equal(/\b(delete from|truncate|drop table)\b/i.test(SQL), false);
  });
});
