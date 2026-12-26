/**
 * routes.mjs — the rules of the route list, without a browser: which addresses
 * are the same page, what robots.txt and the sitemap say, and what a list lacks.
 */

const FILE = /\.(?:pdf|jpe?g|png|gif|webp|avif|svg|ico|mp4|webm|mov|m4v|mp3|wav|ogg|zip|rar|gz|7z|docx?|xlsx?|pptx?|csv|txt|xml|json|js|mjs|css|map|woff2?|ttf|otf|eot|ics|vcf|apk|exe|dmg|webmanifest|rss|atom)$/i;
const TRACKING = /^(?:utm_\w+|gclid|gbraid|wbraid|fbclid|msclkid|mc_cid|mc_eid|_gl|srsltid)$/i;
/** Links that do something instead of showing a page. Never opened. */
const ACTION = /^(?:add-to-cart|remove_item|action|_wpnonce|nonce|token|replytocom)$/i;

const bareHost = (host) => host.replace(/^www\./, '');

/** One spelling per path: escapes, index files, doubled and trailing slashes. */
function samePath(pathname) {
  let path = pathname;
  try { path = encodeURI(decodeURI(pathname)); } catch { /* a broken escape stays as it is */ }
  return path.replace(/\/{2,}/g, '/').replace(/\/index\.(?:html?|php|aspx?)$/i, '/').replace(/(.)\/$/, '$1');
}

/**
 * What a link leads to, seen from the site at `home`.
 * page: `key` is its identity, `bare` the same without the query, `group` the
 * bare path plus the names in the query (every ?id=… of one path is one group).
 */
export function readLink(href, from, home) {
  let url;
  try { url = new URL(href.trim(), from); } catch { return { kind: 'none' }; }
  if (!/^https?:$/.test(url.protocol)) return { kind: 'none' };
  const site = new URL(home);
  if (bareHost(url.host) !== bareHost(site.host)) return { kind: 'outside', host: url.host };
  if (FILE.test(url.pathname)) return { kind: 'file', key: samePath(url.pathname) };

  const hash = /^#!?\/./.test(url.hash) ? url.hash.replace(/(.)\/$/, '$1') : ''; // #/about is a page, #about a place in one
  const query = [...url.searchParams].filter(([name]) => !TRACKING.test(name)).sort(([a], [b]) => (a < b ? -1 : Number(a > b)));
  if (query.some(([name]) => ACTION.test(name))) return { kind: 'action' };
  const bare = samePath(url.pathname) + hash;
  if (!hash) url.hash = '';
  // The site itself may answer on only one of http/https and www/no www.
  url.protocol = site.protocol;
  url.host = site.host;
  if (query.length === 0) { url.search = ''; return { kind: 'page', key: bare, bare, url: url.href }; }
  const search = new URLSearchParams(query);
  url.search = search;
  return {
    kind: 'page', key: `${samePath(url.pathname)}?${search}${hash}`, bare, url: url.href,
    group: `${bare}?${[...new Set(query.map(([name]) => name))].join('&')}`,
  };
}

/** Where the clone keeps the page, below its own root: "about/", "blog/post/", "" for the home page. */
export function localPath(key, taken = new Set()) {
  const words = (text) => text.replace(/[^\p{L}\p{N}.]+/gu, '-').replace(/^-|-$/g, '');
  const [path, query = ''] = key.replace(/#!?\//, '/').replace(/\/{2,}/g, '/').split('?');
  const parts = path.split('/').filter(Boolean);
  if (query) parts.push(words(decodeURIComponent(query.replace(/\+/g, ' ').replace(/%(?![\da-f]{2})/gi, '%25'))));
  const join = (list) => (list.length > 0 ? `${list.join('/')}/` : '');
  const plain = join(parts).replace(/\.(?:html?|php|aspx?)\/$/i, '/');
  let local = taken.has(plain) ? join(parts).replace(/\.(\w+)\/$/, '-$1/') : plain;
  for (let n = 2; taken.has(local); n++) local = `${plain.replace(/\/$/, '')}-${n}/`;
  taken.add(local);
  return local;
}

/** "/blog/*: the posts share one layout" → what to leave out, and why. */
export function readSkip(text) {
  const cut = text.indexOf(': ');
  const [pattern, why] = cut < 0 ? [text, ''] : [text.slice(0, cut).trim(), text.slice(cut + 2).trim()];
  return pattern.startsWith('/') && why ? { pattern, why } : null;
}

/** `*` stands for anything; without it the pattern is one exact address. */
export function matches(pattern, key) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`).test(key);
}

/** The rules robots.txt has for everyone, and the sitemaps it names. */
export function readRobots(text) {
  const rules = [];
  const sitemaps = [];
  let agents = [];
  let inRules = false;
  for (const line of text.split(/\r?\n/)) {
    const [, field, value] = line.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/) ?? [];
    if (!field) continue;
    const name = field.toLowerCase();
    if (name === 'sitemap') sitemaps.push(value);
    if (name === 'user-agent') {
      if (inRules) agents = [];
      inRules = false;
      agents.push(value);
    }
    if (name === 'allow' || name === 'disallow') {
      inRules = true;
      if (agents.includes('*') && value) rules.push({ allow: name === 'allow', path: value });
    }
  }
  return { rules, sitemaps };
}

/** The longest rule that fits wins; on a tie, allow does. */
export function mayOpen(rules, path) {
  const fits = rules.filter((rule) => {
    const end = rule.path.endsWith('$');
    return matches(end ? rule.path.slice(0, -1) : `${rule.path}*`, path);
  });
  fits.sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return fits[0]?.allow ?? true;
}

/** The addresses in a sitemap, or in an index of sitemaps. null when it is neither. */
export function readSitemap(text) {
  const root = text.match(/<(?:\w+:)?(urlset|sitemapindex)[\s>]/)?.[1];
  if (!root) return null;
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const plain = (value) => value.replace(/^<!\[CDATA\[|\]\]>$/g, '').replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => entities[name]).trim();
  // Only a <url>'s own address: images and videos inside it have a <loc> of another namespace.
  const urls = [...text.matchAll(/<(?:sm:)?loc>\s*([\s\S]*?)\s*<\/(?:sm:)?loc>/g)].map(([, value]) => plain(value));
  return { index: root === 'sitemapindex', urls };
}

/** What the list on disk lacks, and what it has that the site no longer does. */
export function compareLists(listed, found, left) {
  const known = new Set(listed.map((route) => route.path));
  const now = new Set(found.map((route) => route.path));
  const state = new Map(left.map((entry) => [entry.path, entry]));
  return {
    missing: found.filter((route) => !known.has(route.path)),
    // One that could not be read this time is not gone, it is undecided.
    gone: listed.filter((route) => !now.has(route.path) && !state.get(route.path)?.undecided)
      .map((route) => ({ ...route, now: state.get(route.path)?.why ?? 'not found on the site' })),
  };
}
