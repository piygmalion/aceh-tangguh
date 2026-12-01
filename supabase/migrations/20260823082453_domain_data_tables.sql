-- Aceh Tangguh: domain data tables (geometry polygons stay in PMTiles/fixtures)

create table if not exists public.kejadian_bencana (
  id text primary key,
  jenis_bencana text not null,
  hari_tanggal text,
  kabupaten text,
  kecamatan text,
  desa text,
  longitude double precision,
  latitude double precision,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists kejadian_bencana_jenis_idx on public.kejadian_bencana (jenis_bencana);
create index if not exists kejadian_bencana_kab_idx on public.kejadian_bencana (kabupaten);
create index if not exists kejadian_bencana_kec_idx on public.kejadian_bencana (kecamatan);

create table if not exists public.marker_features (
  id text primary key,
  layer text not null,
  title text,
  status text,
  kabupaten text,
  longitude double precision not null,
  latitude double precision not null,
  properties jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists marker_features_layer_idx on public.marker_features (layer);
create index if not exists marker_features_kab_idx on public.marker_features (kabupaten);

create table if not exists public.anggaran_analisis (
  tahun int primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.anggaran_kegiatan (
  id text primary key,
  tahun int not null references public.anggaran_analisis (tahun) on delete cascade,
  nama text,
  skpd text,
  fase text,
  kategori text,
  total_rp double precision,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists anggaran_kegiatan_tahun_idx on public.anggaran_kegiatan (tahun);

create table if not exists public.publikasi_meta (
  id int primary key default 1 check (id = 1),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.publikasi (
  slug text primary key,
  title text not null,
  description text,
  published_at timestamptz,
  tags text[] not null default '{}'::text[],
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists publikasi_published_at_idx on public.publikasi (published_at desc);

create table if not exists public.r3p_summary (
  id int primary key default 1 check (id = 1),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.irbi_documents (
  key text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.data_documents (
  key text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- RLS
alter table public.kejadian_bencana enable row level security;
alter table public.marker_features enable row level security;
alter table public.anggaran_analisis enable row level security;
alter table public.anggaran_kegiatan enable row level security;
alter table public.publikasi_meta enable row level security;
alter table public.publikasi enable row level security;
alter table public.r3p_summary enable row level security;
alter table public.irbi_documents enable row level security;
alter table public.data_documents enable row level security;

drop policy if exists kejadian_bencana_select on public.kejadian_bencana;
create policy kejadian_bencana_select on public.kejadian_bencana
  for select to anon, authenticated using (true);

drop policy if exists marker_features_select on public.marker_features;
create policy marker_features_select on public.marker_features
  for select to anon, authenticated using (true);

drop policy if exists anggaran_analisis_select on public.anggaran_analisis;
create policy anggaran_analisis_select on public.anggaran_analisis
  for select to anon, authenticated using (true);

drop policy if exists anggaran_kegiatan_select on public.anggaran_kegiatan;
create policy anggaran_kegiatan_select on public.anggaran_kegiatan
  for select to anon, authenticated using (true);

drop policy if exists publikasi_meta_select on public.publikasi_meta;
create policy publikasi_meta_select on public.publikasi_meta
  for select to anon, authenticated using (true);

drop policy if exists publikasi_select on public.publikasi;
create policy publikasi_select on public.publikasi
  for select to anon, authenticated using (true);

drop policy if exists r3p_summary_select on public.r3p_summary;
create policy r3p_summary_select on public.r3p_summary
  for select to anon, authenticated using (true);

drop policy if exists irbi_documents_select on public.irbi_documents;
create policy irbi_documents_select on public.irbi_documents
  for select to anon, authenticated using (true);

drop policy if exists data_documents_select on public.data_documents;
create policy data_documents_select on public.data_documents
  for select to anon, authenticated using (true);
