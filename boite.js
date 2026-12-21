/* =========================================================
   📥 BOÎTE DE RÉCEPTION
   Les courriels reçus par Resend (ex. contact@stonyautomation.ca).
   Lecture et réponse passent par /api/funnel : la clé Resend reste
   sur le serveur (variable Vercel RESEND_API_KEY, accès « Full access »).
   « Lu / non lu » est gardé dans ce navigateur seulement.
   ========================================================= */
NAV.splice(NAV.findIndex(n => n[0] === 'prospection'), 0, ['boite', 'Boîte de réception', '📥']);

const BX = {
  list: [], plus: false, loaded: false, loading: false, error: '',
  seen: new Set(JSON.parse(localStorage.getItem('bx-seen') || '[]')),
  cur: null, busy: false, q: ''
};
const bxSaveSeen = () => localStorage.setItem('bx-seen', JSON.stringify([...BX.seen].slice(-2000)));
const bxAddr = v => { const m = String(v || '').match(/<([^>]+)>/); return (m ? m[1] : String(v || '')).trim().toLowerCase(); };
const bxName = v => { const m = String(v || '').match(/^\s*"?([^"<]+?)"?\s*</); return m ? m[1].trim() : bxAddr(v); };
const bxProspect = from => { const a = bxAddr(from); return a ? db.prospects.find(p => String(p.courriel || '').toLowerCase() === a) : null; };
const bxUnread = () => BX.list.filter(m => !BX.seen.has(m.id)).length;
const bxWhen = d => {
  const t = new Date(d); if (isNaN(t)) return '';
  const today = new Date().toDateString() === t.toDateString();
  return today ? t.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' }) : t.toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' });
};

async function fetchInbox(more) {
  if (!Cloud.client || !Cloud.user || BX.loading) return;
  BX.loading = true; BX.error = '';
  try {
    const after = more && BX.list.length ? BX.list[BX.list.length - 1].id : undefined;
    const r = await funnelApi('inbox', after ? { after } : {});
    if (!BX.loaded && !BX.seen.size && !more) { (r.list || []).forEach(m => BX.seen.add(m.id)); bxSaveSeen(); } // 1re ouverture : l'ancien courrier n'est pas « nouveau »
    BX.list = more ? BX.list.concat(r.list || []) : (r.list || []);
    BX.plus = !!r.plus; BX.loaded = true;
  } catch (e) { BX.error = e.message; BX.loaded = true; }
  BX.loading = false;
  decorateNav();
  if (location.hash === '#boite' && $('#modal-backdrop').classList.contains('hidden') && !document.activeElement.matches('input,textarea,select')) render();
}
{
  let started = false;
  setInterval(() => { if (Cloud.user && !started) { started = true; fetchInbox(); } if (!Cloud.user) started = false; }, 1500);
  setInterval(() => { if (Cloud.user && !window.AI_BUSY) fetchInbox(); }, 3 * 60 * 1000);
}
{
  const _dn = decorateNav;
  decorateNav = function () {
    _dn();
    const link = $('#nav a[href="#boite"]'); if (!link) return;
    const n = bxUnread();
    let b = $('.nav-badge', link);
    if (n) { if (!b) { b = document.createElement('span'); b.className = 'nav-badge'; link.appendChild(b); } b.textContent = n; }
    else if (b) b.remove();
  };
}

VIEWS.boite = () => {
  if (!Cloud.user) return '<div class="info">📥 La boîte de réception fonctionne seulement en mode en ligne : connecte-toi au tableau de bord.</div>';
  if (!BX.loaded) { fetchInbox(); return '<div class="card empty">⏳ Chargement des courriels…</div>'; }
  const q = BX.q.trim().toLowerCase();
  const rows = BX.list.filter(m => !q || (m.de + ' ' + m.sujet).toLowerCase().includes(q));
  return `<div class="toolbar"><input id="bx-q" placeholder="Rechercher (expéditeur, sujet)" value="${esc(BX.q)}" style="max-width:320px"><span class="sp"></span>
    ${bxUnread() ? '<button class="btn small" data-bx-allread>Tout marquer comme lu</button>' : ''}
    <button class="btn small" data-bx-reload ${BX.loading ? 'disabled' : ''}>${BX.loading ? '⏳' : '↻'} Actualiser</button></div>
  ${BX.error ? `<div class="info err small">${esc(BX.error)}</div>` : ''}
  <div class="card"><div class="table-wrap"><table class="bx-table"><thead><tr><th></th><th>De</th><th>Sujet</th><th>Reçu</th></tr></thead><tbody>
  ${rows.map(m => { const p = bxProspect(m.de), unread = !BX.seen.has(m.id); return `<tr class="bx-row ${unread ? 'bx-unread' : ''}" data-bx-open="${esc(m.id)}">
      <td>${unread ? '<span class="bx-dot" title="Non lu"></span>' : ''}</td>
      <td><b>${esc(bxName(m.de))}</b>${p ? ` <span class="badge green" title="Prospect connu">🎯 ${esc(p.entreprise)}</span>` : ''}<div class="muted small">${esc(bxAddr(m.de))}</div></td>
      <td>${esc(m.sujet || '(sans objet)')}${m.pj ? ` <span class="muted small">📎 ${m.pj}</span>` : ''}</td>
      <td class="small muted" style="white-space:nowrap">${esc(bxWhen(m.date))}</td></tr>`; }).join('') || `<tr><td colspan="4" class="muted">${BX.error ? '' : 'Aucun courriel reçu pour l’instant.'}</td></tr>`}
  </tbody></table></div>
  ${BX.plus ? `<div class="tn-row"><span class="sp"></span><button class="btn small" data-bx-more ${BX.loading ? 'disabled' : ''}>Voir les plus anciens</button></div>` : ''}</div>
  <p class="muted small">Les courriels arrivent par Resend (domaine de réception configuré dans Resend). La liste se met à jour toute seule toutes les 3 minutes.</p>`;
};

async function openInboxMail(id) {
  BX.seen.add(id); bxSaveSeen(); decorateNav();
  modal('<div class="card empty">⏳ Ouverture du courriel…</div>');
  let m;
  try { m = await funnelApi('inbox_get', { id }); }
  catch (e) { modal(`<h2>Courriel</h2><div class="info err">${esc(e.message)}</div><div class="modal-actions"><span class="sp"></span><button class="btn" data-close>Fermer</button></div>`); return; }
  BX.cur = m;
  const p = bxProspect(m.repondre_a && m.repondre_a[0] || m.de) || bxProspect(m.de);
  const auth = m.auth || {};
  const suspect = ['spf', 'dkim', 'dmarc'].some(k => auth[k] === 'fail');
  modal(`<div class="bx-head"><h2 style="margin:0">${esc(m.sujet || '(sans objet)')}</h2>
      <div class="muted small">De : <b>${esc(m.de)}</b> · À : ${esc((m.a || []).join(', '))}${m.cc && m.cc.length ? ' · Cc : ' + esc(m.cc.join(', ')) : ''}</div>
      <div class="muted small">${esc(new Date(m.date).toLocaleString('fr-CA', { dateStyle: 'long', timeStyle: 'short' }))}</div>
      ${p ? `<div class="small" style="margin-top:4px">🎯 Prospect : <b>${esc(p.entreprise)}</b> (${esc(p.etape)})</div>` : ''}
      ${suspect ? '<div class="info warn small">⚠️ Ce courriel échoue aux contrôles d’authenticité (SPF/DKIM/DMARC). Méfie-toi des liens et des pièces jointes.</div>' : ''}</div>
    ${m.html ? '<iframe class="bx-frame" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" title="Contenu du courriel"></iframe>' : `<pre class="bx-text">${esc(m.texte || '(courriel vide)')}</pre>`}
    ${m.pj && m.pj.length ? `<div class="small muted">📎 ${m.pj.map(a => `${esc(a.nom)} (${Math.max(1, Math.round(a.taille / 1024))} Ko)`).join(' · ')} — à ouvrir depuis Resend (onglet Receiving).</div>` : ''}
    <h3 style="margin:14px 0 6px">↩️ Répondre</h3>
    <textarea id="bx-reply" class="pr-draft" style="min-height:140px" placeholder="Bonjour,&#10;&#10;…&#10;&#10;— Taoufik"></textarea>
    <p class="muted small">La réponse part de ton adresse d’envoi, avec le message d’origine cité dessous et ton pied de page (adresse + « STOP »).</p>
    <div class="modal-actions">
      ${p ? '<button class="btn" id="bx-hist">➕ Noter dans l’historique du prospect</button><button class="btn" id="bx-fiche">🎯 Ouvrir la fiche</button>' : ''}
      <span class="sp"></span>
      <button class="btn" data-close>Fermer</button>
      <button class="btn primary" id="bx-send">📤 Envoyer la réponse</button>
    </div>`);
  if (m.html) {
    // Affichage isolé : pas de scripts, pas de formulaires ; les liens s'ouvrent dans un nouvel onglet.
    const fr = $('#modal .bx-frame');
    fr.srcdoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><base target="_blank"><style>body{font-family:Arial,sans-serif;font-size:14px;color:#1F2933;margin:12px;word-wrap:break-word}img{max-width:100%;height:auto}</style></head><body>${m.html}</body></html>`;
  }
  if ($('#bx-hist')) $('#bx-hist').onclick = () => {
    logContact(p, 'Courriel', `Réponse reçue : « ${String(m.sujet || '').slice(0, 120)} »`);
    render(); toast('Ajouté à l’historique ✓');
  };
  if ($('#bx-fiche')) $('#bx-fiche').onclick = () => { closeModal(); location.hash = 'prospection'; setTimeout(() => openProspect(p.id), 60); };
  $('#bx-send').onclick = async e => {
    const btn = e.currentTarget, corps = $('#bx-reply').value.trim();
    if (!corps) return toast('Écris ta réponse d’abord');
    const to = bxAddr(m.repondre_a && m.repondre_a[0] || m.de);
    if (!btn.dataset.confirm) {
      btn.dataset.confirm = '1'; btn.textContent = `Confirmer l’envoi à ${to} ?`;
      setTimeout(() => { if (btn.isConnected && !BX.busy) { delete btn.dataset.confirm; btn.textContent = '📤 Envoyer la réponse'; } }, 5000);
      return;
    }
    BX.busy = true; btn.disabled = true; btn.textContent = '⏳ Envoi…';
    try {
      const r = await funnelApi('inbox_reply', { id: m.id, corps });
      if (p) logContact(p, 'Courriel', `Réponse envoyée : « ${String(r.sujet || '').slice(0, 120)} »`);
      BX.busy = false; closeModal(); render(); toast(`Réponse envoyée à ${r.to} ✓`);
    } catch (err) { BX.busy = false; btn.disabled = false; delete btn.dataset.confirm; btn.textContent = '📤 Envoyer la réponse'; toast('⚠ ' + err.message); }
  };
}

document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-bx-open],[data-bx-reload],[data-bx-more],[data-bx-allread]'); if (!t) return;
  if (t.dataset.bxOpen) openInboxMail(t.dataset.bxOpen);
  else if (t.dataset.bxReload !== undefined) { fetchInbox(); render(); }
  else if (t.dataset.bxMore !== undefined) fetchInbox(true);
  else if (t.dataset.bxAllread !== undefined) { BX.list.forEach(m => BX.seen.add(m.id)); bxSaveSeen(); decorateNav(); render(); }
});
document.addEventListener('input', e => {
  if (e.target.id !== 'bx-q') return;
  BX.q = e.target.value; const pos = e.target.selectionStart; render();
  const i = $('#bx-q'); if (i) { i.focus(); i.setSelectionRange(pos, pos); }
});
