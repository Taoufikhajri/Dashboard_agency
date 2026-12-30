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
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;font-family:Inter,system-ui,sans-serif;color:#1F2933;background:#fff;line-height:1.7;-webkit-font-smoothing:antialiased}
a{color:#2F6F57}
h1,h2,h3,h4{font-family:Outfit,Inter,sans-serif;line-height:1.2;letter-spacing:-.01em}
.wrap{width:min(1100px,92vw);margin:0 auto}
header.top{position:sticky;top:0;z-index:20;background:rgba(22,30,38,.92);backdrop-filter:blur(10px)}
header.top .wrap{display:flex;align-items:center;justify-content:space-between;height:66px}
.logo{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none;font-family:Outfit,sans-serif;font-weight:700;font-size:19px}
.logo span{color:#7FC4A4;font-weight:500}
nav.m{display:flex;gap:22px;align-items:center}
nav.m a{color:#CBD2D9;text-decoration:none;font-size:15px;font-weight:500}nav.m a:hover{color:#fff}
.btn{display:inline-block;background:#2F6F57;color:#fff!important;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;transition:background .15s,transform .15s}
.btn:hover{background:#275e4a;transform:translateY(-1px)}
nav.m .btn{padding:9px 16px;font-size:14px}
.hero{background:radial-gradient(900px 400px at 80% -20%,#23463a,transparent 60%),linear-gradient(180deg,#161E26,#1F2933);color:#F5F3EF;padding:64px 0 56px}
.hero h1{font-size:clamp(32px,4.6vw,52px);margin:0 0 12px;text-transform:uppercase}
.hero p{color:#CBD2D9;font-size:18px;max-width:700px;margin:0}
.crumbs{font-size:13px;color:#9AA5B1;margin-bottom:14px}.crumbs a{color:#9AA5B1;text-decoration:none}.crumbs a:hover{color:#fff}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:24px;padding:48px 0 70px}
.pc{display:flex;flex-direction:column;border:1px solid #E4DED4;border-radius:18px;overflow:hidden;background:#fff;text-decoration:none;color:inherit;transition:transform .2s,box-shadow .2s}
.pc:hover{transform:translateY(-4px);box-shadow:0 18px 40px rgba(31,41,51,.1)}
.pc .im{aspect-ratio:16/9;background:linear-gradient(135deg,#1F2933,#2F6F57);display:grid;place-items:center;color:#CFE5D9;font-family:Outfit,sans-serif;font-size:42px;overflow:hidden}
.pc .im img{width:100%;height:100%;object-fit:cover;display:block}
.pc .bd{padding:20px 22px 24px;display:flex;flex-direction:column;gap:8px;flex:1}
.pc h2{font-size:20px;margin:0;color:#1F2933}.pc p{margin:0;color:#52606D;font-size:15px}
.meta{font-size:13px;color:#7B8794}.cat{display:inline-block;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#2F6F57;background:#E4F0EA;padding:3px 10px;border-radius:999px}
.empty{padding:60px 0;text-align:center;color:#7B8794}
.art{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:48px;padding:44px 0 70px}
.art .hero-img{width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;background:#F5F3EF;border-radius:18px;margin:0 0 28px;display:block}
.hero h1.post{text-transform:none;font-size:clamp(30px,4.2vw,46px)}
.content{font-size:18px;color:#323F4B}
.content h2{font-size:28px;margin:40px 0 12px;color:#1F2933;scroll-margin-top:80px}
.content h3{font-size:22px;margin:28px 0 8px;color:#1F2933;scroll-margin-top:80px}
.content h4{font-size:18px;margin:22px 0 6px}
.content img{max-width:100%;border-radius:14px;display:block;margin:20px 0}
.content blockquote{margin:24px 0;padding:16px 22px;border-left:4px solid #2F6F57;background:#F5F3EF;border-radius:0 12px 12px 0;font-style:italic}
.content code{background:#F5F3EF;padding:2px 6px;border-radius:6px;font-size:.9em}
.content ul,.content ol{padding-left:24px}.content li{margin:6px 0}
.content hr{border:0;border-top:1px solid #E4DED4;margin:36px 0}
.tbl{overflow-x:auto;margin:20px 0}.content table{border-collapse:collapse;width:100%;font-size:15px}
.content th,.content td{border:1px solid #E4DED4;padding:9px 12px;text-align:left}.content th{background:#F5F3EF}
aside .box{position:sticky;top:86px;border:1px solid #E4DED4;border-radius:16px;padding:20px;background:#F5F3EF}
aside h4{margin:0 0 10px;font-size:15px;text-transform:uppercase;letter-spacing:.06em;color:#52606D}
aside ol{list-style:none;padding:0;margin:0}aside li{margin:6px 0;font-size:14px;line-height:1.4}aside li.l3{padding-left:12px}
aside a{text-decoration:none;color:#323F4B}aside a:hover{color:#2F6F57}
.cta{margin:44px 0 0;padding:30px;border-radius:20px;background:linear-gradient(120deg,#2F6F57,#1d4a3a);color:#fff}
.cta h3{margin:0 0 8px;font-size:24px;color:#fff}.cta p{margin:0 0 18px;color:#E4F0EA}
.cta .btn{background:#fff;color:#1F2933!important}.cta .btn:hover{background:#E4F0EA}
.author{display:flex;gap:14px;align-items:center;margin:36px 0 0;padding:18px;border:1px solid #E4DED4;border-radius:16px}
.author .av{width:52px;height:52px;border-radius:50%;background:linear-gradient(135deg,#1F2933,#2F6F57);color:#fff;display:grid;place-items:center;font-family:Outfit,sans-serif;font-weight:700;font-size:20px;flex:none}
.author b{display:block}.author span{font-size:14px;color:#52606D}
.related{border-top:1px solid #E4DED4;padding:40px 0 70px}.related h2{margin:0 0 20px}
.related .grid{padding:0}
footer{background:#161E26;color:#9AA5B1;padding:34px 0;font-size:14px}
footer .wrap{display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px}footer a{color:#CBD2D9;text-decoration:none}
@media(max-width:900px){.art{grid-template-columns:1fr}aside{display:none}nav.m a:not(.btn){display:none}.content{font-size:17px}}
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
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@600;700;800&display=swap" rel="stylesheet">
<style>${CSS}</style>
${(jsonld || []).map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
${extraHead}
</head><body>
<header class="top"><div class="wrap"><a class="logo" href="/site/">${LOGO}<div>Stony <span>Automation</span></div></a>
<nav class="m"><a href="/site/#services">Services</a><a href="/blog">Blog</a><a class="btn" href="/site/#diagnostic">Réserver un appel</a></nav></div></header>
${body}
<footer><div class="wrap"><span>© ${new Date().getFullYear()} Stony Automation · Trois-Rivières (Québec)</span><span><a href="/site/">Accueil</a> · <a href="/blog">Blog</a> · <a href="/blog/feed.xml">RSS</a> · <a href="/site/confidentialite.html">Confidentialité</a></span></div></footer>
<script src="/site/chat.js" defer></script>
</body></html>`;
}

function card(p) {
  const img = safeImg(p.image_url);
  return `<a class="pc" href="/blog/${esc(p.slug)}"><div class="im">${img ? `<img src="${esc(img)}" alt="${esc(p.image_alt || p.titre)}" loading="lazy">` : '✦'}</div>
<div class="bd">${p.categorie ? `<span class="cat">${esc(p.categorie)}</span>` : ''}<h2>${esc(p.titre)}</h2><p>${esc(p.extrait || md.plainText(p.contenu).slice(0, 160) + '…')}</p>
<span class="meta">${p.publie_le ? fmtDate(p.publie_le) : ''} · ${readMin(p.contenu)} min de lecture</span></div></a>`;
}

async function listPage(req, res) {
  const base = origin(req); const s = await settings();
  const posts = await db(`posts?select=slug,titre,extrait,contenu,image_url,image_alt,categorie,publie_le&${PUB()}&order=publie_le.desc&limit=60`);
  const body = `<section class="hero"><div class="wrap"><div class="crumbs"><a href="/site/">Accueil</a> › Blog</div><h1>${esc(s.nom)}</h1><p>${esc(s.description)}</p></div></section>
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
  const body = `<section class="hero"><div class="wrap"><div class="crumbs"><a href="/site/">Accueil</a> › <a href="/blog">Blog</a>${p.categorie ? ' › ' + esc(p.categorie) : ''}</div>
<h1 class="post">${esc(p.titre)}</h1><p>${p.publie_le ? fmtDate(p.publie_le) + ' · ' : ''}${readMin(p.contenu)} min de lecture · par ${esc(s.auteur)}</p></div></section>
<div class="wrap art"><article>
${img ? `<img class="hero-img" src="${esc(img)}" alt="${esc(p.image_alt || p.titre)}" width="1200" height="675">` : ''}
<div class="content">${html}</div>
<div class="cta"><h3>${esc(s.cta_titre)}</h3><p>${esc(s.cta_texte)}</p><a class="btn" href="${esc(ctaUrl)}">${esc(s.cta_bouton)}</a></div>
<div class="author"><div class="av">${esc(String(s.auteur || 'T').charAt(0))}</div><div><b>${esc(s.auteur)}</b><span>${esc(s.auteur_bio)}</span></div></div>
</article>
<aside>${toc.length >= 2 ? `<div class="box"><h4>Dans cet article</h4><ol>${toc.map(t => `<li class="l${t.lvl}"><a href="#${t.id}">${esc(t.txt.replace(/\*\*/g, ''))}</a></li>`).join('')}</ol><p style="margin:16px 0 0"><a class="btn" style="font-size:14px;padding:10px 16px" href="${esc(ctaUrl)}">Appel gratuit →</a></p></div>` : ''}</aside></div>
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
  const body = `<section class="hero"><div class="wrap"><h1>Article introuvable</h1><p>Il a peut-être été déplacé. <a href="/blog" style="color:#7FC4A4">Voir tous les articles</a></p></div></section>`;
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
