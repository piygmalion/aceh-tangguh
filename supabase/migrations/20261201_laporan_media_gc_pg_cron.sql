-- Audit backend 2026-12-01, temuan #9. Pemilik meminta "bersihkan media laporan" (thread proyek).
-- GC media laporan tidak pernah jalan: workflow laporan-media-gc.yml selalu skipped dan
-- Vercel tidak punya LAPORAN_CRON_SECRET. pg_cron menjadi jalur utama, seperti overlay dan cuaca.
-- Tidak ada nilai bearer di berkas ini. Secret disimpan di Vault sebagai laporan_cron_secret
-- (nilai sama dengan Vercel LAPORAN_CRON_SECRET). Tanpa baris Vault itu job tidak memanggil apa pun.
-- Job hanya memanggil rute GC (media tanpa rujukan dan lebih tua dari 48 jam), bukan rute WhatsApp.

-- pg_net dan pg_cron sudah dipasang oleh 20261027_overlay_live_pg_cron.sql.

select cron.unschedule(jobid)
from cron.job
where jobname = 'laporan-media-gc-daily';

select cron.schedule(
  'laporan-media-gc-daily',
  '0 20 * * *',
  $laporan_media_gc$
  do $laporan_media_gc_job$
  begin
    if not exists (
      select decrypted_secret from vault.decrypted_secrets where name = 'laporan_cron_secret'
      and decrypted_secret is not null
      and btrim(decrypted_secret) <> ''
    ) then
      return;
    end if;

    perform net.http_post(
      url := 'https://aceh-tangguh.vercel.app/api/cron/laporan-media-gc',
      body := '{}'::jsonb,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (
          select decrypted_secret from vault.decrypted_secrets where name = 'laporan_cron_secret'
        )
      ),
      timeout_milliseconds := 70000
    );
  end
  $laporan_media_gc_job$;
  $laporan_media_gc$
);
