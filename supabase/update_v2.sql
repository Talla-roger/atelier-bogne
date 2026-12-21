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
