import assert from "node:assert/strict";
import { test } from "node:test";
import { barisCsv, selCsv } from "./csv";

test("sel CSV meng-escape kutip, koma, dan baris baru", () => {
  assert.equal(selCsv('Budi "Oki", Aceh'), '"Budi ""Oki"", Aceh"');
  assert.equal(selCsv("baris\nbaru"), '"baris\nbaru"');
  assert.equal(selCsv(null), "");
  assert.equal(selCsv(12), "12");
});

test("sel CSV menetralkan rumus spreadsheet", () => {
  assert.equal(selCsv("=HYPERLINK(\"x\")"), `"'=HYPERLINK(""x"")"`);
  assert.equal(selCsv("+6281234"), "'+6281234");
  assert.equal(selCsv("-1"), "'-1");
  assert.equal(selCsv("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(barisCsv(["a", "=1+1", "b,c"]), "a,'=1+1,\"b,c\"");
});
