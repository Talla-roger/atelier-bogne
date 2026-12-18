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
