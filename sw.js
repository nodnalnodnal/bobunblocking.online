// keeps bob working offline. the site pages are saved on the first visit, games
// are saved when you play them (or all at once with "save offline")
const SHELL = 'bob-shell-v1';
const GAMES = 'bob-games';
const IDS = ['2048', 'adarkroom', 'astray', 'backcountry', 'breaklock', 'chess', 'chromedino', 'cookieclicker', 'crossyroad', 'cuttherope', 'doodlejump', 'doom', 'hexgl', 'hextris', 'monkeymart', 'motox3m', 'q1k3', 'radiusraid', 'retrobowl', 'slope', 'snake', 'stack', 'tetris', 'tinyfishing', 'tunnelrush', 'vex3', 'webecomewhatwebehold', 'worldshardestgame2'];
const SHELL_FILES = [
  '/', '/games/', '/check/', '/bookmarklets/', '/settings/', '/404.html', '/manifest.webmanifest',
  '/assets/bob.css', '/assets/bob.js', '/assets/bob.png', '/assets/icon-192.png', '/assets/icon-512.png', '/g/files.json',
  ...IDS.map(id => `/assets/thumbs/${id}.jpg`),
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('bob-shell-') && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return;
  if (url.pathname.startsWith('/g/') && url.pathname !== '/g/files.json') e.respondWith(game(e.request, url));
  else e.respondWith(shell(e.request, url));
});

// a block page from a filter comes back from some other site. never save those
const ours = r => !r.url || new URL(r.url).origin === location.origin;

// games never change, so whatever is saved wins. anything new gets saved as it loads
async function game(req, url) {
  const c = await caches.open(GAMES);
  const key = url.origin + url.pathname;
  const hit = await c.match(key) || (url.pathname.endsWith('/') && await c.match(key + 'index.html'));
  if (hit) return hit;
  try {
    const r = await fetch(req);
    if (r.ok && r.status === 200 && ours(r) && !req.headers.has('range')) c.put(key, r.clone());
    return r;
  } catch (err) {
    return new Response('this game isnt saved for offline yet. go back online and hit "save offline" on it.', { status: 503, headers: { 'content-type': 'text/plain' } });
  }
}

// site pages: try the network first so updates show up, fall back to the saved copy
async function shell(req, url) {
  const c = await caches.open(SHELL);
  const key = url.origin + url.pathname;
  try {
    const r = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))]);
    if (r.ok && r.status === 200 && ours(r)) { c.put(key, r.clone()); return r; }
    // a filter that redirects to its block page lands here. the saved copy beats that
    const hit = await c.match(key);
    return hit && !ours(r) ? hit : r;
  } catch (err) {
    const hit = await c.match(key) || await c.match(key.endsWith('/') ? key : key + '/');
    if (hit) return hit;
    if (req.mode === 'navigate') return (await c.match(url.origin + '/404.html')) || Response.error();
    return Response.error();
  }
}
