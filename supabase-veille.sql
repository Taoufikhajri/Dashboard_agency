-- ============================================================
-- ☀️ Veille du matin : un rapport par jour, déposé par l'agent.
-- Déjà exécuté dans le projet Supabase « Dashboard ».
-- Garde ce fichier pour recréer la base au besoin.
--
-- Le tableau de bord peut seulement LIRE ses propres rapports.
-- Aucun droit d'écriture n'est donné au navigateur.
-- ============================================================
create table if not exists public.veille_rapports (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  jour date not null,
  titre text not null check (length(titre) between 1 and 200),
  contenu text not null check (length(contenu) between 1 and 12000),
  created_at timestamptz not null default now(),
  unique (owner, jour)
);
alter table public.veille_rapports enable row level security;
revoke all on public.veille_rapports from anon, authenticated;
grant select on public.veille_rapports to authenticated;
drop policy if exists "lire mes rapports de veille" on public.veille_rapports;
create policy "lire mes rapports de veille" on public.veille_rapports
  for select to authenticated using ((select auth.uid()) = owner);

-- Thèmes choisis dans le tableau de bord (veille-themes.js), relus par l'agent chaque matin.
create table if not exists public.veille_reglages (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  themes jsonb not null check (jsonb_typeof(themes) = 'array' and jsonb_array_length(themes) <= 14 and octet_length(themes::text) <= 20000),
  updated_at timestamptz not null default now()
);
alter table public.veille_reglages enable row level security;
revoke all on public.veille_reglages from anon, authenticated;
grant select, insert, update on public.veille_reglages to authenticated;
drop policy if exists "lire mes réglages de veille" on public.veille_reglages;
create policy "lire mes réglages de veille" on public.veille_reglages
  for select to authenticated using ((select auth.uid()) = owner);
drop policy if exists "créer mes réglages de veille" on public.veille_reglages;
create policy "créer mes réglages de veille" on public.veille_reglages
  for insert to authenticated with check ((select auth.uid()) = owner);
drop policy if exists "modifier mes réglages de veille" on public.veille_reglages;
create policy "modifier mes réglages de veille" on public.veille_reglages
  for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
