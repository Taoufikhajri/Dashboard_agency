'use strict';
/* =========================================================
   📄 RAPPORT CLIENT : version courte et moderne
   - 1 à 2 pages : En bref (3 cartes), situation, recommandations
     (tableau avec priorités), prochaines étapes
   - Refaire le rapport à partir des commentaires de Taoufik
   - Historique des versions (restaurer une version précédente)
   Remplace clientReportCard / generateClientReport / printClientReport
   de reunions.js. Chargé après brand.js.
   ========================================================= */
const RC_MAX_VERSIONS = 8;

function rcWords(t) { return String(t || '').replace(/[#*|>`-]/g, ' ').split(/\s+/).filter(Boolean).length; }

// Découpe le Markdown en sections « ## »
function rcSections(text) {
  const parts = String(text || '').split(/^##\s+(.+)$/m);
  const out = []; if (parts[0].trim()) out.push({ titre: '', corps: parts[0].trim() });
  for (let i = 1; i < parts.length; i += 2) out.push({ titre: parts[i].trim().replace(/\*\*/g, ''), corps: (parts[i + 1] || '').trim() });
  return out;
}
function rcPills(html) {
  return html.replace(/<td>\s*(?:<b>|<strong>)?\s*(Haute|Élevée|Moyenne|Normale|Basse|Faible)\s*(?:<\/b>|<\/strong>)?\s*<\/td>/gi, (m, p) => {
    const k = /haute|élevée/i.test(p) ? 'hi' : /moyenne|normale/i.test(p) ? 'mid' : 'lo';
    return `<td><span class="pill ${k}">${p}</span></td>`;
  });
}
function modernReportHTML(rc) {
  const brand = db.marque.nom || BRAND.nom || 'Stony Automation';
  const secs = rcSections(rc.contenu);
  let cards = '', body = '';
  secs.forEach(s => {
    const bullets = s.corps.split('\n').map(l => l.trim()).filter(l => /^([-*•]|\d+[.)])\s+/.test(l));
    if (/en bref|points? cl[ée]s|l[’']essentiel|r[ée]sum[ée]/i.test(s.titre) && bullets.length >= 2 && !cards) {
      cards = `<div class="mr-cards">${bullets.slice(0, 4).map((l, i) => {
        const t = l.replace(/^([-*•]|\d+[.)])\s+/, '');
        const m = t.match(/^\*\*(.+?)\*\*\s*[:—–-]?\s*(.*)$/);
        return `<div class="mr-card"><span class="mr-n">${i + 1}</span>${m ? `<b>${esc(m[1])}</b><p>${esc(m[2].charAt(0).toUpperCase() + m[2].slice(1))}</p>` : `<p>${esc(t.replace(/\*\*/g, ''))}</p>`}</div>`;
      }).join('')}</div>`;
      return;
    }
    if (!s.titre) { body += `<div class="mr-intro">${md(s.corps)}</div>`; return; }
    body += `<section class="mr-sec"><h2>${esc(s.titre)}</h2><div class="mr-body">${rcPills(md(s.corps))}</div></section>`;
  });
  return `<div class="mr">
    <header class="mr-head">
      <div class="mr-brand">${logoSVG(30, true)}<span class="wordmark"><b>${esc(brand.split(' ')[0])}</b><span>${esc(brand.split(' ').slice(1).join(' '))}</span></span></div>
      <div class="mr-kicker">Rapport d’analyse et de recommandations</div>
      <h1 class="mr-title">${esc(rc.titre || 'Rapport')}</h1>
      <div class="mr-meta">${rc.client ? `Préparé pour <b>${esc(rc.client)}</b> · ` : ''}${esc(fmtDate(rc.date || todayISO()))}</div>
    </header>
    ${cards}
    ${body}
    <footer class="mr-foot"><div class="mr-sign">${esc(db.marque.signature || brand)}</div><div>${esc(brand)}${db.marque.slogan ? ' · ' + esc(db.marque.slogan) : ''} · Document confidentiel</div></footer>
  </div>`;
}

printClientReport = function (r) {
  const rc = r.rapportClient; if (!rc) return;
  printHTML(modernReportHTML(rc), 'Letter');
};

clientReportCard = function (r) {
  const rc = r.rapportClient;
  const busy = RC.busyId === r.id;
  const dis = busy || RM.running ? 'disabled' : '';
  const versions = (rc && rc.versions) || [];
  const err = RC.error && !busy && RC.lastId === r.id ? `<div class="ag-error">⚠ ${esc(RC.error)}</div>` : '';
  if (!rc) return `<div class="card rc-card">
    <div class="rm-result-head"><h3>📄 Rapport client</h3></div>
    <p class="muted">Un rapport <b>court et moderne</b> (1 à 2 pages) aux couleurs de <b>${esc(db.marque.nom || 'Stony Automation')}</b> : l’essentiel en 3 points, la situation, les recommandations priorisées et les prochaines étapes. La discussion interne et les prénoms des agents n’y apparaissent pas.</p>
    <div class="rc-gen">
      <label>Nom du client<input id="rc-client" value="${esc((db.projets.find(p => p.id === r.projetId) || {}).client || '')}" placeholder="ex. Usinage Deux Rives inc."></label>
      <label class="rc-wide">Ce que le rapport doit mettre en avant (facultatif)<input id="rc-focus" placeholder="ex. insister sur le gain de temps, rester simple, ne pas parler de prix"></label>
      <button class="btn primary" data-rc-gen="${r.id}" ${dis}>${busy ? '⏳ Rédaction… (environ 1 min)' : '✨ Générer le rapport client'}</button>
    </div>${err}</div>`;
  return `<div class="card rc-card">
    <div class="rm-result-head"><h3>📄 Rapport client</h3><span class="muted small">v${versions.length + 1} · ${esc(fmtDate(rc.date))} · ≈ ${rcWords(rc.contenu)} mots</span></div>
    <div class="mr-paper">${modernReportHTML(rc)}</div>
    <div class="rm-actions">
      <button class="btn primary" data-rc-print="${r.id}">🖨 PDF officiel</button>
      <button class="btn" data-rc-edit="${r.id}">✏️ Modifier le texte</button>
      <button class="btn" data-rc-note="${r.id}">📝 Enregistrer dans Notes</button>
    </div>
    <div class="rc-redo">
      <label><b>💬 Tes commentaires pour la prochaine version</b>
        <textarea id="rc-comment-${r.id}" rows="3" placeholder="ex. Plus court. Enlève la partie sur le budget. Ajoute une recommandation sur les bons de travail. Ton plus simple pour un propriétaire d’usine.">${esc(RC.draft && RC.draft[r.id] || '')}</textarea></label>
      <div class="rm-actions" style="border:0;padding:0;margin:0">
        <button class="btn primary" data-rc-redo="${r.id}" ${dis}>${busy ? '⏳ Nouvelle version en cours…' : '🔄 Refaire avec mes commentaires'}</button>
        <span class="sp"></span>
        <button class="btn small" data-rc-gen="${r.id}" ${dis} title="Repartir de zéro à partir de la réunion">↺ Recommencer à zéro</button>
      </div>
      ${versions.length ? `<div class="rc-versions"><span class="muted small">Versions précédentes :</span>${versions.map((v, i) => `<button class="btn small" data-rc-restore="${r.id}:${i}" title="${esc(v.note || '')}">v${i + 1} · ${esc(fmtDate(String(v.date).slice(0, 10)))}</button>`).join('')}</div>` : ''}
    </div>${err}</div>`;
};

const RC_RULES = brand => `Règles :
- Vouvoiement, français québécois clair et professionnel. Phrases courtes. Aucun jargon technique.
- COURT : 350 à 550 mots au total. Le client doit tout lire en 3 minutes. Pas de répétition entre les sections.
- Ne mentionne JAMAIS la réunion interne, les agents, leurs prénoms ni « l’équipe IA » : l’analyse est celle de ${brand}.
- N’invente aucun chiffre, aucun nom, aucun résultat. Si un montant est inconnu, ne l’invente pas : écris [À COMPLÉTER] ou omets-le.
Structure exacte (Markdown, rien d’autre) :
## En bref
(exactement 3 puces ; chacune commence par 2 à 5 mots en **gras**, puis une phrase de 20 mots maximum)
## Situation actuelle
(3 à 4 phrases : ce qui se passe aujourd’hui et ce que ça coûte à l’entreprise)
## Nos recommandations
(un tableau Markdown de 3 ou 4 lignes maximum : | Priorité | Recommandation | Bénéfice attendu | Délai | ; Priorité = Haute, Moyenne ou Basse)
## Prochaines étapes
(3 étapes numérotées maximum, chacune avec qui fait quoi et quand)
Ajoute « ## Investissement » (2 à 3 phrases) seulement si des montants ont réellement été discutés.
Pas de titre principal, pas de signature, pas de conclusion : ils sont ajoutés automatiquement.`;

generateClientReport = async function (id, mode) {
  const r = getMeeting(id); if (!r || RC.busyId) return;
  const sec = agentById(r.secretaire) && r.secretaire !== 'taoufik' ? agentById(r.secretaire) : (db.agents.find(a => a.key === 'rapports') || db.agents[0]);
  const prev = r.rapportClient;
  const client = ($('#rc-client') && $('#rc-client').value.trim()) || (prev && prev.client) || '';
  const focus = ($('#rc-focus') && $('#rc-focus').value.trim()) || '';
  const comment = mode === 'redo' ? (($(`#rc-comment-${id}`) || {}).value || '').trim() : '';
  if (mode === 'redo' && !comment) { toast('Écris d’abord tes commentaires'); return; }
  if (!(sec.model || db.provider.modeleDefaut)) { RC.error = 'Choisis d’abord un modèle par défaut dans « Fournisseur de tokens ».'; RC.lastId = id; render(); return; }
  RC.busyId = id; RC.error = ''; RC.lastId = id; window.AI_BUSY = true; render();
  const brand = db.marque.nom || 'Stony Automation';
  let user;
  if (mode === 'redo' && prev) {
    user = `Voici la version actuelle d’un rapport client rédigé au nom de ${brand}${client ? ` pour « ${client} »` : ''} :
---
${prev.contenu}
---
COMMENTAIRES DE TAOUFIK À APPLIQUER (priorité absolue) :
${comment}

Réécris le rapport complet en appliquant fidèlement ces commentaires. Garde ce qui est bon, change seulement ce qui est demandé ou nécessaire.
Pour vérifier les faits, voici le compte rendu interne :
${String(r.resultat || '').slice(0, 5000)}

${RC_RULES(brand)}`;
  } else {
    user = `${meetingBrief(r)}

COMPTE RENDU INTERNE (source principale) :
${r.resultat}

${focus ? `CE QUE TAOUFIK VEUT METTRE EN AVANT : ${focus}\n\n` : ''}Rédige un RAPPORT CLIENT court et percutant${client ? ` pour « ${client} »` : ''}, au nom de ${brand}.
${RC_RULES(brand)}`;
  }
  try {
    const t0 = Date.now();
    const res = await callAgentApi('POST', '', {
      model: sec.model || db.provider.modeleDefaut, temperature: 0.3, max_tokens: 1600,
      messages: [{ role: 'system', content: agentSystem(sec) }, { role: 'user', content: user }]
    });
    const tk = addUsage(sec, res.usage);
    const m = getMeeting(id);
    logAgentTime(sec, Date.now() - t0, sec._lastCost, { projet: m.projet || '', categorie: 'Livraison client', description: `Rapport client « ${client || m.titre} »${mode === 'redo' ? ' (révision)' : ''}`, reunionId: id, tokens: tk });
    m.coutIA = (m.coutIA || 0) + (sec._lastCost || 0);
    const contenu = String(res.content || '').trim().replace(/^```(?:markdown)?\s*|\s*```$/g, '');
    if (contenu.length < 150) throw new Error('Réponse trop courte : réessaie.');
    const versions = prev ? [...(prev.versions || []), { date: prev.dateISO || new Date().toISOString(), contenu: prev.contenu, titre: prev.titre, note: prev.note || '' }].slice(-RC_MAX_VERSIONS) : [];
    m.rapportClient = { contenu, date: todayISO(), dateISO: new Date().toISOString(), client, titre: (prev && prev.titre) || (m.projet || m.titre), par: sec.id, note: comment ? 'Commentaires : ' + comment.slice(0, 200) : '', versions };
    if (RC.draft) delete RC.draft[id];
    save(); toast(mode === 'redo' ? 'Nouvelle version prête ✓' : 'Rapport client prêt ✓');
  } catch (e) { RC.error = e.message; }
  RC.busyId = null; window.AI_BUSY = false; render();
};

// Garde le texte des commentaires pendant les rafraîchissements
document.addEventListener('input', e => {
  const m = e.target.id && e.target.id.match(/^rc-comment-(.+)$/);
  if (m) { RC.draft = RC.draft || {}; RC.draft[m[1]] = e.target.value; }
});
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-rc-redo],[data-rc-restore]'); if (!t) return;
  e.stopPropagation();
  if (t.dataset.rcRedo) return generateClientReport(t.dataset.rcRedo, 'redo');
  const [id, i] = t.dataset.rcRestore.split(':'); const r = getMeeting(id); if (!r || !r.rapportClient) return;
  const rc = r.rapportClient, v = (rc.versions || [])[+i]; if (!v) return;
  if (!t.classList.contains('confirm')) { t.classList.add('confirm'); t.textContent = 'Restaurer cette version?'; return; }
  const cur = { date: rc.dateISO || new Date().toISOString(), contenu: rc.contenu, titre: rc.titre, note: rc.note || '' };
  rc.versions.splice(+i, 1); rc.versions.push(cur);
  rc.contenu = v.contenu; rc.titre = v.titre || rc.titre; rc.note = v.note || ''; rc.date = todayISO(); rc.dateISO = new Date().toISOString();
  save(); render(); toast('Version restaurée ✓');
}, true);
