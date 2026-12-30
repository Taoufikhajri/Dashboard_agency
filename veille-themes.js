/* =========================================================
   Thèmes de la veille du matin (chargé APRÈS veille.js)
   Taoufik choisit ici ce que l'agent de veille cherche, et quels jours.
   Enregistré dans Supabase, table « veille_reglages » (une ligne par
   utilisateur). L'agent relit cette table chaque matin avant de chercher.
   ========================================================= */
const VT_JOURS = [[1, 'Lun', 'lundi'], [2, 'Mar', 'mardi'], [3, 'Mer', 'mercredi'], [4, 'Jeu', 'jeudi'], [5, 'Ven', 'vendredi'], [6, 'Sam', 'samedi'], [7, 'Dim', 'dimanche']];
const VT_MAX = 14, VT_NOM = 80, VT_DETAILS = 600;   // limites aussi vérifiées en gros par la base
const VT_DEPART = [
  { nom: 'Concurrents locaux', details: 'Trois-Rivières, Shawinigan, Bécancour, Victoriaville : site, offres, blogue.', jours: [1] },
  { nom: 'Réceptionnistes IA et appels manqués au Québec', details: 'Prix, offres, promesses. Comparer aux prix déjà notés.', jours: [2] },
  { nom: 'Usines, maintenance et GMAO pour PME', details: '', jours: [3] },
  { nom: 'Contenu et SEO', details: 'Sujets et questions des clients, ce que publient les concurrents.', jours: [4] },
  { nom: 'Besoins des entrepreneurs en construction et services terrain', details: 'Plaintes, avis et besoins.', jours: [5] },
  { nom: 'Outils : n8n, téléphonie, IA vocale', details: 'Nouveautés et changements de prix utiles.', jours: [6] },
  { nom: 'Synthèse de la semaine', details: 'Résumer la semaine et donner une seule idée à tester.', jours: [7] }
];
const VT = { open: false, loading: false, saving: false, error: '', draft: [], dirty: false };

const vtCopie = l => (Array.isArray(l) ? l : []).map(t => ({
  nom: String(t.nom || ''), details: String(t.details || ''), actif: t.actif !== false,
  jours: VT_JOURS.map(j => j[0]).filter(n => Array.isArray(t.jours) && t.jours.includes(n))
}));

async function vtOuvrir() {
  if (!Cloud.client || !Cloud.user || VT.loading) return;
  Object.assign(VT, { open: true, loading: true, error: '', draft: [], dirty: false });
  render();
  try {
    const { data, error } = await Cloud.client.from('veille_reglages').select('themes').eq('owner', Cloud.user.id).maybeSingle();
    if (error) throw error;
    VT.draft = vtCopie(data ? data.themes : VT_DEPART);
  } catch (e) { VT.error = 'Impossible de lire tes thèmes : ' + (e.message || e); VT.echec = true; VT.loading = false; return render(); }
  VT.echec = false; VT.loading = false;
  render();
}

async function vtEnregistrer() {
  if (VT.saving) return;
  const themes = VT.draft.map(t => ({ ...t, nom: t.nom.trim(), details: t.details.trim() }));
  const i = themes.findIndex(t => !t.nom);
  const j = themes.findIndex(t => t.actif && !t.jours.length);
  VT.error = i >= 0 ? `Donne un nom au thème ${i + 1}, ou supprime-le.`
    : j >= 0 ? `Choisis au moins un jour pour « ${themes[j].nom} », ou mets-le en pause.` : '';
  if (VT.error) return render();
  VT.saving = true; render();
  try {
    const { error } = await Cloud.client.from('veille_reglages')
      .upsert({ owner: Cloud.user.id, themes, updated_at: new Date().toISOString() }, { onConflict: 'owner' });
    if (error) throw error;
    VT.open = false; VT.dirty = false;
    toast('Thèmes enregistrés ✓ Ils servent dès la prochaine veille');
  } catch (e) { VT.error = 'Thèmes non enregistrés : ' + (e.message || e); }
  VT.saving = false; render();
}

// Résumé de la semaine : ce que l'agent cherchera chaque jour
const vtSemaine = () => VT_JOURS.map(([n, , long]) => {
  const l = VT.draft.filter(t => t.actif && t.jours.includes(n)).map(t => t.nom.trim() || 'Sans nom');
  return `<li><b>${long}</b><span class="${l.length ? '' : 'muted'}">${l.length ? l.map(esc).join(' + ') : 'nouvelles générales'}</span></li>`;
}).join('');

function vtVue() {
  if (VT.loading) return '<div class="card empty">Chargement de tes thèmes…</div>';
  const err = VT.error ? `<div class="info err small" role="alert">${esc(VT.error)}</div>` : '';
  // Lecture ratée : pas de formulaire, sinon on écraserait les vrais thèmes
  if (VT.echec) return `${err}<div class="toolbar"><button class="btn" data-vt="ouvrir">Réessayer</button><button class="btn" data-vt="fermer">Retour aux rapports</button></div>`;
  return `<div class="toolbar"><button class="btn small" data-vt="fermer">← Retour aux rapports</button></div>
  <div class="vt-shell"><div class="vt-list">
    <p class="muted vt-intro">Choisis ce que l'agent cherche et quels jours. Plusieurs thèmes le même jour se partagent un seul rapport de 250 mots : un ou deux par jour, c'est l'idéal.</p>
    ${VT.draft.map((t, i) => `<section class="card vt-item ${t.actif ? '' : 'off'}" aria-label="Thème ${i + 1}">
      <label>Thème<input data-vt-champ="nom" data-i="${i}" maxlength="${VT_NOM}" value="${esc(t.nom)}" placeholder="Ex. : subventions, un concurrent, un outil"></label>
      <label>Quoi chercher (facultatif)<textarea data-vt-champ="details" data-i="${i}" maxlength="${VT_DETAILS}" rows="2" placeholder="Précise les villes, les entreprises, les questions…">${esc(t.details)}</textarea></label>
      <div class="vt-row"><div class="vt-jours" role="group" aria-label="Jours">${VT_JOURS.map(([n, court, long]) => `<button type="button" data-vt="jour" data-i="${i}" data-j="${n}" aria-label="${long}" aria-pressed="${t.jours.includes(n)}">${court}</button>`).join('')}</div>
        <span class="sp"></span><button type="button" class="btn small" data-vt="actif" data-i="${i}">${t.actif ? 'Mettre en pause' : 'Réactiver'}</button>
        <button type="button" class="btn small danger" data-vt="suppr" data-i="${i}">Supprimer</button></div>
    </section>`).join('') || '<div class="card empty">Aucun thème : l’agent cherchera les nouvelles générales de ton marché.</div>'}
    <div class="toolbar"><button class="btn" data-vt="ajout" ${VT.draft.length >= VT_MAX ? 'disabled' : ''}>+ Ajouter un thème</button><button class="btn ghost" data-vt="depart">Remettre les thèmes de départ</button></div>
  </div>
  <aside class="card vt-semaine"><h3>Ta semaine</h3><ul id="vt-semaine">${vtSemaine()}</ul>${err}
    <button class="btn primary wide" data-vt="save" ${VT.saving ? 'disabled' : ''}>${VT.saving ? 'Enregistrement…' : 'Enregistrer'}</button>
    <p class="muted small">Pris en compte à la prochaine veille, vers 6 h 38.</p></aside></div>`;
}

{
  const _v = VIEWS.veille;
  VIEWS.veille = () => Cloud.user && VT.open ? vtVue() : _v();
}

document.addEventListener('input', e => {
  const c = e.target.dataset && e.target.dataset.vtChamp; if (!c) return;
  VT.draft[+e.target.dataset.i][c] = e.target.value; VT.dirty = true;
  if (c === 'nom') $('#vt-semaine').innerHTML = vtSemaine();
});
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-vt]'); if (!b) return;
  const a = b.dataset.vt, i = +b.dataset.i, t = VT.draft[i];
  if (a === 'ouvrir') return vtOuvrir();
  if (a === 'save') return vtEnregistrer();
  if (VT.saving) return;
  // Actions qui font perdre du travail : un deuxième clic confirme
  if ((a === 'suppr' && t.nom.trim()) || a === 'depart' || (a === 'fermer' && VT.dirty)) {
    if (!b.classList.contains('confirm')) {
      b.classList.add('confirm');
      b.textContent = a === 'suppr' ? 'Confirmer ?' : a === 'depart' ? 'Remplacer tous les thèmes ?' : 'Quitter sans enregistrer ?';
      return;
    }
  }
  if (a === 'fermer') { VT.open = false; VT.dirty = false; VT.error = ''; return render(); }
  if (a === 'jour') { const j = +b.dataset.j; t.jours = t.jours.includes(j) ? t.jours.filter(x => x !== j) : [...t.jours, j].sort(); }
  else if (a === 'actif') t.actif = !t.actif;
  else if (a === 'suppr') VT.draft.splice(i, 1);
  else if (a === 'depart') VT.draft = vtCopie(VT_DEPART);
  else if (a === 'ajout') VT.draft.push({ nom: '', details: '', actif: true, jours: [] });
  VT.dirty = true; VT.error = ''; render();
  const f = a === 'ajout' ? $(`[data-vt-champ="nom"][data-i="${VT.draft.length - 1}"]`)
    : a === 'jour' ? $(`[data-vt="jour"][data-i="${i}"][data-j="${b.dataset.j}"]`)
    : a === 'actif' ? $(`[data-vt="actif"][data-i="${i}"]`) : null;
  if (f) f.focus();
});
window.addEventListener('beforeunload', e => { if (VT.open && VT.dirty) e.preventDefault(); });
