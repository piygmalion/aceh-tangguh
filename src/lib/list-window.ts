/** Offset window for list pagers. Empty catalogues show 0–0, not 1–0. */
export function listWindow(page: number, pageSize: number, total: number) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  // Halaman melewati akhir daftar (?page=5 untuk 12 baris) tidak berisi apa pun:
  // tampilkan 0–0, bukan "41–12".
  if (from > total) return { from: 0, to: 0, total };
  const to = Math.min(page * pageSize, total);
  return { from, to, total };
}
