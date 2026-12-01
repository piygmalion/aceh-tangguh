-- Perbaikan lahan_ha (temuan C16/P5-06). Dulu server menimpa lahan_ha dengan total
-- sawah + lahan + kebun + hutan + kolam, padahal form memakai lahan_ha sebagai kategori
-- "Lahan" tersendiri. Sekarang lahan_ha tetap kategori, dan total untuk DIBI disimpan di
-- kolom baru lahan_total_ha.

alter table public.kejadian_dampak
  add column if not exists lahan_total_ha double precision;

comment on column public.kejadian_dampak.lahan_ha is
  'Kategori "Lahan" (Ha) seperti diisi di form dampak. Bukan total.';
comment on column public.kejadian_dampak.lahan_total_ha is
  'Total lahan terdampak (Ha): sawah + lahan + kebun + hutan + kolam. Diisi server untuk DIBI.';

-- Baris lama: lahan_ha berisi total. Pindahkan ke lahan_total_ha dan kembalikan kategori
-- Lahan sebagai selisihnya. Hanya baris yang belum punya lahan_total_ha (aman diulang).
update public.kejadian_dampak
set lahan_total_ha = lahan_ha,
    lahan_ha = nullif(
      greatest(
        lahan_ha - (coalesce(sawah_ha, 0) + coalesce(kebun_ha, 0)
                    + coalesce(hutan_ha, 0) + coalesce(kolam_ha, 0)),
        0
      ),
      0
    )
where lahan_total_ha is null
  and lahan_ha is not null;
