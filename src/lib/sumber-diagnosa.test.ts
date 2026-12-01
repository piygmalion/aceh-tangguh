import assert from "node:assert/strict";
import { test } from "node:test";
import { ringkasHalaman } from "./sumber-diagnosa";

test("ringkasHalaman menandai tantangan Cloudflare", () => {
  const s = ringkasHalaman({
    status: 200,
    contentType: "text/html; charset=UTF-8",
    text: "<html><head><title>Just a moment...</title></head><script src='/cdn-cgi/challenge-platform/x'></script></html>",
  });
  assert.match(s, /^status=200 type=text\/html len=\d+ title="Just a moment\.\.\." cf=ya next=tidak nuxt=tidak$/);
});

test("ringkasHalaman mengenali halaman Next.js tanpa buletin", () => {
  const s = ringkasHalaman({
    status: 200,
    contentType: "text/html",
    text: '<title>Peringatan Gelombang Tinggi | BMKG</title><script>self.__next_f.push([1,"x"])</script>',
  });
  assert.match(s, /cf=tidak next=ya nuxt=tidak$/);
  assert.match(s, /title="Peringatan Gelombang Tinggi \| BMKG"/);
});

test("ringkasHalaman memakai judul markdown bila tidak ada <title>", () => {
  const s = ringkasHalaman({ status: 200, contentType: "text/markdown", text: "# Peringatan Dini\n\nisi" });
  assert.match(s, /type=text\/markdown/);
  assert.match(s, /title="Peringatan Dini"/);
});

test("ringkasHalaman tidak menganggap skrip jsd Cloudflare di halaman normal sebagai tantangan", () => {
  const s = ringkasHalaman({
    status: 200,
    contentType: "text/html",
    text: '<title>Peringatan Gelombang Tinggi - BMKG</title><script id="__NUXT_DATA__" type="application/json">[]</script><script src="/cdn-cgi/challenge-platform/h/g/scripts/jsd/x/main.js"></script>',
  });
  assert.match(s, /cf=tidak next=tidak nuxt=ya$/);
});
