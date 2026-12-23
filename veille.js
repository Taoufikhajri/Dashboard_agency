/* =========================================================
   ☀️ VEILLE DU MATIN
   Affiche les rapports de l'agent de veille marketing.
   L'agent tourne dans Claude (tâche planifiée du projet) et dépose un
   rapport par jour dans la table Supabase « veille_rapports ».
   Le tableau de bord les lit seulement : aucun jeton Yonsepo utilisé.
   « Lu / non lu » est gardé dans ce navigateur seulement.
   ========================================================= */
NAV.push(['veille', 'Veille du matin', '☀️']);

const VL = { list: [], loaded: false, loading: false, error: '', id: null, seen: localStorage.getItem('vl-seen') || '' };
const vlUnread = () => VL.list.filter(r => r.jour > VL.seen).length;
const vlDate = (j, opts) => new Date(j + 'T12:00:00').toLocaleDateString('fr-CA', opts || { weekday: 'long', day: 'numeric', month: 'long' });
// Le contenu vient du web : pas d'images distantes, et BlogMd échappe tout le reste.
const vlHtml = s => BlogMd.render(String(s || '').replace(/!\[[^\]]*\]\([^)]*\)/g, ''));

async function fetchVeille() {
  if (!Cloud.client || !Cloud.user || VL.loading) return;
  const userId = Cloud.user.id;
  VL.loading = true; VL.error = '';
  try {
    const { data, error } = await Cloud.client.from('veille_rapports')
      .select('id, jour, titre, contenu').order('jour', { ascending: false }).limit(60);
    if (error) throw error;
    if (Cloud.user && Cloud.user.id === userId) { VL.list = data || []; }
  } catch (e) { VL.error = 'Impossible de lire les rapports : ' + (e.message || e); }
  VL.loading = false; VL.loaded = true;
  decorateNav();
  if (location.hash === '#veille' && $('#modal-backdrop').classList.contains('hidden')) render();
}
{
  let started = false;
  setInterval(() => {
    if (Cloud.user && !started) { started = true; fetchVeille(); }
    if (!Cloud.user && started) { started = false; VL.list = []; VL.loaded = false; VL.id = null; }
  }, 1500);
  setInterval(() => { if (Cloud.user) fetchVeille(); }, 15 * 60 * 1000);
}
{
  const _dn = decorateNav;
  decorateNav = function () {
    _dn();
    const link = $('#nav a[href="#veille"]'); if (!link) return;
    const n = vlUnread();
    let b = $('.nav-badge', link);
    if (n) { if (!b) { b = document.createElement('span'); b.className = 'nav-badge'; link.appendChild(b); } b.textContent = n; }
    else if (b) b.remove();
  };
}

VIEWS.veille = () => {
  if (!Cloud.user) return '<div class="info">☀️ La veille du matin fonctionne seulement en mode en ligne : connecte-toi au tableau de bord.</div>';
  if (!VL.loaded) { fetchVeille(); return '<div class="card empty">⏳ Chargement des rapports…</div>'; }
  const cur = VL.list.find(r => r.id === VL.id) || VL.list[0];
  const bar = `<div class="toolbar"><span class="muted small">Un rapport chaque matin vers 6 h 38 : concurrents et idée du jour.</span><span class="sp"></span>
    <button class="btn small" data-vl-reload ${VL.loading ? 'disabled' : ''}>${VL.loading ? '⏳' : '↻'} Actualiser</button></div>
    ${VL.error ? `<div class="info err small">${esc(VL.error)}</div>` : ''}`;
  if (!cur) return bar + (VL.error ? '' : '<div class="card empty">Aucun rapport pour l’instant. Le prochain arrive demain matin.</div>');
  if (VL.list[0].jour > VL.seen) { VL.seen = VL.list[0].jour; localStorage.setItem('vl-seen', VL.seen); }
  return `${bar}<div class="vl-shell">
    <nav class="card vl-list" aria-label="Rapports">${VL.list.map(r => `<button class="${r.id === cur.id ? 'active' : ''}" data-vl-open="${esc(r.id)}"><b>${esc(vlDate(r.jour, { weekday: 'short', day: 'numeric', month: 'short' }))}</b><span>${esc(r.titre)}</span></button>`).join('')}</nav>
    <article class="card vl-body"><div class="muted small">${esc(vlDate(cur.jour))}</div><h2>${esc(cur.titre)}</h2>${vlHtml(cur.contenu)}</article>
  </div>`;
};

document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-vl-open],[data-vl-reload]'); if (!t) return;
  if (t.dataset.vlOpen) { VL.id = t.dataset.vlOpen; render(); }
  else { fetchVeille(); render(); }
});
