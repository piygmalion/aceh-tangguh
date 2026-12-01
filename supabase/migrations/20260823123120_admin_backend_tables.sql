-- Extend super_admin write access to operational backend tables used in the admin console.

do $$
declare
  t text;
  tables text[] := array[
    'live_stats',
    'hazard_status',
    'map_layers',
    'area_feature_meta'
  ];
begin
  foreach t in array tables loop
    if to_regclass('public.' || t) is null then
      continue;
    end if;

    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists %I on public.%I', t || '_insert_super_admin', t);
    execute format('drop policy if exists %I on public.%I', t || '_update_super_admin', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete_super_admin', t);

    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.is_super_admin())',
      t || '_insert_super_admin',
      t
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin())',
      t || '_update_super_admin',
      t
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.is_super_admin())',
      t || '_delete_super_admin',
      t
    );
  end loop;
end $$;
