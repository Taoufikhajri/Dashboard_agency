'use strict';
/* =========================================================
   Images du blog : téléversement depuis l'éditeur d'article
   - Boutons data-bi-up="cover" (couverture) et "inline" (dans le texte)
   - L'image est réduite dans le navigateur (1600 px, WebP), puis rangée
     dans Supabase Storage (espace public « blog-images »).
   Chargé APRÈS seo.js.
   ========================================================= */

const BI_BUCKET = 'blog-images';
const BI_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const BI_MAX = 5 * 1024 * 1024;                 // 5 Mo après réduction (limite de l'espace)
const BI_SIDE = 1600;                           // plus grand côté, en pixels
let biBusy = false;

function biError(e) {
  const m = String((e && e.message) || e || '');
  if (/bucket not found/i.test(m)) return 'Espace d’images introuvable : exécute supabase-blog-images.sql dans Supabase (SQL Editor).';
  if (/row-level security|unauthorized|jwt/i.test(m)) return 'Accès refusé par Supabase : reconnecte-toi, puis réessaie.';
  if (/exceeded|too large|maximum allowed size/i.test(m)) return 'Image trop grosse (5 Mo maximum).';
  return m || 'Erreur inconnue.';
}

// Réduit l'image. Un GIF est gardé tel quel (sinon il perd son animation).
async function biShrink(file) {
  if (file.type === 'image/gif') return file;
  let bmp;
  try { bmp = await createImageBitmap(file); } catch (e) { throw new Error('Image illisible : essaie en JPEG ou en PNG.'); }
  const k = Math.min(1, BI_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  // Safari ne sait pas créer de WebP : il rend alors un PNG
  const out = await new Promise(r => c.toBlob(r, 'image/webp', 0.85));
  return out && (k < 1 || out.size < file.size) ? out : file;
}

async function biUpload(file) {
  if (!Cloud.user) throw new Error('Connecte-toi à Supabase pour téléverser une image.');
  if (!BI_TYPES.includes(file.type)) throw new Error('Format non accepté : utilise JPEG, PNG, WebP ou GIF.');
  const blob = await biShrink(file);
  if (blob.size > BI_MAX) throw new Error('Image trop grosse (5 Mo maximum).');
  const base = spSlug(file.name.replace(/\.[^.]+$/, '')) || 'image';
  const path = `${Cloud.user.id}/${uid()}-${base}.${blob.type.split('/')[1].replace('jpeg', 'jpg')}`;
  const store = sbs().storage.from(BI_BUCKET);
  const { error } = await store.upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
  if (error) throw error;
  return store.getPublicUrl(path).data.publicUrl;
}

function biPick() {
  return new Promise(resolve => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = BI_TYPES.join(',');
    i.onchange = () => resolve(i.files[0] || null); i.oncancel = () => resolve(null);
    i.click();
  });
}

document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-bi-up]'); if (!b) return;
  e.preventDefault();
  if (biBusy) return toast('Une image est déjà en cours d’envoi…');
  const where = b.dataset.biUp, postId = SP.editId;
  const file = await biPick(); if (!file) return;
  const label = b.textContent;
  biBusy = true; b.disabled = true; b.textContent = '⏳ Envoi…';
  try {
    const url = await biUpload(file);
    const p = SP.posts.find(x => x.id === postId); if (!p) throw new Error('Article introuvable : l’image n’a pas été ajoutée.');
    const open = SP.editId === postId;            // l'éditeur peut avoir changé d'article pendant l'envoi
    if (where === 'cover') {
      p.image_url = url;
      const f = open && $('[data-sp="image_url"]'); if (f) f.value = url;
      toast('Image de couverture ajoutée ✓ Décris-la dans « texte alternatif ».');
    } else {
      const ta = open && $('#sp-contenu'), v = p.contenu || '', alt = 'description de l’image';
      const pos = ta ? ta.selectionStart : v.length;
      const before = v.slice(0, pos).replace(/\n*$/, m => pos && v.slice(0, pos).trim() ? '\n\n' : m);
      p.contenu = `${before}![${alt}](${url})\n\n${v.slice(pos).replace(/^\n+/, '')}`;
      if (ta) { ta.value = p.contenu; ta.focus(); ta.setSelectionRange(before.length + 2, before.length + 2 + alt.length); }
      toast('Image ajoutée ✓ Remplace « description de l’image » par une vraie description.');
    }
    if (open) spMarkDirty(p); else await savePost(p, true);
  } catch (err) { toast('⚠ ' + biError(err)); }
  biBusy = false; b.disabled = false; b.textContent = label;
});
