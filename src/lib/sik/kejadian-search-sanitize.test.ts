import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { sanitizeSearch } from "@/lib/auth/admin";

const ROUTE = join(process.cwd(), "src/app/api/sik/kejadian/route.ts");

describe("GET /api/sik/kejadian: q tidak boleh menyuntik filter PostgREST", () => {
  it("rute membersihkan q dengan sanitizeSearch sebelum .or()", () => {
    const src = readFileSync(ROUTE, "utf8");
    assert.match(src, /const q = sanitizeSearch\(sp\.get\("q"\) \?\? ""\);/);
  });

  it("sanitizeSearch membuang koma, titik, dan kurung yang memisah kondisi .or()", () => {
    const cleaned = sanitizeSearch("x%,status.neq.zzz),and(id.is.null");
    assert.equal(/[,.()%]/.test(cleaned), false, cleaned);
  });
});
