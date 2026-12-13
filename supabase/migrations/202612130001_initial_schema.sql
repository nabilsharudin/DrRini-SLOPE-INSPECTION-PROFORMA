create table if not exists public.slope_assets (
  designation text primary key,
  asset_code text not null default 'SL',
  route_code text not null,
  route_name text not null,
  section_code text not null,
  subsection_code text not null,
  bound_code text not null,
  bound_name text not null,
  locality_code text not null,
  locality_name text not null,
  ramp_id text,
  feature_code text,
  feature_name text,
  km numeric(8,3) not null,
  slope_number integer not null,
  created_at timestamptz not null default now()
);

create table if not exists public.inspections (
  id uuid primary key default gen_random_uuid(),
  slope_designation text not null,
  constraint inspections_slope_designation_key unique (slope_designation),
  form_data jsonb not null,
  rx smallint not null check (rx between 1 and 5),
  status text not null default 'draft' check (status in ('draft', 'completed')),
  image_paths text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists inspections_slope_created_idx on public.inspections(slope_designation, created_at desc);

alter table public.slope_assets enable row level security;
alter table public.inspections enable row level security;

revoke all on table public.slope_assets from anon, authenticated;
revoke all on table public.inspections from anon, authenticated;
grant select on table public.slope_assets to anon, authenticated;
grant select, insert, update on table public.inspections to anon, authenticated;

create policy "Public reads slope inventory"
on public.slope_assets for select
to anon, authenticated
using (true);

create policy "Public reads shared inspections"
on public.inspections for select
to anon, authenticated
using (true);

create policy "Public creates shared inspections"
on public.inspections for insert
to anon, authenticated
with check (true);

create policy "Public updates shared inspections"
on public.inspections for update
to anon, authenticated
using (true)
with check (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('inspection-photos', 'inspection-photos', true, 10485760, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "Public uploads inspection photos"
on storage.objects for insert
to anon, authenticated
with check (bucket_id = 'inspection-photos');

create policy "Public reads inspection photos"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'inspection-photos');

insert into public.slope_assets (designation, route_code, route_name, section_code, subsection_code, bound_code, bound_name, locality_code, locality_name, ramp_id, feature_code, feature_name, km, slope_number)
values
  ('SL/SD/P1/P11/EB/IC/2/BSE/1.600/2','SD','Senai - Desaru','P1','P11','EB','East','IC','Interchange','2','BSE','Bandar Senai IC',1.600,2),
  ('SL/SD/P1/P11/EB/ML/-/-/3.750/15','SD','Senai - Desaru','P1','P11','EB','East','ML','Mainline',null,null,null,3.750,15),
  ('SL/SD/P1/P11/WB/ML/-/-/3.600/14','SD','Senai - Desaru','P1','P11','WB','West','ML','Mainline',null,null,null,3.600,14),
  ('SL/PGC/P3/P31/SB/ML/-/-/4.750/12','PGC','PGC','P3','P31','SB','South','ML','Mainline',null,null,null,4.750,12),
  ('SL/PGC/P3/P31/NB/ML/-/-/5.300/13','PGC','PGC','P3','P31','NB','North','ML','Mainline',null,null,null,5.300,13),
  ('SL/SD/P1/P11/EB/ML/-/-/14.400/93','SD','Senai - Desaru','P1','P11','EB','East','ML','Mainline',null,null,null,14.400,93),
  ('SL/SD/P1/P11/EB/ML/-/-/15.140/103','SD','Senai - Desaru','P1','P11','EB','East','ML','Mainline',null,null,null,15.140,103),
  ('SL/SD/P1/P11/EB/ML/-/-/16.800/117','SD','Senai - Desaru','P1','P11','EB','East','ML','Mainline',null,null,null,16.800,117),
  ('SL/SD/P1/P11/WB/ML/-/-/16.900/120','SD','Senai - Desaru','P1','P11','WB','West','ML','Mainline',null,null,null,16.900,120),
  ('SL/SD/P1/P11/WB/ML/-/-/17.150/121','SD','Senai - Desaru','P1','P11','WB','West','ML','Mainline',null,null,null,17.150,121),
  ('SL/SD/P1/P11/WB/ML/-/-/17.300/122','SD','Senai - Desaru','P1','P11','WB','West','ML','Mainline',null,null,null,17.300,122),
  ('SL/SD/P1/P11/EB/ML/-/-/21.4/141','SD','Senai - Desaru','P1','P11','EB','East','ML','Mainline',null,null,null,21.400,141),
  ('SL/SD/P2/P21/WB/ML/-/-/32.675/86','SD','Senai - Desaru','P2','P21','WB','West','ML','Mainline',null,null,null,32.675,86),
  ('SL/SD/P2/P21/EB/ML/-/-/32.680/85','SD','Senai - Desaru','P2','P21','EB','East','ML','Mainline',null,null,null,32.680,85),
  ('SL/SD/P4/P41/EB/ML/-/-/50.020/41','SD','Senai - Desaru','P4','P41','EB','East','ML','Mainline',null,null,null,50.020,41),
  ('SL/SD/P4/P42/EB/ML/-/-/56.3/81','SD','Senai - Desaru','P4','P42','EB','East','ML','Mainline',null,null,null,56.300,81),
  ('SL/SD/P4/P42/WB/ML/-/-/56.3/74','SD','Senai - Desaru','P4','P42','WB','West','ML','Mainline',null,null,null,56.300,74),
  ('SL/SD/P4/P43/EB/ML/-/-/62.600/123','SD','Senai - Desaru','P4','P43','EB','East','ML','Mainline',null,null,null,62.600,123),
  ('SL/SD/P4/P43/WB/ML/-/-/62.6/116','SD','Senai - Desaru','P4','P43','WB','West','ML','Mainline',null,null,null,62.600,116)
on conflict (designation) do update set
  route_code = excluded.route_code,
  route_name = excluded.route_name,
  section_code = excluded.section_code,
  subsection_code = excluded.subsection_code,
  bound_code = excluded.bound_code,
  bound_name = excluded.bound_name,
  locality_code = excluded.locality_code,
  locality_name = excluded.locality_name,
  ramp_id = excluded.ramp_id,
  feature_code = excluded.feature_code,
  feature_name = excluded.feature_name,
  km = excluded.km,
  slope_number = excluded.slope_number;
