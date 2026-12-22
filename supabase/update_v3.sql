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
