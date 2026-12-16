'use strict';
/* =========================================================
   📄 RAPPORTS CLIENTS : courts, clairs, sans « cuisine interne »
   3 types :
   - 📈 État d'avancement : ce qui est fait, où on en est, ce qui vient
   - 🩺 Diagnostic (avant le début) : situation, constats, opportunités
   - 🎯 Recommandations (après une réunion)
   Un rapport peut venir d'une réunion OU être créé directement depuis
   « Rapports clients » pour un projet (données réelles : actions, dates).
   Refaire avec commentaires + historique des versions.
   Chargé après brand.js ; remplace les fonctions de rapport de reunions.js.
   ========================================================= */
const RC_MAX_VERSIONS = 8;
const RC_TYPES = {
  avancement: { icon: '📈', nom: 'État d’avancement', kicker: 'Rapport d’avancement', desc: 'Ce qui est fait, où en est le projet, ce qui vient ensuite.' },
  diagnostic: { icon: '🩺', nom: 'Diagnostic', kicker: 'Rapport de diagnostic', desc: 'Avant de commencer : situation, constats, opportunités et proposition.' },
  recommandations: { icon: '🎯', nom: 'Recommandations', kicker: 'Rapport de recommandations', desc: 'Analyse d’un sujet et recommandations priorisées.' }
};
db.rapportsClients = Array.isArray(db.rapportsClients) ? db.rapportsClients : [];
if (typeof ensureAgentData === 'function') {
  const _e = ensureAgentData;
  ensureAgentData = function (d) { _e(d); d.rapportsClients = Array.isArray(d.rapportsClients) ? d.rapportsClients : []; return d; };
}
if (typeof RESET_LOCAL !== 'undefined' && !RESET_LOCAL.includes('rapportsClients')) RESET_LOCAL.push('rapportsClients');

// Un « support » de rapport : une réunion ou un rapport créé directement
const rcHolder = id => getMeeting(id) || db.rapportsClients.find(x => x.id === id);
const rcIsMeeting = h => !!(h && h.messages);
const RCV = { id: null };

/* ---------- Aide : texte, nettoyage de la cuisine interne ---------- */
function rcWords(t) { return String(t || '').replace(/[#*|>`-]/g, ' ').split(/\s+/).filter(Boolean).length; }
function rcScrub(text) {
  // Remplace les prénoms des agents par « notre équipe » dans les sources envoyées au rédacteur
  let t = String(text || '');
  (db.agents || []).forEach(a => { if (a.nom) t = t.replace(new RegExp(`\\b${a.nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g'), 'notre équipe'); });
  return t.replace(/\b(agents? IA|IA interne|tokens?)\b/gi, 'notre équipe');
}
function rcProject(h) {
  const nom = h.projet || '';
  return db.projets.find(p => p.nom === nom) || db.projets.find(p => p.id === h.projetId) || null;
}
function rcProgress(projetNom) {
  const list = (db.actions || []).filter(a => a.projet === projetNom);
  if (!list.length) return null;
  const done = list.filter(a => a.statut === 'Fait').length;
  const wip = list.filter(a => ['En cours', 'À valider'].includes(a.statut)).length;
  return { total: list.length, done, wip, todo: list.length - done - wip, pct: Math.round(done / list.length * 100) };
}
function rcSources(h, type, since) {
  const p = rcProject(h);
  const nom = p ? p.nom : (h.projet || '');
  const out = [];
  if (p) out.push(`PROJET : ${p.nom}${p.client ? ` · client : ${p.client}` : ''} · statut : ${p.statut || '—'}${p.debut ? ` · début : ${p.debut}` : ''}${p.echeance ? ` · échéance visée : ${p.echeance}` : ''}${p.prochaine ? `\nProchaine étape notée : ${p.prochaine}` : ''}${p.notes ? `\nNotes du projet : ${String(p.notes).slice(0, 1200)}` : ''}`);
  if (type === 'avancement' && nom) {
    const acts = (db.actions || []).filter(a => a.projet === nom);
    const fmt = a => `- ${a.titre}${a.faitLe ? ` (terminé le ${a.faitLe})` : a.echeance ? ` (prévu : ${a.echeance})` : ''}`;
    const done = acts.filter(a => a.statut === 'Fait' && (!since || !a.faitLe || a.faitLe >= since));
    const doneBefore = acts.filter(a => a.statut === 'Fait' && since && a.faitLe && a.faitLe < since);
    out.push(`TRAVAUX TERMINÉS${since ? ` DEPUIS LE ${since}` : ''} :\n${done.map(fmt).join('\n') || '(aucun noté)'}`);
    if (doneBefore.length) out.push(`DÉJÀ TERMINÉ AVANT CETTE PÉRIODE :\n${doneBefore.slice(-10).map(fmt).join('\n')}`);
    out.push(`EN COURS :\n${acts.filter(a => ['En cours', 'À valider'].includes(a.statut)).map(fmt).join('\n') || '(aucun)'}`);
    out.push(`À VENIR :\n${acts.filter(a => a.statut === 'À faire').map(fmt).join('\n') || '(aucun)'}`);
    const pr = rcProgress(nom); if (pr) out.push(`AVANCEMENT CALCULÉ : ${pr.pct} % des étapes terminées (${pr.done} sur ${pr.total}).`);
    const meets = db.reunions.filter(r => r.projet === nom && r.resultat && r !== h && (!since || r.date >= since)).slice(-2);
    meets.forEach(r => out.push(`NOTES DE TRAVAIL DU ${r.date} :\n${String(r.memo || '')}\n${String(r.resultat).slice(0, 1800)}`));
  }
  if (type === 'diagnostic') {
    const client = (p && p.client) || '';
    const d = (db.diagnostics || []).find(x => (nom && x.projet === nom) || (client && x.entreprise && x.entreprise.toLowerCase() === client.toLowerCase()));
    if (d && typeof diagFacts === 'function') out.push(diagFacts(d));
  }
  if (rcIsMeeting(h) && h.sujet) out.push(`SUJET : ${h.sujet}${h.objectif ? `\nQuestion : ${h.objectif}` : ''}`);
  if (rcIsMeeting(h) && h.resultat) out.push(`NOTES DE TRAVAIL (source principale) :\n${String(h.resultat).slice(0, 5000)}`);
  if (h.notesSource) out.push(`INFORMATIONS FOURNIES PAR TAOUFIK :\n${h.notesSource}`);
  return rcScrub(out.join('\n\n'));
}

/* ---------- Consignes de rédaction ---------- */
const RC_COMMON = brand => `RÈGLES ABSOLUES :
- Rapport destiné au CLIENT. Vouvoiement, français québécois clair, phrases courtes, aucun jargon.
- COURT et DROIT AU BUT : 300 à 500 mots au total, lisible en 3 minutes. Aucune répétition.
- AUCUNE CUISINE INTERNE : ne parle jamais de réunions internes, d’agents, d’intelligence artificielle interne, de prénoms de l’équipe, d’outils internes, de coûts internes, de temps passé, de débats, d’hésitations ni de tâches internes de ${brand} (prospection, marketing, administration). Le travail fait est présenté comme celui de ${brand} (« nous »).
- Garde seulement ce qui concerne le client et son projet : résultats, décisions, ce qu’il doit savoir ou faire.
- N’invente rien : aucun chiffre, date, nom ou résultat absent des sources. Si une information manque, omets-la ou écris [À COMPLÉTER].
- Pas de titre principal, pas de signature, pas de conclusion : ils sont ajoutés automatiquement.`;
const RC_STRUCT = {
  avancement: `Structure exacte (Markdown) :
## En bref
(exactement 3 puces, chacune commence par 2 à 5 mots en **gras** : où en est le projet, la réalisation la plus importante, la prochaine étape)
## Ce qui a été fait
(puces : résultats concrets pour le client, pas des tâches techniques ; regroupe les petites tâches)
## Où en est le projet
(un tableau : | Volet | Statut | Commentaire | ; Statut = Terminé, En cours ou À venir ; 3 à 6 lignes)
## Prochaines étapes
(3 étapes numérotées maximum, avec date prévue si connue)
## Ce dont nous avons besoin de vous
(seulement s’il y a une décision, une information ou un accès à fournir ; sinon omets la section)`,
  diagnostic: `Structure exacte (Markdown) :
## En bref
(exactement 3 puces, chacune commence par 2 à 5 mots en **gras**)
## Votre situation aujourd’hui
(3 à 4 phrases)
## Ce que nous avons constaté
(3 ou 4 puces : constat + impact concret pour l’entreprise)
## Opportunités
(un tableau : | Priorité | Opportunité | Gain estimé | Effort | ; Priorité = Haute, Moyenne ou Basse ; 3 ou 4 lignes ; gains uniquement s’ils sont dans les sources)
## Notre proposition et prochaines étapes
(3 étapes numérotées maximum : par quoi commencer et comment)`,
  recommandations: `Structure exacte (Markdown) :
## En bref
(exactement 3 puces, chacune commence par 2 à 5 mots en **gras**)
## Situation actuelle
(3 à 4 phrases)
## Nos recommandations
(un tableau : | Priorité | Recommandation | Bénéfice attendu | Délai | ; Priorité = Haute, Moyenne ou Basse ; 3 ou 4 lignes)
## Prochaines étapes
(3 étapes numérotées maximum, avec qui fait quoi et quand)`
};

/* ---------- Mise en page moderne ---------- */
function rcSections(text) {
  const parts = String(text || '').split(/^##\s+(.+)$/m);
  const out = []; if (parts[0].trim()) out.push({ titre: '', corps: parts[0].trim() });
  for (let i = 1; i < parts.length; i += 2) out.push({ titre: parts[i].trim().replace(/\*\*/g, ''), corps: (parts[i + 1] || '').trim() });
  return out;
}
function rcPills(html) {
  return html.replace(/<td>\s*(?:<b>|<strong>)?\s*(Haute|Élevée|Moyenne|Normale|Basse|Faible|Terminé|Terminée|Fait|En cours|À venir|A venir|Bloqué)\s*(?:<\/b>|<\/strong>)?\s*<\/td>/gi, (m, p) => {
    const k = /haute|élevée|bloqu/i.test(p) ? 'hi' : /moyenne|normale|en cours/i.test(p) ? 'mid' : /termin|fait/i.test(p) ? 'ok' : 'lo';
    return `<td><span class="pill ${k}">${p}</span></td>`;
  });
}
function modernReportHTML(rc) {
  const brand = db.marque.nom || BRAND.nom || 'Stony Automation';
  const T = RC_TYPES[rc.type] || RC_TYPES.recommandations;
  let cards = '', body = '';
  rcSections(rc.contenu).forEach(s => {
    const bullets = s.corps.split('\n').map(l => l.trim()).filter(l => /^([-*•]|\d+[.)])\s+/.test(l));
    if (/en bref|points? cl[ée]s|l[’']essentiel/i.test(s.titre) && bullets.length >= 2 && !cards) {
      cards = `<div class="mr-cards">${bullets.slice(0, 4).map((l, i) => {
        const t = l.replace(/^([-*•]|\d+[.)])\s+/, '');
        const m = t.match(/^\*\*(.+?)\*\*\s*[:—–-]?\s*(.*)$/);
        const txt = m ? m[2] : t.replace(/\*\*/g, '');
        return `<div class="mr-card"><span class="mr-n">${i + 1}</span>${m ? `<b>${esc(m[1])}</b>` : ''}<p>${esc(txt.charAt(0).toUpperCase() + txt.slice(1))}</p></div>`;
      }).join('')}</div>`;
      return;
    }
    if (!s.titre) { body += `<div class="mr-intro">${md(s.corps)}</div>`; return; }
    body += `<section class="mr-sec"><h2>${esc(s.titre)}</h2><div class="mr-body">${rcPills(md(s.corps))}</div></section>`;
  });
  const pr = rc.type === 'avancement' && rc.progress ? rc.progress : null;
  return `<div class="mr">
    <header class="mr-head">
      <div class="mr-brand">${logoSVG(30, true)}<span class="wordmark"><b>${esc(brand.split(' ')[0])}</b><span>${esc(brand.split(' ').slice(1).join(' '))}</span></span></div>
      <div class="mr-kicker">${esc(T.kicker)}${rc.periode ? ` · ${esc(rc.periode)}` : ''}</div>
      <h1 class="mr-title">${esc(rc.titre || 'Rapport')}</h1>
      <div class="mr-meta">${rc.client ? `Préparé pour <b>${esc(rc.client)}</b> · ` : ''}${esc(fmtDate(rc.date || todayISO()))}</div>
      ${pr ? `<div class="mr-progress"><div class="mr-bar"><span style="width:${pr.pct}%"></span></div><div class="mr-pstats"><b>${pr.pct} %</b> complété · ${pr.done} étape(s) terminée(s) · ${pr.wip} en cours · ${pr.todo} à venir</div></div>` : ''}
    </header>
    ${cards}${body}
    <footer class="mr-foot"><div class="mr-sign">${esc(db.marque.signature || brand)}</div><div>${esc(brand)}${db.marque.slogan ? ' · ' + esc(db.marque.slogan) : ''} · Document confidentiel</div></footer>
  </div>`;
}

/* ---------- Carte (réunion ou rapport direct) ---------- */
function rcTypePicker(id, cur) {
  return `<div class="rc-types">${Object.entries(RC_TYPES).map(([k, t]) => `<label class="rc-type"><input type="radio" name="rc-type-${id}" value="${k}" ${k === cur ? 'checked' : ''}><b>${t.icon} ${esc(t.nom)}</b><span>${esc(t.desc)}</span></label>`).join('')}</div>`;
}
function rcProjectOptions(sel) {
  return `<option value="">— Aucun —</option>${db.projets.filter(p => p.type !== 'Interne').map(p => `<option ${p.nom === sel ? 'selected' : ''}>${esc(p.nom)}</option>`).join('')}`;
}
clientReportCard = function (h) {
  const rc = h.rapportClient;
  const busy = RC.busyId === h.id;
  const dis = busy || RM.running ? 'disabled' : '';
  const versions = (rc && rc.versions) || [];
  const err = RC.error && !busy && RC.lastId === h.id ? `<div class="ag-error">⚠ ${esc(RC.error)}</div>` : '';
  const p = rcProject(h);
  const defType = (rc && rc.type) || h.typeDefaut || (rcIsMeeting(h) ? 'recommandations' : 'avancement');
  const lastAv = db.rapportsClients.concat(db.reunions).map(x => x.rapportClient).filter(x => x && x.type === 'avancement' && p && x.projet === p.nom).map(x => x.date).sort().pop();
  const form = `
    ${rcTypePicker(h.id, defType)}
    <div class="rc-gen">
      ${rcIsMeeting(h) ? '' : `<label>Projet<select id="rc-projet-${h.id}">${rcProjectOptions(h.projet)}</select></label>`}
      <label>Nom du client<input id="rc-client-${h.id}" value="${esc((rc && rc.client) || (p && p.client) || '')}" placeholder="ex. Usinage Deux Rives inc."></label>
      <label>Période couverte (avancement)<input type="date" id="rc-since-${h.id}" value="${esc((rc && rc.since) || lastAv || addDays(-14))}"></label>
      <label class="rc-wide">À mettre en avant ou à éviter (facultatif)<input id="rc-focus-${h.id}" value="${esc(h.focus || '')}" placeholder="ex. rester simple, insister sur le gain de temps, ne pas parler de prix"></label>
      ${rcIsMeeting(h) ? '' : `<label class="rc-wide">Informations à inclure (facultatif)<textarea id="rc-notes-${h.id}" rows="3" placeholder="ex. la démo a été présentée au client le 10 décembre, il a validé le formulaire">${esc(h.notesSource || '')}</textarea></label>`}
      <button class="btn primary" data-rc-gen="${h.id}" ${dis}>${busy ? '⏳ Rédaction… (environ 1 min)' : rc ? '↺ Refaire à zéro avec ces réglages' : '✨ Générer le rapport'}</button>
    </div>`;
  if (!rc) return `<div class="card rc-card">
    <div class="rm-result-head"><h3>📄 Rapport client</h3></div>
    <p class="muted">Un rapport <b>court, clair et sans cuisine interne</b> (1 page) aux couleurs de <b>${esc(db.marque.nom || 'Stony Automation')}</b>. Choisis le type :</p>
    ${form}${err}</div>`;
  const T = RC_TYPES[rc.type] || RC_TYPES.recommandations;
  return `<div class="card rc-card">
    <div class="rm-result-head"><h3>${T.icon} ${esc(T.nom)}</h3><span class="muted small">v${versions.length + 1} · ${esc(fmtDate(rc.date))} · ≈ ${rcWords(rc.contenu)} mots</span></div>
    <div class="mr-paper">${modernReportHTML(rc)}</div>
    <div class="rm-actions">
      <button class="btn primary" data-rc-print="${h.id}">🖨 PDF</button>
      <button class="btn" data-rc-edit="${h.id}">✏️ Modifier le texte</button>
      <button class="btn" data-rc-note="${h.id}">📝 Enregistrer dans Notes</button>
    </div>
    <div class="rc-redo">
      <label><b>💬 Tes commentaires pour la prochaine version</b>
        <textarea id="rc-comment-${h.id}" rows="3" placeholder="ex. Plus court. Enlève la partie technique. Ajoute que la formation est prévue en janvier.">${esc(RC.draft && RC.draft[h.id] || '')}</textarea></label>
      <div class="rm-actions" style="border:0;padding:0;margin:0"><button class="btn primary" data-rc-redo="${h.id}" ${dis}>${busy ? '⏳ Nouvelle version en cours…' : '🔄 Refaire avec mes commentaires'}</button></div>
      ${versions.length ? `<div class="rc-versions"><span class="muted small">Versions précédentes :</span>${versions.map((v, i) => `<button class="btn small" data-rc-restore="${h.id}:${i}" title="${esc(v.note || '')}">v${i + 1} · ${esc(fmtDate(String(v.date).slice(0, 10)))}</button>`).join('')}</div>` : ''}
    </div>
    <details class="rc-more"><summary>⚙️ Changer le type ou les réglages</summary>${form}</details>
    ${err}</div>`;
};

/* ---------- Génération ---------- */
const rcVal = (sel) => { const el = $(sel); return el ? el.value.trim() : ''; };
generateClientReport = async function (id, mode) {
  const h = rcHolder(id); if (!h || RC.busyId) return;
  const prev = h.rapportClient;
  const typeEl = $(`input[name="rc-type-${id}"]:checked`);
  const type = mode === 'redo' && prev ? (prev.type || 'recommandations') : (typeEl ? typeEl.value : (prev && prev.type) || 'recommandations');
  if (!rcIsMeeting(h) && $(`#rc-projet-${id}`)) h.projet = rcVal(`#rc-projet-${id}`);
  if (!rcIsMeeting(h) && $(`#rc-notes-${id}`)) h.notesSource = rcVal(`#rc-notes-${id}`);
  const p = rcProject(h);
  const client = rcVal(`#rc-client-${id}`) || (prev && prev.client) || (p && p.client) || '';
  const since = type === 'avancement' ? (rcVal(`#rc-since-${id}`) || (prev && prev.since) || '') : '';
  const focus = mode === 'redo' ? (h.focus || '') : rcVal(`#rc-focus-${id}`);
  h.focus = focus;
  const comment = mode === 'redo' ? rcVal(`#rc-comment-${id}`) : '';
  if (mode === 'redo' && !comment) { toast('Écris d’abord tes commentaires'); return; }
  if (type === 'avancement' && !p && !(h.notesSource || (rcIsMeeting(h) && h.resultat))) { RC.error = 'Pour un état d’avancement, choisis le projet (ses actions servent de source) ou écris les informations à inclure.'; RC.lastId = id; render(); return; }
  if (!rcIsMeeting(h) && !p && !h.notesSource) { RC.error = 'Choisis un projet ou écris les informations à inclure : le rapport a besoin d’une source.'; RC.lastId = id; render(); return; }
  const sec = (rcIsMeeting(h) && agentById(h.secretaire) && h.secretaire !== 'taoufik') ? agentById(h.secretaire) : (db.agents.find(a => a.key === 'rapports') || db.agents[0]);
  if (!(sec.model || db.provider.modeleDefaut)) { RC.error = 'Choisis d’abord un modèle par défaut dans « Fournisseur de tokens ».'; RC.lastId = id; render(); return; }
  RC.busyId = id; RC.error = ''; RC.lastId = id; window.AI_BUSY = true; render();
  const brand = db.marque.nom || 'Stony Automation';
  const T = RC_TYPES[type];
  const sources = rcSources(h, type, since);
  const user = mode === 'redo' && prev
    ? `Voici la version actuelle d’un rapport (${T.nom.toLowerCase()}) destiné au client${client ? ` « ${client} »` : ''}, au nom de ${brand} :
---
${prev.contenu}
---
COMMENTAIRES DE TAOUFIK À APPLIQUER (priorité absolue) :
${comment}

Réécris le rapport complet en appliquant fidèlement ces commentaires. Garde ce qui est bon.
Sources pour vérifier les faits :
${sources.slice(0, 6000)}

${RC_COMMON(brand)}
${RC_STRUCT[type]}`
    : `Rédige un ${T.kicker.toLowerCase()} destiné au client${client ? ` « ${client} »` : ''}, au nom de ${brand}${since ? `, pour la période depuis le ${since}` : ''}.
SOURCES :
${sources}

${focus ? `CONSIGNE DE TAOUFIK : ${focus}\n\n` : ''}${RC_COMMON(brand)}
${RC_STRUCT[type]}`;
  try {
    const t0 = Date.now();
    const res = await callAgentApi('POST', '', {
      model: sec.model || db.provider.modeleDefaut, temperature: 0.25, max_tokens: 1600,
      messages: [{ role: 'system', content: `Tu rédiges des rapports clients pour ${brand}, une agence d’automatisation au Québec. Tu écris pour un propriétaire de PME pressé : clair, concret, sans jargon, sans jamais révéler le fonctionnement interne de l’agence.` }, { role: 'user', content: user }]
    });
    const tk = addUsage(sec, res.usage);
    const hh = rcHolder(id);
    logAgentTime(sec, Date.now() - t0, sec._lastCost, { projet: (p && p.nom) || hh.projet || '', categorie: 'Livraison client', description: `${T.nom} « ${client || hh.titre || ''} »${mode === 'redo' ? ' (révision)' : ''}`, reunionId: rcIsMeeting(hh) ? id : undefined, tokens: tk });
    if (rcIsMeeting(hh)) hh.coutIA = (hh.coutIA || 0) + (sec._lastCost || 0);
    const contenu = String(res.content || '').trim().replace(/^```(?:markdown)?\s*|\s*```$/g, '');
    if (contenu.length < 150) throw new Error('Réponse trop courte : réessaie.');
    const versions = prev ? [...(prev.versions || []), { date: prev.dateISO || new Date().toISOString(), contenu: prev.contenu, titre: prev.titre, type: prev.type, note: prev.note || '' }].slice(-RC_MAX_VERSIONS) : [];
    const projNom = (p && p.nom) || hh.projet || '';
    const titre = (prev && prev.titre && prev.type === type) ? prev.titre : `${T.nom}${projNom ? ' — ' + projNom : rcIsMeeting(hh) ? ' — ' + hh.titre : ''}`;
    hh.rapportClient = {
      contenu, type, date: todayISO(), dateISO: new Date().toISOString(), client, titre, par: sec.id, since, focus, projet: projNom,
      periode: since ? `depuis le ${fmtDate(since)}` : '', progress: type === 'avancement' && projNom ? rcProgress(projNom) : null,
      note: comment ? 'Commentaires : ' + comment.slice(0, 200) : '', versions
    };
    if (!rcIsMeeting(hh)) hh.titre = titre;
    if (RC.draft) delete RC.draft[id];
    save(); toast(mode === 'redo' ? 'Nouvelle version prête ✓' : 'Rapport prêt ✓');
  } catch (e) { RC.error = e.message; }
  RC.busyId = null; window.AI_BUSY = false; render();
};

printClientReport = function (h) { const rc = h && h.rapportClient; if (rc) printHTML(modernReportHTML(rc), 'Letter'); };

editClientReport = function (id) {
  const h = rcHolder(id); if (!h || !h.rapportClient) return;
  const rc = h.rapportClient;
  modal(`<h2>Modifier le rapport</h2>
    <form id="rc-f">
      <label>Titre du rapport<input name="titre" value="${esc(rc.titre || '')}"></label>
      <label>Client<input name="client" value="${esc(rc.client || '')}"></label>
      <label>Contenu (Markdown : ## titres, - listes, | tableaux |, **gras**)<textarea name="contenu" style="min-height:380px;font-family:ui-monospace,monospace;font-size:12.5px">${esc(rc.contenu)}</textarea></label>
      <div class="modal-actions"><span class="sp"></span><button type="button" class="btn" data-close>Annuler</button><button class="btn primary">Enregistrer</button></div>
    </form>`);
  $('#rc-f').onsubmit = e => {
    e.preventDefault(); const el = e.target.elements;
    rc.titre = el.titre.value.trim(); rc.client = el.client.value.trim(); rc.contenu = el.contenu.value;
    if (!rcIsMeeting(h)) h.titre = rc.titre;
    save(); closeModal(); render(); toast('Rapport enregistré ✓');
  };
};

/* ---------- Page « Rapports clients » ---------- */
VIEWS.rapports = () => {
  const h = RCV.id && rcHolder(RCV.id);
  if (h) return `<div class="toolbar"><button class="btn" data-rcv-back>← Tous les rapports</button><span class="sp"></span>
      ${rcIsMeeting(h) ? `<button class="btn small" data-rm-goto="${h.id}">Ouvrir la réunion</button>` : `<button class="btn small danger" data-rcv-del="${h.id}">Supprimer</button>`}</div>
    ${clientReportCard(h)}`;
  RCV.id = null;
  const all = [...db.rapportsClients.filter(x => x.rapportClient), ...db.reunions.filter(r => r.rapportClient)]
    .sort((a, b) => (b.rapportClient.dateISO || b.rapportClient.date || '').localeCompare(a.rapportClient.dateISO || a.rapportClient.date || ''));
  const drafts = db.rapportsClients.filter(x => !x.rapportClient);
  return `<div class="toolbar"><span class="muted">Nouveau rapport pour un projet :</span><span class="sp"></span>
    ${Object.entries(RC_TYPES).map(([k, t]) => `<button class="btn ${k === 'avancement' ? 'primary' : ''}" data-rcv-new="${k}">${t.icon} ${esc(t.nom)}</button>`).join('')}</div>
  ${drafts.length ? `<div class="muted small" style="margin:6px 0">Brouillons : ${drafts.map(d => `<button class="btn small" data-rcv-open="${d.id}">${esc(d.titre || 'Sans titre')}</button>`).join(' ')}</div>` : ''}
  <div class="rm-list">${all.map(x => { const rc = x.rapportClient; const T = RC_TYPES[rc.type] || RC_TYPES.recommandations; return `
    <div class="rm-card rc-list-card">
      <div class="rc-mini-cover">${logoSVG(28, true)}<span>${esc(rc.titre || x.titre)}</span></div>
      <div><span class="badge">${T.icon} ${esc(T.nom)}</span></div>
      <b>${esc(rc.client || 'Client non précisé')}</b>
      <div class="muted small">${esc(fmtDate(rc.date))}${rcIsMeeting(x) ? ` · réunion « ${esc(x.titre)} »` : rc.projet ? ' · ' + esc(rc.projet) : ''}</div>
      <div class="rm-actions" style="border:0;padding:0;margin-top:6px">
        <button class="btn small primary" data-rc-print="${x.id}">🖨 PDF</button>
        <button class="btn small" data-rcv-open="${x.id}">Ouvrir</button>
      </div>
    </div>`; }).join('') || '<div class="empty card">Aucun rapport client. Commence par « 📈 État d’avancement » pour un projet en cours. Tu peux aussi en créer un depuis une réunion terminée.</div>'}</div>`;
};

/* ---------- Événements ---------- */
document.addEventListener('input', e => {
  const m = e.target.id && e.target.id.match(/^rc-comment-(.+)$/);
  if (m) { RC.draft = RC.draft || {}; RC.draft[m[1]] = e.target.value; }
});
document.addEventListener('change', e => {
  const m = e.target.id && e.target.id.match(/^rc-projet-(.+)$/);
  if (m) { const h = rcHolder(m[1]); const p = db.projets.find(x => x.nom === e.target.value); const c = $(`#rc-client-${m[1]}`); if (h) h.projet = e.target.value; if (c && p && p.client && !c.value) c.value = p.client; }
});
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-rc-redo],[data-rc-restore],[data-rcv-new],[data-rcv-open],[data-rcv-back],[data-rcv-del],[data-rc-print],[data-rc-note],[data-rc-edit]');
  if (!t || $('#modal-backdrop').contains(t)) return;
  const d = t.dataset;
  const key = d.rcPrint || d.rcNote || d.rcEdit;
  // PDF / Notes / Modifier d'une réunion (et Modifier partout) : déjà gérés par reunions.js
  if ((key && getMeeting(key)) || d.rcEdit) return;
  e.stopImmediatePropagation();
  if (d.rcPrint) { const h = rcHolder(d.rcPrint); if (h) printClientReport(h); }
  else if (d.rcNote) {
    const h = rcHolder(d.rcNote);
    if (h && h.rapportClient) { db.notes.push({ id: uid(), titre: `${h.rapportClient.titre || 'Rapport client'}${h.rapportClient.client ? ' — ' + h.rapportClient.client : ''}`.slice(0, 120), date: todayISO(), source: 'Agent IA', projet: h.rapportClient.projet || '', tags: 'rapport client', contenu: h.rapportClient.contenu }); save(); toast('Enregistré dans Notes ✓'); }
  }
  else if (d.rcRedo) generateClientReport(d.rcRedo, 'redo');
  else if (d.rcRestore) {
    const [id, i] = d.rcRestore.split(':'); const h = rcHolder(id); if (!h || !h.rapportClient) return;
    const rc = h.rapportClient, v = (rc.versions || [])[+i]; if (!v) return;
    if (!t.classList.contains('confirm')) { t.classList.add('confirm'); t.textContent = 'Restaurer cette version?'; return; }
    const cur = { date: rc.dateISO || new Date().toISOString(), contenu: rc.contenu, titre: rc.titre, type: rc.type, note: rc.note || '' };
    rc.versions.splice(+i, 1); rc.versions.push(cur);
    Object.assign(rc, { contenu: v.contenu, titre: v.titre || rc.titre, type: v.type || rc.type, note: v.note || '', date: todayISO(), dateISO: new Date().toISOString() });
    save(); render(); toast('Version restaurée ✓');
  }
  else if (d.rcvNew) {
    const x = { id: uid(), titre: `${RC_TYPES[d.rcvNew].nom} (brouillon)`, typeDefaut: d.rcvNew, projet: '', notesSource: '', cree: todayISO() };
    db.rapportsClients.push(x); save(); RCV.id = x.id; render(); window.scrollTo(0, 0);
  }
  else if (d.rcvOpen) { RCV.id = d.rcvOpen; render(); window.scrollTo(0, 0); }
  else if (d.rcvBack !== undefined) { RCV.id = null; render(); }
  else if (d.rcvDel) {
    if (!t.classList.contains('confirm')) { t.classList.add('confirm'); t.textContent = 'Confirmer la suppression'; return; }
    db.rapportsClients = db.rapportsClients.filter(x => x.id !== d.rcvDel); RCV.id = null; save(); render(); toast('Rapport supprimé');
  }
}, true);
