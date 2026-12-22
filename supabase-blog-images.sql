-- ============================================================
-- À exécuter UNE FOIS dans Supabase : SQL Editor → New query → Run
-- Crée l'espace PUBLIC « blog-images » pour les images du blog.
-- Tout le monde peut voir une image avec son lien ; seul toi (connecté)
-- peux en ajouter ou en supprimer, dans ton propre dossier.
-- Taille maximale : 5 Mo. Formats : JPEG, PNG, WebP, GIF.
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('blog-images', 'blog-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "blog-images : lire les miennes" on storage.objects;
drop policy if exists "blog-images : ajouter les miennes" on storage.objects;
drop policy if exists "blog-images : supprimer les miennes" on storage.objects;

create policy "blog-images : lire les miennes" on storage.objects
  for select to authenticated
  using (bucket_id = 'blog-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "blog-images : ajouter les miennes" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'blog-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "blog-images : supprimer les miennes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'blog-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
