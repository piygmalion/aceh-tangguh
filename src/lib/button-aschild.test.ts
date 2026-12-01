import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "../components/ui/button";

// Uji manual 1 Des 2026: detail kejadian SIK crash ("Application error") karena
// <Button asChild> mengirim [null, child] ke Slot radix (>= 1.2 menolak anak ganda).
describe("Button asChild", () => {
  it("renders the single child element instead of throwing", () => {
    const html = renderToStaticMarkup(
      createElement(Button, { asChild: true, variant: "outline", size: "sm" }, createElement("a", { href: "/x" }, "Cetak")),
    );
    assert.match(html, /^<a [^>]*href="\/x"[^>]*>Cetak<\/a>$/);
    assert.doesNotMatch(html, /<button/);
  });

  it("keeps the trash icon on non-asChild destructive buttons", () => {
    const html = renderToStaticMarkup(createElement(Button, { variant: "destructive" }, "Hapus"));
    assert.match(html, /^<button[^>]*><svg/);
  });
});
