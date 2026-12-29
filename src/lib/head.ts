// Keeps the tab title and the page's description of itself right as the visitor moves around without reloading.
import { SITE } from './links';
import type { Page } from '../content/pages';
const put = (sel: string, attr: string, v: string) => document.head.querySelector(sel)?.setAttribute(attr, v);
let now = '';
export async function introduce(path: string) {
  now = path; const { pageFor } = await import('../content/pages'); if (now !== path) return; const p: Page = pageFor(path), url = SITE + (path === '/' ? '/' : path.replace(/\/+$/, '')), img = `${SITE}/og/${p.card}.png`;
  document.title = p.title; put('meta[name=description]', 'content', p.about); put('link[rel=canonical]', 'href', url); put('meta[name=robots]', 'content', p.hidden ? 'noindex, follow' : 'index, follow, max-image-preview:large');
  for (const [k, v] of [['og:title', p.title], ['og:description', p.about], ['og:url', url], ['og:image', img], ['og:image:alt', `${p.head}. ${p.sub}`]]) put(`meta[property="${k}"]`, 'content', v);
}
