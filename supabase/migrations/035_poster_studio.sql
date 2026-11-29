-- 035: poster studio. one saved design per shop (style, words, color, size),
-- plus an optional uploaded poster that we put the live qr on top of

create table if not exists poster_designs (
  shop_id uuid primary key references shops on delete cascade,
  style text not null default 'stack'
    check (style in ('stack', 'receipt', 'ticket', 'swiss', 'board', 'facts', 'flap', 'notif', 'own')),
  headline text check (length(headline) <= 60),   -- null = use the one built from the reward
  cta text check (length(cta) <= 40),             -- null = "Scan to join"
  color text check (color ~ '^#[0-9A-Fa-f]{6}$'), -- null = the card color
  -- how the base color turns into background, text and accent (see web/src/lib/poster.ts)
  scheme text not null default 'bold' check (scheme in ('bold', 'soft', 'deep', 'paper', 'pop', 'duo')),
  font text not null default 'grotesk' check (font in ('grotesk', 'clean', 'space', 'heavy', 'condensed', 'wide',
    'serif', 'elegant', 'display', 'editorial', 'mono', 'script', 'marker', 'retro')),
  size text not null default 'letter',
  width_in numeric(4, 1) check (width_in between 3 and 48),   -- only for custom sizes
  height_in numeric(4, 1) check (height_in between 3 and 48),
  -- upload your own
  upload_path text,
  upload_aspect numeric(6, 4),
  qr_spot smallint not null default 8 check (qr_spot between 0 and 8),
  qr_size smallint not null default 1 check (qr_size between 0 and 2),
  qr_frame smallint not null default 0 check (qr_frame between 0 and 2),
  updated_at timestamptz not null default now()
);
alter table poster_designs enable row level security;

-- staff can see it (they print it), owners and managers change it
drop policy if exists "staff see poster" on poster_designs;
create policy "staff see poster" on poster_designs for select
  using (exists (select 1 from shop_members where shop_id = poster_designs.shop_id and user_id = auth.uid()));
drop policy if exists "managers add poster" on poster_designs;
create policy "managers add poster" on poster_designs for insert
  with check (exists (select 1 from shop_members where shop_id = poster_designs.shop_id and user_id = auth.uid() and role in ('owner', 'manager')));
drop policy if exists "managers edit poster" on poster_designs;
create policy "managers edit poster" on poster_designs for update
  using (exists (select 1 from shop_members where shop_id = poster_designs.shop_id and user_id = auth.uid() and role in ('owner', 'manager')))
  with check (exists (select 1 from shop_members where shop_id = poster_designs.shop_id and user_id = auth.uid() and role in ('owner', 'manager')));

-- uploaded posters live in a private bucket, one folder per shop: <shop_id>/<file>
insert into storage.buckets (id, name, public) values ('posters', 'posters', false)
  on conflict (id) do nothing;

drop policy if exists "staff read posters" on storage.objects;
create policy "staff read posters" on storage.objects for select to authenticated
  using (bucket_id = 'posters' and exists (
    select 1 from shop_members where shop_id::text = (storage.foldername(name))[1] and user_id = auth.uid()));
drop policy if exists "managers upload posters" on storage.objects;
create policy "managers upload posters" on storage.objects for insert to authenticated
  with check (bucket_id = 'posters' and exists (
    select 1 from shop_members where shop_id::text = (storage.foldername(name))[1] and user_id = auth.uid() and role in ('owner', 'manager')));
drop policy if exists "managers replace posters" on storage.objects;
create policy "managers replace posters" on storage.objects for update to authenticated
  using (bucket_id = 'posters' and exists (
    select 1 from shop_members where shop_id::text = (storage.foldername(name))[1] and user_id = auth.uid() and role in ('owner', 'manager')));
drop policy if exists "managers delete posters" on storage.objects;
create policy "managers delete posters" on storage.objects for delete to authenticated
  using (bucket_id = 'posters' and exists (
    select 1 from shop_members where shop_id::text = (storage.foldername(name))[1] and user_id = auth.uid() and role in ('owner', 'manager')));
