const SATUAN_RP: ReadonlyArray<readonly [number, string]> = [
  [1e12, "Triliun"],
  [1e9, "Miliar"],
  [1e6, "Juta"],
];

/** Compact Rupiah: Rp 176,2 Miliar / Rp 45,3 Juta */
export function formatRpCompact(n: number, locale = "id-ID"): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  const fmt = (v: number) =>
    v.toLocaleString(locale, { maximumFractionDigits: 1, minimumFractionDigits: 0 });
  for (let i = 0; i < SATUAN_RP.length; i++) {
    const [unit, label] = SATUAN_RP[i];
    if (abs < unit) continue;
    const rounded = Math.round((abs / unit) * 10) / 10;
    // 999.960.000 dibulatkan jadi 1.000 Juta; naikkan ke satuan berikutnya (1 Miliar).
    if (rounded >= 1000 && i > 0) {
      const [up, upLabel] = SATUAN_RP[i - 1];
      return `${sign}Rp ${fmt(abs / up)} ${upLabel}`;
    }
    return `${sign}Rp ${fmt(abs / unit)} ${label}`;
  }
  // 999.999 tetap ditulis penuh; pembulatan ke Juta baru dimulai dari 1.000.000.
  return `${sign}Rp ${abs.toLocaleString(locale)}`;
}

export function formatRpFull(n: number, locale = "id-ID"): string {
  return `Rp ${n.toLocaleString(locale)}`;
}

export function pctOf(part: number, total: number): number {
  if (!total) return 0;
  return (part / total) * 100;
}
