-- Clear stale homepage posko 656. Do not invent a replacement count.
-- Column was integer NOT NULL DEFAULT 0; NULL so APIs cannot keep serving 656.
alter table public.live_stats alter column posko_count drop not null;
alter table public.live_stats alter column posko_count drop default;
update public.live_stats
  set posko_count = null, updated_at = now()
  where id = 1;
