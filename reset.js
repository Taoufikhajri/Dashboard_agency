'use strict';
/* =========================================================
   🧹 RÉINITIALISATION
   Efface les données de travail et garde :
   - le compte de connexion (Supabase Auth)
   - la clé API IA (provider_secrets, côté serveur) et les réglages du fournisseur
   - les agents (noms, modèles, consignes), la marque, les paramètres
   - la clé Brevo et l'expéditeur, les réglages du blog
   Une sauvegarde .json est téléchargée automatiquement avant d'effacer.
   ========================================================= */
const RESET_LOCAL = ['projets', 'actions', 'temps', 'transactions', 'juridique', 'formations', 'ressources', 'notes', 'idees', 'reunions', 'prospects', 'diagnostics'];

function resetCounts() {
  const n = k => (Array.isArray(db[k]) ? db[k].length : 0);
  const conv = (db.agents || []).reduce((a, x) => a + (x.conversations || []).length, 0);
  const mem = (db.agents || []).reduce((a, x) => a + (x.memoire || []).length, 0);
  return { local: RESET_LOCAL.reduce((a, k) => a + n(k), 0), conv, mem, actions: n('actions'), projets: n('projets') };
}

function openReset() {
  const c = resetCounts();
  const online = !!Cloud.user;
  modal(`<h2>🧹 Réinitialiser le tableau de bord</h2>
    <p>Choisis ce qui sera <b>effacé</b>. Une copie de sauvegarde (.json) sera téléchargée automatiquement avant.</p>
    <div class="rs-list">
      <label class="rs-item"><input type="checkbox" id="rs-local" checked><div><b>Toutes les tâches et données de travail</b><span>Projets (${c.projets}), actions à faire (${c.actions}), temps, finances, juridique, formations, ressources, notes, idées, réunions, rapports, prospects, diagnostics${online ? ', pièces jointes' : ''}.</span></div></label>
      <label class="rs-item"><input type="checkbox" id="rs-agents" checked><div><b>Conversations et mémoire des agents</b><span>${c.conv} conversation(s), ${c.mem} souvenir(s) et les compteurs de consommation. Les agents eux-mêmes (noms, modèles, consignes) sont gardés.</span></div></label>
      ${online ? `
      <label class="rs-item"><input type="checkbox" id="rs-tunnels"><div><b>Tunnels, contacts et courriels</b><span>Pages de tunnel, contacts, séquences, statistiques, journal d’envoi et demandes du site. ⚠️ Tes listes de contacts seront perdues.</span></div></label>
      <label class="rs-item"><input type="checkbox" id="rs-blog"><div><b>Articles du blog</b><span>Tous les articles, publiés ou non. ⚠️ Les pages déjà indexées par Google disparaîtront.</span></div></label>` : ''}
    </div>
    <div class="info small rs-keep">✅ <b>Toujours gardés :</b> ton compte de connexion, ta clé API IA et les modèles des agents, ta marque, tes paramètres (taux horaire…), ta clé Brevo et ton expéditeur, les réglages du blog.</div>
    <label>Pour confirmer, écris <b>EFFACER</b><input id="rs-confirm" autocomplete="off" placeholder="EFFACER"></label>
    <div id="rs-msg"></div>
    <div class="modal-actions"><span class="sp"></span><button class="btn" data-close>Annuler</button><button class="btn danger" id="rs-go" disabled>Effacer maintenant</button></div>`);
  $('#rs-confirm').oninput = e => { $('#rs-go').disabled = e.target.value.trim().toUpperCase() !== 'EFFACER'; };
  $('#rs-go').onclick = () => runReset({
    local: $('#rs-local').checked, agents: $('#rs-agents').checked,
    tunnels: !!($('#rs-tunnels') && $('#rs-tunnels').checked), blog: !!($('#rs-blog') && $('#rs-blog').checked)
  });
}

function downloadBackup(extra) {
  const data = { ...JSON.parse(JSON.stringify(db)), ...(extra ? { _cloud: extra } : {}) };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = `sauvegarde-avant-reinitialisation-${todayISO()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

async function cloudBackup(opts) {
  const out = {};
  const grab = async t => { try { const { data } = await Cloud.client.from(t).select('*').limit(10000); if (data) out[t] = data; } catch (e) { } };
  if (opts.tunnels) for (const t of ['funnels', 'sequences', 'contacts', 'enrollments', 'leads']) await grab(t);
  if (opts.blog) await grab('posts');
  return out;
}

async function clearStorageDocs() {
  // Pièces jointes : documents/<uid>/<collection>/<id>/<fichier>
  const bucket = Cloud.client.storage.from('documents');
  const uidp = Cloud.user.id; const paths = [];
  const ls = async p => { const { data, error } = await bucket.list(p, { limit: 1000 }); return error ? [] : (data || []); };
  for (const col of await ls(uidp)) {
    if (col.id) { paths.push(`${uidp}/${col.name}`); continue; }
    for (const item of await ls(`${uidp}/${col.name}`)) {
      if (item.id) { paths.push(`${uidp}/${col.name}/${item.name}`); continue; }
      for (const f of await ls(`${uidp}/${col.name}/${item.name}`)) if (f.id) paths.push(`${uidp}/${col.name}/${item.name}/${f.name}`);
    }
  }
  for (let i = 0; i < paths.length; i += 100) await bucket.remove(paths.slice(i, i + 100));
  return paths.length;
}

async function clearTable(t, numericId) {
  const q = Cloud.client.from(t).delete();
  const { error } = numericId ? await q.gte('id', 0) : await q.neq('id', '00000000-0000-0000-0000-000000000000');
  if (error && !/relation|does not exist|schema cache|PGRST205|42P01|Could not find/i.test(error.message + (error.code || ''))) throw new Error(`${t} : ${error.message}`);
}

async function runReset(opts) {
  if (!opts.local && !opts.agents && !opts.tunnels && !opts.blog) return toast('Rien n’est coché');
  const btn = $('#rs-go'); btn.disabled = true; btn.textContent = 'Sauvegarde…';
  const msg = t => { const m = $('#rs-msg'); if (m) m.innerHTML = `<div class="info small">${t}</div>`; };
  window.AI_BUSY = true;
  const warns = [];
  try {
    // 1. Sauvegarde avant d'effacer
    const extra = Cloud.user && (opts.tunnels || opts.blog) ? await cloudBackup(opts) : null;
    downloadBackup(extra);
    btn.textContent = 'Effacement…';
    // 2. Données du tableau de bord
    let docs = 0;
    if (opts.local) {
      RESET_LOCAL.forEach(k => { db[k] = []; });
      if (db.settings) db.settings.timer = null;
      if (Cloud.user) { msg('Suppression des pièces jointes…'); try { docs = await clearStorageDocs(); } catch (e) { } }
    }
    if (opts.agents) (db.agents || []).forEach(a => { a.conversations = []; a.memoire = []; a.usage = { total: 0, mois: {} }; delete a._lastCost; });
    if (opts.agents && db.provider && db.provider.usage) db.provider.usage = {};
    // 3. Données en ligne (tunnels, blog)
    if (Cloud.user && opts.tunnels) {
      msg('Suppression des tunnels et des contacts…');
      for (const [t, num] of [['enrollments'], ['email_log', 1], ['funnel_events', 1], ['contacts'], ['funnels'], ['sequences'], ['leads']]) { try { await clearTable(t, num); } catch (e) { warns.push(t); } }
      if (typeof TN !== 'undefined') { Object.assign(TN, { loaded: false, funnels: [], contacts: [], sequences: [], enroll: [], log: [], editId: null, seqId: null }); }
      if (typeof LEADS !== 'undefined') LEADS.list = [];
    }
    if (Cloud.user && opts.blog) {
      msg('Suppression des articles…');
      try { await clearTable('posts'); } catch (e) { warns.push('posts'); }
      if (typeof SP !== 'undefined') Object.assign(SP, { loaded: false, posts: [], editId: null });
    }
    if (opts.agents) db.seoIdees = [];
    db = migrate(db);
    save();
    if (Cloud.user) { try { clearTimeout(Cloud.timer); await Cloud.push(); } catch (e) { } }
    closeModal(); location.hash = 'dashboard'; render();
    toast(warns.length ? `⚠ Réinitialisation faite, sauf : ${warns.join(', ')} (réessaie)` : `🧹 Réinitialisation terminée${docs ? ` · ${docs} pièce(s) jointe(s) supprimée(s)` : ''} · sauvegarde téléchargée`);
  } catch (e) {
    msg(`⚠ ${esc(e.message)}`); btn.disabled = false; btn.textContent = 'Réessayer';
  }
  window.AI_BUSY = false;
}
