/* =========================================================
   Chatbot du site Stony Automation (visiteurs)
   Un seul fichier, isolé dans un Shadow DOM : ses styles ne touchent
   pas la page et la page ne touche pas les siens.
   Réglages et conversations : tableau de bord → Croissance → Chatbot.
   Sur n'importe quel élément : data-ouvrir-chat ouvre le chat.
   ========================================================= */
(() => {
  if (window.__stonyChat || !window.fetch || !Element.prototype.attachShadow) return;
  window.__stonyChat = true;
  const API = '/api/chat?action=', CLE = 'stony-chat', FORMULAIRE = '/site/#diagnostic';
  const lire = k => { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } };
  const garder = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // el('div.classe', {attributs}, enfants) : le texte passe toujours par textContent.
  const el = (sel, attrs, ...enfants) => {
    const [tag, ...cl] = sel.split('.'), n = document.createElement(tag); if (cl.length) n.className = cl.join(' ');
    for (const [k, v] of Object.entries(attrs || {})) if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v === true) n.setAttribute(k, ''); else if (v !== false && v != null) n.setAttribute(k, v);
    n.append(...enfants.flat().filter(x => x != null)); return n;
  };
  const trait = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); s.append(p); return s; };
  const ICONES = { envoyer: 'M12 19V5M5.5 11.5 12 5l6.5 6.5', fermer: 'M6 6l12 12M18 6 6 18', neuf: 'M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5', tel: 'M5 4h4l1.6 4.2-2.2 1.6a12 12 0 0 0 5.8 5.8l1.6-2.2L20 15v4a1.5 1.5 0 0 1-1.6 1.5C10.6 20 4 13.4 3.5 5.6A1.5 1.5 0 0 1 5 4Z' };

  const CSS = `
  :host { all: initial; --encre:#1F2933; --nuit:#161E26; --ardoise:#52606D; --sable:#F5F3EF; --galet:#E4DED4; --mousse:#2F6F57; --lichen:#7FC4A4; }
  * { box-sizing: border-box; }
  .racine { font: 400 15px/1.5 Inter, system-ui, sans-serif; color: var(--encre); -webkit-font-smoothing: antialiased; }
  button { font: inherit; color: inherit; cursor: pointer; border: 0; background: none; }
  :focus-visible { outline: 3px solid #F2B632; outline-offset: 2px; }
  svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; display: block; }
  [hidden] { display: none !important; }

  .lanceur { position: fixed; right: 24px; bottom: 24px; z-index: 70; display: flex; align-items: center; gap: 10px; height: 56px; padding: 0 22px 0 10px; border-radius: 18px; background: var(--nuit); color: #fff; font-weight: 600; box-shadow: 0 0 0 1px rgba(255,255,255,.14), 0 14px 34px rgba(15,22,28,.34); transition: transform .2s, background .2s, bottom .25s; }
  .lanceur:hover { transform: translateY(-2px); background: #24303a; }
  .avatar { flex: none; stroke: none; overflow: visible; filter: drop-shadow(0 3px 5px rgba(0,0,0,.35)); } .lanceur .avatar { width: 72px; height: 74px; margin-top: -24px; }
  .invite { position: fixed; right: 24px; bottom: 108px; z-index: 70; width: 290px; display: flex; background: #fff; border: 1px solid var(--galet); border-radius: 16px; box-shadow: 0 16px 40px rgba(15,22,28,.18); animation: monte .35s ease both; }
  .invite .txt { flex: 1; text-align: left; padding: 14px 4px 14px 16px; line-height: 1.45; border-radius: 16px; }
  .invite .x { flex: none; width: 44px; height: 44px; display: grid; place-items: center; color: var(--ardoise); border-radius: 14px; } .invite .x svg { width: 16px; height: 16px; }

  .panneau { position: fixed; right: 24px; bottom: 24px; z-index: 80; width: 400px; height: min(660px, calc(100dvh - 48px)); display: flex; flex-direction: column; overflow: hidden; background: #fff; border-radius: 22px; box-shadow: 0 0 0 1px rgba(31,41,51,.08), 0 30px 80px rgba(15,22,28,.36); animation: ouvre .28s cubic-bezier(.2,.8,.2,1) both; transform-origin: 100% 100%; }
  .tete { flex: none; display: flex; align-items: center; gap: 12px; padding: 14px 10px 14px 16px; background: radial-gradient(320px 160px at 90% -30%, #2b5a48, transparent 75%), var(--nuit); color: #fff; }
  .tete .moi { width: 64px; height: 66px; margin: -4px 0 -4px -6px; } .tete .moi:hover { background: none; } .tete .moi .avatar { width: 64px; height: 66px; }
  .tete .qui { flex: 1; min-width: 0; } .tete b { display: block; font: 600 17px/1.25 Outfit, Inter, sans-serif; } .tete small { font-size: 13px; color: #B8C4CE; }
  .tete button { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 12px; color: #CBD2D9; } .tete button:hover { background: rgba(255,255,255,.1); color: #fff; }

  .fil { flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 20px 18px 10px; display: flex; flex-direction: column; gap: 16px; scrollbar-width: thin; }
  .msg { max-width: 88%; white-space: pre-line; overflow-wrap: anywhere; }
  .msg.b { align-self: flex-start; padding-left: 14px; border-left: 2px solid var(--lichen); }
  .msg.v { align-self: flex-end; padding: 10px 15px; background: var(--mousse); color: #fff; border-radius: 16px 16px 4px 16px; }
  .msg.e { align-self: stretch; max-width: none; padding: 12px 14px; background: #FDF1E8; color: #7A3F19; border-radius: 12px; font-size: 14px; } .msg.e a, .msg.e button { color: inherit; font-weight: 600; text-decoration: underline; padding: 0; }
  .neuf { animation: monte .3s ease both; }
  .attente { align-self: flex-start; padding: 6px 0 6px 14px; border-left: 2px solid var(--lichen); display: flex; gap: 5px; align-items: center; min-height: 24px; }
  .attente i { width: 7px; height: 7px; border-radius: 50%; background: #9AA5B1; animation: pouls 1.2s infinite; } .attente i:nth-child(2) { animation-delay: .15s; } .attente i:nth-child(3) { animation-delay: .3s; }
  .choix { display: flex; flex-wrap: wrap; gap: 8px; }
  .choix button { min-height: 40px; padding: 8px 14px; text-align: left; border: 1.5px solid #B9D3C7; border-radius: 12px; color: #245744; font-weight: 500; font-size: 14.5px; background: #fff; transition: background .15s, border-color .15s; }
  .choix button:hover { background: #EDF5F1; border-color: var(--mousse); }

  .fiche { background: var(--sable); border: 1px solid var(--galet); border-radius: 16px; padding: 18px; display: grid; gap: 12px; }
  .fiche h3 { margin: 0; font: 600 17px/1.3 Outfit, Inter, sans-serif; } .fiche p { margin: -8px 0 0; font-size: 14px; color: var(--ardoise); }
  .fiche label { font-size: 13.5px; font-weight: 600; } .fiche label span { font-weight: 400; color: var(--ardoise); }
  .fiche input:not([type=checkbox]) { display: block; width: 100%; height: 44px; margin-top: 5px; padding: 0 12px; font: 400 16px Inter, system-ui, sans-serif; color: var(--encre); background: #fff; border: 1.5px solid #D5CDBF; border-radius: 10px; }
  .fiche input:not([type=checkbox]):focus { outline: none; border-color: var(--mousse); box-shadow: 0 0 0 3px rgba(47,111,87,.16); }
  .fiche .accord { display: flex; gap: 10px; font-weight: 400; font-size: 13px; line-height: 1.45; color: var(--ardoise); } .fiche .accord input { width: 20px; height: 20px; margin: 0; flex: none; accent-color: var(--mousse); }
  .fiche a { color: var(--mousse); } .fiche .err { color: #A33A12; font-size: 14px; font-weight: 500; margin: 0; }
  .fiche .actions { display: flex; gap: 6px; } .fiche .actions button { min-height: 44px; border-radius: 12px; padding: 0 16px; font-weight: 600; }
  .fiche .ok { flex: 1; background: var(--mousse); color: #fff; } .fiche .ok:hover { background: #275E4A; } .fiche .ok:disabled { opacity: .6; } .fiche .non { color: var(--ardoise); }

  .bas { flex: none; padding: 10px 14px 12px; border-top: 1px solid #EEE9E1; background: #fff; }
  .saisie { display: flex; align-items: flex-end; gap: 6px; padding: 5px 5px 5px 14px; border: 1.5px solid #D5CDBF; border-radius: 16px; } .saisie:focus-within { border-color: var(--mousse); box-shadow: 0 0 0 3px rgba(47,111,87,.14); }
  textarea { flex: 1; min-width: 0; height: 40px; max-height: 120px; padding: 8px 0; border: 0; outline: none; resize: none; background: none; font: 400 16px/24px Inter, system-ui, sans-serif; color: var(--encre); } textarea:focus-visible { outline: none; } textarea::placeholder { color: #6B7885; }
  .envoi { flex: none; width: 40px; height: 40px; display: grid; place-items: center; border-radius: 12px; background: var(--mousse); color: #fff; transition: background .15s; } .envoi:hover { background: #275E4A; } .envoi:disabled { background: #E9E4DB; color: #7B8794; cursor: default; }
  .pied { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 8px; font-size: 12.5px; color: var(--ardoise); } .pied a { color: inherit; margin-left: auto; }
  .rappel { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 8px; margin-left: -8px; border-radius: 8px; color: var(--mousse); font-weight: 600; font-size: 13.5px; } .rappel:hover { background: #EDF5F1; } .rappel svg { width: 16px; height: 16px; }

  @keyframes monte { from { opacity: 0; transform: translateY(8px); } }
  @keyframes ouvre { from { opacity: 0; transform: translateY(14px) scale(.97); } }
  @keyframes pouls { 0%, 60%, 100% { opacity: .35; } 30% { opacity: 1; } }
  @media (max-width: 900px) { .lanceur { right: 14px; bottom: 14px; } .invite { right: 14px; bottom: 98px; } .haut .lanceur { bottom: 82px; } .haut .invite { display: none; } }
  @media (max-width: 520px) { .lanceur { width: 72px; height: 74px; padding: 0; background: none; box-shadow: none; } .lanceur:hover { background: none; } .lanceur .avatar { margin: 0; } .lanceur span { display: none; } .panneau { inset: 0; width: 100%; height: 100dvh; border-radius: 0; } .tete { padding-top: max(14px, env(safe-area-inset-top)); } .bas { padding-bottom: max(12px, env(safe-area-inset-bottom)); } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
  @media print { .racine { display: none; } }`;

  /* ---------- Avatar : la pierre du logo, avec un visage ----------
     Une grimace = quelques nombres ; l'avatar glisse de l'une à l'autre.
     l = largeur de bouche, c = sourire, o = ouverture, b = bouche de travers, t = langue, j = joues gonflées,
     pg/pd = paupières (0 ouvertes, 1 fermées), sg/sd = hauteur des sourcils, ig/id = leur inclinaison,
     y = taille des yeux, p = taille des pupilles, x = strabisme, r = tête penchée, rx/ry = regard imposé. */
  const REPOS = { l: 7, c: 4, o: 0, b: 0, t: 0, j: 0, pg: 0, pd: 0, sg: 0, sd: 0, ig: 0, id: 0, y: 1, p: 1, x: 0, r: 0, rx: 0, ry: 0, fixe: 0 };
  const MINES = {
    content: { l: 9, c: 5, o: 7, sg: -2, sd: -2, pg: .12, pd: .12 },
    clin: { l: 8, c: 5, b: -2, pd: 1, sg: -3, sd: 1.5, r: 7 },
    langue: { l: 8, c: 4, o: 5, t: 1, pg: .3, sd: -3, r: -7 },
    louche: { l: 6, c: -1, o: 3, x: 1, p: .85, sg: -2, sd: -2, y: 1.08, fixe: 1 },
    surprise: { l: 4, c: -3, o: 11, y: 1.16, p: .7, sg: -3.5, sd: -3.5 },
    sceptique: { l: 7, c: -1, b: 2.6, pg: .45, sg: 2, sd: -4, ig: 10, id: -8, r: 5 },
    fache: { l: 7, c: -5, sg: 3, sd: 3, ig: 20, id: -20, pg: .25, pd: .25 },
    gonfle: { l: 2.6, c: -1, o: 2, j: 1, pg: .3, pd: .3, sg: -2, sd: -2, ig: -16, id: 16 },
    pense: { l: 4.5, c: 0, b: 1.4, sg: -3, sd: -1, rx: .8, ry: -1, fixe: 1, r: 4 },
    desole: { l: 6, c: -4, ig: -16, id: 16, sg: -2, sd: -2 }
  };
  const GRIMACES = ['langue', 'louche', 'clin', 'surprise', 'gonfle', 'sceptique', 'fache'];
  const PIERRE = [['30,28 42,34 42,38 27,42', '#8D99A5'], ['18,18 34,8 31,29', '#F5F3EF'], ['34,8 52,16 41,35 31,29', '#E4DED4'], ['52,16 56,38 41,35', '#CBD2D9'], ['56,38 44,56 41,35', '#9AA5B1'], ['44,56 22,58 28,41 41,35', '#8D99A5'], ['22,58 10,40 28,41', '#9AA5B1'], ['10,40 18,18 31,29 28,41', '#CBD2D9'], ['31,30 38,36.5 28.5,39', '#4FA883']];
  const svg = (tag, attrs, ...enfants) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v); n.append(...enfants); return n; };
  let numero = 0;
  function creerAvatar() {
    const n = ++numero, encre = '#1F2933', YEUX = [[23.5, 30], [43, 30.5]];
    const yeux = YEUX.map(([x, y], i) => {
      const id = 'oeil' + n + i, blanc = svg('ellipse', { cx: x, cy: y, rx: 7, ry: 7.2 });
      const pupille = svg('g', {}, svg('circle', { cx: x, cy: y, r: 3.7, fill: encre }), svg('circle', { cx: x + 1.3, cy: y - 1.4, r: 1.15, fill: '#fff' }));
      const fond = svg('rect', { x: x - 10, y: y - 10, width: 20, height: 20 });
      const paupiere = svg('path', { d: `M${x - 10} ${y - 30}h20V${y - 10}q-10 3.5 -20 0Z`, fill: '#B9C2CB', stroke: encre, 'stroke-width': 1.7 });
      const bord = svg('ellipse', { cx: x, cy: y, rx: 7, ry: 7.2, fill: 'none', stroke: encre, 'stroke-width': 1.2 });
      const oeil = svg('g', {}, svg('clipPath', { id }, blanc), svg('g', { 'clip-path': `url(#${id})` }, fond, pupille, paupiere), bord);
      const sourcil = svg('path', { d: `M${x - 5} ${y - 10.5}q5 -2.4 10 0`, fill: 'none', stroke: encre, 'stroke-width': 2.3, 'stroke-linecap': 'round' });
      return { x, y, fond, oeil, pupille, paupiere, sourcil };
    });
    const bouche = svg('path', { fill: '#3A2027', stroke: encre, 'stroke-width': 2, 'stroke-linejoin': 'round' });
    const langue = svg('path', { fill: '#E2797B', stroke: encre, 'stroke-width': 1.2, 'stroke-linejoin': 'round' });
    const joues = [[18.5, 44], [48, 45]].map(([cx, cy]) => svg('circle', { cx, cy, r: 0, fill: '#C3CCD4', stroke: 'rgba(31,41,51,.45)', 'stroke-width': .8 }));
    const visage = svg('g', {}, ...joues, ...yeux.flatMap(o => [o.oeil, o.sourcil]), bouche, langue);
    const tete = svg('g', {}, ...PIERRE.map(([points, fill]) => svg('polygon', { points, fill, stroke: 'rgba(31,41,51,.4)', 'stroke-width': .7, 'stroke-linejoin': 'round' })), visage);
    const dessin = svg('svg', { viewBox: '4 2 58 60', 'aria-hidden': 'true', class: 'avatar' }, tete);
    const dessiner = (e, rx, ry) => {
      const f = v => v.toFixed(2);
      if (e.fixe > .5) { rx = e.rx; ry = e.ry; }
      yeux.forEach((o, i) => {
        const dx = (rx * 3.1) * (1 - e.x) + (i ? -3.2 : 3.2) * e.x, dy = ry * 3 * (1 - e.x), ferme = i ? e.pd : e.pg;
        o.pupille.setAttribute('transform', `translate(${f(o.x + dx)} ${f(o.y + dy)}) scale(${f(e.p)}) translate(${-o.x} ${-o.y})`);
        o.paupiere.setAttribute('transform', `translate(0 ${f(ferme * 12)})`);
        o.fond.setAttribute('fill', ferme > .9 ? '#B9C2CB' : '#fff'); o.pupille.setAttribute('opacity', ferme > .9 ? 0 : 1);
        o.oeil.setAttribute('transform', `translate(${o.x} ${o.y}) scale(${f(e.y)}) translate(${-o.x} ${-o.y})`);
        o.sourcil.setAttribute('transform', `translate(0 ${f(i ? e.sd : e.sg)}) rotate(${f(i ? e.id : e.ig)} ${o.x} ${o.y - 10.5})`);
      });
      joues.forEach(j => { j.setAttribute('r', f(e.j * 7)); j.setAttribute('opacity', e.j < .08 ? 0 : 1); });
      const x = 34, y = 47 - e.o * .35, g = `${f(x - e.l)} ${f(y + e.b)}`, d = `${f(x + e.l)} ${f(y - e.b)}`;
      bouche.setAttribute('d', `M${g}Q${x} ${f(y + e.c)} ${d}Q${x} ${f(y + e.c + e.o * 2)} ${g}Z`);
      const h = e.t * 8, ty = y + e.c * .5 + e.o * .55;
      langue.setAttribute('d', h < .4 ? '' : `M${x - 3.6} ${f(ty)}v${f(h * .55)}a3.6 ${f(h * .45)} 0 0 0 7.2 0v${f(-h * .55)}Z`);
      visage.setAttribute('transform', `translate(${f(rx * 1.3)} ${f(ry * 1.1)})`);
      tete.setAttribute('transform', `rotate(${f(e.r)} 33 34)`);
    };
    return { dessin, dessiner };
  }
  // Un seul moteur pour tous les avatars ; il s'arrête dès que plus rien ne bouge.
  function animer(avatars, vivant) {
    const e = { ...REPOS }; let but = REPOS, souris = null, rx = 0, ry = 0, image = 0, avant = 0, clinT = 0, minuterie = 0, fond = REPOS, derniere = '';
    const visible = () => avatars.find(a => a.dessin.getClientRects().length);
    const peindre = t => {
      image = 0; const a = visible(); if (!a) return;
      const k = calme ? 1 : 1 - Math.exp(-Math.min(50, t - avant || 16) / 70); avant = t; let bouge = false;
      let bx = 0, by = 0;
      if (souris && !calme) { const b = a.dessin.getBoundingClientRect(), dx = souris.x - b.left - b.width / 2, dy = souris.y - b.top - b.height / 2, d = Math.hypot(dx, dy) || 1, m = Math.min(1, d / 90); bx = dx / d * m; by = dy / d * m; }
      const vers = (v, c) => { const n = v + (c - v) * k; if (Math.abs(c - n) < .004) return c; bouge = true; return n; };
      rx = vers(rx, bx); ry = vers(ry, by);
      for (const c in REPOS) e[c] = c === 'fixe' ? but.fixe || 0 : vers(e[c], but[c] === undefined ? REPOS[c] : but[c]);
      // En sortant d'un regard imposé, on repart de là où étaient les yeux.
      if (e.fixe) { rx = e.rx; ry = e.ry; }
      let vu = e; if (clinT) { const f = (t - clinT) / 190; if (f >= 1) clinT = 0; else { const p = Math.sin(Math.max(0, f) * Math.PI); vu = { ...e, pg: Math.max(e.pg, p), pd: Math.max(e.pd, p) }; } bouge = true; }
      a.dessiner(vu, rx, ry);
      if (bouge) relancer();
    };
    const relancer = () => { if (!image) image = requestAnimationFrame(peindre); };
    // mine('clin', 900) : passagère ; mine('pense') : jusqu'à la suivante ; mine() : repos.
    const mine = (nom, duree) => {
      clearTimeout(minuterie); but = MINES[nom] || REPOS; if (!duree) fond = but;
      else minuterie = setTimeout(() => { but = fond; avant = performance.now(); relancer(); }, duree);
      avant = performance.now(); relancer();
    };
    const grimace = () => { const l = GRIMACES.filter(g => g !== derniere); derniere = l[Math.floor(Math.random() * l.length)]; mine(derniere, 1500); };
    const regarder = (x, y) => { souris = { x, y }; if (!image) avant = performance.now(); relancer(); };
    if (!calme) {
      const suivre = ev => regarder(ev.clientX, ev.clientY);
      addEventListener('pointermove', suivre, { passive: true }); addEventListener('pointerdown', suivre, { passive: true });
      const cligner = () => { setTimeout(() => { if (!document.hidden) { clinT = avant = performance.now(); relancer(); } cligner(); }, 2600 + Math.random() * 3200); };
      const amuser = () => { setTimeout(() => { if (!document.hidden && but === REPOS) grimace(); amuser(); }, 8000 + Math.random() * 6000); };
      cligner(); if (vivant) amuser();
    }
    avatars.forEach(a => a.dessiner(e, 0, 0));
    return { mine, grimace, regarder, relancer };
  }

  function demarrer(cfg) {
    const neuve = () => ({ id: '', jeton: '', fil: [{ r: 'b', t: cfg.accueil }], choix: cfg.suggestions || [], contact: false, donne: false, fini: false, prerempli: null });
    let S = lire(CLE); if (!S || !Array.isArray(S.fil) || !S.fil.length) S = neuve();
    let ouvert = false, attente = false, generation = 0;
    const sauver = () => garder(CLE, S);
    const petit = creerAvatar(), grand = creerAvatar(), tete = animer([petit, grand], cfg.grimaces !== false);

    const hote = el('div', { id: 'stony-chat' }), ombre = hote.attachShadow({ mode: 'open' });
    const style = document.createElement('style'); style.textContent = CSS;
    const fil = el('div.fil', { role: 'log', 'aria-live': 'polite', 'aria-label': 'Conversation', tabindex: '0' });
    const zone = el('textarea', { rows: '1', maxlength: '1000', placeholder: 'Écrivez votre message', 'aria-label': 'Votre message', enterkeyhint: 'send' });
    const envoi = el('button.envoi', { type: 'submit', 'aria-label': 'Envoyer', disabled: true }, trait(ICONES.envoyer));
    const rappel = el('button.rappel', { type: 'button', onclick: () => { S.contact = true; sauver(); peindre(); } }, trait(ICONES.tel), 'Être rappelé');
    const saisie = el('form.saisie', { onsubmit: e => { e.preventDefault(); envoyer(zone.value); } }, zone, envoi);
    const panneau = el('div.panneau', { role: 'dialog', 'aria-label': 'Discussion avec ' + cfg.nom, hidden: true },
      el('div.tete', {}, el('button.moi', { type: 'button', 'aria-label': 'Faire une grimace', title: 'Cliquez-moi', onclick: () => tete.grimace() }, grand.dessin),
        el('div.qui', {}, el('b', {}, cfg.nom), el('small', {}, 'Assistant virtuel (IA)')),
        el('button', { type: 'button', 'aria-label': 'Recommencer la discussion', title: 'Recommencer', onclick: () => { generation++; attente = false; S = neuve(); sauver(); peindre(); viser(); tete.mine(); tete.mine('clin', 1200); } }, trait(ICONES.neuf)),
        el('button', { type: 'button', 'aria-label': 'Fermer le chat', title: 'Fermer', onclick: () => fermer() }, trait(ICONES.fermer))),
      fil, el('div.bas', {}, saisie, el('div.pied', {}, rappel, el('a', { href: '/site/confidentialite.html', target: '_blank', rel: 'noopener' }, 'Confidentialité'))));
    const lanceur = el('button.lanceur', { type: 'button', 'aria-label': 'Ouvrir le chat', 'aria-expanded': 'false', onpointerenter: () => tete.mine('content', 1100), onclick: () => ouvrir() }, petit.dessin, el('span', {}, 'Une question?'));
    const racine = el('div.racine', {}, lanceur, panneau);
    ombre.append(style, racine); document.body.append(hote);

    // Au doigt, on ne force pas le clavier à s'ouvrir par-dessus la réponse.
    const viser = () => { if (matchMedia('(pointer: fine)').matches) zone.focus({ preventScroll: true }); };
    // Descend à la fin ; avec le formulaire, garde la dernière réponse visible en haut.
    const enBas = () => requestAnimationFrame(() => {
      const f = fil.querySelector('.fiche'), m = f && f.previousElementSibling;
      fil.scrollTo({ top: m ? m.offsetTop - fil.offsetTop - 14 : fil.scrollHeight, behavior: calme ? 'auto' : 'smooth' });
    });
    const ligne = (m, neuf) => el('div.msg.' + m.r + (neuf ? '.neuf' : ''), {}, m.t);

    function peindre(neuf) {
      const n = S.fil.length;
      fil.replaceChildren(...S.fil.map((m, i) => ligne(m, neuf && i === n - 1)));
      if (attente) fil.append(el('div.attente', { 'aria-label': 'L’assistant écrit' }, el('i'), el('i'), el('i')));
      else if (S.contact && !S.donne) fil.append(formulaire());
      else if (S.choix.length && !S.fini) fil.append(el('div.choix', { role: 'group', 'aria-label': 'Réponses suggérées' }, S.choix.map(c => el('button', { type: 'button', onclick: () => envoyer(c) }, c))));
      zone.disabled = S.fini; envoi.disabled = attente || S.fini || !zone.value.trim();
      rappel.hidden = S.donne || S.contact;
      enBas();
    }
    // Un souci technique ne doit pas faire perdre la demande : on offre le formulaire du site.
    function souci(texte, reprise) {
      fil.append(el('div.msg.e.neuf', { role: 'alert' }, texte + ' ', reprise ? el('button', { type: 'button', onclick: reprise }, 'Réessayer') : null, reprise ? ' ou ' : null, el('a', { href: FORMULAIRE }, 'utiliser le formulaire')));
      enBas();
    }
    async function api(action, corps) {
      let r, j = null;
      try { r = await fetch(API + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: S.id || undefined, jeton: S.jeton || undefined, page: location.pathname, ...corps }) }); j = await r.json(); }
      catch (e) { const x = new Error('La connexion a été coupée.'); x.reprise = true; throw x; }
      if (!r.ok) { const x = new Error((j && j.error) || 'Le chat ne répond pas.'); x.status = r.status; x.reprise = r.status >= 500; throw x; }
      return j;
    }

    async function envoyer(texte, reprise) {
      texte = String(texte || '').trim(); if (!texte || attente || S.fini) return;
      if (!reprise) { S.fil.push({ r: 'v', t: texte }); zone.value = ''; ajuster(); }
      attente = true; S.choix = []; S.contact = false; const g = generation; peindre(!reprise); viser(); tete.mine('pense');
      try {
        const r = await api('message', { texte });
        if (g !== generation) return;
        attente = false;
        S.fil.push({ r: 'b', t: r.reponse });
        Object.assign(S, { id: r.id, jeton: r.jeton, choix: r.choix || [], contact: !!r.contact, fini: !!r.fini, prerempli: r.prerempli || S.prerempli });
        sauver(); peindre(true); tete.mine(); tete.mine(/copie de moi/i.test(r.reponse) ? 'clin' : 'content', 1600);
      } catch (e) {
        if (g !== generation) return;
        attente = false; if (e.status === 403 || e.status === 410) { S.id = S.jeton = ''; }
        sauver(); peindre(); tete.mine(); tete.mine('desole', 4000); souci(e.message, e.reprise ? () => envoyer(texte, true) : null);
      }
    }

    function formulaire() {
      const p = S.prerempli || {}, champ = (nom, titre, attrs, option) => el('label', {}, titre, option ? el('span', {}, ' ' + option) : null, el('input', { name: nom, ...attrs }));
      const err = el('p.err', { role: 'alert', hidden: true }), ok = el('button.ok', { type: 'submit' }, 'Me faire rappeler');
      const f = el('form.fiche.neuf', { novalidate: true, onsubmit: async e => {
        e.preventDefault(); const v = f.elements, g = generation; err.hidden = true; ok.disabled = true; ok.textContent = 'Envoi…';
        S.prerempli = { nom: v.nom.value, entreprise: v.entreprise.value, telephone: v.telephone.value, courriel: v.courriel.value };
        try {
          const r = await api('contact', { ...S.prerempli, consentement: v.accord.checked });
          if (g !== generation) return;
          S.fil.push({ r: 'b', t: r.reponse }); Object.assign(S, { id: r.id, jeton: r.jeton, donne: true, contact: false, choix: [], prerempli: null });
          sauver(); peindre(true); tete.mine('content', 2600); if (!S.fini) viser();
        } catch (x) { if (g !== generation) return; err.textContent = x.message; err.hidden = false; ok.disabled = false; ok.textContent = 'Me faire rappeler'; }
      } },
        el('h3', {}, 'On vous rappelle'), el('p', {}, 'Appel gratuit de 30 minutes, sans engagement.'),
        champ('nom', 'Nom', { autocomplete: 'name', maxlength: '120', value: p.nom || '' }),
        champ('entreprise', 'Entreprise', { autocomplete: 'organization', maxlength: '160', value: p.entreprise || '' }, '(facultatif)'),
        champ('telephone', 'Téléphone', { type: 'tel', autocomplete: 'tel', maxlength: '40', value: p.telephone || '' }),
        champ('courriel', 'Courriel', { type: 'email', autocomplete: 'email', maxlength: '200', value: p.courriel || '' }, '(ou téléphone, au choix)'),
        el('label.accord', {}, el('input', { type: 'checkbox', name: 'accord' }), el('div', {}, 'J’accepte que Stony Automation utilise ces renseignements et cette discussion pour me recontacter. ', el('a', { href: '/site/confidentialite.html', target: '_blank', rel: 'noopener' }, 'Politique de confidentialité'))),
        err, el('div.actions', {}, ok, el('button.non', { type: 'button', onclick: () => { S.contact = false; sauver(); peindre(); viser(); } }, 'Plus tard')));
      return f;
    }

    const ajuster = () => { zone.style.height = '40px'; zone.style.height = Math.min(120, zone.scrollHeight) + 'px'; envoi.disabled = attente || S.fini || !zone.value.trim(); };
    zone.addEventListener('input', ajuster);
    // Quand le visiteur écrit, les yeux regardent son texte.
    if (!calme) zone.addEventListener('input', () => { const b = zone.getBoundingClientRect(); tete.regarder(b.left + Math.min(b.width, 20 + zone.value.length * 8), b.top + 20); });
    zone.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); envoyer(zone.value); } });

    let invite = null;
    const fermerInvite = () => { if (invite) { invite.remove(); invite = null; } garder(CLE + '-invite', 1); };
    function ouvrir() { if (ouvert) return; ouvert = true; fermerInvite(); panneau.hidden = false; lanceur.hidden = true; peindre(); viser(); tete.mine(attente ? 'pense' : ''); if (!attente) tete.mine('content', 1300); }
    function fermer() { ouvert = false; panneau.hidden = true; lanceur.hidden = false; lanceur.focus({ preventScroll: true }); tete.relancer(); }
    ombre.addEventListener('keydown', e => { if (e.key === 'Escape' && ouvert) { e.stopPropagation(); fermer(); } });
    document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-ouvrir-chat]'); if (t) { e.preventDefault(); ouvrir(); } });
    // Le lien vers le formulaire ferme le chat, sinon il le cacherait sur téléphone.
    ombre.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a'); if (a && a.getAttribute('href') === FORMULAIRE) { const d = document.getElementById('diagnostic'); if (d) { e.preventDefault(); d.scrollIntoView(); } fermer(); } });

    // Téléphone : le lanceur monte quand le bouton « Réserver » fixe est affiché.
    const fixe = document.querySelector('.sticky-cta');
    if (fixe) { const suivre = () => racine.classList.toggle('haut', fixe.classList.contains('show')); new MutationObserver(suivre).observe(fixe, { attributes: true, attributeFilter: ['class'] }); suivre(); }

    // Invitation discrète : une seule fois par visite, jamais si une discussion existe.
    if (cfg.invitation && !lire(CLE + '-invite') && S.fil.length < 2) setTimeout(() => {
      if (ouvert || invite || lire(CLE + '-invite')) return;
      invite = el('div.invite', {}, el('button.txt', { type: 'button', onclick: ouvrir }, cfg.invitation), el('button.x', { type: 'button', 'aria-label': 'Masquer l’invitation', onclick: fermerInvite }, trait(ICONES.fermer)));
      racine.append(invite); tete.mine('clin', 1500);
    }, 12000);
  }

  fetch(API + 'config').then(r => r.ok ? r.json() : null).then(c => { if (c && c.actif) demarrer(c); }).catch(() => { });
})();
