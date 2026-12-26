/**
 * platforms.mjs — what the platform recipes know, without a browser: how to tell
 * Webflow, Framer and WordPress apart, what to look out for on each, at which
 * widths a page changes, and what of the original a clone may not keep using.
 */

/**
 * marks   what only a page made with it has. Words, class names and pictures do
 *         not count: anybody can write about Webflow or show a WordPress upload.
 * hosts   where it keeps the files of the sites made with it.
 * watch   [selector, name]. Every name is a bold entry in the recipe, which says
 *         what to do about it.
 */
export const PLATFORMS = {
  webflow: {
    name: 'Webflow',
    recipe: 'webflow.md',
    marks: ['html[data-wf-page]', 'html[data-wf-site]', 'meta[name=generator][content^="Webflow"]'],
    hosts: /(^|\.)(website-files\.com|webflow\.(com|io))$|^d3e54v103j8qbb\.cloudfront\.net$/,
    watch: [
      ['.w-nav', 'Menu'],
      ['.w-dropdown', 'Dropdowns'],
      ['.w-tabs', 'Tabs'],
      ['.w-slider', 'Sliders'],
      ['.w-lightbox', 'Lightboxes'],
      ['.w-background-video', 'Background videos'],
      ['[data-w-id]', 'Classic interactions'],
      ['script[src*="/gsap/"]', 'GSAP interactions'],
      ['.w-form', 'Forms'],
      ['.w-dyn-list', 'CMS lists'],
      ['.w-pagination-next', 'Paged lists'],
      ['.w-condition-invisible, .w-dyn-bind-empty', 'Hidden by a condition'],
      ['a.w-webflow-badge', 'Badge'],
    ],
  },
  framer: {
    name: 'Framer',
    recipe: 'framer-and-motion.md',
    marks: ['[data-framer-hydrate-v2]', 'script[type="framer/appear"]', 'meta[name=generator][content^="Framer"]'],
    hosts: /(^|\.)((framerusercontent|framerstatic)\.com|framer\.(com|app|website))$/,
    watch: [
      ['.ssr-variant', 'Repeated sections'],
      ['[data-framer-appear-id]', 'Entrance animations'],
      ['[data-framer-background-image-wrapper]', 'Layered pictures'],
      ['[data-framer-cursor]', 'Custom cursor'],
      ['form', 'Forms'],
      ['video', 'Videos'],
      ['#__framer-badge-container', 'Badge'],
    ],
  },
  wordpress: {
    name: 'WordPress',
    recipe: 'wordpress.md',
    // Files of a theme or plugin, not of /uploads/: a site built with something else may show those.
    marks: [
      'meta[name=generator][content^="WordPress"]', 'link[rel="https://api.w.org/"]',
      ...['/wp-includes/', '/wp-content/themes/', '/wp-content/plugins/'].flatMap((path) => [`script[src*="${path}"]`, `link[rel~=stylesheet][href*="${path}"]`]),
    ],
    hosts: /(^|\.)(wp\.com|w\.org)$/,
    watch: [
      ['.elementor-element', 'Elementor'],
      ['.et_pb_section', 'Divi'],
      ['.wpb_row', 'WPBakery'],
      ['.fl-builder-content', 'Beaver Builder'],
      ['.wp-site-blocks', 'Block theme'],
      ['.elementor-invisible', 'Entrance animations'],
      ['[data-elementor-type=popup]', 'Popups'],
      ['script[type="text/rocketlazyloadscript"]', 'Delayed scripts'],
      ['img[data-src], img[data-lazy-src], [data-bg]', 'Lazy pictures'],
      ['.swiper, .elementor-swiper', 'Sliders'],
      ['.wp-block-navigation__responsive-container, .elementor-menu-toggle, .menu-toggle', 'Menu'],
      ['.wpcf7-form, .elementor-form, .wpforms-form, form[action*="admin-ajax.php"]', 'Forms'],
      ['.woocommerce', 'WooCommerce'],
    ],
  },
};

/** Public libraries: loading them from the same place as the original is not using the original. */
const SHARED = /(^|\.)((fonts|ajax|maps)\.googleapis\.com|gstatic\.com|typekit\.net|fontshare\.com|fontawesome\.com|cdnjs\.cloudflare\.com|jsdelivr\.net|unpkg\.com|code\.jquery\.com|esm\.sh|youtube\.com|ytimg\.com|vimeo\.com|vimeocdn\.com)$/;

// ---------------------------------------------------------------- widths

/**
 * The widths at which a media query switches, each as the last whole width below
 * it: "(max-width: 991px)" and "(min-width: 992px)" are both 991.
 */
export function switchesIn(media) {
  if (/^\s*(?:only\s+)?print\b/i.test(media)) return [];
  const found = [];
  const add = (number, unit, included) => {
    const px = Number(number) * (unit.toLowerCase() === 'px' ? 1 : 16);
    found.push(included ? Math.floor(px) : Math.ceil(px) - 1);
  };
  const size = String.raw`([\d.]+)(px|r?em)`;
  const each = (pattern) => media.matchAll(new RegExp(pattern, 'gi'));
  for (const [, side, number, unit] of each(String.raw`(?<![\w-])(min|max)-width\s*:\s*${size}`)) add(number, unit, side.toLowerCase() === 'max');
  for (const [, sign, number, unit] of each(String.raw`(?<![\w-])width\s*([<>]=?)\s*${size}`)) add(number, unit, sign === '<=' || sign === '>');
  for (const [, number, unit, sign] of each(String.raw`${size}\s*([<>]=?)\s*width(?![\w-])`)) add(number, unit, sign === '>=' || sign === '<');
  return [...new Set(found)].filter((width) => width > 0 && width < 4000);
}

/** `used` is a list of [media query, how many of its rules the page uses]. The heaviest widths come first. */
export function rankSwitches(used) {
  const weight = new Map();
  for (const [media, rules] of used) for (const width of switchesIn(media)) weight.set(width, (weight.get(width) ?? 0) + rules);
  return [...weight].filter(([, rules]) => rules > 0).sort(([a, x], [b, y]) => y - x || b - a).map(([width, rules]) => ({ width, rules }));
}

/** Both sides of every switch: a clone that switches elsewhere looks right on one side of it. */
export function widthsToCompare(switches) {
  const both = switches.filter((width) => width >= 320 && width < 1920).flatMap((width) => [width + 1, width]);
  return [...new Set([1440, 390, ...both])].sort((a, b) => b - a);
}

// ---------------------------------------------------------------- the clone

const bareHost = (host) => host.replace(/^www\./, '');
const within = (host, parent) => host === parent || host.endsWith(`.${parent}`);

/** Every address in a srcset. Framer writes no space after the comma. */
export const readSrcset = (text) => text.split(/\s+[\d.]+[wx]\s*(?:,|$)|,\s+/).map((part) => part.trim()).filter(Boolean);

/**
 * What the clone still uses of the original. Both sides are { files, forms }:
 * the addresses it loads or names, and where its forms send to.
 */
export function leftovers(clone, original, originalUrl) {
  const home = bareHost(new URL(originalUrl).host);
  const problems = new Map();
  const shared = new Set();
  const add = (kind, url) => problems.set(`${kind} ${url}`, { kind, url });
  const ownerOf = (url) => {
    const { host } = new URL(url);
    if (within(bareHost(host), home)) return 'the original site';
    return Object.values(PLATFORMS).find(({ hosts }) => hosts.test(host))?.name;
  };
  const web = (list) => list.filter((url) => /^https?:/.test(url));
  const [files, forms] = [new Set(original.files), new Set(original.forms)];
  for (const url of web(clone.files)) {
    const { host } = new URL(url);
    if (ownerOf(url)) add(`loaded from ${ownerOf(url)}`, url);
    else if (SHARED.test(host)) shared.add(host);
    else if (files.has(url)) add('the same outside file as the original', url);
  }
  for (const url of web(clone.forms)) if (ownerOf(url) || forms.has(url)) add('a form that sends to the original', url);
  return { problems: [...problems.values()], shared: [...shared].sort() };
}
