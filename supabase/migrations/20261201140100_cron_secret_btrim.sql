-- Perbaikan bug Fase 5 (C16). Job pg_cron overlay dan GC media memeriksa secret Vault
-- dengan btrim, tetapi header Authorization memakai nilai mentah. Secret dengan spasi atau
-- baris baru di ujung membuat rute membalas 401 setiap kali dan job gagal diam-diam.
-- Job cuaca dan daily brief sudah memakai btrim. Isi job lain tidak berubah.
-- Tidak ada nilai bearer di berkas ini.

select cron.unschedule(jobid)
from cron.job
where jobname = 'overlay-live-refresh';

select cron.schedule(
  'overlay-live-refresh',
  '*/15 * * * *',
  $overlay_refresh$
  do $overlay_job$
  begin
    -- Missing or blank vault secret: do nothing. Never post without Authorization.
    if not exists (
      select decrypted_secret from vault.decrypted_secrets where name = 'overlay_cron_secret'
      and decrypted_secret is not null
      and btrim(decrypted_secret) <> ''
    ) then
      return;
    end if;

    perform net.http_post(
      url := 'https://aceh-tangguh.vercel.app/api/cron/overlay-live',
      body := '{}'::jsonb,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (
          select btrim(decrypted_secret) from vault.decrypted_secrets where name = 'overlay_cron_secret'
        )
      ),
      timeout_milliseconds := 70000
    );
  end
  $overlay_job$;
  $overlay_refresh$
);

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
          select btrim(decrypted_secret) from vault.decrypted_secrets where name = 'laporan_cron_secret'
        )
      ),
      timeout_milliseconds := 70000
    );
  end
  $laporan_media_gc_job$;
  $laporan_media_gc$
);
