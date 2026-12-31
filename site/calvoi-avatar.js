/* Avatar de Calvoi : une réceptionniste avec un casque d'appel, à la place de la bulle.
   Ses yeux suivent la souris (ou le doigt), il cligne, et fait une grimace de temps en temps.
   Une grimace = quelques nombres ; l'avatar glisse de l'une à l'autre.
     l = largeur de bouche, c = sourire, o = ouverture, b = bouche de travers, t = langue, j = joues gonflées,
     pg/pd = paupières (0 ouvertes, 1 fermées), sg/sd = hauteur des sourcils, ig/id = leur inclinaison,
     y = taille des yeux, p = taille des pupilles, x = strabisme, r = tête penchée, rx/ry = regard imposé (fixe = 1). */
window.calvoiAvatar = (() => {
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const REPOS = { l: 6.4, c: 3.6, o: 0, b: 0, t: 0, j: 0, pg: 0, pd: 0, sg: 0, sd: 0, ig: 0, id: 0, y: 1, p: 1, x: 0, r: 0, rx: 0, ry: 0, fixe: 0 };
  const MINES = {
    content: { l: 7.6, c: 4, o: 3.6, sg: -.8, sd: -.8, pg: .12, pd: .12 },
    clin: { l: 7, c: 4.4, b: -.9, pd: 1, sg: -1.2, sd: .8, r: 5 },
    langue: { l: 6.6, c: 3, o: 3, t: 1, pg: .15, pd: 1, sg: -1.4, r: -5 },
    louche: { l: 4.6, c: -.6, o: 1.2, x: 1, sg: -1.8, sd: -1.8, y: 1.06, fixe: 1 },
    surprise: { l: 3.2, c: -1.6, o: 5, y: 1.12, p: .85, sg: -2.6, sd: -2.6 },
    sceptique: { l: 5.6, c: -.4, b: 1.4, pg: .35, sg: .9, sd: -2.6, ig: 6, id: -5, r: 4 },
    fache: { l: 5, c: -2.4, sg: 1.6, sd: 1.6, ig: 13, id: -13, pg: .22, pd: .22 },
    gonfle: { l: 2.4, c: -.4, o: .8, j: 1, pg: .1, pd: .1, sg: -1.6, sd: -1.6 },
    pense: { l: 4.6, c: .4, b: 1, sg: -1.8, sd: -.4, rx: .7, ry: -.9, fixe: 1, r: 3 },
    desole: { l: 5, c: -2, ig: -10, id: 10, sg: -1, sd: -1 }
  };
  const GRIMACES = ['langue', 'louche', 'clin', 'surprise', 'gonfle', 'sceptique', 'fache'];
  const svg = (tag, attrs, ...enfants) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v); n.append(...enfants); return n; };
  const f = v => v.toFixed(2), avatars = [];
  let numero = 0;

  function creer() {
    const n = ++numero, PEAU = '#EDBE9B', OMBRE = '#D99F7A', CHEVEUX = '#2B1D18', REFLET = '#46302A', id = k => `cv-${k}-${n}`;
    const trait = (d, stroke, w, plus) => svg('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...plus });
    const plein = (d, fill, plus) => svg('path', { d, fill, ...plus });
    const yeux = [[39.4, 43], [56.6, 43]].map(([x, y], i) => {
      const amande = `M${x - 5.4} ${y + .5}Q${x - 2.6} ${y - 4.6} ${x + .3} ${y - 4.5}Q${x + 3.600} ${y - 4.3} ${x + 5.4} ${y + .3}Q${x + 2.8} ${y + 3.9} ${x} ${y + 3.900}Q${x - 3.200} ${y + 3.800} ${x - 5.4} ${y + .5}Z`, cle = id('oeil' + i);
      const iris = svg('g', {}, svg('circle', { cx: x, cy: y - .2, r: 3.3, fill: '#2C7A57' }), svg('circle', { cx: x, cy: y - .2, r: 1.7, fill: '#0E1712' }), svg('circle', { cx: x + 1.1, cy: y - 1.4, r: .85, fill: '#fff' }));
      const paupiere = svg('g', {}, plein(`M${x - 8} ${y - 18}h16V${y - 4.6}q-8 -1.500 -16 0Z`, '#E3AE8A'), trait(`M${x - 6} ${y - 4.2}q6 -1.400 12 0`, CHEVEUX, 1.3));
      const cil = trait(`M${x - 5.700} ${y + .4}Q${x - 2.7} ${y - 4.900} ${x + .3} ${y - 4.8}Q${x + 3.800} ${y - 4.600} ${x + 5.700} ${y + .2}`, CHEVEUX, 1.5);
      const ferme = trait(`M${x - 5.4} ${y + .8}q5.400 3.800 10.800 0`, CHEVEUX, 1.7, { opacity: 0 });
      const ouvert = svg('g', {}, svg('clipPath', { id: cle }, plein(amande, '#000')), svg('g', { 'clip-path': `url(#${cle})` }, plein(amande, '#fff'), iris, paupiere), cil);
      const sourcil = trait(i ? `M${x - 4.800} ${y - 8.300}q5 -2.800 10 .600` : `M${x - 5.200} ${y - 7.700}q5 -3.400 10 -.600`, CHEVEUX, 1.7);
      return { x, y, iris, paupiere, ouvert, ferme, sourcil };
    });
    const bouche = plein('', '#7A2430', { stroke: '#B4524F', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }), dents = plein('', '#fff'), langue = plein('', '#E98585');
    const joues = [37.500, 58.500].map(cx => svg('ellipse', { cx, cy: 52, rx: 4, ry: 3, fill: '#E58F75', opacity: .22 }));
    const traits = svg('g', {}, ...joues, trait('M48.400 46.500q1.500 3.800 -.900 4.300', OMBRE, 1.3), ...yeux.flatMap(o => [o.ouvert, o.ferme, o.sourcil]), bouche, dents, langue);
    const visage = svg('path', { fill: PEAU });
    const tete = svg('g', {},
      svg('ellipse', { cx: 30.6, cy: 46, rx: 3, ry: 4.4, fill: OMBRE }), svg('ellipse', { cx: 65.4, cy: 46, rx: 3, ry: 4.4, fill: OMBRE }), visage, traits,
      // Frange avec une raie sur le côté
      plein('M30 44C28 26 37 17.500 49 17.500c12 0 18.800 9 17 26.500-1-6-2.600-10-5.600-13-3.600-.800-6.800-2.400-8.800-5-4.600 4.200-11.200 5.800-16.600 6-2.800 3-4.200 7-5 12Z', CHEVEUX), trait('M38 25.500q5 -4.500 11.500 -4.500', REFLET, 1.4),
      // Casque : arceau fin, écouteur et micro
      trait('M30 43C27.500 24 36 14.800 48 14.800S68.500 24 66 43', '#F7F7F5', 2.6), svg('rect', { x: 26, y: 39.5, width: 6.4, height: 13, rx: 3.2, fill: '#F7F7F5' }), svg('rect', { x: 63.6, y: 39.5, width: 6.4, height: 13, rx: 3.2, fill: '#F7F7F5' }),
      svg('rect', { x: 27.6, y: 42.5, width: 3.2, height: 7, rx: 1.6, fill: '#3EC98A' }), svg('rect', { x: 65.2, y: 42.5, width: 3.2, height: 7, rx: 1.6, fill: '#3EC98A' }),
      trait('M29 52c.500 6.500 4 9.500 8.500 10', '#F7F7F5', 1.6), svg('rect', { x: 36.5, y: 60.4, width: 6, height: 3.4, rx: 1.7, fill: '#1A2A21' }));
    const dessin = svg('svg', { viewBox: '0 0 96 96', 'aria-hidden': 'true', class: 'avatar' },
      svg('clipPath', { id: id('rond') }, svg('circle', { cx: 48, cy: 48, r: 44 })),
      svg('circle', { cx: 48, cy: 48, r: 47, fill: '#fff' }), svg('circle', { cx: 48, cy: 48, r: 44.5, fill: '#3EC98A' }),
      svg('g', { 'clip-path': `url(#${id('rond')})` },
        svg('g', { transform: 'translate(48 52) scale(1.17) translate(-48 -49)' },
        plein('M28.200 40C26 21 37 13.500 48 13.500S70.500 21 67.800 40c0 7 1.700 11 1.700 16 0 6.500-4.500 9-10 8.500h-23C31 65 26.500 62.500 26.500 56c0-5 1.700-9 1.700-16Z', CHEVEUX), // cheveux derrière
        plein('M10 100c1-18 13-25.500 29-29.500h18C73 74.500 85 82 86 100Z', '#14231B'), plein('M39 69h18l-9 21Z', '#fff'), plein('M41.500 58h13v11.500L48 77l-6.500-7.500Z', OMBRE), // veston, chemise, cou
        plein('M41.500 67.500 48 77l-4.500 5.500-6-13Z M54.500 67.500 48 77l4.500 5.500 6-13Z', '#fff', { stroke: '#D5DDD8', 'stroke-width': .6 }), plein('M37 70 48 92v8l-16-28.200Z M59 70 48 92v8l16-28.200Z', '#24402F'), tete)));
    const dessiner = (e, rx, ry) => {
      if (e.fixe) { rx = e.rx; ry = e.ry; }
      yeux.forEach((o, i) => {
        const dx = rx * 2.5 * (1 - e.x) + (i ? -2.4 : 2.4) * e.x, dy = ry * 1.7 * (1 - e.x), clos = i ? e.pd : e.pg;
        o.iris.setAttribute('transform', `translate(${f(o.x + dx)} ${f(o.y + dy)}) scale(${f(e.p)}) translate(${-o.x} ${-o.y})`);
        o.paupiere.setAttribute('transform', `translate(0 ${f(clos * 9)})`);
        o.ouvert.setAttribute('transform', `translate(${o.x} ${o.y}) scale(1 ${f(e.y)}) translate(${-o.x} ${-o.y})`);
        o.ouvert.setAttribute('opacity', clos > .8 ? 0 : 1); o.ferme.setAttribute('opacity', clos > .8 ? 1 : 0);
        o.sourcil.setAttribute('transform', `translate(0 ${f(i ? e.sd : e.sg)}) rotate(${f(i ? e.id : e.ig)} ${o.x} ${o.y - 8})`);
      });
      joues.forEach(j => j.setAttribute('opacity', f(.22 + e.j * .25)));
      const g = f(e.j * 3.2); // joues gonflées : le contour du visage s'élargit
      visage.setAttribute('d', `M31.500 38C31.500 28 38 23 48 23s16.500 5 16.500 15c0 4 ${g} 8 ${f(e.j * 1.6 - .5)} 13C62.500 59.500 54.500 65.500 48 65.500S33.500 59.500 ${f(32 - e.j * 1.6)} 51c${f(-.5 - e.j)}-5 ${f(-.5 + e.j * .4)}-9 ${f(-.5 + e.j * 1.6)}-13Z`);
      const y = 56 - e.o * .25, a = `${f(48 - e.l)} ${f(y + e.b)}`, d = `${f(48 + e.l)} ${f(y - e.b)}`;
      bouche.setAttribute('d', `M${a}Q48 ${f(y + e.c)} ${d}Q48 ${f(y + e.c + e.o * 2)} ${a}Z`);
      const l = e.l * .74, h = Math.min(1.9, e.o * .5), m = y + e.c * .28;
      dents.setAttribute('d', e.o < 1.6 || e.c < 1 ? '' : `M${f(48 - l)} ${f(m)}Q48 ${f(y + e.c * 1.04)} ${f(48 + l)} ${f(m)}L${f(48 + l * .8)} ${f(m + h)}Q48 ${f(y + e.c * 1.04 + h)} ${f(48 - l * .8)} ${f(m + h)}Z`);
      const k = e.t * 4.6, ty = y + e.c * .5 + e.o * .75;
      langue.setAttribute('d', k < .4 ? '' : `M45 ${f(ty)}v${f(k * .4)}a3 ${f(k * .6)} 0 0 0 6 0v${f(-k * .4)}Z`);
      traits.setAttribute('transform', `translate(${f(rx * 1.3)} ${f(ry * 1)})`); tete.setAttribute('transform', `rotate(${f(e.r)} 48 62) translate(${f(rx * .6)} ${f(ry * .5)})`);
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
