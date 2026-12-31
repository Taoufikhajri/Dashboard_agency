/* Avatar de Calvoi : un combiné de téléphone dont la forme fait le sourire, à la place de la bulle.
   Ses yeux suivent la souris (ou le doigt), il cligne, et fait une grimace de temps en temps.
   Une grimace = quelques nombres ; l'avatar glisse de l'une à l'autre.
     c = sourire (-1 à 1), o = ouverture, b = bouche de travers, t = langue, j = joues gonflées,
     pg/pd = paupières (0 ouvertes, 1 fermées), bas = paupières du bas et ondes sonores, ig/id = inclinaison des paupières,
     y = taille des yeux, p = pupilles, x = strabisme, r = tête penchée, h = saut, rx/ry = regard imposé (fixe = 1). */
window.calvoiAvatar = (() => {
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, VERT = '#3EC98A', NOIR = '#0B120D', FOND = '#0C1611';
  const REPOS = { c: .7, o: 0, b: 0, t: 0, j: 0, pg: 0, pd: 0, bas: 0, ig: 0, id: 0, y: 1, p: 1, x: 0, r: 0, h: 0, rx: 0, ry: 0, fixe: 0 };
  const MINES = {
    content: { c: 1, o: .45, pg: 0, pd: 0, bas: .3 }, clin: { c: 1, b: -.5, pg: 0, pd: 1, r: 7 }, langue: { c: .8, o: .5, t: 1, pg: .1, pd: .5, r: -8 },
    louche: { c: .1, o: .2, x: 1, pg: 0, pd: 0, y: 1.06, fixe: 1 }, surprise: { c: 0, o: 1, y: 1.14, p: .7, pg: 0, pd: 0, h: 3 }, sceptique: { c: .1, b: 1, pg: .5, pd: 0, ig: 8, r: 5 },
    fache: { c: -.8, pg: .3, pd: .3, ig: 20, id: -20 }, gonfle: { c: .1, j: 1, pg: .05, pd: .05, bas: .22 },
    pense: { c: .15, b: .6, rx: .7, ry: -.9, fixe: 1, r: 4 }, desole: { c: -.6, pg: .2, pd: .2, ig: -14, id: 14 }
  };
  const GRIMACES = ['langue', 'louche', 'clin', 'surprise', 'gonfle', 'sceptique', 'fache'];
  const svg = (tag, attrs, ...enfants) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v); n.append(...enfants); return n; };
  const f = v => v.toFixed(2), avatars = [];
  let numero = 0;

  function oeil(x, y, rx, ry, coul, cil) {
    const id = 'cv-oeil-' + ++numero, forme = { cx: x, cy: y, rx, ry }, R = Math.max(rx, ry);
    const pup = svg('g', {}, svg('circle', { cx: x, cy: y, r: rx * .56, fill: NOIR }), svg('circle', { cx: x + rx * .2, cy: y - rx * .22, r: rx * .17, fill: '#fff' }));
    const haut = svg('rect', { x: x - R * 2, y: y - ry - R * 4, width: R * 4, height: R * 4, fill: coul }), bas = svg('ellipse', { cx: x, cy: y + ry * 2.3, rx: rx * 1.7, ry: ry * 1.3, fill: coul });
    const ferme = svg('path', { d: `M${x - rx} ${y}q${rx} ${ry * .75} ${rx * 2} 0`, fill: 'none', stroke: cil || NOIR, 'stroke-width': rx * .36, 'stroke-linecap': 'round' });
    const ouvert = svg('g', {}, svg('clipPath', { id }, svg('ellipse', forme)), svg('g', { 'clip-path': `url(#${id})` }, svg('ellipse', { ...forme, fill: '#fff' }), pup, bas, haut)), g = svg('g', {}, ouvert, ferme);
    return { g, pose(e, regx, regy, clos, angle, sens) {
      const dx = regx * rx * .42 * (1 - e.x) + sens * rx * .45 * e.x, dy = regy * ry * .42 * (1 - e.x);
      pup.setAttribute('transform', `translate(${f(x + dx)} ${f(y + dy)}) scale(${f(e.p)}) translate(${-x} ${-y})`);
      haut.setAttribute('transform', `rotate(${f(angle)} ${x} ${y}) translate(0 ${f(clos * ry * 1.98 - ry * .15)})`); bas.setAttribute('transform', `translate(0 ${f(-e.bas * ry * 1.6)})`);
      g.setAttribute('transform', `translate(${x} ${y}) scale(${f(e.y)}) translate(${-x} ${-y})`);
      ouvert.setAttribute('opacity', clos > .8 ? 0 : 1); ferme.setAttribute('opacity', clos > .8 ? 1 : 0);
    } };
  }
  function creer() {
    const g = oeil(34.5, 37, 10.5, 12.5, FOND, VERT), d = oeil(65.5, 37, 10.5, 12.5, FOND, VERT);
    const arc = svg('path', { fill: 'none', stroke: VERT, 'stroke-width': 9 }), reflet = svg('path', { fill: 'none', stroke: '#A6F0CE', 'stroke-width': 1.7, 'stroke-linecap': 'round', pathLength: 100, 'stroke-dasharray': '26 200', 'stroke-dashoffset': -37 });
    const bout = () => svg('path', { d: 'M-8 -9.500Q-8 -11.500 -6 -11.500H6Q8 -11.500 8 -9.500V-1Q8 5 1 5H-1Q-8 5 -8 -1Z', fill: VERT }), b1 = bout(), b2 = bout();
    const langue = svg('path', { fill: '#FF9A9A' }), sons = [0, 1].map(i => svg('path', { fill: 'none', stroke: '#8BE8BE', 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
    const corps = svg('g', {}, g.g, d.g, langue, arc, b1, b2, reflet, ...sons), dessin = svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true', class: 'avatar' }, svg('circle', { cx: 50, cy: 50, r: 49, fill: VERT }), svg('circle', { cx: 50, cy: 50, r: 46.4, fill: FOND }), corps);
    const dessiner = (e, rx, ry) => {
      if (e.fixe) { rx = e.rx; ry = e.ry; }
      const l = 23 - e.o * 7 - e.j * 7, y = 64 + e.o * 1.5 - e.c * 1.5, px = rx * 1.8, py = ry * 1.4, x1 = 50 - l + px, x2 = 50 + l + px, y1 = y + e.b * 5 + py, y2 = y - e.b * 5 + py, cy = y + e.c * 24 + e.o * 16 + py, m = 50 + px;
      const chemin = k => `M${f(x1)} ${f(y1 + k)}Q${f(m)} ${f(cy + k)} ${f(x2)} ${f(y2 + k)}`;
      arc.setAttribute('d', chemin(0)); reflet.setAttribute('d', chemin(1.6));
      const ang = (a, b) => Math.atan2(b, a) * 180 / Math.PI * .8;
      b1.setAttribute('transform', `translate(${f(x1)} ${f(y1)}) rotate(${f(ang(m - x1, cy - y1) - 24 * e.c)}) scale(${f(1 + e.j * .12)})`); b2.setAttribute('transform', `translate(${f(x2)} ${f(y2)}) rotate(${f(-ang(x2 - m, cy - y2) + 24 * e.c)}) scale(${f(1 + e.j * .12)})`);
      const ty = (y1 + y2) / 4 + cy / 2, h = e.t * 13;
      langue.setAttribute('d', h < 1 ? '' : `M${f(m - 6)} ${f(ty)}v${f(h * .6)}a6 ${f(h * .55)} 0 0 0 12 0v${f(-h * .6)}Z`);
      sons.forEach((s, i) => { const k = 4 + i * 4.5, X = x2 + 8; s.setAttribute('d', `M${f(X + i * 3)} ${f(y2 - 12 - k)}q${f(k * .9)} ${f(k * .7)} ${f(k * .7)} ${f(k * 2)}`); s.setAttribute('opacity', f(Math.max(0, e.bas * 3.3 - i * .1))); });
      g.pose(e, rx, ry, e.pg, e.ig, 1); d.pose(e, rx, ry, e.pd, e.id, -1);
      for (const o of [g, d]) o.g.setAttribute('transform', `translate(${f(rx * 1.6)} ${f(ry * 1.4)}) ` + o.g.getAttribute('transform'));
      corps.setAttribute('transform', `translate(0 ${f(-e.h)}) rotate(${f(e.r)} 50 50)`);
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
    const a = visible(); if (a && !calme) a.dessin.animate([{ transform: 'none' }, { transform: 'translateY(-5px)' }, { transform: 'none' }], { duration: 480, easing: 'ease-in-out' });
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
