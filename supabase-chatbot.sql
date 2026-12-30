-- ============================================================
-- Chatbot du site : réglages, conversations classées, compteur IA.
-- Déjà exécuté dans le projet Supabase « Dashboard ».
-- Garde ce fichier pour recréer la base au besoin.
--
-- Les visiteurs n'ont AUCUN accès direct à ces tables : tout passe
-- par /api/chat (clé secrète côté serveur). Le tableau de bord lit
-- les conversations, change leur statut et les supprime.
-- ============================================================
create table if not exists public.chatbot_reglages (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  actif boolean not null default true,
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object' and octet_length(config::text) <= 40000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chatbot_conversations (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Classement
  statut text not null default 'nouveau' check (statut in ('nouveau', 'a_rappeler', 'pipeline', 'archive')),
  priorite text not null default 'froid' check (priorite in ('chaud', 'tiede', 'froid')),
  priorite_manuelle text check (priorite_manuelle in ('chaud', 'tiede', 'froid')),
  besoin text,
  secteur text,
  fiche jsonb not null default '{}'::jsonb,
  -- Coordonnées (seulement avec consentement, par le formulaire du chat)
  nom text, entreprise text, courriel text, telephone text,
  consentement_date timestamptz,
  -- Échange
  messages jsonb not null default '[]'::jsonb,
  nb_messages integer not null default 0,
  question text,
  page text,
  essai boolean not null default false,
  ip_hash text,
  jetons_entree integer not null default 0,
  jetons_sortie integer not null default 0
);
create index if not exists chatbot_conv_liste on public.chatbot_conversations (owner, updated_at desc);
create index if not exists chatbot_conv_ip on public.chatbot_conversations (ip_hash, created_at);

-- Nombre d'appels à l'IA par jour : plafonne la dépense.
create table if not exists public.chatbot_usage (
  owner uuid not null references auth.users(id) on delete cascade,
  jour date not null,
  appels integer not null default 0,
  primary key (owner, jour)
);

alter table public.chatbot_reglages enable row level security;
alter table public.chatbot_conversations enable row level security;
alter table public.chatbot_usage enable row level security;

revoke all on public.chatbot_reglages, public.chatbot_conversations, public.chatbot_usage from anon, authenticated;
grant select, insert, update on public.chatbot_reglages to authenticated;
grant select, delete on public.chatbot_conversations to authenticated;
grant update (statut, priorite_manuelle) on public.chatbot_conversations to authenticated;
grant select on public.chatbot_usage to authenticated;
grant all on public.chatbot_reglages, public.chatbot_conversations, public.chatbot_usage to service_role;

drop policy if exists "lire mes réglages de chatbot" on public.chatbot_reglages;
create policy "lire mes réglages de chatbot" on public.chatbot_reglages
  for select to authenticated using ((select auth.uid()) = owner);
drop policy if exists "créer mes réglages de chatbot" on public.chatbot_reglages;
create policy "créer mes réglages de chatbot" on public.chatbot_reglages
  for insert to authenticated with check ((select auth.uid()) = owner);
drop policy if exists "modifier mes réglages de chatbot" on public.chatbot_reglages;
create policy "modifier mes réglages de chatbot" on public.chatbot_reglages
  for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);

drop policy if exists "lire mes conversations" on public.chatbot_conversations;
create policy "lire mes conversations" on public.chatbot_conversations
  for select to authenticated using ((select auth.uid()) = owner);
drop policy if exists "classer mes conversations" on public.chatbot_conversations;
create policy "classer mes conversations" on public.chatbot_conversations
  for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
drop policy if exists "supprimer mes conversations" on public.chatbot_conversations;
create policy "supprimer mes conversations" on public.chatbot_conversations
  for delete to authenticated using ((select auth.uid()) = owner);

drop policy if exists "lire mon compteur" on public.chatbot_usage;
create policy "lire mon compteur" on public.chatbot_usage
  for select to authenticated using ((select auth.uid()) = owner);

-- Réserve un appel IA pour aujourd'hui. Renvoie false si le plafond est atteint.
create or replace function public.chatbot_reserver_appel(p_owner uuid, p_max integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  if p_max <= 0 then return false; end if;
  insert into public.chatbot_usage as u (owner, jour, appels)
  values (p_owner, (now() at time zone 'America/Toronto')::date, 1)
  on conflict (owner, jour) do update set appels = u.appels + 1 where u.appels < p_max
  returning appels into n;
  return n is not null;
end $$;
revoke all on function public.chatbot_reserver_appel(uuid, integer) from public, anon, authenticated;
grant execute on function public.chatbot_reserver_appel(uuid, integer) to service_role;
