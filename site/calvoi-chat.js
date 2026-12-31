/* Chatbot de Calvoi : ouvert par l'avatar (calvoi-avatar.js) en bas à droite.
   Textes, questions et IA : tableau de bord → Croissance → Calvoi. Serveur : api/chat.js. */
window.calvoiChat = (cfg, api) => {
  const en = document.documentElement.lang.startsWith('en'), CLE = 'calvoi-chat' + (en ? '-en' : '');
  const T = en ? {
    ouvrir: 'Open the chat', fermer: 'Close the chat', grimace: 'Make a face', neuf: 'Start over', sous: 'Virtual assistant (AI)', ecrire: 'Write your message', envoyer: 'Send', attente: 'The assistant is typing',
    rappel: 'Get a demo', conf: 'Privacy', souci: 'The connection was lost.', encore: 'Try again', formulaire: 'use the form', ou: ' or ', masquer: 'Hide the invitation', choix: 'Suggested answers',
    titre: 'Your free demo', texte: 'We’ll get back to you within one business day.', nom: 'Name', entreprise: 'Company', opt: '(optional)', tel: 'Phone', courriel: 'Email', auChoix: '(or phone, your choice)',
    accord: 'I agree that Stony Automation, which offers Calvoi, may use this information and this chat to contact me. ', politique: 'Privacy policy (in French)', ok: 'Request my demo', envoi: 'Sending…', tard: 'Later'
  } : {
    ouvrir: 'Ouvrir le chat', fermer: 'Fermer le chat', grimace: 'Faire une grimace', neuf: 'Recommencer', sous: 'Assistant virtuel (IA)', ecrire: 'Écrivez votre message', envoyer: 'Envoyer', attente: 'L’assistant écrit',
    rappel: 'Obtenir une démo', conf: 'Confidentialité', souci: 'La connexion a été coupée.', encore: 'Réessayer', formulaire: 'utiliser le formulaire', ou: ' ou ', masquer: 'Masquer l’invitation', choix: 'Réponses suggérées',
    titre: 'Votre démo gratuite', texte: 'On vous recontacte dans un délai de 24 h ouvrables.', nom: 'Nom', entreprise: 'Entreprise', opt: '(facultatif)', tel: 'Téléphone', courriel: 'Courriel', auChoix: '(ou téléphone, au choix)',
    accord: 'J’accepte que Stony Automation, qui offre Calvoi, utilise ces renseignements et cette discussion pour me recontacter. ', politique: 'Politique de confidentialité', ok: 'Demander ma démo', envoi: 'Envoi…', tard: 'Plus tard'
  };
  const lire = k => { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } };
  const garder = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  // el('div.classe', {attributs}, enfants) : le texte passe toujours par textContent.
  const el = (sel, attrs, ...enfants) => {
    const [tag, ...cl] = sel.split('.'), n = document.createElement(tag); if (cl.length) n.className = cl.join(' ');
    for (const [k, v] of Object.entries(attrs || {})) if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v === true) n.setAttribute(k, ''); else if (v !== false && v != null) n.setAttribute(k, v);
    n.append(...enfants.flat().filter(x => x != null)); return n;
  };
  const trait = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };
  const X = 'M6 6l12 12M18 6 6 18', privee = () => ({ href: '/site/confidentialite.html', target: '_blank', rel: 'noopener' });

  const neuve = () => ({ id: '', jeton: '', fil: [{ r: 'b', t: cfg.accueil }], choix: cfg.suggestions || [], contact: false, donne: false, fini: false, saisi: {} });
  let S = lire(CLE); if (!S || !Array.isArray(S.fil) || !S.fil.length) S = neuve();
  let ouvert = false, attente = false, generation = 0, invite = null;
  const sauver = () => garder(CLE, S);

  const bulle = document.querySelector('.bulle'), fil = el('div.c-fil', { role: 'log', 'aria-live': 'polite', tabindex: '0', 'aria-label': 'Conversation' });
  const zone = el('textarea', { rows: '1', maxlength: '1000', placeholder: T.ecrire, 'aria-label': T.ecrire, enterkeyhint: 'send' });
  const envoi = el('button.c-envoi', { type: 'submit', 'aria-label': T.envoyer, disabled: true }, trait('M12 19V5M5.500 11.500 12 5l6.500 6.500'));
  const rappel = el('button.c-rappel', { type: 'button', onclick: () => { S.contact = true; sauver(); peindre(); } }, T.rappel);
  const A = window.calvoiAvatar, moi = el('button.c-moi', { type: 'button', 'aria-label': T.grimace, title: T.grimace, onclick: () => A.grimace() }, A.creer());
  A.vivant(cfg.grimaces !== false);
  const panneau = el('section.c-chat', { role: 'dialog', 'aria-label': cfg.nom, hidden: true },
    el('div.c-tete', {}, moi, el('div', {}, el('b', {}, cfg.nom), el('small', {}, T.sous)),
      el('button', { type: 'button', 'aria-label': T.neuf, title: T.neuf, onclick: () => { generation++; attente = false; S = neuve(); sauver(); peindre(); viser(); A.mine(); A.mine('clin', 1200); } }, trait('M4 12a8 8 0 1 0 2.600-5.900M4 4v4.500h4.500')),
      el('button', { type: 'button', 'aria-label': T.fermer, title: T.fermer, onclick: () => fermer() }, trait(X))),
    fil, el('div.c-bas', {}, el('form.c-saisie', { onsubmit: e => { e.preventDefault(); envoyer(zone.value); } }, zone, envoi), el('div.c-pied', {}, rappel, el('a', privee(), T.conf))));
  document.body.append(panneau);

  // Au doigt, on ne force pas le clavier à s'ouvrir par-dessus la réponse.
  const viser = () => { if (matchMedia('(pointer: fine)').matches) zone.focus({ preventScroll: true }); };
  const enBas = () => { const f = fil.querySelector('.c-fiche'), m = f && f.previousElementSibling; fil.scrollTop = m ? m.offsetTop - fil.offsetTop - 14 : fil.scrollHeight; };
  const ajuster = () => { zone.style.height = '40px'; zone.style.height = Math.min(120, zone.scrollHeight) + 'px'; envoi.disabled = attente || S.fini || !zone.value.trim(); };
  function peindre() {
    fil.replaceChildren(...S.fil.map(m => el('div.c-msg.' + m.r, {}, m.t)));
    if (attente) fil.append(el('div.c-attente', { 'aria-label': T.attente }, el('i'), el('i'), el('i')));
    else if (S.contact && !S.donne) fil.append(formulaire());
    else if (S.choix.length && !S.fini) fil.append(el('div.c-choix', { role: 'group', 'aria-label': T.choix }, S.choix.map(c => el('button', { type: 'button', onclick: () => envoyer(c) }, c))));
    zone.disabled = S.fini; envoi.disabled = attente || S.fini || !zone.value.trim(); rappel.hidden = S.donne || S.contact; enBas();
  }
  // Un souci technique ne doit pas faire perdre la demande : on offre aussi le formulaire de la page.
  function souci(texte, reprise) {
    fil.append(el('div.c-msg.e', { role: 'alert' }, texte + ' ', reprise ? el('button', { type: 'button', onclick: reprise }, T.encore) : null, reprise ? T.ou : null, el('button', { type: 'button', 'data-demande': 'chat', onclick: () => fermer() }, T.formulaire)));
    enBas();
  }
  async function appel(action, corps) {
    let r, j;
    try { r = await fetch(api(action), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: S.id || undefined, jeton: S.jeton || undefined, ...corps }) }); j = await r.json(); }
    catch (e) { throw Object.assign(new Error(T.souci), { reprise: true }); }
    if (!r.ok) throw Object.assign(new Error((j && j.error) || T.souci), { statut: r.status, reprise: r.status >= 500 });
    return j;
  }
  async function envoyer(texte, reprise) {
    texte = String(texte || '').trim(); if (!texte || attente || S.fini) return;
    if (!reprise) { S.fil.push({ r: 'v', t: texte }); zone.value = ''; ajuster(); }
    attente = true; S.choix = []; S.contact = false; const g = generation; peindre(); viser(); A.mine('pense');
    try {
      const r = await appel('message', { texte }); if (g !== generation) return;
      attente = false; S.fil.push({ r: 'b', t: r.reponse });
      Object.assign(S, { id: r.id, jeton: r.jeton, choix: r.choix || [], contact: !!r.contact, fini: !!r.fini, saisi: { ...S.saisi, ...r.prerempli } });
      sauver(); peindre(); A.mine(); A.mine('content', 1600);
    } catch (e) {
      if (g !== generation) return;
      attente = false; if (e.statut === 403 || e.statut === 410) S.id = S.jeton = '';
      sauver(); peindre(); A.mine(); A.mine('desole', 4000); souci(e.message, e.reprise ? () => envoyer(texte, true) : null);
    }
  }
  function formulaire() {
    const champ = (nom, titre, attrs, option) => el('label', {}, titre, option ? el('span', {}, ' ' + option) : null, el('input', { name: nom, value: S.saisi[nom] || '', ...attrs }));
    const err = el('p.c-err', { role: 'alert', hidden: true }), ok = el('button.c-ok', { type: 'submit' }, T.ok);
    const f = el('form.c-fiche', { novalidate: true, onsubmit: async e => {
      e.preventDefault(); const v = f.elements, g = generation; err.hidden = true; ok.disabled = true; ok.textContent = T.envoi;
      S.saisi = { nom: v.nom.value, entreprise: v.entreprise.value, telephone: v.telephone.value, courriel: v.courriel.value };
      try {
        const r = await appel('contact', { ...S.saisi, consentement: v.accord.checked }); if (g !== generation) return;
        S.fil.push({ r: 'b', t: r.reponse }); Object.assign(S, { id: r.id, jeton: r.jeton, donne: true, contact: false, choix: [], saisi: {} }); sauver(); peindre(); viser(); A.mine('content', 2600);
      } catch (x) { if (g !== generation) return; err.textContent = x.message; err.hidden = false; ok.disabled = false; ok.textContent = T.ok; }
    } },
      el('h3', {}, T.titre), el('p', {}, T.texte),
      champ('nom', T.nom, { autocomplete: 'name', maxlength: '120' }), champ('entreprise', T.entreprise, { autocomplete: 'organization', maxlength: '160' }, T.opt),
      champ('telephone', T.tel, { type: 'tel', autocomplete: 'tel', maxlength: '40' }), champ('courriel', T.courriel, { type: 'email', autocomplete: 'email', maxlength: '200' }, T.auChoix),
      el('label.c-accord', {}, el('input', { type: 'checkbox', name: 'accord' }), el('span', {}, T.accord, el('a', privee(), T.politique))), err,
      el('div.c-actions', {}, ok, el('button', { type: 'button', onclick: () => { S.contact = false; sauver(); peindre(); viser(); } }, T.tard)));
    return f;
  }
  // Quand le visiteur écrit, les yeux regardent son texte.
  zone.addEventListener('input', () => { ajuster(); const b = zone.getBoundingClientRect(); A.regarder(b.left + Math.min(b.width, 20 + zone.value.length * 8), b.top + 20); });
  zone.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); envoyer(zone.value); } });

  const cacher = () => { if (invite) { invite.remove(); invite = null; } garder(CLE + '-invite', 1); };
  function ouvrir() { if (ouvert) return; ouvert = true; cacher(); panneau.hidden = false; bulle.hidden = true; peindre(); viser(); if (!attente) A.mine('content', 1300); else A.relancer(); }
  function fermer() { ouvert = false; panneau.hidden = true; bulle.hidden = false; bulle.focus({ preventScroll: true }); A.relancer(); }
  panneau.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); fermer(); } });
  bulle.removeAttribute('data-demande'); bulle.setAttribute('aria-label', T.ouvrir); bulle.addEventListener('click', ouvrir);

  // Invitation discrète : une seule fois par visite, jamais si une discussion existe.
  if (cfg.invitation && !lire(CLE + '-invite') && S.fil.length < 2) setTimeout(() => {
    if (ouvert || document.querySelector('dialog[open]')) return;
    invite = el('div.c-invite', {}, el('button', { type: 'button', onclick: ouvrir }, cfg.invitation), el('button', { type: 'button', 'aria-label': T.masquer, onclick: cacher }, trait(X)));
    document.body.append(invite); A.mine('clin', 1500);
  }, 12000);
};
