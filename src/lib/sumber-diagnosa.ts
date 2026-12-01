/**
 * Ringkasan satu baris tentang halaman sumber eksternal yang gagal dibaca, supaya
 * penyebabnya terlihat di ledger dan respons cron (net._http_response) tanpa
 * menyimpan isi halaman. Halaman sumber publik; ringkasan tidak memuat data pribadi.
 */

// Halaman normal BMKG juga memuat skrip `/cdn-cgi/challenge-platform/.../jsd/`,
// jadi penanda itu tidak dipakai. Ini hanya penanda halaman tantangan sungguhan.
const TANDA_TANTANGAN = [/<title>\s*just a moment/i, /cf_chl_opt/i, /attention required/i];

function potong(text: string, max: number): string {
  const satuBaris = text.replace(/\s+/g, " ").trim();
  return satuBaris.length > max ? `${satuBaris.slice(0, max)}…` : satuBaris;
}

export function ringkasHalaman(input: { status: number; contentType?: string | null; text: string }): string {
  const { status, text } = input;
  const type = (input.contentType ?? "").split(";")[0]?.trim() || "?";
  const title = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? text.match(/^#\s+(.+)$/m)?.[1] ?? "";
  const tantangan = TANDA_TANTANGAN.some((re) => re.test(text));
  const nextData = /__NEXT_DATA__|self\.__next_f/.test(text);
  const nuxtData = /id="__NUXT_DATA__"/.test(text);
  return [
    `status=${status}`,
    `type=${type}`,
    `len=${text.length}`,
    `title="${potong(title, 60)}"`,
    `cf=${tantangan ? "ya" : "tidak"}`,
    `next=${nextData ? "ya" : "tidak"}`,
    `nuxt=${nuxtData ? "ya" : "tidak"}`,
  ].join(" ");
}
