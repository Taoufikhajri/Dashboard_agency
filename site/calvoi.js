/* Site Calvoi : menu, carrousel, tarifs, bouton à glisser et demande de démo. */
(() => {
  // Numéro de la démo vocale : réglé dans le tableau de bord → Croissance → Calvoi.
  // Vide ou introuvable : glisser ouvre la demande de démo au lieu d'appeler.
  let TEL = '';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const doux = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  const haut = $('.haut'), burger = $('.burger');
  const menu = v => { haut.classList.toggle('ouvert', v); burger.setAttribute('aria-expanded', v); };
  burger.addEventListener('click', () => menu(!haut.classList.contains('ouvert')));
  haut.addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && haut.classList.contains('ouvert')) { menu(false); burger.focus(); } });

  // Carrousel des services
  const rail = $('.rail'), cartes = $$('li', rail), points = $$('.points i'); let n = 0;
  const marque = i => { n = i; cartes.forEach((c, k) => c.classList.toggle('ici', k === i)); points.forEach((p, k) => p.classList.toggle('ici', k === i)); };
  const va = i => { marque((i + cartes.length) % cartes.length); rail.scrollTo({ left: cartes[n].offsetLeft - rail.offsetLeft - 7, behavior: doux }); };
  $$('.fleches button').forEach((b, i) => b.addEventListener('click', () => va(n + (i ? 1 : -1))));
  cartes.forEach((c, i) => c.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') marque(i); }));
  let t; rail.addEventListener('touchend', () => { clearTimeout(t); t = setTimeout(() => {
    const fin = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
    marque(fin ? cartes.length - 1 : cartes.reduce((m, c, i) => Math.abs(c.offsetLeft - rail.offsetLeft - rail.scrollLeft) < Math.abs(cartes[m].offsetLeft - rail.offsetLeft - rail.scrollLeft) ? i : m, 0));
  }, 350); }, { passive: true });

  // Tarifs : mensuel ou annuel (20 % de moins)
  const sw = $('.bascule button');
  sw.addEventListener('click', () => {
    const an = sw.getAttribute('aria-checked') !== 'true'; sw.setAttribute('aria-checked', an);
    $$('.bascule > span').forEach((s, i) => s.classList.toggle('ici', an === !!i));
    $$('[data-prix]').forEach(p => { p.textContent = Math.round(p.dataset.prix * (an ? .8 : 1)); });
  });

  // Fenêtre de demande
  const dlg = $('dialog'), form = $('form', dlg), msg = $('.msg', form), envoi = $('button[type=submit]', form), T = JSON.parse(form.dataset.msg), libelle = envoi.textContent;
  let sujet = '';
  const ouvre = s => { sujet = s || ''; msg.textContent = ''; dlg.showModal(); };
  document.addEventListener('click', e => { const b = e.target.closest('[data-demande]'); if (b) { e.preventDefault(); ouvre(b.dataset.demande); } });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  $('.fermer', dlg).addEventListener('click', () => dlg.close());

  // Réglages du tableau de bord : numéro à appeler et chatbot
  const en = document.documentElement.lang.startsWith('en'), api = a => `/api/chat?action=${a}&site=calvoi${en ? '&langue=en' : ''}`;
  const numero = $('.numero'), aide = $('.numero .aide');
  const affiche = tel => {
    TEL = tel || ''; numero.hidden = !TEL;
    $('b', numero).textContent = TEL.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '+1 ($1) $2-$3');
    if (!TEL) { const s = $('.glisse span'); s.textContent = s.dataset.sans; }
  };
  fetch(api('config')).then(r => r.ok ? r.json() : null).then(c => {
    affiche(c && c.telephone); if (c && c.actif && window.calvoiChat) window.calvoiChat(c, api);
  }).catch(() => affiche(''));

  // Bouton à glisser (ou Entrée au clavier)
  const zone = $('.glisse'), rond = $('button', zone); let x0 = null, dx = 0;
  const max = () => zone.clientWidth - rond.offsetWidth - 6, pose = v => { dx = v; rond.style.transform = v ? `translateX(${v}px)` : ''; };
  const appelle = () => { if (!TEL) return ouvre('démo vocale'); location.href = 'tel:' + TEL; aide.hidden = !matchMedia('(pointer: fine)').matches; };
  rond.addEventListener('pointerdown', e => { x0 = e.clientX; rond.setPointerCapture(e.pointerId); });
  rond.addEventListener('pointermove', e => { if (x0 !== null) pose(Math.max(0, Math.min(max(), e.clientX - x0))); });
  rond.addEventListener('pointerup', () => { const ok = dx > max() * .85; x0 = null; pose(0); if (ok) appelle(); });
  rond.addEventListener('pointercancel', () => { x0 = null; pose(0); });
  rond.addEventListener('click', e => { if (e.detail === 0) appelle(); });

  // Envoi : même chemin que le formulaire de Stony Automation (tunnel, puis table « leads » en repli)
  const show = (m, ok) => { msg.className = 'plein msg' + (ok ? ' ok' : ''); msg.textContent = m; };
  const faute = (c, m) => { c.setAttribute('aria-invalid', 'true'); c.focus(); show(m); };
  form.addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); msg.textContent = ''; });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const f = form.elements, v = k => f[k].value.trim();
    if (f.site_web.value) return show(T.ok, true); // robot
    if (!v('nom')) return faute(f.nom, T.champs);
    if (!v('entreprise')) return faute(f.entreprise, T.champs);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('courriel'))) return faute(f.courriel, T.courriel);
    if (!f.consentement.checked) return faute(f.consentement, T.consent);
    const data = { nom: v('nom'), entreprise: v('entreprise'), courriel: v('courriel'), telephone: v('telephone') || null, secteur: null, employes: null, besoin: `${T.prefixe}${sujet ? ' (' + sujet + ')' : ''}. ${v('besoin')}`, consentement: true, source: 'Site web' };
    envoi.disabled = true; envoi.textContent = T.envoi;
    let ok = false, refus = false;
    try {
      const r = await fetch('/api/funnel?action=optin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, slug: 'diagnostic-gratuit', origine: 'site', site_web: '' }) });
      ok = r.ok; refus = r.status === 400;
    } catch (err) { console.warn(err); }
    if (!ok && !refus) {
      const c = window.AGENCE_CONFIG || {};
      try {
        if (window.supabase && c.supabaseUrl && c.supabaseAnonKey) {
          const { error } = await window.supabase.createClient(c.supabaseUrl, c.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } }).from('leads').insert(data);
          ok = !error;
        }
      } catch (err) { console.warn(err); }
    }
    envoi.disabled = false; envoi.textContent = libelle;
    if (ok) { form.reset(); show(T.ok, true); } else show(refus ? T.courriel : T.err);
  });
})();
