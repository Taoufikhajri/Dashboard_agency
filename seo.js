'use strict';
/* =========================================================
   🔎 SEO & BLOG
   - Articles : éditeur Markdown, score SEO en direct (comme Yoast),
     aperçu Google, rédaction par Yaman, publication sur /blog
   - Idées : sujets d'articles pour le référencement local
   - Audit : vérifie la landing page, le blog, robots.txt, sitemap.xml
   - Réglages : nom du blog, auteur, appel à l'action, Google
   Données : tables Supabase posts + blog_settings (supabase-blog.sql)
   ========================================================= */
NAV.splice(NAV.findIndex(n => n[0] === 'projets'), 0, ['seo', 'SEO & Blog', '🔎']);

const SP = { tab: 'articles', loaded: false, loading: false, missing: false, error: '', posts: [], settings: null, editId: null, view: 'seo', dirty: false, audit: null, auditing: false, busy: '' };
const sbs = () => Cloud.client;
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const spSlug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90) || 'article';
const BLOG_CATS = ['Automatisation', 'Intelligence artificielle', 'Construction', 'Maintenance / GMAO', 'Gestion de PME', 'Études de cas'];

async function loadSeo(force) {
  if (!Cloud.client || !Cloud.user || SP.loading || (SP.loaded && !force)) return;
  SP.loading = true; SP.error = '';
  try {
    const [p, s] = await Promise.all([
      sbs().from('posts').select('*').order('updated_at', { ascending: false }),
      sbs().from('blog_settings').select('*').maybeSingle()
    ]);
    const err = p.error || s.error;
    if (err) { SP.missing = /relation|does not exist|schema cache|PGRST205|42P01|Could not find/i.test(err.message + (err.code || '')); if (!SP.missing) SP.error = err.message; }
    else { SP.missing = false; SP.posts = p.data || []; SP.settings = s.data || null; SP.loaded = true; }
  } catch (e) { SP.error = e.message; }
  SP.loading = false;
  if (location.hash === '#seo' && !document.activeElement.matches('input,textarea,select')) render();
}
{
  let started = false;
  setInterval(() => { if (Cloud.user && !started) { started = true; loadSeo(); } if (!Cloud.user) { started = false; SP.loaded = false; } }, 1600);
}

/* ---------- Analyse SEO d'un article ---------- */
function words(t) { return BlogMd.plainText(t).split(/\s+/).filter(Boolean); }
function seoChecks(p) {
  const kw = norm(p.mot_cle).trim();
  const text = p.contenu || '';
  const plain = norm(BlogMd.plainText(text));
  const w = words(text); const n = w.length;
  const metaT = p.meta_titre || `${p.titre} | Stony Automation`;
  const metaD = p.meta_description || '';
  const heads = (text.match(/^#{2,4}\s+.+$/gm) || []);
  const firstPara = norm(BlogMd.plainText(text.split(/\n\s*\n/).find(b => b.trim() && !/^#/.test(b.trim())) || ''));
  const occ = kw ? (plain.match(new RegExp('\\b' + kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g')) || []).length : 0;
  const density = kw && n ? occ * kw.split(/\s+/).length / n * 100 : 0;
  const links = [...text.matchAll(/\[[^\]]+\]\(([^)\s]+)\)/g)].map(m => m[1]);
  const internal = links.filter(u => /^\/(site|blog|f)\b/.test(u) || u.startsWith(location.origin));
  const external = links.filter(u => /^https?:\/\//.test(u) && !u.startsWith(location.origin));
  const sentences = BlogMd.plainText(text).split(/[.!?]+\s/).filter(x => x.trim().split(/\s+/).length > 2);
  const avgS = sentences.length ? Math.round(sentences.reduce((a, s) => a + s.trim().split(/\s+/).length, 0) / sentences.length) : 0;
  const imgs = (text.match(/!\[([^\]]*)\]/g) || []); const imgNoAlt = imgs.filter(x => x === '![]').length;
  const C = [];
  const add = (ok, w8, label, tip, warn) => C.push({ ok: ok === true ? 2 : ok === 'warn' ? 1 : 0, w: w8, label, tip });
  add(!!kw, 3, 'Mot-clé principal choisi', 'Choisis l’expression que les gens tapent dans Google (ex. : « automatiser soumissions construction »).');
  add(kw && norm(p.titre).includes(kw), 3, 'Mot-clé dans le titre', 'Place le mot-clé dans le titre, idéalement au début.');
  add(metaT.length >= 30 && metaT.length <= 60 ? true : metaT.length <= 65 ? 'warn' : false, 2, `Titre Google : ${metaT.length} caractères (idéal 30 à 60)`, 'Google coupe les titres trop longs.');
  add(metaD.length >= 120 && metaD.length <= 158 ? true : metaD.length >= 70 ? 'warn' : false, 2, `Méta-description : ${metaD.length} caractères (idéal 120 à 158)`, 'C’est le texte gris sous le titre dans Google : il donne envie de cliquer.');
  add(kw && norm(metaD).includes(kw), 2, 'Mot-clé dans la méta-description', 'Google met le mot-clé en gras dans les résultats.');
  add(kw && p.slug && p.slug.includes(spSlug(kw)) ? true : kw && kw.split(/\s+/).some(x => x.length > 3 && p.slug.includes(spSlug(x))) ? 'warn' : false, 1, 'Mot-clé dans l’adresse (URL)', 'Une adresse courte avec le mot-clé, ex. /blog/automatiser-soumissions.');
  add(kw && firstPara.includes(kw), 2, 'Mot-clé dans le premier paragraphe', 'Dis tout de suite de quoi parle l’article.');
  add(n >= 800 ? true : n >= 500 ? 'warn' : false, 3, `Longueur : ${n} mots (idéal 800 et plus)`, 'Les articles complets se classent mieux. Ajoute des exemples, une FAQ, des étapes.');
  add(heads.length >= 3 ? true : heads.length >= 1 ? 'warn' : false, 2, `Sous-titres : ${heads.length} (au moins 3 « ## »)`, 'Découpe en sections avec ## pour Google et pour la lecture sur cellulaire.');
  add(kw && heads.some(h => norm(h).includes(kw)) ? true : kw && heads.some(h => kw.split(/\s+/).filter(x => x.length > 3).some(x => norm(h).includes(x))) ? 'warn' : false, 1, 'Mot-clé dans un sous-titre', 'Reprends le mot-clé (ou une variante) dans au moins un ##.');
  add(!kw ? false : density >= 0.5 && density <= 2.5 ? true : density > 0 ? 'warn' : false, 2, `Densité du mot-clé : ${density.toFixed(1)} % (${occ} fois, idéal 0,5 à 2,5 %)`, density > 2.5 ? 'Trop répété : Google peut voir ça comme du bourrage. Utilise des synonymes.' : 'Répète naturellement le mot-clé quelques fois.');
  add(internal.length >= 1 ? true : false, 3, `Liens vers ton site : ${internal.length}`, 'Ajoute au moins un lien vers /site/#diagnostic ou un autre article : c’est ce qui transmet l’autorité à ta landing page.');
  add(external.length >= 1 ? true : 'warn', 1, `Liens vers des sources externes : ${external.length}`, 'Un lien vers une source fiable (gouvernement, étude) renforce la crédibilité.');
  add(safeHttp(p.image_url) && p.image_alt ? true : safeHttp(p.image_url) ? 'warn' : false, 1, 'Image de couverture avec texte alternatif', 'Ajoute une image (lien https) et décris-la dans « texte alternatif ».');
  add(imgNoAlt === 0, 1, `Images dans le texte avec description : ${imgs.length - imgNoAlt}/${imgs.length}`, 'Écris ![description](lien) plutôt que ![](lien).');
  add(!avgS ? 'warn' : avgS <= 20 ? true : avgS <= 25 ? 'warn' : false, 1, `Phrases : ${avgS || '—'} mots en moyenne (idéal 20 ou moins)`, 'Des phrases courtes se lisent mieux sur cellulaire.');
  add((p.extrait || '').length >= 60, 1, 'Extrait (résumé sur la page du blog)', 'Deux phrases qui donnent envie de lire.');
  const max = C.reduce((a, c) => a + c.w * 2, 0), got = C.reduce((a, c) => a + c.w * c.ok, 0);
  return { checks: C, score: Math.round(got / max * 100), n, metaT, metaD };
}
const safeHttp = u => /^https?:\/\//i.test(String(u || ''));
const scoreColor = s => s >= 80 ? 'green' : s >= 55 ? 'orange' : 'red';

/* ---------- Vue principale ---------- */
VIEWS.seo = () => {
  if (!Cloud.user) return '<div class="info">🔎 Le blog fonctionne en mode en ligne : connecte-toi au tableau de bord.</div>';
  if (SP.missing) return `<div class="card tn-setup"><h2>🔎 Activer le blog et le SEO</h2><ol><li>Ouvre <b>Supabase</b> → <b>SQL Editor</b> → <b>New query</b>.</li><li>Colle tout le contenu du fichier <b>supabase-blog.sql</b> (dans ton dépôt GitHub), puis clique <b>Run</b>.</li><li>Reviens ici et clique « J’ai terminé ».</li></ol><button class="btn primary" data-sp-reload>✓ J’ai terminé</button></div>`;
  if (!SP.loaded) { loadSeo(); return `<div class="card empty">${SP.error ? `<div class="info err">${esc(SP.error)}</div><button class="btn" data-sp-reload>Réessayer</button>` : '⏳ Chargement…'}</div>`; }
  const tabs = [['articles', `📝 Articles (${SP.posts.length})`], ['idees', '💡 Idées d’articles'], ['audit', '🩺 Audit SEO du site'], ['reglages', '⚙️ Réglages']];
  const body = SP.tab === 'idees' ? ideasTab() : SP.tab === 'audit' ? auditTab() : SP.tab === 'reglages' ? seoSettingsTab() : articlesTab();
  return `<div class="tn-tabs">${tabs.map(([k, l]) => `<button class="tn-tab ${SP.tab === k ? 'on' : ''}" data-sp-tab="${k}">${l}</button>`).join('')}<span class="sp"></span><a class="btn small" href="/blog" target="_blank" rel="noopener">🌐 Voir le blog</a><button class="btn small" data-sp-reload title="Actualiser">↻</button></div>${body}`;
};

/* ---------- Articles ---------- */
function articlesTab() {
  const p = SP.posts.find(x => x.id === SP.editId);
  if (p) return postEditor(p);
  const pub = SP.posts.filter(x => x.statut === 'publie');
  const avg = SP.posts.length ? Math.round(SP.posts.reduce((a, x) => a + seoChecks(x).score, 0) / SP.posts.length) : 0;
  const last = pub.map(x => x.publie_le).sort().pop();
  const days = last ? Math.floor((Date.now() - Date.parse(last)) / 86400000) : null;
  return `<div class="grid kpis">
    <div class="card kpi"><div class="label">Articles publiés</div><div class="value">${pub.length}</div><div class="sub">${SP.posts.length - pub.length} brouillon(s)</div></div>
    <div class="card kpi"><div class="label">Score SEO moyen</div><div class="value">${avg} %</div></div>
    <div class="card kpi"><div class="label">Dernière publication</div><div class="value">${days === null ? '—' : days === 0 ? 'aujourd’hui' : days + ' j'}</div><div class="sub">objectif : 1 article par semaine</div></div>
    <div class="card kpi"><div class="label">Mots publiés</div><div class="value">${pub.reduce((a, x) => a + words(x.contenu).length, 0).toLocaleString('fr-CA')}</div></div>
  </div>
  ${days !== null && days > 10 ? '<div class="info warn small">⏰ Plus de 10 jours sans nouvel article : la régularité compte pour Google. Va dans « 💡 Idées » pour un sujet rapide.</div>' : ''}
  <div class="toolbar"><span class="sp"></span><button class="btn primary" data-sp-new>+ Nouvel article</button></div>
  <div class="card"><div class="table-wrap"><table><thead><tr><th>Article</th><th>Mot-clé</th><th>Score SEO</th><th>Statut</th><th>Mis à jour</th><th></th></tr></thead><tbody>
  ${SP.posts.map(x => { const sc = seoChecks(x).score; return `<tr><td><b>${esc(x.titre)}</b><br><span class="muted small">/blog/${esc(x.slug)} · ${words(x.contenu).length} mots</span></td><td class="small">${esc(x.mot_cle || '—')}</td><td><span class="badge ${scoreColor(sc)}">${sc} %</span></td><td>${x.statut === 'publie' ? '<span class="badge green">Publié</span>' : '<span class="badge orange">Brouillon</span>'}</td><td class="small">${fmtDate(String(x.updated_at).slice(0, 10))}</td><td><button class="btn small" data-sp-edit="${x.id}">✏️</button>${x.statut === 'publie' ? ` <a class="btn small" href="/blog/${esc(x.slug)}" target="_blank" rel="noopener">↗</a>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">Aucun article. Commence par « 💡 Idées d’articles » : Yaman te propose des sujets et rédige le premier jet.</td></tr>'}
  </tbody></table></div></div>`;
}

function spField(k, label, p, o = {}) {
  const v = p[k] == null ? '' : p[k];
  if (o.area) return `<label>${label}${o.count ? ` <span class="muted small" id="cnt-${k}">${String(v).length} car.</span>` : ''}<textarea data-sp="${k}" rows="${o.rows || 3}" placeholder="${esc(o.ph || '')}">${esc(v)}</textarea>${o.help ? `<small class="muted">${o.help}</small>` : ''}</label>`;
  if (o.select) return `<label>${label}<select data-sp="${k}"><option value="">—</option>${o.select.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
  return `<label>${label}${o.count ? ` <span class="muted small" id="cnt-${k}">${String(v).length} car.</span>` : ''}<input data-sp="${k}" value="${esc(v)}" placeholder="${esc(o.ph || '')}">${o.help ? `<small class="muted">${o.help}</small>` : ''}</label>`;
}
function postEditor(p) {
  const yaman = (db.agents.find(a => a.key === 'rapports') || {}).nom || 'Yaman';
  return `<div class="toolbar"><button class="btn" data-sp-back>← Tous les articles</button><span class="sp"></span>
    <span class="muted small" id="sp-saved">${SP.dirty ? 'Non enregistré' : '✓ Enregistré'}</span>
    <button class="btn small" data-sp-ai ${SP.busy ? 'disabled' : ''}>${SP.busy === 'write' ? `⏳ ${esc(yaman)} rédige…` : `✨ Rédiger avec ${esc(yaman)}`}</button>
    <button class="btn small" data-sp-aimeta ${SP.busy ? 'disabled' : ''}>${SP.busy === 'meta' ? '⏳…' : '✨ Optimiser titre et description'}</button>
    ${p.statut === 'publie' ? `<a class="btn small" href="/blog/${esc(p.slug)}" target="_blank" rel="noopener">Voir ↗</a><button class="btn small" data-sp-unpub>Dépublier</button>` : '<button class="btn small primary" data-sp-pub>🚀 Publier</button>'}
    <button class="btn small primary" data-sp-save>💾 Enregistrer</button></div>
  <div class="sp-editor">
    <div class="card sp-form">
      ${spField('titre', 'Titre de l’article (H1)', p)}
      ${spField('mot_cle', '🎯 Mot-clé principal', p, { ph: 'ex. : automatiser soumissions construction', help: 'L’expression que ton client tape dans Google. Une seule par article.' })}
      <div class="form-grid">
        <label>Adresse<div class="tn-slug"><span>/blog/</span><input data-sp="slug" value="${esc(p.slug)}"></div></label>
        ${spField('categorie', 'Catégorie', p, { select: BLOG_CATS })}
      </div>
      <label>Contenu (Markdown)<div class="sp-tools">
        <button class="btn small" data-sp-ins="## ">H2</button><button class="btn small" data-sp-ins="### ">H3</button><button class="btn small" data-sp-wrap="**">Gras</button><button class="btn small" data-sp-ins="- ">• Liste</button><button class="btn small" data-sp-ins="[texte du lien](/site/#diagnostic)">🔗 Lien</button><button class="btn small" data-sp-ins="![description de l’image](https://)">🖼 Image (lien)</button><button type="button" class="btn small" data-bi-up="inline">⬆️ Téléverser une image</button><button class="btn small" data-sp-ins="> ">❝ Citation</button>
      </div><textarea data-sp="contenu" id="sp-contenu" rows="24" class="sp-content" placeholder="Écris ici. ## pour un sous-titre, **gras**, [lien](/site/#diagnostic)…">${esc(p.contenu || '')}</textarea></label>
      ${spField('extrait', 'Extrait (résumé affiché sur la page du blog)', p, { area: true, rows: 2, count: true })}
      ${spField('image_url', 'Image de couverture (lien https)', p, { ph: 'https://images.unsplash.com/…', help: 'Images gratuites : unsplash.com ou pexels.com (clic droit → Copier l’adresse de l’image). Format large 1200×675 idéal.' })}
      <button type="button" class="btn small" data-bi-up="cover">⬆️ Téléverser la couverture</button>
      ${spField('image_alt', 'Texte alternatif de l’image', p, { ph: 'ex. : entrepreneur qui prépare une soumission sur tablette' })}
      <h3 class="sp-h">🔎 Apparence dans Google</h3>
      ${spField('meta_titre', 'Titre Google (méta-titre)', p, { count: true, ph: 'Laisse vide = titre + « | Stony Automation »' })}
      ${spField('meta_description', 'Méta-description', p, { area: true, rows: 3, count: true })}
      <hr><button class="btn danger small" data-sp-del="${p.id}">Supprimer l’article</button>
    </div>
    <div class="sp-side">
      <div class="tn-prev-tabs"><button class="tn-tab ${SP.view === 'seo' ? 'on' : ''}" data-sp-view="seo">📊 Score SEO</button><button class="tn-tab ${SP.view === 'apercu' ? 'on' : ''}" data-sp-view="apercu">👁 Aperçu</button></div>
      <div id="sp-panel">${SP.view === 'apercu' ? previewPanel(p) : scorePanel(p)}</div>
    </div>
  </div>`;
}
function googleSnippet(p, r) {
  const host = location.host;
  const t = r.metaT.length > 62 ? r.metaT.slice(0, 60) + '…' : r.metaT;
  const d = (r.metaD || BlogMd.plainText(p.contenu).slice(0, 155));
  return `<div class="g-snip"><div class="g-url"><span class="g-fav">✦</span><div><b>Stony Automation</b><small>${esc(host)} › blog › ${esc(p.slug)}</small></div></div>
    <div class="g-title">${esc(t)}</div><div class="g-desc">${esc(d.length > 160 ? d.slice(0, 157) + '…' : d)}</div></div>`;
}
function scorePanel(p) {
  const r = seoChecks(p);
  const ic = ['❌', '⚠️', '✅'];
  return `<div class="card"><div class="sp-score"><div class="ring ${scoreColor(r.score)}" style="--v:${r.score}"><span>${r.score}</span></div><div><b>Score SEO</b><div class="muted small">${r.score >= 80 ? 'Excellent, prêt à publier.' : r.score >= 55 ? 'Correct : quelques améliorations possibles.' : 'À améliorer avant de publier.'}</div></div></div>
    <h4 class="sp-h4">Aperçu dans Google</h4>${googleSnippet(p, r)}
    <h4 class="sp-h4">Vérifications</h4>
    <ul class="sp-checks">${r.checks.sort((a, b) => a.ok - b.ok).map(c => `<li class="k${c.ok}"><span>${ic[c.ok]}</span><div><b>${esc(c.label)}</b>${c.ok < 2 ? `<small>${esc(c.tip)}</small>` : ''}</div></li>`).join('')}</ul></div>`;
}
function previewPanel(p) {
  const img = safeHttp(p.image_url) ? `<img src="${esc(p.image_url)}" alt="${esc(p.image_alt || '')}" style="width:100%;border-radius:12px;margin-bottom:16px">` : '';
  return `<div class="card sp-preview"><h1>${esc(p.titre)}</h1>${img}<div class="content">${BlogMd.render(p.contenu)}</div></div>`;
}
let spT = null, spPanelT = null;
function spMarkDirty(p) {
  SP.dirty = true; const s = $('#sp-saved'); if (s) s.textContent = 'Enregistrement…';
  clearTimeout(spT); spT = setTimeout(() => savePost(p, true), 2000);
  clearTimeout(spPanelT); spPanelT = setTimeout(() => { const el = $('#sp-panel'); if (el) el.innerHTML = SP.view === 'apercu' ? previewPanel(p) : scorePanel(p); }, 250);
}
async function savePost(p, silent) {
  clearTimeout(spT);
  const row = { titre: p.titre || 'Sans titre', slug: spSlug(p.slug), mot_cle: p.mot_cle || null, meta_titre: p.meta_titre || null, meta_description: p.meta_description || null, extrait: p.extrait || null, contenu: p.contenu || '', image_url: p.image_url || null, image_alt: p.image_alt || null, categorie: p.categorie || null, statut: p.statut, publie_le: p.publie_le || null, updated_at: new Date().toISOString() };
  const { error } = await sbs().from('posts').update(row).eq('id', p.id);
  const s = $('#sp-saved');
  if (error) { const m = /duplicate|unique/i.test(error.message) ? 'Adresse déjà utilisée par un autre article' : error.message; if (s) s.textContent = '⚠ ' + m; if (!silent) toast('⚠ ' + m); return false; }
  p.updated_at = row.updated_at; SP.dirty = false; if (s) s.textContent = '✓ Enregistré'; if (!silent) toast('Article enregistré ✓');
  return true;
}
document.addEventListener('input', e => {
  const el = e.target.closest && e.target.closest('[data-sp]'); if (!el) return;
  const p = SP.posts.find(x => x.id === SP.editId); if (!p) return;
  const k = el.dataset.sp;
  p[k] = k === 'slug' ? spSlug(el.value) : el.value;
  if (k === 'titre' && !p._slugTouched && p.statut !== 'publie') { p.slug = spSlug(el.value); const si = $('[data-sp="slug"]'); if (si) si.value = p.slug; }
  if (k === 'slug') p._slugTouched = true;
  const c = $('#cnt-' + k); if (c) c.textContent = el.value.length + ' car.';
  spMarkDirty(p);
});

async function newPost(preset = {}) {
  const base = preset.titre || 'Nouvel article';
  let slug = spSlug(base), i = 2; while (SP.posts.some(x => x.slug === slug)) slug = `${spSlug(base)}-${i++}`;
  const { data, error } = await sbs().from('posts').insert({ titre: base, slug, mot_cle: preset.mot_cle || null, contenu: preset.contenu || '', categorie: preset.categorie || null, statut: 'brouillon' }).select().single();
  if (error) throw error;
  SP.posts.unshift(data); SP.editId = data.id; SP.tab = 'articles'; SP.view = 'seo'; SP.dirty = false; render(); window.scrollTo(0, 0);
  return data;
}

/* ---------- IA : rédaction et optimisation ---------- */
function yamanAgent() { return db.agents.find(a => a.key === 'rapports') || db.agents[0]; }
async function aiCall(prompt, maxTokens, label) {
  const ag = yamanAgent(); const model = ag.model || db.provider.modeleDefaut;
  if (!model) throw new Error(`Choisis d’abord un modèle pour ${ag.nom} (page Agents) ou un modèle par défaut.`);
  const t0 = Date.now();
  const res = await callAgentApi('POST', '', { model, temperature: 0.5, max_tokens: maxTokens, messages: [{ role: 'system', content: agentSystem(ag) }, { role: 'user', content: prompt }] });
  const tk = addUsage(ag, res.usage);
  logAgentTime(ag, Date.now() - t0, ag._lastCost, { categorie: 'Prospection / vente', description: label, tokens: tk });
  save();
  return String(res.content || '');
}
const BLOG_RULES = `Règles : français québécois, vouvoiement, ton concret et chaleureux, phrases courtes. Public : propriétaires de PME au Québec (construction, usines et maintenance, transport, services), pas techniques. Aucun chiffre, statistique, étude, témoignage ou client inventé : si un chiffre aide, présente-le clairement comme un exemple de calcul. Pas de jargon sans explication. Ne mentionne pas d’agents IA internes.`;
async function aiWrite(p) {
  if (!p.mot_cle) return toast('Indique d’abord le mot-clé principal');
  SP.busy = 'write'; window.AI_BUSY = true; render();
  try {
    const txt = await aiCall(`Rédige un article de blog optimisé pour Google pour le site de Stony Automation (automatisation et IA pour les PME, Trois-Rivières, Mauricie).
Mot-clé principal : « ${p.mot_cle} »
Titre de travail : « ${p.titre} »
${p.contenu && p.contenu.trim().length > 50 ? 'Notes ou plan de Taoufik à respecter :\n' + p.contenu.slice(0, 3000) : ''}
${BLOG_RULES}
Structure : introduction qui reprend le mot-clé dans la première phrase (problème concret du lecteur) ; 4 à 6 sections « ## » dont au moins une reprend le mot-clé ; des listes à puces ; un exemple concret d’une PME québécoise (présenté comme un exemple) ; une section « ## Questions fréquentes » avec 3 questions en « ### » ; une conclusion. 1 000 à 1 400 mots. Densité du mot-clé : naturelle (5 à 10 fois). Intègre 2 liens internes en Markdown vers [un appel gratuit](/site/#diagnostic) et vers [nos services](/site/#services), et 1 lien externe vers une source officielle québécoise ou canadienne pertinente si tu es certain qu’elle existe (sinon aucun).
Réponds EXACTEMENT dans ce format, sans rien d’autre :
===TITRE===
(titre accrocheur de 50 à 65 caractères contenant le mot-clé)
===META_TITRE===
(30 à 60 caractères, contient le mot-clé)
===META_DESCRIPTION===
(130 à 155 caractères, contient le mot-clé, donne envie de cliquer)
===EXTRAIT===
(2 phrases)
===CONTENU===
(l’article en Markdown, sans titre H1)`, 4500, `Article de blog : ${p.mot_cle}`);
    const part = k => { const m = txt.match(new RegExp(`===${k}===\\s*([\\s\\S]*?)(?====[A-Z_]+===|$)`)); return m ? m[1].trim() : ''; };
    const contenu = part('CONTENU');
    if (contenu.length < 300) throw new Error('Réponse incomplète : réessaie (ou choisis un modèle plus puissant pour Yaman).');
    const cur = SP.posts.find(x => x.id === p.id) || p;
    Object.assign(cur, { titre: part('TITRE') || cur.titre, meta_titre: part('META_TITRE'), meta_description: part('META_DESCRIPTION'), extrait: part('EXTRAIT'), contenu });
    if (cur.statut !== 'publie') cur.slug = spSlug(cur.mot_cle);
    await savePost(cur, true); toast('Article rédigé ✓ Relis-le et ajoute ta touche personnelle avant de publier.');
  } catch (e) { toast('⚠ ' + e.message); }
  SP.busy = ''; window.AI_BUSY = false; render();
}
async function aiMeta(p) {
  SP.busy = 'meta'; window.AI_BUSY = true; render();
  try {
    const txt = await aiCall(`Pour cet article de blog, propose un méta-titre et une méta-description optimisés pour Google.
Mot-clé principal : « ${p.mot_cle || '(à déduire)'} »
Titre : ${p.titre}
Début de l’article : ${BlogMd.plainText(p.contenu).slice(0, 1500)}
${BLOG_RULES}
Réponds EXACTEMENT :
===META_TITRE===
(30 à 60 caractères avec le mot-clé)
===META_DESCRIPTION===
(130 à 155 caractères avec le mot-clé et un bénéfice concret)
===EXTRAIT===
(2 phrases)`, 600, `Méta SEO : ${p.titre}`);
    const part = k => { const m = txt.match(new RegExp(`===${k}===\\s*([\\s\\S]*?)(?====[A-Z_]+===|$)`)); return m ? m[1].trim() : ''; };
    const cur = SP.posts.find(x => x.id === p.id) || p;
    if (part('META_TITRE')) cur.meta_titre = part('META_TITRE');
    if (part('META_DESCRIPTION')) cur.meta_description = part('META_DESCRIPTION');
    if (part('EXTRAIT') && !cur.extrait) cur.extrait = part('EXTRAIT');
    await savePost(cur, true); toast('Titre et description optimisés ✓');
  } catch (e) { toast('⚠ ' + e.message); }
  SP.busy = ''; window.AI_BUSY = false; render();
}

/* ---------- Idées d'articles ---------- */
function ideasTab() {
  const ideas = db.seoIdees || [];
  const yaman = yamanAgent().nom;
  return `<div class="card"><h3>💡 Trouver des sujets qui attirent des clients</h3>
    <p class="muted">Vise des questions que tes clients tapent vraiment dans Google, avec une ville ou un métier : c’est beaucoup plus facile à classer que « intelligence artificielle ».</p>
    <div class="form-grid"><label>Secteur visé<select id="id-sect"><option>Construction et services</option><option>Usines et maintenance</option><option>Transport et logistique</option><option>Bureaux et services professionnels</option><option>Toutes les PME</option></select></label>
    <label>Région<input id="id-reg" value="Trois-Rivières, Mauricie"></label></div>
    <div class="tn-row"><span class="sp"></span><button class="btn primary" data-sp-ideas ${SP.busy ? 'disabled' : ''}>${SP.busy === 'ideas' ? `⏳ ${esc(yaman)} cherche…` : `✨ Proposer 10 sujets (${esc(yaman)})`}</button></div></div>
  ${ideas.length ? `<div class="card"><div class="table-wrap"><table><thead><tr><th>Sujet</th><th>Mot-clé</th><th>Intention</th><th></th></tr></thead><tbody>${ideas.map((x, i) => `<tr><td><b>${esc(x.titre)}</b>${x.pourquoi ? `<br><span class="muted small">${esc(x.pourquoi)}</span>` : ''}</td><td class="small">${esc(x.mot_cle)}</td><td class="small">${esc(x.intention || '')}</td><td style="white-space:nowrap"><button class="btn small primary" data-sp-useidea="${i}">Créer le brouillon</button> <button class="btn small" data-sp-delidea="${i}">✕</button></td></tr>`).join('')}</tbody></table></div></div>` : ''}
  <div class="card"><h3>📅 La méthode qui marche</h3><ol class="small" style="line-height:1.8">
    <li><b>1 article par semaine</b>, toujours le même jour. La régularité compte plus que la longueur.</li>
    <li>Chaque article répond à <b>une seule question</b> d’un client, avec son mot-clé.</li>
    <li>Chaque article contient un lien vers <b>/site/#diagnostic</b> : c’est ce qui fait monter ta landing page.</li>
    <li>Ajoute <b>ta vraie expérience</b> (15 ans en maintenance) : Google valorise l’expertise réelle, et les clients aussi.</li>
    <li>Partage chaque article sur LinkedIn et Facebook (groupes d’entrepreneurs de la Mauricie) : ces liens et ces visites renforcent ton autorité.</li></ol></div>`;
}
async function aiIdeas() {
  SP.busy = 'ideas'; window.AI_BUSY = true; render();
  try {
    const sect = $('#id-sect') ? $('#id-sect').value : 'Toutes les PME', reg = $('#id-reg') ? $('#id-reg').value : 'Mauricie';
    const existing = SP.posts.map(p => p.titre).join(' | ');
    const txt = await aiCall(`Propose 10 sujets d’articles de blog pour Stony Automation (automatisation et IA pour PME) afin d’attirer des clients de ce secteur : ${sect}, région : ${reg}.
Vise des mots-clés de longue traîne réalistes en français québécois (ce que tape un propriétaire de PME), mélange : questions pratiques (« comment… »), comparaisons, coûts (« combien coûte… »), et 2 sujets locaux avec la ville.
Évite ces sujets déjà écrits : ${existing || 'aucun'}.
Réponds UNIQUEMENT avec du JSON valide : [{"titre":"…","mot_cle":"…","intention":"information | comparaison | achat","pourquoi":"une phrase"}]`, 1800, 'Idées d’articles de blog');
    const m = txt.match(/\[[\s\S]*\]/); if (!m) throw new Error('Réponse illisible : réessaie.');
    const list = JSON.parse(m[0]).filter(x => x && x.titre).slice(0, 12);
    db.seoIdees = [...list, ...(db.seoIdees || [])].slice(0, 40); save();
  } catch (e) { toast('⚠ ' + e.message); }
  SP.busy = ''; window.AI_BUSY = false; render();
}

/* ---------- Audit du site ---------- */
async function fetchText(path) { try { const r = await fetch(path, { cache: 'no-store' }); return { ok: r.ok, status: r.status, text: r.ok ? await r.text() : '' }; } catch (e) { return { ok: false, status: 0, text: '' }; } }
function auditHtml(name, path, res) {
  const C = []; const add = (ok, label, tip) => C.push({ ok, label, tip });
  if (!res.ok) { add(0, `Page inaccessible (code ${res.status || 'réseau'})`, path.startsWith('/blog') ? 'Exécute supabase-blog.sql et vérifie que le déploiement Vercel est terminé.' : 'Vérifie le déploiement.'); return { name, path, checks: C }; }
  const d = new DOMParser().parseFromString(res.text, 'text/html');
  const t = (d.querySelector('title') || {}).textContent || '';
  const md = (d.querySelector('meta[name=description]') || {}).content || '';
  const h1 = d.querySelectorAll('h1').length;
  const imgs = [...d.querySelectorAll('img')]; const noAlt = imgs.filter(i => !i.hasAttribute('alt')).length;
  const wordsN = (d.body ? d.body.textContent : '').replace(/\s+/g, ' ').trim().split(' ').length;
  const links = [...d.querySelectorAll('a[href]')].map(a => a.getAttribute('href'));
  add(t.length >= 30 && t.length <= 65 ? 2 : t ? 1 : 0, `Titre : « ${t.slice(0, 70)} » (${t.length} car.)`, 'Idéal 30 à 65 caractères, avec ton service et ta ville.');
  add(md.length >= 120 && md.length <= 165 ? 2 : md ? 1 : 0, `Méta-description : ${md.length} caractères`, 'Idéal 120 à 160 caractères, avec un bénéfice et un appel à l’action.');
  add(h1 === 1 ? 2 : h1 > 1 ? 1 : 0, `Titre principal H1 : ${h1}`, 'Une seule balise H1 par page.');
  add(d.documentElement.lang ? 2 : 0, `Langue déclarée : ${d.documentElement.lang || 'aucune'}`, 'Ajoute lang="fr-CA" sur la balise html.');
  add(d.querySelector('meta[name=viewport]') ? 2 : 0, 'Adapté aux cellulaires (viewport)', 'Ajoute la balise meta viewport.');
  add(d.querySelector('link[rel=canonical]') ? 2 : 1, 'Adresse canonique', 'Évite le contenu en double.');
  add(d.querySelector('meta[property="og:title"]') ? 2 : 1, 'Aperçu Facebook / LinkedIn (Open Graph)', 'Ajoute og:title, og:description et og:image.');
  add(d.querySelector('meta[property="og:image"]') ? 2 : 1, 'Image de partage (og:image)', 'Une image 1200×630 rend tes partages beaucoup plus visibles.');
  add(d.querySelector('script[type="application/ld+json"]') ? 2 : 1, 'Données structurées (schema.org)', 'Aide Google à comprendre ton entreprise et tes articles.');
  add(noAlt === 0 ? 2 : 1, `Images sans texte alternatif : ${noAlt}/${imgs.length}`, 'Décris chaque image (alt).');
  add(wordsN >= 300 ? 2 : 1, `Quantité de texte : environ ${wordsN} mots`, 'Plus de 300 mots aident Google à comprendre la page.');
  if (path === '/site/') add(links.some(h => /^\/blog/.test(h || '')) ? 2 : 0, 'Lien vers le blog depuis la landing page', 'Ajoute un lien « Blog » dans le menu.');
  return { name, path, checks: C };
}
async function runAudit() {
  SP.auditing = true; render();
  const [site, blog, robots, sitemap] = await Promise.all([fetchText('/site/'), fetchText('/blog'), fetchText('/robots.txt'), fetchText('/sitemap.xml')]);
  const pages = [auditHtml('Landing page', '/site/', site), auditHtml('Page du blog', '/blog', blog)];
  const first = SP.posts.find(p => p.statut === 'publie');
  if (first) pages.push(auditHtml(`Article : ${first.titre}`, '/blog/' + first.slug, await fetchText('/blog/' + first.slug)));
  const tech = [];
  const add = (ok, label, tip) => tech.push({ ok, label, tip });
  add(location.protocol === 'https:' ? 2 : 0, 'Site sécurisé (HTTPS)', 'Vercel fournit le HTTPS automatiquement.');
  add(robots.ok && /Sitemap:/i.test(robots.text) ? 2 : 0, 'robots.txt avec lien vers le sitemap', 'Attends la fin du déploiement Vercel.');
  const nUrls = (sitemap.text.match(/<loc>/g) || []).length;
  add(sitemap.ok && nUrls ? 2 : 0, `sitemap.xml : ${nUrls} page(s) listée(s)`, 'Exécute supabase-blog.sql, puis soumets /sitemap.xml dans Google Search Console.');
  add(/vercel\.app$/.test(location.hostname) ? 1 : 2, `Nom de domaine : ${location.hostname}`, 'Un domaine à toi (ex. stonyautomation.ca) inspire confiance et garde ton autorité si tu changes d’hébergeur.');
  const pubN = SP.posts.filter(p => p.statut === 'publie').length;
  add(pubN >= 8 ? 2 : pubN >= 1 ? 1 : 0, `Articles publiés : ${pubN} (objectif : 8 et plus)`, 'Google fait confiance aux sites qui publient régulièrement sur leur sujet.');
  SP.audit = { pages, tech, date: new Date().toISOString() };
  SP.auditing = false; render();
}
function auditTab() {
  const ic = ['❌', '⚠️', '✅'];
  const block = (title, checks, path) => {
    const sc = checks.length ? Math.round(checks.reduce((a, c) => a + c.ok, 0) / (checks.length * 2) * 100) : 0;
    return `<div class="card"><div class="toolbar" style="margin:0 0 8px"><h3 style="margin:0">${esc(title)}</h3><span class="badge ${scoreColor(sc)}">${sc} %</span><span class="sp"></span>${path ? `<a class="btn small" href="${esc(path)}" target="_blank" rel="noopener">Ouvrir ↗</a><a class="btn small" href="https://pagespeed.web.dev/analysis?url=${encodeURIComponent(location.origin + path)}" target="_blank" rel="noopener">⚡ Vitesse</a>` : ''}</div>
      <ul class="sp-checks">${checks.map(c => `<li class="k${c.ok}"><span>${ic[c.ok]}</span><div><b>${esc(c.label)}</b>${c.ok < 2 ? `<small>${esc(c.tip)}</small>` : ''}</div></li>`).join('')}</ul></div>`;
  };
  const a = SP.audit;
  return `<div class="toolbar"><span class="muted small">${a ? 'Dernier audit : ' + new Date(a.date).toLocaleString('fr-CA', { dateStyle: 'short', timeStyle: 'short' }) : 'Vérifie ta landing page, ton blog et les fichiers lus par Google.'}</span><span class="sp"></span><button class="btn primary" data-sp-audit ${SP.auditing ? 'disabled' : ''}>${SP.auditing ? '⏳ Analyse…' : '🩺 Lancer l’audit'}</button></div>
  ${a ? block('⚙️ Technique', a.tech) + a.pages.map(p => block(p.name, p.checks, p.path)).join('') : ''}
  <div class="card"><h3>📈 Être trouvé sur Google : 3 étapes gratuites</h3><ol class="small" style="line-height:1.9">
    <li><b>Google Search Console</b> : <a href="https://search.google.com/search-console" target="_blank" rel="noopener">search.google.com/search-console</a> → Ajouter une propriété → « Préfixe de l’URL » → <code>${esc(location.origin)}/blog</code>. Choisis la méthode « Balise HTML », copie seulement le code entre <code>content="…"</code> et colle-le dans ⚙️ Réglages → « Code de vérification Google ». Ensuite : menu <b>Sitemaps</b> → ajoute <code>${esc(location.origin)}/sitemap.xml</code>.</li>
    <li><b>Fiche Google Business</b> (gratuite) : <a href="https://business.google.com/" target="_blank" rel="noopener">business.google.com</a>. Indispensable pour apparaître dans les recherches « près de moi » à Trois-Rivières. Mets le lien de ta landing page.</li>
    <li><b>Annuaires et partages</b> : Registre des entreprises, Chambre de commerce de Trois-Rivières, LinkedIn (page entreprise), et partage chaque article. Chaque lien vers ton site augmente ton autorité.</li></ol>
    <div class="tn-row"><a class="btn small" href="https://search.google.com/test/rich-results?url=${encodeURIComponent(location.origin + '/site/')}" target="_blank" rel="noopener">Test des résultats enrichis</a><a class="btn small" href="https://pagespeed.web.dev/analysis?url=${encodeURIComponent(location.origin + '/site/')}" target="_blank" rel="noopener">PageSpeed Insights</a><a class="btn small" href="/sitemap.xml" target="_blank" rel="noopener">Voir sitemap.xml</a></div></div>`;
}

/* ---------- Réglages ---------- */
function seoSettingsTab() {
  const s = SP.settings || {};
  const f = (k, l, ph, area) => area ? `<label class="full">${l}<textarea id="bs-${k}" rows="2" placeholder="${esc(ph || '')}">${esc(s[k] || '')}</textarea></label>` : `<label>${l}<input id="bs-${k}" value="${esc(s[k] || '')}" placeholder="${esc(ph || '')}"></label>`;
  return `<div class="card tn-mail"><h3>⚙️ Réglages du blog</h3><div class="form-grid">
    ${f('nom', 'Nom du blog', 'Blog Stony Automation')}
    ${f('auteur', 'Auteur', 'Taoufik')}
    ${f('description', 'Description du blog (Google)', 'Conseils concrets pour automatiser…', true)}
    ${f('auteur_bio', 'Bio de l’auteur (sous chaque article : montre ton expertise)', 'Ingénieur en électromécanique, 15 ans en maintenance industrielle…', true)}
  </div><h3>📣 Appel à l’action à la fin de chaque article</h3><div class="form-grid">
    ${f('cta_titre', 'Titre', 'Combien d’heures votre entreprise perd-elle chaque semaine?')}
    ${f('cta_bouton', 'Texte du bouton', 'Réserver mon appel gratuit →')}
    ${f('cta_texte', 'Texte', '', true)}
    <label>Lien du bouton<select id="bs-cta_url"><option value="/site/#diagnostic">Landing page : formulaire de diagnostic</option>${(TN && TN.funnels || []).filter(x => x.actif).map(x => `<option value="/f/${esc(x.slug)}" ${s.cta_url === '/f/' + x.slug ? 'selected' : ''}>Tunnel : ${esc(x.nom)}</option>`).join('')}</select></label>
  </div><h3>🔐 Google Search Console</h3><div class="form-grid">
    ${f('google_verification', 'Code de vérification Google (balise HTML)', 'ex. : AbC123xyz…')}
  </div><div class="tn-row"><span class="sp"></span><button class="btn primary" data-sp-savesettings>Enregistrer</button></div></div>`;
}

/* ---------- Clics ---------- */
document.addEventListener('click', async e => {
  const t = e.target.closest && e.target.closest('[data-sp-tab],[data-sp-reload],[data-sp-new],[data-sp-edit],[data-sp-back],[data-sp-save],[data-sp-pub],[data-sp-unpub],[data-sp-del],[data-sp-view],[data-sp-ai],[data-sp-aimeta],[data-sp-ins],[data-sp-wrap],[data-sp-ideas],[data-sp-useidea],[data-sp-delidea],[data-sp-audit],[data-sp-savesettings]');
  if (!t) return;
  const d = t.dataset; const cur = () => SP.posts.find(x => x.id === SP.editId);
  try {
    if (d.spTab) { if (SP.dirty && cur()) await savePost(cur(), true); SP.tab = d.spTab; SP.editId = null; render(); if (d.spTab === 'audit' && !SP.audit) runAudit(); }
    else if (d.spReload !== undefined) { SP.loaded = false; SP.missing = false; render(); await loadSeo(true); }
    else if (d.spNew !== undefined) await newPost();
    else if (d.spEdit) { SP.editId = d.spEdit; SP.view = 'seo'; SP.dirty = false; render(); window.scrollTo(0, 0); }
    else if (d.spBack !== undefined) { if (SP.dirty && cur()) await savePost(cur(), true); SP.editId = null; render(); }
    else if (d.spSave !== undefined) { if (cur()) await savePost(cur()); }
    else if (d.spPub !== undefined) {
      const p = cur(); if (!p) return;
      const r = seoChecks(p);
      if (words(p.contenu).length < 150) return toast('Article trop court pour être publié (moins de 150 mots)');
      if (r.score < 55 && !t.classList.contains('confirm')) { t.classList.add('confirm'); t.textContent = `Score ${r.score} % : publier quand même?`; return; }
      p.statut = 'publie'; p.publie_le = p.publie_le || new Date().toISOString();
      if (await savePost(p, true)) { toast('🚀 Article publié : visible sur /blog/' + p.slug + ' d’ici 1 minute'); render(); } else { p.statut = 'brouillon'; }
    }
    else if (d.spUnpub !== undefined) { const p = cur(); p.statut = 'brouillon'; await savePost(p, true); render(); toast('Article retiré du blog'); }
    else if (d.spDel) {
      if (!t.classList.contains('confirm')) { t.classList.add('confirm'); t.textContent = 'Confirmer la suppression définitive'; return; }
      const { error } = await sbs().from('posts').delete().eq('id', d.spDel); if (error) throw error;
      SP.posts = SP.posts.filter(x => x.id !== d.spDel); SP.editId = null; SP.dirty = false; render(); toast('Article supprimé');
    }
    else if (d.spView) { SP.view = d.spView; const p = cur(); $$('[data-sp-view]').forEach(b => b.classList.toggle('on', b.dataset.spView === SP.view)); const el = $('#sp-panel'); if (el && p) el.innerHTML = SP.view === 'apercu' ? previewPanel(p) : scorePanel(p); }
    else if (d.spAi !== undefined) { const p = cur(); if (p) { if (SP.dirty) await savePost(p, true); aiWrite(p); } }
    else if (d.spAimeta !== undefined) { const p = cur(); if (p) { if (SP.dirty) await savePost(p, true); aiMeta(p); } }
    else if (d.spIns !== undefined || d.spWrap !== undefined) {
      e.preventDefault();
      const ta = $('#sp-contenu'); if (!ta) return;
      const a = ta.selectionStart, b = ta.selectionEnd, v = ta.value;
      if (d.spWrap) { const sel = v.slice(a, b) || 'texte'; ta.value = v.slice(0, a) + d.spWrap + sel + d.spWrap + v.slice(b); ta.selectionStart = a + d.spWrap.length; ta.selectionEnd = a + d.spWrap.length + sel.length; }
      else { const lineStart = v.lastIndexOf('\n', a - 1) + 1; const block = /^(## |### |- |> )$/.test(d.spIns); const pos = block ? lineStart : a; ta.value = v.slice(0, pos) + d.spIns + v.slice(pos); ta.selectionStart = ta.selectionEnd = pos + d.spIns.length; }
      ta.focus(); ta.dispatchEvent(new Event('input', { bubbles: true }));
    }
    else if (d.spIdeas !== undefined) aiIdeas();
    else if (d.spUseidea) { const x = (db.seoIdees || [])[+d.spUseidea]; if (x) { await newPost({ titre: x.titre, mot_cle: x.mot_cle }); db.seoIdees.splice(+d.spUseidea, 1); save(); } }
    else if (d.spDelidea) { db.seoIdees.splice(+d.spDelidea, 1); save(); render(); }
    else if (d.spAudit !== undefined) runAudit();
    else if (d.spSavesettings !== undefined) {
      const keys = ['nom', 'auteur', 'description', 'auteur_bio', 'cta_titre', 'cta_bouton', 'cta_texte', 'cta_url', 'google_verification'];
      const row = { owner: Cloud.user.id, updated_at: new Date().toISOString() };
      keys.forEach(k => { const el = $('#bs-' + k); if (el) row[k] = el.value.trim() || null; });
      if (row.google_verification) row.google_verification = row.google_verification.replace(/.*content=["']?([^"'>\s]+).*/i, '$1');
      const { data, error } = await sbs().from('blog_settings').upsert(row).select().single(); if (error) throw error;
      SP.settings = data; render(); toast('Réglages du blog enregistrés ✓ (visibles sur le blog d’ici 1 minute)');
    }
  } catch (err) { toast('⚠ ' + (err.message || err)); }
});
