-- ============================================================
-- Calvoi : numéro de la démo vocale et réglages de son chatbot.
-- À exécuter une fois dans le projet Supabase « Dashboard »,
-- après supabase-chatbot.sql. N'enlève et ne change rien d'existant.
--
-- Les conversations vont dans chatbot_conversations (page « /calvoi »
-- ou « /en/calvoi »). Les visiteurs n'ont aucun accès direct à la table.
-- ============================================================
create table if not exists public.calvoi_reglages (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  actif boolean not null default true,
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object' and octet_length(config::text) <= 40000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.calvoi_reglages enable row level security;
revoke all on public.calvoi_reglages from anon, authenticated;
grant select, insert, update on public.calvoi_reglages to authenticated;
grant all on public.calvoi_reglages to service_role;

drop policy if exists "lire mes réglages Calvoi" on public.calvoi_reglages;
create policy "lire mes réglages Calvoi" on public.calvoi_reglages
  for select to authenticated using ((select auth.uid()) = owner);
drop policy if exists "créer mes réglages Calvoi" on public.calvoi_reglages;
create policy "créer mes réglages Calvoi" on public.calvoi_reglages
  for insert to authenticated with check ((select auth.uid()) = owner);
drop policy if exists "modifier mes réglages Calvoi" on public.calvoi_reglages;
create policy "modifier mes réglages Calvoi" on public.calvoi_reglages
  for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);

-- Valeurs de départ, pour le même propriétaire que le chatbot de Stony.
insert into public.calvoi_reglages (owner) select owner from public.chatbot_reglages on conflict (owner) do nothing;
