/* Avatar de Calvoi : une petite tête verte avec un casque d'appel, à la place de la bulle.
   Ses yeux suivent la souris (ou le doigt), il cligne, et fait une grimace de temps en temps.
   Une grimace = quelques nombres ; l'avatar glisse de l'une à l'autre.
     l = largeur de bouche, c = sourire, o = ouverture, b = bouche de travers, t = langue, j = joues gonflées,
     pg/pd = paupières (0 ouvertes, 1 fermées), sg/sd = hauteur des sourcils, ig/id = leur inclinaison,
     y = taille des yeux, p = taille des pupilles, x = strabisme, r = tête penchée, rx/ry = regard imposé (fixe = 1). */
window.calvoiAvatar = (() => {
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, NOIR = '#0B120D';
  const REPOS = { l: 9, c: 6, o: 0, b: 0, t: 0, j: 0, pg: 0, pd: 0, sg: 0, sd: 0, ig: 0, id: 0, y: 1, p: 1, x: 0, r: 0, rx: 0, ry: 0, fixe: 0 };
  const MINES = {
    content: { l: 12, c: 7, o: 8, sg: -2, sd: -2, pg: .1, pd: .1 },
    clin: { l: 10, c: 7, b: -2, pd: 1, sg: -3, sd: 2, r: 9 },
    langue: { l: 11, c: 5, o: 6, t: 1, pg: .3, sd: -3, r: -9 },
    louche: { l: 7, c: -1, o: 4, x: 1, p: .85, sg: -3, sd: -3, y: 1.1, fixe: 1 },
    surprise: { l: 5, c: -4, o: 14, y: 1.18, p: .65, sg: -5, sd: -5 },
    sceptique: { l: 9, c: -1, b: 3, pg: .45, sg: 2, sd: -5, ig: 10, id: -8, r: 6 },
    fache: { l: 9, c: -6, sg: 4, sd: 4, ig: 20, id: -20, pg: .25, pd: .25 },
    gonfle: { l: 3, c: -1, o: 2, j: 1, pg: .3, pd: .3, sg: -3, sd: -3, ig: -16, id: 16 },
    pense: { l: 6, c: 0, b: 2, sg: -4, sd: -1, rx: .7, ry: -1, fixe: 1, r: 5 },
    desole: { l: 8, c: -5, ig: -16, id: 16, sg: -2, sd: -2 }
  };
  const GRIMACES = ['langue', 'louche', 'clin', 'surprise', 'gonfle', 'sceptique', 'fache'];
  const svg = (tag, attrs, ...enfants) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v); n.append(...enfants); return n; };
  const f = v => v.toFixed(2), avatars = [];
  let numero = 0;

  function creer() {
    const n = ++numero, trace = { stroke: NOIR, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
    const yeux = [[29, 40], [51, 40]].map(([x, y], i) => {
      const id = `cv-oeil-${n}-${i}`, forme = { cx: x, cy: y, rx: 8.6, ry: 9.4 };
      const pupille = svg('g', {}, svg('circle', { cx: x, cy: y, r: 4.7, fill: NOIR }), svg('circle', { cx: x + 1.7, cy: y - 1.8, r: 1.5, fill: '#fff' }));
      const fond = svg('rect', { x: x - 12, y: y - 13, width: 24, height: 26, fill: '#fff' });
      const paupiere = svg('path', { d: `M${x - 12} ${y - 40}h24V${y - 12}q-12 4 -24 0Z`, fill: '#2FB377', stroke: NOIR, 'stroke-width': 1.8 });
      const oeil = svg('g', {}, svg('clipPath', { id }, svg('ellipse', forme)), svg('g', { 'clip-path': `url(#${id})` }, fond, pupille, paupiere), svg('ellipse', { ...forme, fill: 'none', stroke: NOIR, 'stroke-width': 1.8 }));
      const sourcil = svg('path', { ...trace, d: `M${x - 6} ${y - 13.5}q6 -3 12 0`, fill: 'none', 'stroke-width': 3 });
      return { x, y, oeil, pupille, paupiere, sourcil };
    });
    const bouche = svg('path', { ...trace, fill: '#3A1420', 'stroke-width': 2.4 }), langue = svg('path', { ...trace, fill: '#FF8A8A', 'stroke-width': 1.5 });
    const joues = [18, 62].map(cx => svg('circle', { cx, cy: 54, r: 0, fill: '#62DDA3', stroke: NOIR, 'stroke-width': 1.4 }));
    const visage = svg('g', {}, ...joues, ...yeux.flatMap(o => [o.oeil, o.sourcil]), bouche, langue);
    // Casque clair, cerné de noir : visible sur les sections noires comme sur les blanches.
    const arceau = 'M9 42C9 20 22 8 40 8s31 12 31 34', micro = 'M70 52c0 13-8 19-19 20';
    const tete = svg('g', {},
      svg('path', { d: arceau, fill: 'none', stroke: NOIR, 'stroke-width': 8, 'stroke-linecap': 'round' }), svg('path', { d: arceau, fill: 'none', stroke: '#F7F7F5', 'stroke-width': 4.6, 'stroke-linecap': 'round' }),
      svg('circle', { cx: 40, cy: 43, r: 30, fill: '#3EC98A', stroke: NOIR, 'stroke-width': 2 }), visage,
      ...[3, 66].map(x => svg('rect', { ...trace, x, y: 34, width: 11, height: 21, rx: 5, fill: '#F7F7F5' })),
      svg('path', { d: micro, fill: 'none', stroke: NOIR, 'stroke-width': 5.4, 'stroke-linecap': 'round' }), svg('path', { d: micro, fill: 'none', stroke: '#F7F7F5', 'stroke-width': 2.4, 'stroke-linecap': 'round' }),
      svg('rect', { ...trace, x: 43, y: 68, width: 12, height: 8, rx: 4, fill: '#F7F7F5' }));
    const dessin = svg('svg', { viewBox: '-1 0 82 80', 'aria-hidden': 'true', class: 'avatar' }, tete);
    const dessiner = (e, rx, ry) => {
      if (e.fixe) { rx = e.rx; ry = e.ry; }
      yeux.forEach((o, i) => {
        const dx = rx * 3.9 * (1 - e.x) + (i ? -4 : 4) * e.x, dy = ry * 4.4 * (1 - e.x), ferme = i ? e.pd : e.pg;
        o.pupille.setAttribute('transform', `translate(${f(o.x + dx)} ${f(o.y + dy)}) scale(${f(e.p)}) translate(${-o.x} ${-o.y})`);
        o.paupiere.setAttribute('transform', `translate(0 ${f(ferme * 23 - 3)})`); o.pupille.setAttribute('opacity', ferme > .95 ? 0 : 1);
        o.oeil.setAttribute('transform', `translate(${o.x} ${o.y}) scale(${f(e.y)}) translate(${-o.x} ${-o.y})`);
        o.sourcil.setAttribute('transform', `translate(0 ${f(i ? e.sd : e.sg)}) rotate(${f(i ? e.id : e.ig)} ${o.x} ${o.y - 14})`);
      });
      joues.forEach(j => { j.setAttribute('r', f(e.j * 9)); j.setAttribute('opacity', e.j < .08 ? 0 : 1); });
      const y = 57 - e.o * .3, g = `${f(40 - e.l)} ${f(y + e.b)}`, d = `${f(40 + e.l)} ${f(y - e.b)}`;
      bouche.setAttribute('d', `M${g}Q40 ${f(y + e.c)} ${d}Q40 ${f(y + e.c + e.o * 2)} ${g}Z`);
      const h = e.t * 9, ty = y + e.c * .5 + e.o * .5;
      langue.setAttribute('d', h < .4 ? '' : `M35.500 ${f(ty)}v${f(h * .55)}a4.500 ${f(h * .45)} 0 0 0 9 0v${f(-h * .55)}Z`);
      visage.setAttribute('transform', `translate(${f(rx * 2.2)} ${f(ry * 2)})`); tete.setAttribute('transform', `rotate(${f(e.r)} 40 43)`);
    };
    dessiner(REPOS, 0, 0); avatars.push({ dessin, dessiner }); return dessin;
  }

  // Un seul moteur pour tous les avatars ; il s'arrête dès que plus rien ne bouge.
  const e = { ...REPOS };
  let but = REPOS, fond = REPOS, souris = null, rx = 0, ry = 0, image = 0, avant = 0, clinT = 0, minuterie = 0, derniere = '', vivant = true;
  const visible = () => avatars.find(a => a.dessin.getClientRects().length);
  const relancer = () => { if (!image) image = requestAnimationFrame(peindre); };
  function peindre(t) {
    image = 0; const a = visible(); if (!a) return;
    const k = calme ? 1 : 1 - Math.exp(-Math.max(1, Math.min(50, t - avant)) / 70); avant = t; let bouge = false, bx = 0, by = 0;
    if (souris) { const b = a.dessin.getBoundingClientRect(), dx = souris.x - b.left - b.width / 2, dy = souris.y - b.top - b.height / 2, d = Math.hypot(dx, dy) || 1, m = Math.min(1, d / 90); bx = dx / d * m; by = dy / d * m; }
    const vers = (v, c) => { const n = v + (c - v) * k; if (Math.abs(c - n) < .004) return c; bouge = true; return n; };
    rx = vers(rx, bx); ry = vers(ry, by);
    for (const c in REPOS) e[c] = c === 'fixe' ? but.fixe || 0 : vers(e[c], but[c] === undefined ? REPOS[c] : but[c]);
    if (e.fixe) { rx = e.rx; ry = e.ry; } // en sortant d'un regard imposé, on repart de là
    let vu = e; if (clinT) { const p = (t - clinT) / 190; if (p >= 1) clinT = 0; else { const s = Math.sin(Math.max(0, p) * Math.PI); vu = { ...e, pg: Math.max(e.pg, s), pd: Math.max(e.pd, s) }; } bouge = true; }
    a.dessiner(vu, rx, ry); if (bouge) relancer();
  }
  // mine('clin', 900) : passagère ; mine('pense') : jusqu'à la suivante ; mine() : repos.
  const mine = (nom, duree) => {
    clearTimeout(minuterie); but = MINES[nom] || REPOS; if (!duree) fond = but;
    else minuterie = setTimeout(() => { but = fond; relancer(); }, duree);
    relancer();
  };
  const grimace = () => {
    const l = GRIMACES.filter(g => g !== derniere); derniere = l[Math.floor(Math.random() * l.length)]; mine(derniere, 1700);
    const a = visible(); if (a && !calme) a.dessin.animate([{ transform: 'none' }, { transform: 'translateY(-9px) rotate(-5deg)' }, { transform: 'none' }, { transform: 'translateY(-4px) rotate(4deg)' }, { transform: 'none' }], { duration: 620, easing: 'ease-out' });
  };
  const regarder = (x, y) => { if (calme) return; souris = { x, y }; relancer(); };
  if (!calme) {
    const suivre = ev => regarder(ev.clientX, ev.clientY);
    addEventListener('pointermove', suivre, { passive: true }); addEventListener('pointerdown', suivre, { passive: true });
    const cligner = () => setTimeout(() => { if (!document.hidden) { clinT = performance.now(); relancer(); } cligner(); }, 2600 + Math.random() * 3200);
    const amuser = d => setTimeout(() => { if (!document.hidden && vivant && but === REPOS) grimace(); amuser(6000 + Math.random() * 4000); }, d);
    cligner(); amuser(3000);
  }

  const bulle = document.querySelector('.bulle');
  bulle.replaceChildren(creer()); bulle.addEventListener('pointerenter', () => mine('content', 1100));
  return { creer, mine, grimace, regarder, relancer, vivant: v => { vivant = v; } };
})();
