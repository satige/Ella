-- Ella CMS / Supabase Initial Setup
-- Führe dieses Skript im Supabase SQL Editor aus.

-- 1) Tabellen
create table if not exists public.daily_menu (
  id bigint primary key,
  items text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists public.site_content (
  id bigint primary key,
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_emails (
  email text primary key,
  created_at timestamptz not null default now()
);

-- 2) Default-Daten
insert into public.daily_menu (id, items)
values (
  1,
  array[
    '{"name":"Spanakopita mit Salat","price":"8,50 €","image":""}',
    '{"name":"Moussaka nach Hausart","price":"11,90 €","image":""}',
    '{"name":"Horiatiki mit Feta und Oliven","price":"7,90 €","image":""}',
    '{"name":"Gigantes in Tomatensauce","price":"6,90 €","image":""}'
  ]
)
on conflict (id) do nothing;

insert into public.site_content (id, content)
values (
  1,
  '{
    "heroEyebrow":"Hannover, Kattenbrookstrift 173",
    "heroTitle":"Griechische Feinkost für jeden Tag.",
    "heroLead":"Bei Ella finden Sie ausgesuchte Produkte, mediterrane Spezialitäten und ein kleines frisches Tagesmenü in persönlicher Atmosphäre.",
    "businessName":"Ella Griechische Produkte & Feinkost",
    "addressLine1":"Kattenbrookstrift 173",
    "addressLine2":"30539 Hannover, Deutschland",
    "phone":"+49 1590 1448725",
    "email":"[E-Mail ergänzen]",
    "mapsLink":"https://share.google/vrmXGLfOa2gCdiiVt",
    "hours":{
      "monday":"10:00 - 19:00",
      "tuesday":"10:00 - 19:00",
      "wednesday":"10:00 - 19:00",
      "thursday":"10:00 - 19:00",
      "friday":"10:00 - 19:00",
      "saturday":"10:00 - 18:00",
      "sunday":"Geschlossen"
    },
    "gallery":[
      {"src":"/placeholders/olive-counter.svg","caption":"Außenansicht und Eingangsbereich"},
      {"src":"/placeholders/feinkost-shelf.svg","caption":"Feinkost und ausgewählte Produkte"},
      {"src":"/placeholders/menu-board.svg","caption":"Tagesangebot und frische Gerichte"}
    ]
  }'::jsonb
)
on conflict (id) do nothing;

-- 3) Admin-Helferfunktion (serverseitig)
create or replace function public.is_admin_email()
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.admin_emails ae
    where lower(ae.email) = lower(coalesce((auth.jwt() ->> 'email'), ''))
  );
$$;

-- 4) updated_at automatisch pflegen
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'trg_daily_menu_updated_at'
  ) then
    create trigger trg_daily_menu_updated_at
    before update on public.daily_menu
    for each row
    execute function public.set_updated_at();
  end if;

  if not exists (
    select 1 from pg_trigger
    where tgname = 'trg_site_content_updated_at'
  ) then
    create trigger trg_site_content_updated_at
    before update on public.site_content
    for each row
    execute function public.set_updated_at();
  end if;
end $$;

-- 5) RLS einschalten
alter table public.daily_menu enable row level security;
alter table public.site_content enable row level security;
alter table public.admin_emails enable row level security;

-- 6) Policies (idempotent)
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'daily_menu' and policyname = 'daily_menu_public_read'
  ) then
    execute 'create policy daily_menu_public_read on public.daily_menu for select to anon, authenticated using (true)';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'daily_menu' and policyname = 'daily_menu_admin_write'
  ) then
    execute 'create policy daily_menu_admin_write on public.daily_menu for all to authenticated using (public.is_admin_email()) with check (public.is_admin_email())';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'site_content' and policyname = 'site_content_public_read'
  ) then
    execute 'create policy site_content_public_read on public.site_content for select to anon, authenticated using (true)';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'site_content' and policyname = 'site_content_admin_write'
  ) then
    execute 'create policy site_content_admin_write on public.site_content for all to authenticated using (public.is_admin_email()) with check (public.is_admin_email())';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'admin_emails' and policyname = 'admin_emails_no_public_read'
  ) then
    execute 'create policy admin_emails_no_public_read on public.admin_emails for select to authenticated using (false)';
  end if;
end $$;

-- 7) Storage Bucket
insert into storage.buckets (id, name, public)
values ('site-media', 'site-media', true)
on conflict (id) do nothing;

-- 8) Storage Policies (nur Admin darf schreiben)
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'site_media_public_read'
  ) then
    execute 'create policy site_media_public_read on storage.objects for select to anon, authenticated using (bucket_id = ''site-media'')';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'site_media_admin_insert'
  ) then
    execute 'create policy site_media_admin_insert on storage.objects for insert to authenticated with check (bucket_id = ''site-media'' and public.is_admin_email())';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'site_media_admin_update'
  ) then
    execute 'create policy site_media_admin_update on storage.objects for update to authenticated using (bucket_id = ''site-media'' and public.is_admin_email()) with check (bucket_id = ''site-media'' and public.is_admin_email())';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'site_media_admin_delete'
  ) then
    execute 'create policy site_media_admin_delete on storage.objects for delete to authenticated using (bucket_id = ''site-media'' and public.is_admin_email())';
  end if;
end $$;

-- 9) Beispiel: Admin-E-Mails eintragen (anpassen)
-- insert into public.admin_emails (email) values
-- ('du@beispiel.de'),
-- ('kundin@beispiel.de')
-- on conflict do nothing;
