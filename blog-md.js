/* =========================================================
   Markdown → HTML pour le blog (sûr : tout est échappé).
   Utilisé par le serveur (/api/blog) ET par l'aperçu du tableau de bord.
   Gère : ## titres, paragraphes, **gras**, *italique*, [liens](url),
   ![images](url "titre"), listes, listes numérotées, > citations,
   tableaux, `code`, --- séparateur.
   ========================================================= */
(function (root) {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => {
    u = String(u || '').trim();
    if (/^(https?:\/\/|\/(?!\/)|#|mailto:|tel:)/i.test(u)) return u;
    return '';
  };
  const slugId = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

  function inline(t) {
    let h = esc(t);
    // images ![alt](url "titre")
    h = h.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (m, alt, url, title) => {
      const u = safeUrl(url.replace(/&amp;/g, '&')); if (!u) return '';
      return `<img src="${esc(u)}" alt="${alt}" loading="lazy"${title ? ` title="${title}"` : ''}>`;
    });
    // liens [texte](url)
    h = h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, txt, url) => {
      const u = safeUrl(url.replace(/&amp;/g, '&')); if (!u) return txt;
      const ext = /^https?:\/\//i.test(u);
      return `<a href="${esc(u)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${txt}</a>`;
    });
    h = h.replace(/`([^`]+)`/g, '<code>$1</code>');
    h = h.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    h = h.replace(/(^|[^*])\*(?!\s)([^*]+?)\*(?!\*)/g, '$1<em>$2</em>');
    return h;
  }

  function render(src, opts) {
    opts = opts || {};
    const lines = String(src || '').replace(/\r\n?/g, '\n').split('\n');
    const out = []; const toc = [];
    let i = 0;
    const para = [];
    const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para.length = 0; } };
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { flush(); i++; continue; }
      let m;
      if ((m = l.match(/^(#{1,4})\s+(.+?)\s*#*$/))) {
        flush();
        const lvl = Math.max(2, m[1].length); // pas de H1 dans le contenu : le titre de l'article est le H1
        const txt = inline(m[2]); const id = slugId(m[2]);
        if (lvl <= 3) toc.push({ lvl, id, txt: m[2] });
        out.push(`<h${lvl} id="${id}">${txt}</h${lvl}>`); i++; continue;
      }
      if (/^(-{3,}|\*{3,})\s*$/.test(l)) { flush(); out.push('<hr>'); i++; continue; }
      if (/^>\s?/.test(l)) {
        flush(); const q = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { q.push(lines[i].replace(/^>\s?/, '')); i++; }
        out.push(`<blockquote><p>${inline(q.join(' '))}</p></blockquote>`); continue;
      }
      if (/^\s*[-*•]\s+/.test(l)) {
        flush(); const items = [];
        while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*•]\s+/, '')); i++; }
        out.push(`<ul>${items.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`); continue;
      }
      if (/^\s*\d+[.)]\s+/.test(l)) {
        flush(); const items = []; const start = parseInt(l, 10) || 1;
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+[.)]\s+/, '')); i++; }
        out.push(`<ol${start > 1 ? ` start="${start}"` : ''}>${items.map(x => `<li>${inline(x)}</li>`).join('')}</ol>`); continue;
      }
      if (/^\|.*\|\s*$/.test(l)) {
        flush(); const rows = [];
        while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) { rows.push(lines[i]); i++; }
        const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        const body = rows.filter(r => !/^\|[\s:|-]+\|\s*$/.test(r));
        const [head, ...rest] = body;
        out.push(`<div class="tbl"><table><thead><tr>${cells(head).map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rest.map(r => `<tr>${cells(r).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
        continue;
      }
      para.push(l.trim()); i++;
    }
    flush();
    return opts.withToc ? { html: out.join('\n'), toc } : out.join('\n');
  }

  function plainText(src) {
    return String(src || '').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[#>*_`|-]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  const api = { render, inline, plainText, esc, slugId };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BlogMd = api;
})(typeof window !== 'undefined' ? window : globalThis);
