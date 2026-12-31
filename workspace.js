'use strict';
/* =========================================================
   🧭 ESPACE DE TRAVAIL (inspiré de ClickUp), aux couleurs Stony
   - Barre d'icônes à gauche (espaces) + panneau de navigation
   - Barre du haut : fil d'Ariane, recherche Ctrl+K, ✨ Demander à l'IA, + Nouveau
   - Palette de commandes (Ctrl+K) : pages, actions rapides, recherche
   - Tâches : vues Liste / Tableau / Calendrier, ajout rapide, panneau latéral
   - Accueil : mes tâches, mes agents, raccourcis
   Chargé en dernier (après theme.js).
   ========================================================= */
const ICO = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  check: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8 12 3 3 5-6"/>',
  growth: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  spark: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  collapse: '<path d="M15 6l-6 6 6 6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  board: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>'
};
const svgI = (k, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;

const WS_GROUPS = [
  { k: 'accueil', nom: 'Accueil', ico: 'home', items: ['dashboard'] },
  { k: 'travail', nom: 'Travail', ico: 'check', items: ['actions', 'projets', 'reunions', 'rapports', 'temps'] },
  { k: 'croissance', nom: 'Croissance', ico: 'growth', items: ['chatbot', 'calvoi', 'boite', 'prospection', 'diagnostics', 'tunnels', 'seo'] },
  { k: 'ia', nom: 'Agents IA', ico: 'spark', items: ['agents', 'veille', 'fournisseur'] },
  { k: 'gestion', nom: 'Gestion', ico: 'folder', items: ['finances', 'juridique', 'formations', 'ressources', 'notes', 'idees', 'charte'] }
];
const WS = { lastInGroup: JSON.parse(localStorage.getItem('ws-last') || '{}'), collapsed: localStorage.getItem('ws-collapsed') === '1', drawerNext: false };
const curView = () => (VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard');
function groupOf(view) {
  const g = WS_GROUPS.find(x => x.items.includes(view));
  if (g) return g;
  return WS_GROUPS[WS_GROUPS.length - 1];
}
function groupItems(g) {
  const known = new Set(WS_GROUPS.flatMap(x => x.items));
  const extra = g.k === 'gestion' ? NAV.map(n => n[0]).filter(k => !known.has(k)) : [];
  return [...g.items, ...extra].map(k => NAV.find(n => n[0] === k)).filter(Boolean);
}
function navCount(k) {
  try {
    if (k === 'actions') return db.actions.filter(a => a.statut !== 'Fait').length;
    if (k === 'projets') return db.projets.filter(p => p.statut === 'En cours').length;
    if (k === 'reunions') return db.reunions.length;
    if (k === 'notes') return db.notes.length;
  } catch (e) { }
  return 0;
}

/* ---------- Construction de la coquille (une seule fois) ---------- */
function buildShell() {
  if (document.body.classList.contains('ws')) return;
  document.body.classList.add('ws');
  const sb = $('.sidebar');
  const brand = $('.sidebar .brand'), nav = $('#nav'), foot = $('.sidebar-foot');
  const rail = document.createElement('div'); rail.className = 'ws-rail';
  rail.innerHTML = `<a class="ws-logo" href="#dashboard" title="Accueil">${typeof logoSVG === 'function' ? logoSVG(30, true) : '◆'}</a>
    ${WS_GROUPS.map(g => `<button class="ws-gbtn" data-ws-group="${g.k}" title="${esc(g.nom)}">${svgI(g.ico, 20)}<span>${esc(g.nom.split(' ')[0])}</span></button>`).join('')}
    <span class="sp"></span>
    <button class="ws-gbtn" data-ws-palette title="Rechercher (Ctrl+K)">${svgI('search', 20)}<span>Chercher</span></button>
    <button class="ws-gbtn ws-me" data-ws-collapse title="Réduire / afficher le panneau"><span class="avatar sm" style="--c1:#2f6f57;--c2:#4fa883">T</span></button>`;
  const panel = document.createElement('div'); panel.className = 'ws-panel';
  panel.innerHTML = `<div class="ws-panel-head"></div>
    <button class="ws-search" data-ws-palette>${svgI('search', 15)}<span>Rechercher…</span><kbd>Ctrl K</kbd></button>
    <div class="ws-gtitle"><span id="ws-gname"></span><button class="ws-iconbtn" data-ws-new title="Nouveau">${svgI('plus', 15)}</button></div>
    <div class="ws-nav-wrap"></div>
    <div class="ws-agents"><div class="ws-gtitle small"><span>Mes agents</span></div><div id="ws-agent-list"></div></div>`;
  sb.innerHTML = '';
  sb.appendChild(rail); sb.appendChild(panel);
  panel.querySelector('.ws-panel-head').appendChild(brand);
  panel.querySelector('.ws-nav-wrap').appendChild(nav);
  panel.appendChild(foot);
  // Barre du haut
  const top = $('.topbar');
  const title = $('#view-title');
  const head = document.createElement('div'); head.className = 'ws-titlebox';
  head.innerHTML = '<div class="ws-crumbs" id="ws-crumbs"></div>';
  top.insertBefore(head, title); head.appendChild(title);
  const tools = document.createElement('div'); tools.className = 'ws-tools';
  tools.innerHTML = `<button class="ws-topsearch" data-ws-palette>${svgI('search', 15)}<span>Rechercher</span><kbd>Ctrl K</kbd></button>
    <button class="btn ws-ai" data-ws-ask>${svgI('spark', 16)} Demander à l’IA</button>
    <div class="ws-newwrap"><button class="btn primary" data-ws-new>${svgI('plus', 16)} Nouveau</button></div>`;
  top.insertBefore(tools, $('#view-actions'));
  sb.classList.toggle('collapsed', WS.collapsed);
}

function paintWorkspace() {
  buildShell();
  const v = curView(), g = groupOf(v);
  WS.lastInGroup[g.k] = v; try { localStorage.setItem('ws-last', JSON.stringify(WS.lastInGroup)); } catch (e) { }
  $$('.ws-gbtn[data-ws-group]').forEach(b => b.classList.toggle('on', b.dataset.wsGroup === g.k));
  $('#ws-gname').textContent = g.nom;
  $('#nav').innerHTML = groupItems(g).map(([k, l, i]) => {
    const n = navCount(k);
    return `<a href="#${k}" class="${k === v ? 'active' : ''}"><span class="ico">${i}</span><span class="lbl">${esc(l)}</span>${n ? `<span class="ws-count">${n}</span>` : ''}</a>`;
  }).join('');
  if (v === 'dashboard') { const va = $('#view-actions'); if (va) va.innerHTML = ''; }
  const crumbs = $('#ws-crumbs');
  if (crumbs) crumbs.innerHTML = `<span>${esc(db.marque.nom || db.settings.agence || 'Stony Automation')}</span>${svgI('chev', 12)}<span>${esc(g.nom)}</span>`;
  const t = $('#view-title'); const nv = NAV.find(n => n[0] === v);
  if (t && nv) t.innerHTML = `<span class="ws-tico">${nv[2]}</span>${esc(nv[1])}`;
  const al = $('#ws-agent-list');
  if (al) al.innerHTML = db.agents.map(a => {
    const open = db.actions.filter(x => x.responsable === a.nom && x.statut !== 'Fait').length;
    return `<button class="ws-agent" data-ws-agent="${a.id}" title="Discuter avec ${esc(a.nom)}">${avatar(a, 'xs')}<span>${esc(a.nom)}</span>${open ? `<span class="ws-count">${open}</span>` : ''}</button>`;
  }).join('');
}
{
  const _abc = applyBrandChrome;
  applyBrandChrome = function () { try { paintWorkspace(); } catch (e) { console.error(e); } _abc(); };
  const _dn = decorateNav;
  decorateNav = function () { _dn(); try { railBadges(); } catch (e) { } };
}

// Pastilles sur la barre d'icônes : visibles depuis n'importe quel espace
function railBadges() {
  const n = {
    travail: (typeof pendingProposals === 'function' ? pendingProposals().length : 0) + db.actions.filter(a => a.statut === 'À valider').length,
    croissance: (typeof dueProspects === 'function' ? dueProspects().length : 0) + (typeof LEADS !== 'undefined' ? LEADS.list.length : 0) + (typeof bxUnread === 'function' ? bxUnread() : 0) + (typeof cbNouveaux === 'function' ? cbNouveaux() : 0),
    ia: typeof vlUnread === 'function' ? vlUnread() : 0
  };
  $$('.ws-gbtn[data-ws-group]').forEach(b => {
    let i = b.querySelector('.ws-rbadge'); const c = n[b.dataset.wsGroup] || 0;
    if (c) { if (!i) { i = document.createElement('i'); i.className = 'ws-rbadge'; b.appendChild(i); } i.textContent = c > 99 ? '99+' : c; }
    else if (i) i.remove();
  });
}

/* ---------- Menu « + Nouveau » ---------- */
const NEW_ITEMS = [
  ['✅', 'Tâche', () => openForm('actions')],
  ['▦', 'Projet', () => openForm('projets')],
  ['🎯', 'Prospect', () => openForm('prospects')],
  ['🪑', 'Réunion d’équipe', () => { location.hash = 'reunions'; setTimeout(() => { const b = $('[data-rm-new]'); if (b) b.click(); }, 60); }],
  ['📈', 'Rapport d’avancement', () => { location.hash = 'rapports'; setTimeout(() => { const b = $('[data-rcv-new="avancement"]'); if (b) b.click(); }, 60); }],
  ['✐', 'Note', () => openForm('notes')],
  ['◷', 'Entrée de temps', () => openForm('temps')],
  ['$', 'Transaction', () => openForm('transactions')]
];
function toggleNewMenu(anchor) {
  let m = $('#ws-newmenu');
  if (m) { m.remove(); return; }
  m = document.createElement('div'); m.id = 'ws-newmenu'; m.className = 'ws-pop';
  m.innerHTML = NEW_ITEMS.map(([i, l], k) => `<button data-ws-newitem="${k}"><span>${i}</span>${esc(l)}</button>`).join('');
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect();
  m.style.top = (r.bottom + 6) + 'px';
  m.style.left = Math.max(8, Math.min(window.innerWidth - 240, r.right - 230)) + 'px';
}

/* ---------- ✨ Demander à l'IA ---------- */
function openAsk() {
  closePops();
  const p = document.createElement('div'); p.id = 'ws-ask'; p.className = 'ws-overlay';
  p.innerHTML = `<div class="ws-askbox"><div class="ws-ask-head">${svgI('spark', 18)}<b>Demander à un agent</b><span class="sp"></span><button class="ws-iconbtn" data-ws-close>✕</button></div>
    <div class="ws-ask-agents">${db.agents.map((a, i) => `<label class="ws-ask-agent"><input type="radio" name="ws-ag" value="${a.id}" ${i === 0 ? 'checked' : ''}>${avatar(a, 'sm')}<span><b>${esc(a.nom)}</b><small>${esc(a.titre || a.role || '')}</small></span></label>`).join('')}</div>
    <textarea id="ws-ask-q" rows="3" placeholder="Ta question… (Ctrl + Entrée pour envoyer)"></textarea>
    <div class="ws-ask-foot"><span class="muted small">La réponse s’affiche dans la discussion de l’agent.</span><span class="sp"></span><button class="btn primary" data-ws-asksend>Envoyer</button></div></div>`;
  document.body.appendChild(p);
  setTimeout(() => $('#ws-ask-q').focus(), 30);
}
function sendAsk() {
  const q = ($('#ws-ask-q') || {}).value || ''; const r = $('input[name="ws-ag"]:checked');
  if (!q.trim() || !r) return;
  closePops();
  AG.agentId = r.value; AG.convId = null; AG.tab = 'chat'; AG.draft = '';
  if (location.hash !== '#agents') location.hash = 'agents'; else render();
  setTimeout(() => sendToAgent(q.trim()), 80);
}

/* ---------- Palette de commandes (Ctrl+K) ---------- */
const PAL = { q: '', i: 0, items: [] };
function palItems(q) {
  const n = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const nq = n(q).trim();
  const hit = s => !nq || n(s).includes(nq);
  const out = [];
  NEW_ITEMS.forEach(([i, l, fn]) => { if (hit('nouveau ' + l) || hit('créer ' + l)) out.push({ sec: 'Créer', ico: i, label: 'Nouveau : ' + l, run: fn }); });
  NAV.forEach(([k, l, i]) => { if (hit(l)) out.push({ sec: 'Aller à', ico: i, label: l, run: () => { location.hash = k; } }); });
  if (hit('mode nuit theme sombre')) out.push({ sec: 'Commandes', ico: '🌙', label: 'Basculer jour / nuit', run: () => { const d = document.documentElement.dataset.theme === 'dark'; setTheme(d ? 'light' : 'dark'); } });
  if (hit('demander ia agent question')) out.push({ sec: 'Commandes', ico: '✨', label: 'Demander à un agent IA', run: openAsk });
  if (nq.length >= 2) {
    db.actions.filter(a => hit(a.titre)).slice(0, 6).forEach(a => out.push({ sec: 'Tâches', ico: a.statut === 'Fait' ? '✔' : '○', label: a.titre, sub: [a.responsable, a.projet].filter(Boolean).join(' · '), run: () => { location.hash = 'actions'; setTimeout(() => openForm('actions', a.id), 50); } }));
    db.projets.filter(p => hit(p.nom + ' ' + (p.client || ''))).slice(0, 5).forEach(p => out.push({ sec: 'Projets', ico: '▦', label: p.nom, sub: p.client || p.statut, run: () => { location.hash = 'projets'; setTimeout(() => openForm('projets', p.id), 50); } }));
    (db.prospects || []).filter(p => hit(p.entreprise + ' ' + (p.contact || ''))).slice(0, 5).forEach(p => out.push({ sec: 'Prospects', ico: '🎯', label: p.entreprise, sub: p.etape, run: () => { location.hash = 'prospection'; setTimeout(() => openProspect(p.id), 50); } }));
    db.reunions.filter(r => hit(r.titre)).slice(0, 4).forEach(r => out.push({ sec: 'Réunions', ico: '🪑', label: r.titre, sub: r.date, run: () => { RM.view = 'meeting'; RM.id = r.id; if (location.hash !== '#reunions') location.hash = 'reunions'; else render(); } }));
    db.notes.filter(x => hit(x.titre + ' ' + (x.contenu || '').slice(0, 300))).slice(0, 4).forEach(x => out.push({ sec: 'Notes', ico: '✐', label: x.titre, sub: x.date, run: () => { location.hash = 'notes'; setTimeout(() => openForm('notes', x.id), 50); } }));
  }
  return out.slice(0, 40);
}
function openPalette() {
  closePops();
  const p = document.createElement('div'); p.id = 'ws-palette'; p.className = 'ws-overlay';
  p.innerHTML = `<div class="ws-pal"><div class="ws-pal-in">${svgI('search', 18)}<input id="ws-pal-q" placeholder="Rechercher une page, une tâche, un projet, un prospect… ou une commande" autocomplete="off"><kbd>Échap</kbd></div><div class="ws-pal-list" id="ws-pal-list"></div></div>`;
  document.body.appendChild(p);
  PAL.q = ''; PAL.i = 0; paintPalette();
  $('#ws-pal-q').focus();
}
function paintPalette() {
  PAL.items = palItems(PAL.q);
  if (PAL.i >= PAL.items.length) PAL.i = Math.max(0, PAL.items.length - 1);
  let last = '';
  $('#ws-pal-list').innerHTML = PAL.items.map((it, i) => {
    const sec = it.sec !== last ? `<div class="ws-pal-sec">${esc(it.sec)}</div>` : ''; last = it.sec;
    return `${sec}<button class="ws-pal-it ${i === PAL.i ? 'on' : ''}" data-ws-pal="${i}"><span class="ws-pal-ico">${it.ico}</span><span class="ws-pal-l">${esc(it.label)}</span>${it.sub ? `<span class="muted small">${esc(it.sub)}</span>` : ''}</button>`;
  }).join('') || '<div class="empty small">Aucun résultat.</div>';
  const on = $('.ws-pal-it.on'); if (on) on.scrollIntoView({ block: 'nearest' });
}
function runPal(i) { const it = PAL.items[i]; closePops(); if (it) it.run(); }
function closePops() { ['#ws-palette', '#ws-ask', '#ws-newmenu'].forEach(s => { const el = $(s); if (el) el.remove(); }); }

document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if ($('#ws-palette')) closePops(); else openPalette(); return; }
  if (e.key === 'Escape' && ($('#ws-palette') || $('#ws-ask') || $('#ws-newmenu'))) { e.stopPropagation(); closePops(); return; }
  if ($('#ws-palette') && ['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) {
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Enter') { PAL.q = $('#ws-pal-q').value; paintPalette(); return runPal(PAL.i); }
    PAL.i = (PAL.i + (e.key === 'ArrowDown' ? 1 : -1) + PAL.items.length) % Math.max(1, PAL.items.length); paintPalette();
  }
  if (e.target.id === 'ws-ask-q' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); sendAsk(); }
}, true);
document.addEventListener('input', e => { if (e.target.id === 'ws-pal-q') { PAL.q = e.target.value; PAL.i = 0; paintPalette(); } });

/* ---------- Panneau latéral pour les tâches (comme ClickUp) ---------- */
{
  const _modal = modal, _close = closeModal;
  modal = function (html) { $('#modal-backdrop').classList.toggle('drawer', !!WS.drawerNext); WS.drawerNext = false; return _modal(html); };
  closeModal = function () { $('#modal-backdrop').classList.remove('drawer'); return _close(); };
}
document.addEventListener('click', e => {
  if (e.target.closest && e.target.closest('[data-act-open],[data-edit="actions"],[data-ws-taskopen]') && !e.target.closest('button,a,input,select')) {
    WS.drawerNext = true; setTimeout(() => { WS.drawerNext = false; }, 0);
  }
}, true);

/* ---------- Clics de l'espace de travail ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-ws-group],[data-ws-palette],[data-ws-collapse],[data-ws-new],[data-ws-newitem],[data-ws-ask],[data-ws-asksend],[data-ws-close],[data-ws-pal],[data-ws-agent],.ws-overlay');
  if (!t) { const m = $('#ws-newmenu'); if (m && !e.target.closest('#ws-newmenu')) m.remove(); return; }
  const d = t.dataset;
  if (t.classList.contains('ws-overlay') && e.target === t) { closePops(); return; }
  if (d.wsGroup) { const g = WS_GROUPS.find(x => x.k === d.wsGroup); const items = groupItems(g); const target = WS.lastInGroup[g.k] && items.some(i => i[0] === WS.lastInGroup[g.k]) ? WS.lastInGroup[g.k] : (items[0] || [])[0]; if (target) location.hash = target; if (WS.collapsed) { WS.collapsed = false; $('.sidebar').classList.remove('collapsed'); localStorage.setItem('ws-collapsed', '0'); } }
  else if (d.wsPalette !== undefined) openPalette();
  else if (d.wsCollapse !== undefined) { WS.collapsed = !WS.collapsed; $('.sidebar').classList.toggle('collapsed', WS.collapsed); try { localStorage.setItem('ws-collapsed', WS.collapsed ? '1' : '0'); } catch (x) { } }
  else if (d.wsNew !== undefined) { e.stopPropagation(); toggleNewMenu(t); }
  else if (d.wsNewitem !== undefined) { closePops(); NEW_ITEMS[+d.wsNewitem][2](); }
  else if (d.wsAsk !== undefined) openAsk();
  else if (d.wsAsksend !== undefined) sendAsk();
  else if (d.wsClose !== undefined) closePops();
  else if (d.wsPal !== undefined) runPal(+d.wsPal);
  else if (d.wsAgent) { AG.agentId = d.wsAgent; AG.tab = 'chat'; if (location.hash !== '#agents') location.hash = 'agents'; else render(); }
});

/* =========================================================
   ✅ TÂCHES : Liste / Tableau / Calendrier
   ========================================================= */
const TSTAT = [
  { k: 'À faire', c: '#87909e' }, { k: 'En cours', c: '#3b82c4' }, { k: 'À valider', c: '#d08a2c' }, { k: 'Fait', c: '#2f8f5f' }
];
const PRIO = { Haute: '#d9443a', Normale: '#3b82c4', Basse: '#9aa5b1' };
function wsPersonOf(n) { return n === 'Taoufik' ? TAOUFIK : (db.agents.find(a => a.nom === n) || { nom: n || '?', key: 'x', id: n || 'x' }); }
function wsDue(a) {
  if (!a.echeance) return '<span class="ws-empty">—</span>';
  const d = daysUntil(a.echeance), done = a.statut === 'Fait';
  const lbl = !done && d === 0 ? 'Aujourd’hui' : !done && d === 1 ? 'Demain' : fmtDate(a.echeance);
  return `<span class="ws-due ${!done && d < 0 ? 'late' : !done && d <= 2 ? 'soon' : ''}">${esc(lbl)}</span>`;
}
function wsFilteredActions(st) {
  return db.actions
    .filter(a => !st.q || [a.titre, a.responsable, a.projet, a.notes].join(' ').toLowerCase().includes(st.q.toLowerCase()))
    .filter(a => !st.who || a.responsable === st.who)
    .filter(a => !st.projet || a.projet === st.projet)
    .sort((a, b) => (a.echeance || '9999').localeCompare(b.echeance || '9999') || ({ Haute: 0, Normale: 1, Basse: 2 }[a.priorite] ?? 1) - ({ Haute: 0, Normale: 1, Basse: 2 }[b.priorite] ?? 1));
}
function wsAgentCell(a) {
  const ag = agentByName(a.responsable), running = AGW.running.has(a.id);
  if (!ag || a.statut === 'Fait') return a.travail && a.statut === 'Fait' ? '<span class="badge green">✓ validé</span>' : '';
  if (running) return `<span class="agw-live">${esc(ag.nom)} travaille…</span>`;
  if (a.travail) return `<span class="badge ${a.statut === 'À valider' ? 'orange' : 'blue'}">📋 ${a.statut === 'À valider' ? 'à valider' : 'rapport'}</span>`;
  return `<button class="btn small" data-agw-run="${a.id}">▶ ${esc(ag.nom)}</button>`;
}
function wsListView(items, st) {
  st.collapsed = st.collapsed || {};
  return `<div class="ws-list">${TSTAT.filter(s => !(st.hideDone && s.k === 'Fait')).map(s => {
    const list = items.filter(a => (a.statut || 'À faire') === s.k);
    const col = !!st.collapsed[s.k];
    return `<div class="ws-grp" style="--sc:${s.c}">
      <div class="ws-grp-head"><button class="ws-caret ${col ? '' : 'open'}" data-ws-col="${esc(s.k)}">${svgI('chev', 14)}</button><span class="ws-status">${esc(s.k.toUpperCase())}</span><span class="ws-n">${list.length}</span></div>
      ${col ? '' : `<div class="ws-thead"><span>Nom</span><span>Responsable</span><span>Échéance</span><span>Priorité</span><span>Projet</span><span>Temps</span></div>
      ${list.map(a => `<div class="ws-row ${AGW.running.has(a.id) ? 'working' : ''}" data-act-open="${a.id}">
        <span class="ws-name"><button class="ws-dot ${a.statut === 'Fait' ? 'on' : ''}" data-act-toggle="${a.id}" title="${a.statut === 'Fait' ? 'Rouvrir' : 'Marquer comme fait'}">${a.statut === 'Fait' ? '✓' : ''}</button>
          <span class="ws-ttl">${esc(a.titre)}</span>${(a.documents || []).length ? `<span class="ws-mini">📎${a.documents.length}</span>` : ''}${wsAgentCell(a)}</span>
        <span class="ws-who">${avatar(wsPersonOf(a.responsable), 'xs')}<span>${esc(a.responsable || '—')}</span></span>
        <span>${wsDue(a)}</span>
        <span class="ws-prio" style="--pc:${PRIO[a.priorite] || PRIO.Normale}">${svgI('flag', 14)}${esc(a.priorite || 'Normale')}</span>
        <span>${a.projet ? `<span class="ws-chip">${esc(a.projet)}</span>` : '<span class="ws-empty">—</span>'}</span>
        <span class="ws-time">${!agentByName(a.responsable) && a.statut !== 'Fait' ? actionTimerButton(a) : ''}${actionTimeBadge(a)}</span>
      </div>`).join('')}
      <div class="ws-addrow">${st.adding === s.k
        ? `<input class="ws-addinput" data-ws-addinput="${esc(s.k)}" placeholder="Nom de la tâche, puis Entrée (Échap pour annuler)">`
        : `<button class="ws-addbtn" data-ws-add="${esc(s.k)}">${svgI('plus', 14)} Ajouter une tâche</button>`}</div>`}
    </div>`;
  }).join('')}</div>`;
}
function wsBoardView(items, st) {
  return `<div class="ws-board">${TSTAT.filter(s => !(st.hideDone && s.k === 'Fait')).map(s => {
    const list = items.filter(a => (a.statut || 'À faire') === s.k);
    return `<div class="ws-bcol" data-ws-bcol="${esc(s.k)}" style="--sc:${s.c}">
      <div class="ws-bhead"><span class="ws-status">${esc(s.k.toUpperCase())}</span><span class="ws-n">${list.length}</span></div>
      ${list.map(a => `<div class="ws-bcard" draggable="true" data-ws-drag="${a.id}" data-act-open="${a.id}">
        <div class="ws-btitle">${esc(a.titre)}</div>
        ${a.projet ? `<span class="ws-chip">${esc(a.projet)}</span>` : ''}
        <div class="ws-bmeta">${avatar(wsPersonOf(a.responsable), 'xs')}${wsDue(a)}<span class="ws-prio" style="--pc:${PRIO[a.priorite] || PRIO.Normale}">${svgI('flag', 13)}</span><span class="sp"></span>${wsAgentCell(a)}</div>
      </div>`).join('')}
      <button class="ws-addbtn" data-ws-quickboard="${esc(s.k)}">${svgI('plus', 14)} Tâche</button>
    </div>`;
  }).join('')}</div>`;
}
function wsCalendarView(items, st) {
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + (st.month || 0));
  const y = base.getFullYear(), m = base.getMonth();
  const first = (new Date(y, m, 1).getDay() + 6) % 7; // lundi = 0
  const days = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < first; i++) cells.push(null);
  for (let d = 1; d <= days; d++) cells.push(d);
  while (cells.length % 7) cells.push(null);
  const iso = d => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const today = todayISO();
  const noDate = items.filter(a => !a.echeance && a.statut !== 'Fait').length;
  return `<div class="ws-cal"><div class="ws-calhead"><button class="btn small" data-ws-month="-1">‹</button><b>${base.toLocaleDateString('fr-CA', { month: 'long', year: 'numeric' })}</b><button class="btn small" data-ws-month="1">›</button><button class="btn small" data-ws-month="0">Aujourd’hui</button><span class="sp"></span>${noDate ? `<span class="muted small">${noDate} tâche(s) sans échéance (visibles en Liste)</span>` : ''}</div>
    <div class="ws-calgrid">${['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map(d => `<div class="ws-dow">${d}</div>`).join('')}
    ${cells.map(d => d === null ? '<div class="ws-day off"></div>' : `<div class="ws-day ${iso(d) === today ? 'today' : ''}" data-ws-day="${iso(d)}"><span class="ws-dnum">${d}</span>
      ${items.filter(a => a.echeance === iso(d)).map(a => { const s = TSTAT.find(x => x.k === (a.statut || 'À faire')) || TSTAT[0]; return `<div class="ws-cev ${a.statut === 'Fait' ? 'done' : ''}" style="--sc:${s.c}" data-act-open="${a.id}" title="${esc(a.titre)} · ${esc(a.responsable || '')}">${esc(a.titre)}</div>`; }).join('')}</div>`).join('')}</div></div>`;
}

VIEWS.actions = () => {
  const st = ui.actions || (ui.actions = { q: '', who: '', projet: '', mode: 'liste', hideDone: false });
  st.mode = st.mode || 'liste';
  const pend = pendingProposals();
  const byMeeting = [...new Set(pend.map(p => p.r.id))].map(id => getMeeting(id));
  const items = wsFilteredActions(st);
  const agentTodo = db.actions.filter(a => a.statut !== 'Fait' && a.statut !== 'À valider' && isAgentName(a.responsable) && !AGW.running.has(a.id));
  const who = ['Taoufik', ...db.agents.map(a => a.nom)];
  const projs = [...new Set(db.actions.map(a => a.projet).filter(Boolean))];
  const late = db.actions.filter(a => a.statut !== 'Fait' && a.echeance && daysUntil(a.echeance) < 0).length;
  return `
  ${byMeeting.length ? `<div class="info">🕓 ${pend.length} action${pend.length > 1 ? 's' : ''} proposée${pend.length > 1 ? 's' : ''} en attente : ${byMeeting.map(m => `<button class="btn small primary" data-pa-review="${m.id}">Choisir — ${esc(m.titre)}</button>`).join(' ')}</div>` : ''}
  <div class="ws-viewbar">
    ${[['liste', 'list', 'Liste'], ['tableau', 'board', 'Tableau'], ['calendrier', 'cal', 'Calendrier']].map(([k, ic, l]) => `<button class="ws-vtab ${st.mode === k ? 'on' : ''}" data-ws-mode="${k}">${svgI(ic, 15)}${l}</button>`).join('')}
    <span class="sp"></span>
    ${late ? `<span class="badge red">${late} en retard</span>` : ''}
    ${agentTodo.length ? `<button class="btn small" data-agw-all ${AGW.running.size ? 'disabled' : ''}>🤖 Faire travailler les agents (${agentTodo.length})</button>` : ''}
  </div>
  <div class="ws-filters">
    <div class="ws-searchin">${svgI('search', 14)}<input class="search" data-col="actions" placeholder="Rechercher une tâche…" value="${esc(st.q)}"></div>
    <select id="act-who"><option value="">👤 Tous</option>${who.map(n => `<option ${n === st.who ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
    <select id="ws-act-proj"><option value="">▦ Tous les projets</option>${projs.map(n => `<option ${n === st.projet ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
    <label class="ws-toggle"><input type="checkbox" id="ws-hide-done" ${st.hideDone ? 'checked' : ''}> Masquer les tâches faites</label>
    <span class="sp"></span>
    <button class="btn primary small" data-add="actions">${svgI('plus', 14)} Tâche</button>
  </div>
  ${st.mode === 'tableau' ? wsBoardView(items, st) : st.mode === 'calendrier' ? wsCalendarView(items, st) : wsListView(items, st)}`;
};

document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-ws-mode],[data-ws-col],[data-ws-add],[data-ws-quickboard],[data-ws-month],[data-ws-day]');
  if (!t) return;
  const st = ui.actions || (ui.actions = {}); const d = t.dataset;
  if (d.wsMode) { st.mode = d.wsMode; render(); }
  else if (d.wsCol) { st.collapsed = st.collapsed || {}; st.collapsed[d.wsCol] = !st.collapsed[d.wsCol]; render(); }
  else if (d.wsAdd) { st.adding = d.wsAdd; render(); const i = $('.ws-addinput'); if (i) i.focus(); }
  else if (d.wsQuickboard) openForm('actions', null, { statut: d.wsQuickboard });
  else if (d.wsMonth !== undefined) { st.month = d.wsMonth === '0' ? 0 : (st.month || 0) + Number(d.wsMonth); render(); }
  else if (d.wsDay && e.target === t) openForm('actions', null, { echeance: d.wsDay });
});
document.addEventListener('change', e => {
  const st = ui.actions || (ui.actions = {});
  if (e.target.id === 'ws-act-proj') { st.projet = e.target.value; render(); }
  if (e.target.id === 'ws-hide-done') { st.hideDone = e.target.checked; render(); }
});
document.addEventListener('keydown', e => {
  if (!e.target.classList || !e.target.classList.contains('ws-addinput')) return;
  const st = ui.actions;
  if (e.key === 'Escape') { st.adding = null; render(); }
  if (e.key === 'Enter') {
    const titre = e.target.value.trim(); if (!titre) return;
    db.actions.push({ id: uid(), titre, statut: e.target.dataset.wsAddinput, responsable: st.who || 'Taoufik', priorite: 'Normale', echeance: '', projet: st.projet || '', cree: todayISO() });
    save(); render(); toast('Tâche ajoutée ✓');
    const i = $('.ws-addinput'); if (i) i.focus();
  }
});
// Glisser-déposer du tableau
let wsDrag = null;
document.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('[data-ws-drag]'); if (c) { wsDrag = c.dataset.wsDrag; e.dataTransfer.effectAllowed = 'move'; } });
document.addEventListener('dragover', e => { const col = e.target.closest && e.target.closest('[data-ws-bcol]'); if (col && wsDrag) { e.preventDefault(); $$('.ws-bcol').forEach(k => k.classList.toggle('over', k === col)); } });
document.addEventListener('dragend', () => { wsDrag = null; $$('.ws-bcol').forEach(k => k.classList.remove('over')); });
document.addEventListener('drop', e => {
  const col = e.target.closest && e.target.closest('[data-ws-bcol]'); if (!col || !wsDrag) return;
  e.preventDefault(); const a = db.actions.find(x => x.id === wsDrag); wsDrag = null;
  if (a && a.statut !== col.dataset.wsBcol) { a.statut = col.dataset.wsBcol; if (a.statut === 'Fait') a.faitLe = todayISO(); save(); toast(`→ ${a.statut}`); }
  render();
});

/* =========================================================
   🏠 ACCUEIL : mes tâches, mes agents, raccourcis
   ========================================================= */
const HOME = { tab: 'retard' };
{
  const _dash = VIEWS.dashboard;
  VIEWS.dashboard = () => {
    const h = new Date().getHours();
    const hello = h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
    const mine = db.actions.filter(a => a.statut !== 'Fait' && (a.responsable || 'Taoufik') === 'Taoufik');
    const late = mine.filter(a => a.echeance && daysUntil(a.echeance) < 0);
    const today = mine.filter(a => a.echeance && daysUntil(a.echeance) === 0);
    const next = mine.filter(a => !a.echeance || daysUntil(a.echeance) > 0).sort((a, b) => (a.echeance || '9999').localeCompare(b.echeance || '9999'));
    const tabs = [['retard', 'En retard', late], ['jour', 'Aujourd’hui', today], ['venir', 'À venir', next]];
    if (!tabs.find(t => t[0] === HOME.tab)[2].length) { const f = tabs.find(t => t[2].length); if (f) HOME.tab = f[0]; }
    const list = tabs.find(t => t[0] === HOME.tab)[2].slice(0, 7);
    const valider = db.actions.filter(a => a.statut === 'À valider').length;
    return `<div class="ws-home">
      <div class="ws-hello"><h2>${hello} Taoufik 👋</h2><span class="muted">${new Date().toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
      <div class="ws-widgets">
        <div class="card ws-w ws-w-tasks"><div class="ws-wh"><b>Mes tâches</b><a href="#actions" class="small">Tout voir</a></div>
          <div class="ws-wtabs">${tabs.map(([k, l, arr]) => `<button class="${HOME.tab === k ? 'on' : ''} ${k === 'retard' && arr.length ? 'late' : ''}" data-home-tab="${k}">${l} <span>${arr.length}</span></button>`).join('')}</div>
          ${list.map(a => `<div class="ws-hrow" data-act-open="${a.id}"><button class="ws-dot" data-act-toggle="${a.id}" title="Marquer comme fait"></button><span class="ws-ttl">${esc(a.titre)}</span>${a.projet ? `<span class="ws-chip">${esc(a.projet)}</span>` : ''}${wsDue(a)}</div>`).join('') || '<div class="empty small">Rien ici 🎉</div>'}
          <button class="ws-addbtn" data-add="actions">${svgI('plus', 14)} Ajouter une tâche</button>
        </div>
        <div class="card ws-w"><div class="ws-wh"><b>Mon équipe IA</b><a href="#agents" class="small">Agents</a></div>
          ${db.agents.map(a => { const open = db.actions.filter(x => x.responsable === a.nom && x.statut !== 'Fait').length; return `<div class="ws-arow">${avatar(a, 'sm')}<div><b>${esc(a.nom)}</b><small>${esc(a.titre || a.role || '')}</small></div><span class="sp"></span>${open ? `<span class="ws-count">${open} tâche${open > 1 ? 's' : ''}</span>` : ''}<button class="btn small" data-ws-agent="${a.id}">Discuter</button></div>`; }).join('')}
          ${valider ? `<a class="ws-valider" href="#actions">📋 ${valider} travail${valider > 1 ? 'aux' : ''} d’agent à valider →</a>` : ''}
        </div>
        <div class="card ws-w"><div class="ws-wh"><b>Raccourcis</b></div>
          <div class="ws-shortcuts">${NEW_ITEMS.slice(0, 6).map(([i, l], k) => `<button data-ws-newitem="${k}"><span>${i}</span>${esc(l)}</button>`).join('')}
            <button data-ws-ask><span>✨</span>Demander à l’IA</button><button data-ws-palette><span>⌕</span>Rechercher (Ctrl K)</button></div>
        </div>
      </div>
    </div>
    ${_dash()}`;
  };
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-home-tab]'); if (t) { HOME.tab = t.dataset.homeTab; render(); } });

// Premier affichage avec la nouvelle coquille
if (Cloud && Cloud.user) render(); else { try { paintWorkspace(); } catch (e) { } }
