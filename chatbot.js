/* =========================================================
   CHATBOT DU SITE : demandes reçues et réglages
   - Demandes : conversations classées par priorité, besoin et statut
   - Réglages : ce que le chat dit, promeut et demande, avec un essai en direct
   Le chat public vit dans site/chat.js, le serveur dans api/chat.js,
   les valeurs de départ dans chatbot-defauts.js.
   ========================================================= */
NAV.splice(NAV.findIndex(n => n[0] === 'boite'), 0, ['chatbot', 'Chatbot du site', '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/></svg>']);

const CB = {
  tab: 'demandes', loaded: false, loading: false, error: '', list: [], usage: 0,
  actif: false, draft: null, dirty: false, saving: false,
  f: { priorite: '', besoin: '', statut: 'ouvertes', contact: false, essais: false },
  cur: null, messages: null,
  essai: { messages: [], fiche: {}, question: null, choix: [], info: null, busy: false, error: '' }
};
const CB_PRIO = { chaud: ['Chaud', 'red'], tiede: ['Tiède', 'orange'], froid: ['Froid', ''] };
const CB_STATUT = { nouveau: 'Nouveau', a_rappeler: 'À rappeler', pipeline: 'Dans le pipeline', archive: 'Archivé' };
const CB_COLS = 'id,created_at,updated_at,statut,priorite,priorite_manuelle,besoin,secteur,fiche,nom,entreprise,courriel,telephone,consentement_date,nb_messages,page,essai';
const cbPrio = c => c.priorite_manuelle || c.priorite;
const cbContact = c => !!(c.courriel || c.telephone);
const cbNouveaux = () => CB.list.filter(c => c.statut === 'nouveau' && !c.essai && cbContact(c)).length;
const cbQuand = d => { const t = new Date(d); return new Date().toDateString() === t.toDateString() ? t.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' }) : t.toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' }); };
const cbVisible = () => location.hash === '#chatbot' && $('#modal-backdrop').classList.contains('hidden');
const cbEcrit = () => document.activeElement && document.activeElement.matches('input,textarea,select');

/* ---------- Chargement ---------- */
async function cbCharger() {
  if (!Cloud.client || !Cloud.user || CB.loading) return;
  CB.loading = true; CB.error = '';
  try {
    const sb = Cloud.client, jour = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Toronto' });
    const [conv, reg, use] = await Promise.all([
      sb.from('chatbot_conversations').select(CB_COLS).order('updated_at', { ascending: false }).limit(500),
      sb.from('chatbot_reglages').select('actif,config').maybeSingle(),
      sb.from('chatbot_usage').select('appels').eq('jour', jour).maybeSingle()
    ]);
    const err = conv.error || reg.error || use.error; if (err) throw err;
    CB.list = conv.data || []; CB.usage = use.data ? use.data.appels : 0;
    if (!CB.dirty) { CB.actif = !!(reg.data && reg.data.actif); CB.draft = CHATBOT.fusionner(reg.data && reg.data.config); }
    CB.loaded = true;
  } catch (e) {
    CB.error = /relation|schema cache|PGRST205|42P01/i.test((e.message || '') + (e.code || '')) ? 'Les tables du chatbot sont absentes : exécute supabase-chatbot.sql dans Supabase.' : 'Impossible de charger le chatbot : ' + (e.message || e);
  }
  CB.loading = false; decorateNav();
  if (cbVisible() && !cbEcrit()) render();
}
{
  let parti = false;
  setInterval(() => { if (Cloud.user && !parti) { parti = true; cbCharger(); } if (!Cloud.user) parti = false; }, 1500);
  setInterval(() => { if (Cloud.user && !window.AI_BUSY) cbCharger(); }, 2 * 60 * 1000);
  const _dn = decorateNav;
  decorateNav = function () {
    _dn();
    const a = $('#nav a[href="#chatbot"]'); if (!a) return;
    const n = cbNouveaux(); let b = $('.nav-badge', a);
    if (n) { if (!b) { b = document.createElement('span'); b.className = 'nav-badge'; a.appendChild(b); } b.textContent = n; } else if (b) b.remove();
  };
}

/* ---------- Page ---------- */
VIEWS.chatbot = () => {
  if (!Cloud.user) return '<div class="info">Le chatbot se règle seulement en mode en ligne : connecte-toi au tableau de bord.</div>';
  if (!CB.loaded) { if (CB.error) return `<div class="info err" role="alert">${esc(CB.error)}</div><button class="btn" data-cb="recharger">Réessayer</button>`; cbCharger(); return '<div class="card empty">Chargement du chatbot…</div>'; }
  return `<div class="toolbar cb-top"><div class="cb-seg" role="group" aria-label="Section">${[['demandes', 'Demandes'], ['reglages', 'Réglages']].map(([k, l]) => `<button type="button" data-cb="tab" data-v="${k}" aria-pressed="${CB.tab === k}">${l}</button>`).join('')}</div><span class="sp"></span>
    <button type="button" class="cb-switch" role="switch" aria-checked="${CB.actif}" data-cb="actif"><i></i><span>${CB.actif ? 'En ligne sur le site' : 'Caché du site'}</span></button></div>
    ${CB.error ? `<div class="info err small" role="alert">${esc(CB.error)}</div>` : ''}
    ${CB.tab === 'reglages' ? cbReglages() : cbDemandes()}`;
};

/* ---------- Demandes ---------- */
function cbFiltrees() {
  const f = CB.f;
  return CB.list.filter(c => (f.essais || !c.essai) && (!f.priorite || cbPrio(c) === f.priorite) && (!f.besoin || c.besoin === f.besoin) && (!f.contact || cbContact(c))
    && (f.statut === 'toutes' || (f.statut === 'ouvertes' ? ['nouveau', 'a_rappeler'].includes(c.statut) : c.statut === f.statut)));
}
function cbDemandes() {
  const mois = CB.list.filter(c => !c.essai && Date.now() - new Date(c.created_at) < 30 * 86400000);
  const avec = mois.filter(cbContact).length, l = cbFiltrees(), f = CB.f, cur = CB.list.find(c => c.id === CB.cur);
  const kpi = (t, v, s) => `<div class="card kpi"><div class="label">${t}</div><div class="value">${v}</div><div class="sub">${s}</div></div>`;
  const opt = (v, t, s) => `<option value="${esc(v)}" ${v === s ? 'selected' : ''}>${esc(t)}</option>`;
  return `<div class="grid kpis">
    ${kpi('Conversations', mois.length, '30 derniers jours')}
    ${kpi('Coordonnées laissées', avec, mois.length ? Math.round(avec / mois.length * 100) + ' % des conversations' : 'aucune conversation')}
    ${kpi('Demandes chaudes', mois.filter(c => cbPrio(c) === 'chaud').length, '30 derniers jours')}
    ${kpi('À traiter', cbNouveaux(), 'nouvelles, avec coordonnées')}</div>
  <div class="toolbar"><div class="cb-seg" role="group" aria-label="Priorité">${[['', 'Toutes'], ['chaud', 'Chaudes'], ['tiede', 'Tièdes'], ['froid', 'Froides']].map(([k, t]) => `<button type="button" data-cb="prio" data-v="${k}" aria-pressed="${f.priorite === k}">${t}</button>`).join('')}</div>
    <select data-cb-f="statut" aria-label="Statut">${opt('ouvertes', 'À traiter', f.statut)}${Object.entries(CB_STATUT).map(([k, t]) => opt(k, t, f.statut)).join('')}${opt('toutes', 'Tous les statuts', f.statut)}</select>
    <select data-cb-f="besoin" aria-label="Besoin">${opt('', 'Tous les besoins', f.besoin)}${CHATBOT.LISTES.besoin.map(b => opt(b, b, f.besoin)).join('')}</select>
    <label class="cb-check"><input type="checkbox" data-cb-f="contact" ${f.contact ? 'checked' : ''}> Avec coordonnées</label>
    <label class="cb-check"><input type="checkbox" data-cb-f="essais" ${f.essais ? 'checked' : ''}> Voir les essais</label>
    <span class="sp"></span><button class="btn small" data-cb="recharger" ${CB.loading ? 'disabled' : ''}>Actualiser</button></div>
  <div class="cb-inbox ${cur ? 'open' : ''}"><div class="card cb-list">
    ${l.map(c => `<button type="button" class="cb-item ${c.id === CB.cur ? 'on' : ''}" data-cb="ouvrir" data-id="${c.id}" ${c.id === CB.cur ? 'aria-current="true"' : ''}>
      <span class="cb-l1"><b>${esc(c.nom ? c.nom + (c.entreprise ? ', ' + c.entreprise : '') : 'Visiteur sans coordonnées')}</b><small>${esc(cbQuand(c.updated_at))}</small></span>
      <span class="cb-l2">${esc((c.fiche && c.fiche.resume) || c.besoin || 'Discussion à peine commencée')}</span>
      <span class="cb-tags">${cbBadge(c)}${c.besoin ? `<span class="badge">${esc(c.besoin)}</span>` : ''}${c.statut !== 'nouveau' ? `<span class="badge">${CB_STATUT[c.statut]}</span>` : ''}${c.essai ? '<span class="badge">Essai</span>' : ''}</span></button>`).join('')
      || `<p class="empty">${CB.list.some(c => !c.essai) ? 'Aucune demande avec ces filtres.' : 'Aucune conversation pour l’instant. Elles arriveront ici dès qu’un visiteur écrira au chat.'}</p>`}
  </div><div class="card cb-detail">${cur ? cbDetail(cur) : '<p class="empty">Choisis une demande pour voir la fiche et la discussion.</p>'}</div></div>`;
}
const cbBadge = c => `<span class="badge ${CB_PRIO[cbPrio(c)][1]}">${CB_PRIO[cbPrio(c)][0]}</span>`;
function cbTranscript(l) {
  return `<div class="cb-fil">${l.map(m => m.r === 'i' ? `<p class="cb-info">${esc(m.t)}</p>` : `<div class="cb-m ${m.r === 'v' ? 'v' : 'b'}">${esc(m.t)}</div>`).join('')}</div>`;
}
function cbDetail(c) {
  const f = c.fiche || {}, tel = String(c.telephone || '').replace(/[^\d+]/g, '');
  const lignes = Object.entries(CHATBOT.LIBELLES).filter(([k]) => f[k]).map(([k, t]) => `<div><dt>${t}</dt><dd>${esc(f[k])}</dd></div>`).join('');
  return `<button type="button" class="btn small cb-back" data-cb="fermer">Retour à la liste</button>
  <div class="cb-dhead"><div><h3>${esc(c.nom || 'Visiteur sans coordonnées')}</h3><p class="muted">${esc([c.entreprise, new Date(c.created_at).toLocaleString('fr-CA', { dateStyle: 'medium', timeStyle: 'short' }), 'page ' + (c.page || '/')].filter(Boolean).join(' · '))}</p></div>
    <label class="cb-prio">Priorité<select data-cb-prio="${c.id}"><option value="">Automatique (${CB_PRIO[c.priorite][0].toLowerCase()})</option>${Object.entries(CB_PRIO).map(([k, [t]]) => `<option value="${k}" ${c.priorite_manuelle === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
  ${cbContact(c) ? `<div class="cb-coord">${c.telephone ? `<a class="btn primary" href="tel:${esc(tel)}">Appeler ${esc(c.telephone)}</a>` : ''}${c.courriel ? `<a class="btn" href="mailto:${esc(c.courriel)}">${esc(c.courriel)}</a>` : ''}</div>` : ''}
  ${f.resume ? `<p class="cb-resume">${esc(f.resume)}</p>` : ''}${lignes ? `<dl class="cb-fiche">${lignes}</dl>` : ''}
  <div class="cb-act">${cbContact(c) && c.statut !== 'pipeline' ? `<button class="btn ok" data-cb="pipeline" data-id="${c.id}">Ajouter au pipeline</button>` : ''}
    ${cbContact(c) && c.statut === 'nouveau' ? `<button class="btn" data-cb="statut" data-v="a_rappeler" data-id="${c.id}">À rappeler</button>` : ''}
    <button class="btn" data-cb="statut" data-v="${c.statut === 'archive' ? 'nouveau' : 'archive'}" data-id="${c.id}">${c.statut === 'archive' ? 'Remettre à traiter' : 'Archiver'}</button>
    <span class="sp"></span><button class="btn danger" data-cb="suppr" data-id="${c.id}">Supprimer</button></div>
  <h4>Discussion</h4>${CB.messages ? cbTranscript(CB.messages) : '<p class="muted">Chargement…</p>'}`;
}
async function cbOuvrir(id) {
  CB.cur = id; CB.messages = null; render();
  const { data, error } = await Cloud.client.from('chatbot_conversations').select('messages').eq('id', id).maybeSingle();
  if (CB.cur !== id) return;
  CB.messages = error ? [{ r: 'i', t: 'Discussion illisible : ' + error.message }] : (data && data.messages) || [];
  if (cbVisible()) render();
}
async function cbModifier(id, x) {
  const { data, error } = await Cloud.client.from('chatbot_conversations').update(x).eq('id', id).select('id');
  if (error || !data.length) { toast('Non enregistré : ' + (error ? error.message : 'demande introuvable')); return false; }
  Object.assign(CB.list.find(c => c.id === id) || {}, x); decorateNav(); return true;
}
async function cbPipeline(id) {
  const c = CB.list.find(x => x.id === id); if (!c || !(await cbModifier(id, { statut: 'pipeline' }))) return;
  const f = c.fiche || {};
  const besoin = [f.resume, ...['besoin', 'urgence', 'heures', 'outils', 'copie'].filter(k => f[k]).map(k => `${CHATBOT.LIBELLES[k]} : ${f[k]}`)].filter(Boolean).join('\n');
  const p = leadToProspect({ nom: c.nom, entreprise: c.entreprise || c.nom, courriel: c.courriel || '', telephone: c.telephone, secteur: c.secteur, employes: f.employes, besoin, created_at: c.created_at });
  const fusion = p._fusion; delete p._fusion;
  save(); render(); toast(fusion ? `Ajouté à la fiche existante : ${p.entreprise}` : `${p.entreprise} est dans Prospection`);
}

/* ---------- Réglages ---------- */
function cbReglages() {
  const d = CB.draft, champ = (k, t, max, aide, tag) => `<label>${t}${tag ? `<textarea data-cb-c="${k}" maxlength="${max}" rows="3">${esc(d[k])}</textarea>` : `<input data-cb-c="${k}" maxlength="${max}" value="${esc(d[k])}">`}${aide ? `<small class="muted">${aide}</small>` : ''}</label>`;
  const coche = (liste, i, v, t) => `<label class="cb-check"><input type="checkbox" data-cb-l="${liste}" data-i="${i}" data-k="actif" ${v ? 'checked' : ''}> ${t}</label>`;
  const modeles = [...new Set([d.modele, ...((db.provider && db.provider.modeles) || [])].filter(Boolean))], def = db.provider && db.provider.modeleDefaut;
  const lim = (k, t, aide, min, max) => `<label>${t}<input type="number" min="${min}" max="${max}" data-cb-lim="${k}" value="${d.limites[k]}"><small class="muted">${aide}</small></label>`;
  return `<div class="cb-shell"><div class="cb-form">
    <section class="card"><h3>Ce que voit le visiteur</h3>
      ${champ('nom', 'Nom de l’assistant', 40)}${champ('accueil', 'Message d’accueil', 400, '', 1)}
      <div class="cb-lab">Boutons de départ</div><div class="cb-2">${[0, 1, 2, 3].map(i => `<input data-cb-sug="${i}" maxlength="60" aria-label="Bouton ${i + 1}" placeholder="Bouton ${i + 1}" value="${esc(d.suggestions[i] || '')}">`).join('')}</div>
      <label class="cb-check"><input type="checkbox" data-cb-b="inviter" ${d.inviter ? 'checked' : ''}> Afficher une invitation après 12 secondes, une fois par visite</label>
      <label class="cb-check"><input type="checkbox" data-cb-b="grimaces" ${d.grimaces ? 'checked' : ''}> L’avatar fait des grimaces de temps en temps</label>
      ${champ('invitation', 'Texte de l’invitation', 160)}${champ('fin', 'Message après les coordonnées', 300, '{prenom} est remplacé par le prénom du visiteur.', 1)}</section>
    <section class="card"><h3>Comment il répond</h3>
      <div class="cb-modes">${[['ia', 'Avec l’IA', 'Il comprend le besoin, répond aux questions et classe la demande. Utilise tes tokens.'], ['guide', 'Questions fixes', 'Il pose tes questions une par une, sans IA et sans coût.']].map(([k, t, s]) => `<label class="cb-mode"><input type="radio" name="cb-mode" value="${k}" data-cb-mode ${d.mode === k ? 'checked' : ''}><span><b>${t}</b><small>${s}</small></span></label>`).join('')}</div>
      <label>Modèle<select data-cb-c="modele"><option value="">Par défaut${def ? ` (${esc(def)})` : ' (aucun choisi)'}</option>${modeles.map(m => `<option ${m === d.modele ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select><small class="muted">Choisis un modèle rapide : après 15 secondes sans réponse, la discussion continue avec les questions fixes.</small></label>
      ${champ('consignes', 'Tes consignes', 4000, 'Exemples : promotion du mois, sujets à éviter, villes desservies. Il ne donne jamais de prix.', 1)}</section>
    <section class="card"><h3>Services à promouvoir</h3>
      ${d.services.map((s, i) => `<div class="cb-row"><div class="cb-rowhead"><input data-cb-l="services" data-i="${i}" data-k="nom" maxlength="80" aria-label="Nom du service" placeholder="Nom du service" value="${esc(s.nom)}">${coche('services', i, s.actif, 'Actif')}<button type="button" class="btn small danger" data-cb="svc-suppr" data-i="${i}">Retirer</button></div>
        <textarea data-cb-l="services" data-i="${i}" data-k="texte" maxlength="500" rows="2" aria-label="Description du service" placeholder="Ce que le client y gagne, en une ou deux phrases">${esc(s.texte)}</textarea></div>`).join('')}
      <button type="button" class="btn" data-cb="svc-ajout" ${d.services.length >= 12 ? 'disabled' : ''}>Ajouter un service</button></section>
    <section class="card"><h3>Questions posées</h3><p class="muted">Les réponses servent à classer les demandes. Avec l’IA, l’ordre s’adapte à la discussion.</p>
      ${d.questions.map((x, i) => `<div class="cb-q">${coche('questions', i, x.actif, CHATBOT.LIBELLES[x.cle])}<input data-cb-l="questions" data-i="${i}" data-k="texte" maxlength="200" aria-label="Question : ${CHATBOT.LIBELLES[x.cle]}" value="${esc(x.texte)}"></div>`).join('')}</section>
    <section class="card"><h3>Limites</h3><div class="cb-3">
      ${lim('parJour', 'Réponses IA par jour', `Aujourd’hui : ${CB.usage}. Ensuite, questions fixes.`, 0, 2000)}${lim('parConversation', 'Messages par discussion', 'De 5 à 60.', 5, 60)}${lim('conservation', 'Jours de conservation', 'Discussions sans coordonnées. 90 au plus.', 7, 90)}</div></section>
  </div>
  <aside class="cb-side"><div class="card cb-save"><span id="cb-etat">${CB.dirty ? 'Modifications non enregistrées' : 'Tout est enregistré'}</span><button class="btn primary" id="cb-save" data-cb="save" ${CB.saving || !CB.dirty ? 'disabled' : ''}>${CB.saving ? 'Enregistrement…' : 'Enregistrer'}</button></div>
    <div class="card cb-essai" id="cb-essai">${cbEssaiVue()}</div></aside></div>`;
}
function cbEssaiVue() {
  const e = CB.essai, n = e.info, tags = Object.keys(CHATBOT.LIBELLES).filter(k => e.fiche[k]).map(k => `<span class="badge">${k === 'copie' ? 'Copie du chatbot : ' : ''}${esc(e.fiche[k])}</span>`).join('');
  return `<div class="cb-ehead"><h3>Essai en direct</h3><button type="button" class="btn small" data-cb="e-neuf">Recommencer</button></div>
  <p class="muted small">Utilise les réglages affichés, même non enregistrés. Rien n’est gardé.</p>
  <div class="cb-escroll">${cbTranscript([{ r: 'b', t: CB.draft.accueil }, ...e.messages])}${e.busy ? '<p class="muted small">L’assistant écrit…</p>' : ''}
  ${!e.busy && e.contact ? '<p class="cb-info">Ici, le visiteur voit le formulaire de coordonnées.</p>' : ''}
  ${!e.busy ? `<div class="cb-chips">${(e.messages.length ? e.choix : CB.draft.suggestions).map(c => `<button type="button" class="btn small" data-cb="e-choix" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}</div>
  ${e.error ? `<div class="info err small" role="alert">${esc(e.error)}</div>` : ''}
  ${n ? `<div class="cb-diag"><span>${n.source === 'ia' ? 'Réponse de l’IA' : 'Questions fixes'} · ${(n.ms / 1000).toFixed(1).replace('.', ',')} s · priorité : ${CB_PRIO[n.priorite][0].toLowerCase()}</span>${n.erreur ? `<span class="neg">${esc(n.erreur)}</span>` : ''}${tags ? `<div class="cb-tags">${tags}</div>` : ''}</div>` : ''}
  <form class="cb-esaisie" id="cb-eform"><input id="cb-etexte" maxlength="1000" autocomplete="off" aria-label="Message d’essai" placeholder="Écris comme un client"><button class="btn primary" ${e.busy ? 'disabled' : ''}>Envoyer</button></form>`;
}
function cbPeindreEssai(focus) {
  const b = $('#cb-essai'); if (!b) return; b.innerHTML = cbEssaiVue();
  const s = $('.cb-escroll', b); s.scrollTop = s.scrollHeight; if (focus) $('#cb-etexte').focus({ preventScroll: true });
}
async function cbEssayer(t) {
  const e = CB.essai; t = String(t || '').trim(); if (!t || e.busy) return;
  e.messages.push({ r: 'v', t }); Object.assign(e, { busy: true, error: '', contact: false, choix: [] }); cbPeindreEssai();
  try {
    const { data: { session } } = await Cloud.client.auth.getSession(); if (!session) throw new Error('Session expirée : reconnecte-toi.');
    const r = await fetch('/api/chat?action=essai', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ config: CB.draft, etat: { messages: [{ r: 'b', t: CB.draft.accueil }, ...e.messages], fiche: e.fiche, question: e.question } }) });
    const j = await r.json().catch(() => null); if (!r.ok || !j) throw new Error((j && j.error) || 'Le serveur ne répond pas (' + r.status + ').');
    if (CB.essai !== e) return; // recommencé entre-temps
    e.messages.push({ r: 'b', t: j.reponse }); Object.assign(e, { fiche: j.fiche || {}, question: j.question || null, choix: j.choix || [], contact: j.contact, info: j });
  } catch (x) { if (CB.essai !== e) return; e.messages.pop(); e.error = x.message; }
  e.busy = false; cbPeindreEssai(true);
}
function cbModifie() { CB.dirty = true; const s = $('#cb-save'), t = $('#cb-etat'); if (s) s.disabled = false; if (t) t.textContent = 'Modifications non enregistrées'; }
async function cbEnregistrer() {
  if (CB.saving) return;
  const cfg = CHATBOT.fusionner({ ...CB.draft, services: CB.draft.services.filter(s => s.nom.trim()) });
  CB.saving = true; render();
  const { error } = await Cloud.client.from('chatbot_reglages').upsert({ owner: Cloud.user.id, actif: CB.actif, config: cfg, updated_at: new Date().toISOString() }, { onConflict: 'owner' });
  CB.saving = false;
  if (error) CB.error = 'Réglages non enregistrés : ' + error.message; else { CB.error = ''; CB.draft = cfg; CB.dirty = false; toast('Réglages enregistrés. Le site suit dans la minute.'); }
  render();
}

/* ---------- Événements ---------- */
document.addEventListener('click', async ev => {
  const b = ev.target.closest && ev.target.closest('[data-cb]'); if (!b) return;
  const a = b.dataset.cb, v = b.dataset.v, id = b.dataset.id;
  if ((a === 'suppr' || (a === 'svc-suppr' && CB.draft.services[+b.dataset.i].nom.trim())) && !b.classList.contains('confirm')) { b.classList.add('confirm'); b.textContent = 'Confirmer ?'; return; }
  if (a === 'tab') { CB.tab = v; render(); }
  else if (a === 'recharger') cbCharger().then(() => cbVisible() && render());
  else if (a === 'prio') { CB.f.priorite = v; render(); }
  else if (a === 'ouvrir') cbOuvrir(id);
  else if (a === 'fermer') { CB.cur = null; render(); }
  else if (a === 'statut') { if (await cbModifier(id, { statut: v })) { toast(CB_STATUT[v]); render(); } }
  else if (a === 'pipeline') { b.disabled = true; await cbPipeline(id); b.disabled = false; }
  else if (a === 'suppr') {
    const { error } = await Cloud.client.from('chatbot_conversations').delete().eq('id', id);
    if (error) return toast('Non supprimé : ' + error.message);
    CB.list = CB.list.filter(c => c.id !== id); CB.cur = null; decorateNav(); render(); toast('Demande supprimée');
  }
  else if (a === 'actif') {
    const actif = !CB.actif, { data, error } = await Cloud.client.from('chatbot_reglages').update({ actif, updated_at: new Date().toISOString() }).eq('owner', Cloud.user.id).select('owner');
    if (error || !data.length) return toast('Non changé : ' + (error ? error.message : 'enregistre d’abord les réglages'));
    CB.actif = actif; render(); toast(actif ? 'Le chat est en ligne sur le site' : 'Le chat est caché du site');
  }
  else if (a === 'svc-suppr') { CB.draft.services.splice(+b.dataset.i, 1); CB.dirty = true; render(); }
  else if (a === 'svc-ajout') { CB.draft.services.push({ nom: '', texte: '', actif: true }); CB.dirty = true; render(); const l = $$('[data-cb-l="services"][data-k="nom"]'); l[l.length - 1].focus(); }
  else if (a === 'save') cbEnregistrer();
  else if (a === 'e-neuf') { CB.essai = { messages: [], fiche: {}, question: null, choix: [], info: null, busy: false, error: '' }; cbPeindreEssai(true); }
  else if (a === 'e-choix') cbEssayer(v);
});
document.addEventListener('submit', e => { if (e.target.id === 'cb-eform') { e.preventDefault(); cbEssayer($('#cb-etexte').value); } });
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset || {}; if (!CB.draft) return;
  if (d.cbC) CB.draft[d.cbC] = t.value;
  else if (d.cbB) CB.draft[d.cbB] = t.checked;
  else if (d.cbSug !== undefined) { const l = [0, 1, 2, 3].map(i => CB.draft.suggestions[i] || ''); l[+d.cbSug] = t.value; CB.draft.suggestions = l; }
  else if (d.cbL) CB.draft[d.cbL][+d.i][d.k] = d.k === 'actif' ? t.checked : t.value;
  else if (d.cbLim) CB.draft.limites[d.cbLim] = t.value;
  else if (d.cbMode !== undefined) CB.draft.mode = t.value;
  else return;
  cbModifie();
});
document.addEventListener('change', async e => {
  const t = e.target, d = t.dataset || {};
  if (d.cbF) { CB.f[d.cbF] = t.type === 'checkbox' ? t.checked : t.value; render(); }
  else if (d.cbPrio) { if (await cbModifier(d.cbPrio, { priorite_manuelle: t.value || null })) render(); }
});
window.addEventListener('beforeunload', e => { if (CB.dirty) e.preventDefault(); });
