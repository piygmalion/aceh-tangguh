/**
 * Status HTTP cron overlay.
 * 503 bila ada lapisan atau prakiraan maritim yang gagal.
 * Sumber peringatan gelombang BMKG sering ditolak Cloudflare dari IP server
 * (di luar kendali kita), jadi kegagalannya hanya menandai respons "terdegradasi":
 * tetap 200 agar alarm cron tidak merah terus, tetapi `degraded: true` di body
 * dan workflow cadangan menulis peringatan (annotation) di run.
 * pg_cron tetap mencatat sukses SQL saat net.http_post mengantri;
 * kode ini membuat net._http_response.status_code dan curl melihat kegagalan.
 */

export function overlayCronResponseStatus(input: {
  layers: { ok: boolean }[];
  maritimeOk: boolean;
}): 200 | 503 {
  const layersOk = input.layers.length > 0 && input.layers.every((layer) => layer.ok);
  if (layersOk && input.maritimeOk) return 200;
  return 503;
}
