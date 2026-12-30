/* Page Calvoi (français et anglais) : menu, lecture de l'appel, formulaire de démo. */
(() => {
  document.getElementById('yr').textContent = new Date().getFullYear();
  // Hors de stonyautomation.ca (aperçus Vercel), l'accueil du site est sous /site/
  if (location.hostname !== 'stonyautomation.ca') document.querySelectorAll('a[href^="/#"]').forEach(a => a.setAttribute('href', '/site/' + a.getAttribute('href').slice(1)));

  // Menu mobile et liste « Nos applications » (française seulement)
  const menu = document.getElementById('menu'), burger = menu.querySelector('.burger'), app = menu.querySelector('.app'), b = app && app.querySelector('.app-btn');
  const mobile = v => { menu.classList.toggle('ouvert', v); burger.setAttribute('aria-expanded', v); };
  const liste = v => b && b.setAttribute('aria-expanded', v);
  burger.addEventListener('click', () => mobile(!menu.classList.contains('ouvert')));
  if (b) { // comme sur les autres pages : ouverture au survol sur ordinateur, au clic partout
    const large = matchMedia('(hover: hover) and (min-width: 1041px)');
    let survol = 0;
    app.addEventListener('pointerenter', e => { if (large.matches && e.pointerType === 'mouse' && b.getAttribute('aria-expanded') !== 'true') { liste(true); survol = 1; } });
    app.addEventListener('pointerleave', e => { if (large.matches && e.pointerType === 'mouse') { liste(false); survol = 0; } });
    b.addEventListener('click', () => { if (survol) { survol = 0; return; } liste(b.getAttribute('aria-expanded') !== 'true'); });
    app.addEventListener('focusout', e => { if (e.relatedTarget && !app.contains(e.relatedTarget)) liste(false); });
  }
  menu.addEventListener('click', e => { if (e.target.closest('a')) { liste(false); mobile(false); } });
  document.addEventListener('click', e => { if (!menu.contains(e.target)) { liste(false); mobile(false); } });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (b && b.getAttribute('aria-expanded') === 'true') { liste(false); b.focus(); }
    else if (menu.classList.contains('ouvert')) { mobile(false); burger.focus(); }
  });

  // La seule animation de la page : les répliques de l'appel arrivent une à une (moins de 5 s).
  const appel = document.getElementById('appel');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    appel.classList.add('attend');
    new IntersectionObserver((es, o) => { if (es.some(x => x.isIntersecting)) { o.disconnect(); appel.classList.add('joue'); } }, { threshold: .05 }).observe(appel);
  }

  // Formulaire : même chemin que celui de l'accueil (tunnel, puis table « leads » en repli).
  const form = document.getElementById('cv-form'), msg = form.querySelector('.cv-msg'), btn = form.querySelector('button'), T = JSON.parse(form.dataset.msg), libelle = btn.textContent;
  const show = (t, ok) => { msg.className = 'plein cv-msg ' + (ok ? 'ok' : 'err'); msg.textContent = t; };
  const faute = (champ, t) => { champ.setAttribute('aria-invalid', 'true'); champ.focus(); show(t); };
  let sentAt = 0;
  form.addEventListener('input', e => e.target.removeAttribute('aria-invalid'));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const f = form.elements, v = n => f[n].value.trim();
    if (f.site_web.value) return show(T.ok, true); // robot
    if (!v('nom')) return faute(f.nom, T.champs);
    if (!v('entreprise')) return faute(f.entreprise, T.champs);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('courriel'))) return faute(f.courriel, T.courriel);
    if (!f.consentement.checked) return faute(f.consentement, T.consent);
    if (sentAt && Date.now() - sentAt < 15000) return show(T.double, true);
    const data = { nom: v('nom'), entreprise: v('entreprise'), courriel: v('courriel'), telephone: v('telephone') || null, secteur: null, employes: null, besoin: T.prefixe + v('besoin'), consentement: true, source: 'Site web' };
    btn.disabled = true; btn.textContent = T.envoi;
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
    btn.disabled = false; btn.textContent = libelle;
    if (ok) { sentAt = Date.now(); form.reset(); show(T.ok, true); } else show(refus ? T.courriel : T.err);
  });
})();
