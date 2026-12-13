/**
 * Status HTTP cron overlay.
 * 503 bila ada lapisan yang gagal, atau semua kode prakiraan maritim gagal.
 * Sumber BMKG (peringatan gelombang dan sebagian kode maritim) sering ditolak
 * Cloudflare dari IP server, di luar kendali kita. Kegagalan sebagian itu hanya
 * menandai respons "terdegradasi": tetap 200 agar alarm cron tidak merah terus,
 * cache lama untuk kode yang gagal tetap dipakai, tetapi `degraded: true` di body
 * dan workflow cadangan menulis peringatan (annotation) di run.
 * pg_cron tetap mencatat sukses SQL saat net.http_post mengantri;
 * kode ini membuat net._http_response.status_code dan curl melihat kegagalan.
 */

export function overlayCronResponseStatus(input: {
  layers: { ok: boolean }[];
  maritime: { ok: number; failed: number };
}): 200 | 503 {
  const layersOk = input.layers.length > 0 && input.layers.every((layer) => layer.ok);
  const maritimeAllFailed = input.maritime.failed > 0 && input.maritime.ok === 0;
  if (layersOk && !maritimeAllFailed) return 200;
  return 503;
}

/** 200 tetapi ada sumber yang gagal sebagian (peringatan gelombang atau sebagian kode maritim). */
export function overlayCronDegraded(input: {
  status: 200 | 503;
  warningsOk: boolean;
  maritimeFailed: number;
}): boolean {
  return input.status === 200 && (!input.warningsOk || input.maritimeFailed > 0);
}
