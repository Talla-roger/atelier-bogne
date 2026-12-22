-- À coller dans Supabase > SQL Editor > Run
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  description text, description_en text,
  type text not null check (type in ('bras','cheviliere','pour_rien')),
  material text not null check (material in ('fil','acier','pierre','argent925','or','cuir')),
  gender text not null check (gender in ('femme','homme','enfant')),
  price int not null check (price >= 0),
  gift boolean not null default false,
  colors text[] not null default '{}', sizes text[] not null default '{}',
  stock int not null default 0 check (stock >= 0),
  images text[] not null default '{}' check (cardinality(images) <= 3),
  active boolean not null default true,
  created_at timestamptz not null default now());
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no text unique not null,
  name text, phone text, whatsapp text, email text, country text, region text, address text,
  items jsonb not null, subtotal int, shipping int, total int,
  status text not null default 'new' check (status in ('new','confirmed','shipped','delivered','cancelled')),
  created_at timestamptz not null default now());

create function public.is_admin() returns boolean language sql security definer stable set search_path = public
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

alter table public.admins enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
create policy "admin lit son statut" on public.admins for select using (user_id = auth.uid());
create policy "public lit annonces actives" on public.products for select using (active or public.is_admin());
create policy "admin ajoute" on public.products for insert with check (public.is_admin());
create policy "admin modifie" on public.products for update using (public.is_admin()) with check (public.is_admin());
create policy "admin supprime" on public.products for delete using (public.is_admin());
-- Commandes : aucun accès public. Seul l'admin lit/modifie ; la création passe par /api/order (clé serveur).
create policy "admin lit commandes" on public.orders for select using (public.is_admin());
create policy "admin modifie commandes" on public.orders for update using (public.is_admin()) with check (public.is_admin());

-- Photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('products','products',true,2000000,array['image/jpeg','image/png','image/webp']) on conflict do nothing;
create policy "photos publiques" on storage.objects for select using (bucket_id = 'products');
create policy "admin envoie photos" on storage.objects for insert with check (bucket_id = 'products' and public.is_admin());
create policy "admin supprime photos" on storage.objects for delete using (bucket_id = 'products' and public.is_admin());

-- Autorisations d'accès à l'API (nécessaires sur les projets récents ; sans danger, les règles RLS ci-dessus restent actives)
grant usage on schema public to anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select on public.admins to authenticated;
grant select, update on public.orders to authenticated;
grant execute on function public.is_admin() to anon, authenticated;


-- ===== Sécurité v2 + zones =====
-- MISE À JOUR v2 – à coller dans Supabase > SQL Editor > Run (une seule fois ; relançable sans danger)

-- 1) Rôles : owner (propriétaire) et manager (gestionnaire)
alter table public.admins add column if not exists role text not null default 'manager' check (role in ('owner','manager'));
alter table public.admins add column if not exists email text;
alter table public.admins add column if not exists created_at timestamptz not null default now();
update public.admins a set email = u.email from auth.users u where u.id = a.user_id and a.email is null;
update public.admins set role = 'owner'
 where user_id = (select user_id from public.admins order by created_at limit 1)
   and not exists (select 1 from public.admins where role = 'owner');

-- 2) Double authentification OBLIGATOIRE côté base de données (aal2 = mot de passe + code)
create or replace function public.is_admin() returns boolean language sql security definer stable set search_path = public
as $$ select coalesce(auth.jwt()->>'aal','') = 'aal2' and exists (select 1 from public.admins where user_id = auth.uid()) $$;
create or replace function public.is_owner() returns boolean language sql security definer stable set search_path = public
as $$ select coalesce(auth.jwt()->>'aal','') = 'aal2' and exists (select 1 from public.admins where user_id = auth.uid() and role = 'owner') $$;
drop policy if exists "owner lit equipe" on public.admins;
create policy "owner lit equipe" on public.admins for select using (public.is_owner());

-- 3) Commandes : nouvelles colonnes + un admin ne peut modifier que le statut et la note
alter table public.orders add column if not exists admin_note text check (char_length(admin_note) <= 1000);
alter table public.orders add column if not exists ip_hash text;
create index if not exists orders_ip_idx on public.orders (ip_hash, created_at);
revoke update on public.orders from authenticated;
grant update (status, admin_note) on public.orders to authenticated;
revoke all on public.orders, public.admins from anon;

-- 4) Limites de taille sur les annonces
alter table public.products drop constraint if exists products_limits;
alter table public.products add constraint products_limits check (
  char_length(coalesce(description,'')) <= 2000 and char_length(coalesce(description_en,'')) <= 2000
  and cardinality(colors) <= 20 and cardinality(sizes) <= 20 and price <= 100000000 and stock <= 100000);

-- 5) Journal d'activité automatique (qui a fait quoi)
create table if not exists public.audit_log (
  id bigint generated always as identity primary key, at timestamptz not null default now(),
  actor uuid, actor_email text, action text, target text, detail text);
alter table public.audit_log enable row level security;
drop policy if exists "owner lit journal" on public.audit_log;
create policy "owner lit journal" on public.audit_log for select using (public.is_owner());
revoke all on public.audit_log from anon; grant select on public.audit_log to authenticated;
create or replace function public.log_change() returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  insert into public.audit_log(actor, actor_email, action, target, detail)
  values (auth.uid(), auth.jwt()->>'email', tg_op, tg_table_name, left(coalesce(r->>'order_no', r->>'name', '') || ' ' || coalesce(r->>'status', ''), 200));
  return coalesce(new, old);
end $$;
drop trigger if exists trg_log_products on public.products;
create trigger trg_log_products after insert or update or delete on public.products for each row execute function public.log_change();
drop trigger if exists trg_log_orders on public.orders;
create trigger trg_log_orders after insert or update or delete on public.orders for each row execute function public.log_change();

-- 6) Photos : l'admin peut aussi remplacer
drop policy if exists "admin modifie photos" on storage.objects;
create policy "admin modifie photos" on storage.objects for update using (bucket_id = 'products' and public.is_admin());

-- 7) Pays / régions de livraison activables par l'administrateur
create table if not exists public.zones (
  kind text not null check (kind in ('country','region')), name text not null, dial text,
  fee int check (fee is null or fee between 0 and 1000000), active boolean not null default true, sort int not null default 0,
  primary key (kind, name));
insert into public.zones (kind, name, dial, fee, sort) values
 ('country','Cameroun','+237',null,1),('country','Canada','+1',10000,2),('country','France','+33',10000,3),('country','États-Unis','+1',10000,4),('country',E'Côte d\'Ivoire','+225',10000,5),
 ('region','Littoral',null,1000,1),('region','Centre',null,1500,2),('region','Adamaoua',null,2000,3),('region','Est',null,2000,4),('region','Extrême-Nord',null,2000,5),
 ('region','Nord',null,2000,6),('region','Nord-Ouest',null,2000,7),('region','Ouest',null,2000,8),('region','Sud',null,2000,9),('region','Sud-Ouest',null,2000,10)
on conflict do nothing;
alter table public.zones enable row level security;
drop policy if exists "zones lisibles" on public.zones; create policy "zones lisibles" on public.zones for select using (true);
drop policy if exists "admin modifie zones" on public.zones; create policy "admin modifie zones" on public.zones for update using (public.is_admin()) with check (public.is_admin());
drop trigger if exists trg_log_zones on public.zones;
create trigger trg_log_zones after update on public.zones for each row execute function public.log_change();

-- 8) Droits d'accès (indispensables sur les projets Supabase récents, y compris pour la fonction serveur "service_role")
grant usage on schema public to anon, authenticated, service_role;
grant select on public.zones to anon, authenticated;
grant update (active, fee) on public.zones to authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on function public.is_admin(), public.is_owner() to anon, authenticated;
-- Mise à jour v3 : notifications, statuts à sens unique, statistiques réinitialisables, nettoyage. Relançable sans danger.
alter table public.orders add column if not exists email_status text;
alter table public.orders add column if not exists lang text not null default 'fr';

-- 1) Un statut ne peut qu'avancer d'un cran (nouvelle → confirmée → expédiée → livrée) ; annulation possible avant livraison ; jamais de retour en arrière
create or replace function public.orders_status_guard() returns trigger language plpgsql as $$
declare flow text[] := array['new','confirmed','shipped','delivered']; o int; n int;
begin
  if new.status is distinct from old.status then
    o := array_position(flow, old.status); n := array_position(flow, new.status);
    if new.status = 'cancelled' then
      if old.status not in ('new','confirmed','shipped') then raise exception 'Transition de statut interdite'; end if;
    elsif o is null or n is null or n <> o + 1 then
      raise exception 'Transition de statut interdite : seul le statut suivant est autorisé';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_orders_status_guard on public.orders;
create trigger trg_orders_status_guard before update on public.orders for each row execute function public.orders_status_guard();
-- Le statut ne se change plus qu'avec la fonction serveur /api/notify (qui prévient le client)
revoke update on public.orders from authenticated;
grant update (admin_note) on public.orders to authenticated;
-- Les suppressions ne sont plus journalisées ligne par ligne (le nettoyage écrit un résumé)
drop trigger if exists trg_log_orders on public.orders;
create trigger trg_log_orders after insert or update on public.orders for each row execute function public.log_change();

-- 2) Réglages (date de réinitialisation des statistiques)
create table if not exists public.settings (key text primary key, value text);
alter table public.settings enable row level security;
drop policy if exists "admin lit reglages" on public.settings; create policy "admin lit reglages" on public.settings for select using (public.is_admin());
drop policy if exists "owner ecrit reglages" on public.settings; create policy "owner ecrit reglages" on public.settings for all using (public.is_owner()) with check (public.is_owner());
grant select, insert, update, delete on public.settings to authenticated;

-- 3) Nettoyage (propriétaire + 2FA uniquement)
create or replace function public.purge_orders(days int) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_owner() then raise exception 'Réservé au propriétaire'; end if;
  if days < 30 then raise exception 'Minimum 30 jours'; end if;
  delete from public.orders where status in ('delivered','cancelled') and created_at < now() - make_interval(days => days);
  get diagnostics n = row_count;
  insert into public.audit_log (actor, actor_email, action, target, detail) values (auth.uid(), auth.jwt()->>'email', 'PURGE_ORDERS', 'orders', n || ' commande(s) de plus de ' || days || ' jours');
  return n;
end $$;
create or replace function public.purge_audit(days int) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_owner() then raise exception 'Réservé au propriétaire'; end if;
  if days < 30 then raise exception 'Minimum 30 jours'; end if;
  delete from public.audit_log where at < now() - make_interval(days => days);
  get diagnostics n = row_count;
  insert into public.audit_log (actor, actor_email, action, target, detail) values (auth.uid(), auth.jwt()->>'email', 'PURGE_AUDIT', 'audit_log', n || ' ligne(s) de plus de ' || days || ' jours');
  return n;
end $$;
revoke execute on function public.purge_orders(int), public.purge_audit(int) from public, anon;
grant execute on function public.purge_orders(int), public.purge_audit(int) to authenticated;
grant all on all tables in schema public to service_role;
