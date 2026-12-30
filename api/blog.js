// =============================================================
// Fonction serveur Vercel : /api/blog
// Pages du blog rendues côté serveur (HTML complet = idéal pour Google).
//   /blog              → liste des articles          (?)
//   /blog/<slug>       → article                     (?slug=)
//   /blog/feed.xml     → flux RSS                    (?rss=1)
//   /sitemap.xml       → plan du site pour Google    (?sitemap=1)
//   /robots.txt        → règles pour les robots      (?robots=1)
//   /api/blog?json=1   → 3 derniers articles (pour la landing page)
// Seuls les articles « publié » sont visibles. Lecture avec la clé
// secrète côté serveur (variable Vercel), jamais dans le navigateur.
// =============================================================
const md = require('../blog-md.js');

const SUPA_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const esc = md.esc;

async function db(path) {
  const h = { apikey: SERVICE };
  if (!SERVICE.startsWith('sb_')) h.Authorization = 'Bearer ' + SERVICE;
  const r = await fetch(SUPA_URL + '/rest/v1/' + path, { headers: h });
  const t = await r.text();
  if (!r.ok) { const e = new Error(t); e.status = r.status; throw e; }
  return t ? JSON.parse(t) : [];
}
const titre = t => esc(t).replace(/ ([:?!;])/g, '\u00a0$1'); // pas de « : » seul en début de ligne
const q = encodeURIComponent;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function origin(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  return `${req.headers['x-forwarded-proto'] || 'https'}://${host}`;
}
// Accueil du site : à la racine sur stonyautomation.ca, sous /site/ ailleurs
const home = base => /\/\/stonyautomation\.ca$/.test(base) ? '/' : '/site/';
function out(res, status, type, body, cache = 'public, s-maxage=60, stale-while-revalidate=60') {
  res.statusCode = status;
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', cache);
  res.end(body);
}
const DEFAULTS = {
  nom: 'Blog Stony Automation',
  description: 'Conseils concrets pour automatiser la paperasse et utiliser l’IA dans les PME du Québec.',
  auteur: 'Taoufik', auteur_bio: 'Fondateur de Stony Automation à Trois-Rivières.',
  cta_titre: 'Combien d’heures votre entreprise perd-elle chaque semaine?',
  cta_texte: 'Réservez un appel gratuit de 30 minutes : on repère ce qui peut être automatisé chez vous.',
  cta_bouton: 'Réserver mon appel gratuit →', cta_url: '/site/#diagnostic'
};
async function settings() {
  try { const [s] = await db('blog_settings?select=*&limit=1'); return { ...DEFAULTS, ...Object.fromEntries(Object.entries(s || {}).filter(([, v]) => v)) }; }
  catch (e) { return { ...DEFAULTS }; }
}
const PUB = () => `statut=eq.publie&publie_le=lte.${q(new Date().toISOString())}`;
const fmtDate = d => new Date(d).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Toronto' });
const readMin = txt => Math.max(1, Math.round(md.plainText(txt).split(' ').length / 220));
const safeImg = u => /^https?:\/\//i.test(String(u || '')) ? String(u) : '';

const LOGO = `<svg width="30" height="30" viewBox="4 4 56 58" aria-hidden="true"><polygon points="18,18 34,8 30,28" fill="#F5F3EF"/><polygon points="34,8 52,16 42,36 30,28" fill="#E4DED4"/><polygon points="52,16 56,38 42,36" fill="#CBD2D9"/><polygon points="56,38 44,56 42,36" fill="#9AA5B1"/><polygon points="44,56 22,58 26,44 42,36" fill="#7B8794"/><polygon points="22,58 10,40 26,44" fill="#9AA5B1"/><polygon points="10,40 18,18 30,28 26,44" fill="#CBD2D9"/><polygon points="30,28 42,36 26,44" fill="#4FA883"/></svg>`;

const CSS = `
.hero{background:var(--encre);padding:var(--e6) 0}
.hero h1{max-width:22em;margin-bottom:var(--e2)}
.hero p{color:var(--clair);font-size:19px;max-width:700px;margin:0}
.crumbs{font-size:15px;color:var(--clair);margin-bottom:var(--e2)}.crumbs a,.hero p a{color:#fff}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:var(--e3);padding:var(--e6) 0 var(--section)}
.pc{display:flex;flex-direction:column;border:1px solid var(--ligne);border-radius:var(--rayon);overflow:hidden;text-decoration:none;color:inherit}
.pc:hover h2{text-decoration:underline}
.pc .im{aspect-ratio:16/9;background:var(--encre);display:grid;place-items:center;color:var(--clair);font-size:16px;overflow:hidden}
.pc .im img{width:100%;height:100%;object-fit:cover;display:block}
.pc .bd{padding:var(--e3);display:flex;flex-direction:column;gap:var(--e1);flex:1}
.pc h2{font-size:21px;font-weight:600;letter-spacing:0;margin:0}.pc p{margin:0;color:var(--ardoise);font-size:16px}
.meta{font-size:14px;color:var(--gris)}
.empty{padding:var(--section) 0;text-align:center;color:var(--ardoise)}
.art{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:var(--e6);padding:var(--e6) 0 var(--section)}
.art .hero-img{width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;background:var(--sable);border-radius:var(--rayon);margin:0 0 var(--e4);display:block}
.hero h1.post{font-size:clamp(32px,4vw,48px)}
.content{font-size:18px;line-height:1.7}
.content h2{font-size:28px;margin:var(--e5) 0 var(--e2);scroll-margin-top:88px}
.content h3{font-size:22px;margin:var(--e4) 0 var(--e1);scroll-margin-top:88px}
.content h4{font-size:18px;margin:var(--e3) 0 var(--e1)}
.content img{max-width:100%;border-radius:var(--rayon);display:block;margin:var(--e3) 0}
.content blockquote{margin:var(--e3) 0;padding:var(--e2) var(--e3);border-left:4px solid var(--accent);background:var(--sable)}.content blockquote p:last-child{margin:0}
.content code{background:var(--sable);padding:0 var(--e1);border-radius:4px;font-size:.9em}
.content ul,.content ol{padding-left:var(--e3)}.content li{margin:var(--e1) 0}
.content hr{border:0;border-top:1px solid var(--ligne);margin:var(--e5) 0}
.tbl{overflow-x:auto;margin:var(--e3) 0}.content table{border-collapse:collapse;width:100%;font-size:16px}
.content th,.content td{border:1px solid var(--ligne);padding:var(--e1) var(--e2);text-align:left}.content th{background:var(--sable)}
aside .box{position:sticky;top:96px;border-top:2px solid var(--accent);padding-top:var(--e3)}
aside h4{font-size:17px}aside .btn{margin-top:var(--e2)}
aside ol{list-style:none;padding:0;margin:0}aside li{margin:var(--e1) 0;font-size:15px;line-height:1.4}aside li.l3{padding-left:var(--e2)}
aside a:not(.btn){text-decoration:none;color:var(--ardoise)}aside a:not(.btn):hover{color:var(--accent)}
.cta{margin:var(--e5) 0 0;padding:var(--e4);border-radius:var(--rayon);background:var(--accent)}
.cta h3{font-size:24px}.cta p{margin-bottom:var(--e3)}
.author{margin-top:var(--e4);padding-top:var(--e3);border-top:1px solid var(--ligne)}.author b{display:block}.author span{font-size:16px;color:var(--ardoise)}
.related{border-top:1px solid var(--ligne)}.related .wrap>h2{margin-bottom:var(--e3)}.related .grid{padding:0}
@media(max-width:900px){.art{grid-template-columns:1fr}aside{display:none}}
@media(max-width:520px){header .menu a:not(.btn){display:none}.cta{padding:var(--e3)}.cta .btn{width:100%}}
`;

function page({ title, description, canonical, image, s, body, jsonld, type = 'website', extraHead = '' }) {
  const img = safeImg(image);
  return `<!DOCTYPE html><html lang="fr-CA"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="${type}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}"><meta property="og:site_name" content="Stony Automation"><meta property="og:locale" content="fr_CA">
${img ? `<meta property="og:image" content="${esc(img)}"><meta name="twitter:card" content="summary_large_image">` : '<meta name="twitter:card" content="summary">'}
${s.google_verification ? `<meta name="google-site-verification" content="${esc(s.google_verification)}">` : ''}
<link rel="alternate" type="application/rss+xml" title="${esc(s.nom)}" href="/blog/feed.xml">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/favicon.svg"><meta name="theme-color" content="#1F2933">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/site-commun.css">
<style>${CSS}</style>
${(jsonld || []).map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
${extraHead}
</head><body>
<header class="haut sombre"><div class="wrap nav"><a class="logo" href="/site/" aria-label="Stony Automation, accueil">${LOGO}<span><b>Stony</b> Automation</span></a>
<nav class="menu" aria-label="Navigation principale"><a href="/site/#services">Services</a><a href="/blog">Blog</a><a class="btn primary" href="/site/#diagnostic">Réserver un appel</a></nav></div></header>
${body}
<footer class="sombre"><div class="wrap pied"><span>© ${new Date().getFullYear()} Stony Automation · Trois-Rivières (Québec)</span><nav aria-label="Pied de page"><a href="/site/">Accueil</a><a href="/blog">Blog</a><a href="/blog/feed.xml">RSS</a><a href="/site/confidentialite.html">Confidentialité</a></nav></div></footer>
<script src="/site/chat.js" defer></script>
</body></html>`;
}

function card(p) {
  const img = safeImg(p.image_url);
  return `<a class="pc" href="/blog/${esc(p.slug)}"><div class="im">${img ? `<img src="${esc(img)}" alt="${esc(p.image_alt || p.titre)}" loading="lazy">` : 'Stony Automation'}</div>
<div class="bd"><h2>${titre(p.titre)}</h2><p>${esc(p.extrait || md.plainText(p.contenu).slice(0, 160) + '…')}</p>
<span class="meta">${p.categorie ? esc(p.categorie) + ' · ' : ''}${p.publie_le ? fmtDate(p.publie_le) : ''} · ${readMin(p.contenu)}\u00a0min de lecture</span></div></a>`;
}

async function listPage(req, res) {
  const base = origin(req); const s = await settings();
  const posts = await db(`posts?select=slug,titre,extrait,contenu,image_url,image_alt,categorie,publie_le&${PUB()}&order=publie_le.desc&limit=60`);
  const body = `<section class="hero sombre"><div class="wrap"><div class="crumbs"><a href="/site/">Accueil</a> › Blog</div><h1>Conseils d’automatisation pour les PME du Québec</h1><p>${esc(s.description)}</p></div></section>
<main class="wrap">${posts.length ? `<div class="grid">${posts.map(card).join('')}</div>` : '<div class="empty">Les premiers articles arrivent bientôt.</div>'}</main>`;
  const jsonld = [{ '@context': 'https://schema.org', '@type': 'Blog', name: s.nom, description: s.description, url: base + '/blog',
    publisher: { '@type': 'Organization', name: 'Stony Automation', url: base + home(base), logo: { '@type': 'ImageObject', url: base + '/apple-touch-icon.png' } },
    blogPost: posts.slice(0, 20).map(p => ({ '@type': 'BlogPosting', headline: p.titre, url: `${base}/blog/${p.slug}`, datePublished: p.publie_le })) }];
  return out(res, 200, 'text/html; charset=utf-8', page({ title: `${s.nom} — automatisation et IA pour PME`, description: s.description, canonical: base + '/blog', s, body, jsonld }));
}

async function postPage(req, res, slug) {
  const base = origin(req); const s = await settings();
  const [p] = await db(`posts?select=*&slug=eq.${q(slug)}&${PUB()}&limit=1`);
  if (!p) return notFound(req, res, s);
  const { html, toc } = md.render(p.contenu, { withToc: true });
  const related = await db(`posts?select=slug,titre,extrait,contenu,image_url,image_alt,categorie,publie_le&${PUB()}&slug=neq.${q(slug)}&order=publie_le.desc&limit=3`);
  const url = `${base}/blog/${p.slug}`;
  const img = safeImg(p.image_url);
  const desc = p.meta_description || p.extrait || md.plainText(p.contenu).slice(0, 155);
  const ctaUrl = /^(https?:\/\/|\/)/.test(s.cta_url || '') ? s.cta_url : '/site/#diagnostic';
  const body = `<section class="hero sombre"><div class="wrap"><div class="crumbs"><a href="/site/">Accueil</a> › <a href="/blog">Blog</a>${p.categorie ? ' › ' + esc(p.categorie) : ''}</div>
<h1 class="post">${titre(p.titre)}</h1><p>${p.publie_le ? fmtDate(p.publie_le) + ' · ' : ''}${readMin(p.contenu)} min de lecture · par ${esc(s.auteur)}</p></div></section>
<div class="wrap art"><article>
${img ? `<img class="hero-img" src="${esc(img)}" alt="${esc(p.image_alt || p.titre)}" width="1200" height="675">` : ''}
<div class="content">${html}</div>
<div class="cta sombre"><h3>${esc(s.cta_titre)}</h3><p>${esc(s.cta_texte)}</p><a class="btn light" href="${esc(ctaUrl)}">${esc(s.cta_bouton)}</a></div>
<div class="author"><div><b>${esc(s.auteur)}</b><span>${esc(s.auteur_bio)}</span></div></div>
</article>
<aside>${toc.length >= 2 ? `<div class="box"><h4>Dans cet article</h4><ol>${toc.map(t => `<li class="l${t.lvl}"><a href="#${t.id}">${esc(t.txt.replace(/\*\*/g, ''))}</a></li>`).join('')}</ol><a class="btn primary" href="${esc(ctaUrl)}">Appel gratuit →</a></div>` : ''}</aside></div>
${related.length ? `<section class="related"><div class="wrap"><h2>À lire aussi</h2><div class="grid">${related.map(card).join('')}</div></div></section>` : ''}`;
  const jsonld = [
    { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.titre, description: desc, mainEntityOfPage: url, url,
      datePublished: p.publie_le, dateModified: p.updated_at || p.publie_le, inLanguage: 'fr-CA', keywords: p.mot_cle || undefined,
      image: img || undefined, wordCount: md.plainText(p.contenu).split(' ').length,
      author: { '@type': 'Person', name: s.auteur, description: s.auteur_bio },
      publisher: { '@type': 'Organization', name: 'Stony Automation', url: base + home(base), logo: { '@type': 'ImageObject', url: base + '/apple-touch-icon.png' } } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Accueil', item: base + home(base) },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: base + '/blog' },
      { '@type': 'ListItem', position: 3, name: p.titre, item: url }] }
  ];
  return out(res, 200, 'text/html; charset=utf-8', page({ title: p.meta_titre || `${p.titre} | Stony Automation`, description: desc, canonical: url, image: img, s, body, jsonld, type: 'article',
    extraHead: p.publie_le ? `<meta property="article:published_time" content="${esc(p.publie_le)}">` : '' }));
}

function notFound(req, res, s) {
  const body = `<section class="hero sombre"><div class="wrap"><h1>Article introuvable</h1><p>Il a peut-être été déplacé. <a href="/blog">Voir tous les articles</a></p></div></section>`;
  res.setHeader('X-Robots-Tag', 'noindex');
  return out(res, 404, 'text/html; charset=utf-8', page({ title: 'Article introuvable | Stony Automation', description: '', canonical: origin(req) + '/blog', s: s || DEFAULTS, body }), 'public, s-maxage=60');
}

async function sitemap(req, res) {
  const base = origin(req);
  let posts = []; try { posts = await db(`posts?select=slug,updated_at,publie_le&${PUB()}&order=publie_le.desc&limit=1000`); } catch (e) { }
  let funnels = []; try { funnels = await db('funnels?select=slug,updated_at&actif=eq.true&limit=200'); } catch (e) { }
  const u = (loc, mod, pr) => `<url><loc>${esc(loc)}</loc>${mod ? `<lastmod>${new Date(mod).toISOString().slice(0, 10)}</lastmod>` : ''}<priority>${pr}</priority></url>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
    u(base + home(base), null, '1.0'), u(base + '/stony-maint', null, '0.9'), u(base + '/blog', posts[0] && posts[0].publie_le, '0.8'),
    ...posts.map(p => u(`${base}/blog/${p.slug}`, p.updated_at || p.publie_le, '0.7')),
    ...funnels.map(f => u(`${base}/f/${f.slug}`, f.updated_at, '0.5')),
    u(base + home(base) + 'confidentialite.html', null, '0.2')
  ].join('\n')}\n</urlset>`;
  return out(res, 200, 'application/xml; charset=utf-8', xml);
}

function robots(req, res) {
  const base = origin(req);
  return out(res, 200, 'text/plain; charset=utf-8', `User-agent: *\nAllow: /site/\nAllow: /blog\nAllow: /f/\nDisallow: /api/\n\nSitemap: ${base}/sitemap.xml\n`);
}

async function rss(req, res) {
  const base = origin(req); const s = await settings();
  const posts = await db(`posts?select=slug,titre,extrait,contenu,publie_le&${PUB()}&order=publie_le.desc&limit=30`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${esc(s.nom)}</title><link>${base}/blog</link><description>${esc(s.description)}</description><language>fr-CA</language>
${posts.map(p => `<item><title>${esc(p.titre)}</title><link>${base}/blog/${p.slug}</link><guid>${base}/blog/${p.slug}</guid><pubDate>${new Date(p.publie_le).toUTCString()}</pubDate><description>${esc(p.extrait || md.plainText(p.contenu).slice(0, 300))}</description></item>`).join('\n')}
</channel></rss>`;
  return out(res, 200, 'application/rss+xml; charset=utf-8', xml);
}

module.exports = async function handler(req, res) {
  const qy = req.query || {};
  try {
    if (qy.robots) return robots(req, res);
    if (!SUPA_URL || !SERVICE) return out(res, 500, 'text/plain; charset=utf-8', 'Configuration manquante (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).', 'no-store');
    if (qy.sitemap) return await sitemap(req, res);
    if (qy.rss) return await rss(req, res);
    if (qy.json) {
      const posts = await db(`posts?select=slug,titre,extrait,contenu,image_url,image_alt,categorie,publie_le&${PUB()}&order=publie_le.desc&limit=3`);
      return out(res, 200, 'application/json; charset=utf-8', JSON.stringify(posts.map(p => ({ slug: p.slug, titre: p.titre, extrait: p.extrait || md.plainText(p.contenu).slice(0, 150) + '…', image_url: safeImg(p.image_url), image_alt: p.image_alt || p.titre, categorie: p.categorie || '', date: p.publie_le, minutes: readMin(p.contenu) }))));
    }
    const slug = String(qy.slug || '');
    if (slug) return SLUG_RE.test(slug) ? await postPage(req, res, slug) : notFound(req, res);
    return await listPage(req, res);
  } catch (e) {
    const missing = /relation|does not exist|schema cache|PGRST205/i.test(e.message);
    if (qy.json) return out(res, 200, 'application/json; charset=utf-8', '[]', 'public, s-maxage=60');
    return out(res, missing ? 503 : 500, 'text/plain; charset=utf-8', missing ? 'Blog pas encore activé : exécute supabase-blog.sql dans Supabase.' : 'Erreur : ' + e.message, 'no-store');
  }
};
