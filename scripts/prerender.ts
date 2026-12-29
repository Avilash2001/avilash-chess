// After the build, gives every address its own HTML file, so that search engines and link previews see the right words and picture without running the app.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { LOST, PAGES, SHARED } from '../src/content/pages.ts';
import type { Page } from '../src/content/pages.ts';
import { MAKER, REPO, SITE } from '../src/lib/links.ts';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** These also answer to ?fen=, ?id= and ?bot= with a preview of their own, so vercel.json decides which file to send. */
const ROUTED: Record<string, string> = { '/analysis': 'analysis', '/puzzles/train': 'train', '/play': 'play' };
function data(p: Page) {
  const crumbs = p.path.split('/').filter(Boolean).map((_, i, a) => '/' + a.slice(0, i + 1).join('/')).filter(x => PAGES.some(q => q.path === x)).map(x => PAGES.find(q => q.path === x)!), list: object[] = [];
  if (p.path === '/') list.push({ '@type': 'WebSite', name: 'Kingside', url: SITE + '/', description: p.about }, { '@type': 'WebApplication', name: 'Kingside', url: SITE + '/', applicationCategory: 'GameApplication', operatingSystem: 'Any', browserRequirements: 'A modern browser', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, author: { '@type': 'Person', name: 'Avilash', url: MAKER }, sameAs: [REPO] });
  else if (!p.hidden) { list.push({ '@type': 'BreadcrumbList', itemListElement: [{ name: 'Home', path: '/' }, ...crumbs.map(c => ({ name: c.head, path: c.path }))].map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: SITE + c.path })) }); if (/^\/(learn|notation)\/(?!practice)/.test(p.path)) list.push({ '@type': 'LearningResource', name: p.head, description: p.about, url: SITE + p.path, learningResourceType: 'Interactive lesson', educationalLevel: 'Beginner', isAccessibleForFree: true, inLanguage: 'en' }); }
  return list.length ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': list }).replace(/</g, '\\u003c')}</script>` : '';
}
export function headOf(p: Page) {
  const img = `${SITE}/og/${p.card}.png`, url = SITE + p.path, own = !SHARED.includes(p as never) && p !== LOST;
  return [`<title>${esc(p.title)}</title>`, `<meta name="description" content="${esc(p.about)}" />`, `<meta name="robots" content="${p.hidden ? 'noindex, follow' : 'index, follow, max-image-preview:large'}" />`, `<link rel="canonical" href="${own ? url : SITE + '/'}" />`,
    `<meta property="og:site_name" content="Kingside" />`, `<meta property="og:type" content="website" />`, `<meta property="og:title" content="${esc(p.title)}" />`, `<meta property="og:description" content="${esc(p.about)}" />`, `<meta property="og:url" content="${own ? url : SITE + '/'}" />`, `<meta property="og:image" content="${img}" />`, `<meta property="og:image:type" content="image/png" />`, `<meta property="og:image:width" content="1200" />`, `<meta property="og:image:height" content="630" />`, `<meta property="og:image:alt" content="${esc(`${p.head}. ${p.sub}`)}" />`, `<meta name="twitter:card" content="summary_large_image" />`, data(p)].filter(Boolean).join('\n  ');
}
const plain = (p: Page) => `<noscript><h1>${esc(p.head)}</h1><p>${esc(p.about)}</p><p>Kingside needs JavaScript, because the chess engine runs in your browser.</p><ul>${PAGES.filter(q => !q.hidden && q.path.split('/').length === 2).map(q => `<li><a href="${q.path}">${esc(q.head)}</a></li>`).join('')}</ul></noscript>`;
export function prerender(): Plugin {
  let out = 'dist';
  return { name: 'kingside-prerender', apply: 'build', configResolved(c) { out = resolve(c.root, c.build.outDir); }, closeBundle() {
    const html = readFileSync(join(out, 'index.html'), 'utf8'), mark = /<!--head-->[\s\S]*<!--\/head-->/; if (!mark.test(html)) throw new Error('index.html has lost its <!--head--> markers');
    const save = (file: string, p: Page) => { const f = join(out, file); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, html.replace(mark, () => headOf(p)).replace('<div id="root"></div>', () => `<div id="root"></div>${plain(p)}`)); };
    for (const p of PAGES) save(p.path === '/' ? 'index.html' : ROUTED[p.path] ? `_pages/${ROUTED[p.path]}.html` : `${p.path.slice(1)}/index.html`, p); for (const p of SHARED) save(`_pages/${p.file}.html`, p); save('404.html', LOST);
    const day = new Date().toISOString().slice(0, 10), open = PAGES.filter(p => !p.hidden);
    writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.w3.org/2000/svg">`.replace('http://www.w3.org/2000/svg', 'http://www.sitemaps.org/schemas/sitemap/0.9') + open.map(p => `\n  <url><loc>${SITE}${p.path}</loc><lastmod>${day}</lastmod></url>`).join('') + '\n</urlset>\n');
    // Private pages say "noindex" themselves. Blocking them here would also stop invite links from showing a preview.
    writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  } };
}
