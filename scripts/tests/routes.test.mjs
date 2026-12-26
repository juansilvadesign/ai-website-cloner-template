import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareLists, localPath, matches, mayOpen, readLink, readRobots, readSitemap, readSkip } from '../lib/routes.mjs';

const HOME = 'https://www.studio.com/';
const key = (href, from = HOME) => readLink(href, from, HOME).key;

test('one page has one key, however its address is written', () => {
  for (const href of ['/about', '/about/', 'about/', '/about/index.html', '//www.studio.com/about', 'http://studio.com/about', '/about#team', '/about?utm_source=x&gclid=1', ' /about ', '//studio.com//about//']) {
    assert.equal(key(href), '/about', href);
  }
  for (const href of ['/', '', '#', './', 'https://studio.com', '/index.php', '#/']) assert.equal(key(href), '/', href);
  assert.equal(key('/a%C3%A7%C3%A3o'), key('/ação'));
  assert.equal(key('/a%c3%a7%c3%a3o'), key('/ação'));
  assert.equal(key('../x', 'https://www.studio.com/a/b/c'), '/a/x');
});

test('other pages keep their own key', () => {
  assert.notEqual(key('/About'), key('/about'));
  assert.notEqual(key('/about.html'), key('/about'));
  assert.equal(key('/p?id=2&a=1&utm_medium=x'), '/p?a=1&id=2', 'the order of a query says nothing');
  assert.equal(readLink('/p?id=2', HOME, HOME).group, '/p?id');
  assert.equal(readLink('/p?id=2', HOME, HOME).bare, '/p');
  assert.equal(key('/#/pricing/'), '/#/pricing', 'a hash router: these are pages');
  assert.equal(key('/#!/pricing'), '/#!/pricing');
});

test('what is not a page of this site is told apart', () => {
  const kind = (href) => readLink(href, HOME, HOME).kind;
  assert.equal(kind('https://blog.studio.com/a'), 'outside');
  assert.equal(kind('https://notstudio.com/a'), 'outside');
  assert.equal(kind('/menu.PDF'), 'file');
  assert.equal(kind('/shop?add-to-cart=3'), 'action');
  for (const href of ['mailto:a@b.c', 'tel:1', 'javascript:void(0)', 'https://', 'whatsapp://send']) assert.equal(kind(href), 'none', href);
});

test('every page gets a place of its own in the clone', () => {
  const taken = new Set();
  const places = ['/', '/about', '/about.html', '/blog/post', '/p?id=1', '/p?id=2', '/#/pricing', '/p?q=50%25+off'].map((path) => localPath(path, taken));
  assert.deepEqual(places, ['', 'about/', 'about-html/', 'blog/post/', 'p/id-1/', 'p/id-2/', 'pricing/', 'p/q-50-off/']);
  assert.equal(localPath('/pricing', taken), 'pricing-2/');
});

test('robots.txt: only the rules for everyone, and the longest one wins', () => {
  const { rules, sitemaps } = readRobots(`User-agent: BadBot\nDisallow: /\n\nUser-agent: Other\nUser-agent: *\nDisallow: /cart # private\nDisallow: /blog/\nAllow: /blog/open\nDisallow: /*.php$\nDisallow:\nSitemap: https://studio.com/map.xml\n`);
  assert.deepEqual(sitemaps, ['https://studio.com/map.xml']);
  const open = (path) => mayOpen(rules, path);
  assert.ok(open('/') && open('/about') && open('/blog/open-day') && open('/a.phpx'));
  assert.ok(!open('/cart') && !open('/cart/items') && !open('/blog/post') && !open('/x/a.php'));
  assert.ok(mayOpen([], '/anything'));
});

test('a sitemap gives pages, not the images inside them', () => {
  const map = readSitemap(`<?xml version="1.0"?><urlset xmlns="x"><url><loc> https://studio.com/a?x=1&amp;y=2 </loc><image:image><image:loc>https://studio.com/a.jpg</image:loc></image:image></url><url><loc><![CDATA[https://studio.com/b]]></loc></url></urlset>`);
  assert.deepEqual(map, { index: false, urls: ['https://studio.com/a?x=1&y=2', 'https://studio.com/b'] });
  assert.equal(readSitemap('<sitemapindex><sitemap><loc>https://studio.com/1.xml</loc></sitemap></sitemapindex>').index, true);
  assert.equal(readSitemap('<!doctype html><title>Not found</title>'), null);
});

test('a page is left out only with a reason, and only where the pattern says', () => {
  assert.deepEqual(readSkip('/blog/*: posts share one layout: the first is enough'), { pattern: '/blog/*', why: 'posts share one layout: the first is enough' });
  for (const text of ['/blog/*', '/blog/*:', '/blog/*: ', 'blog: x']) assert.equal(readSkip(text), null, text);
  assert.ok(matches('/blog/*', '/blog/a/b') && !matches('/blog/*', '/blog') && !matches('/blog', '/blog/a') && !matches('/a.b', '/axb'));
  assert.ok(matches('/p?id=*', '/p?id=1') && !matches('/p?id=*', '/'));
});

test('a list is compared by address, and a page nobody could read is not gone', () => {
  const page = (path) => ({ path });
  const left = [{ path: '/old', why: 'answers HTTP 404' }, { path: '/slow', why: 'timed out', undecided: true }];
  const { missing, gone } = compareLists([page('/'), page('/old'), page('/slow')], [page('/'), page('/new')], left);
  assert.deepEqual(missing.map(({ path }) => path), ['/new']);
  assert.deepEqual(gone.map(({ path, now }) => [path, now]), [['/old', 'answers HTTP 404']]);
});
