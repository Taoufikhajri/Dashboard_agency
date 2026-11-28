-- =====================================================================
-- Stony Automation — 📝 Blog et réglages SEO
-- À exécuter UNE fois dans Supabase : SQL Editor → New query → Run
-- Tables privées : seul toi (connecté) peux lire et modifier.
-- Les pages publiques /blog passent par la fonction serveur /api/blog
-- qui ne montre que les articles « publié ».
-- =====================================================================

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 90),
  titre text not null,
  mot_cle text,
  meta_titre text,
  meta_description text,
  extrait text,
  contenu text not null default '',
  image_url text,
  image_alt text,
  categorie text,
  statut text not null default 'brouillon' check (statut in ('brouillon', 'publie')),
  publie_le timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists posts_pub_idx on public.posts (statut, publie_le desc);

create table if not exists public.blog_settings (
  owner uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  nom text default 'Blog Stony Automation',
  description text default 'Conseils concrets pour automatiser la paperasse et utiliser l’IA dans les PME du Québec.',
  auteur text default 'Taoufik',
  auteur_bio text default 'Ingénieur en électromécanique, 15 ans en maintenance industrielle, fondateur de Stony Automation à Trois-Rivières.',
  cta_titre text default 'Combien d’heures votre entreprise perd-elle chaque semaine?',
  cta_texte text default 'Réservez un appel gratuit de 30 minutes : on repère ce qui peut être automatisé chez vous.',
  cta_bouton text default 'Réserver mon appel gratuit →',
  cta_url text default '/site/#diagnostic',
  google_verification text,
  updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['posts','blog_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner_all" on public.%I', t);
    execute format('create policy "owner_all" on public.%I for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid())', t);
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
  end loop;
end $$;
