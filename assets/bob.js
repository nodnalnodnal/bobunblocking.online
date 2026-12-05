// shared stuff for every bob page: header, settings, tab cloak, panic key, offline worker
(() => {
  const GAMES = [
    ['2048', '2048', 'slide tiles, make 2048'],
    ['adarkroom', 'a dark room', 'text adventure that gets way bigger than it looks'],
    ['astray', 'astray', '3d ball maze'],
    ['backcountry', 'backcountry', 'wild west bounty hunter fps'],
    ['breaklock', 'breaklock', 'mastermind with phone unlock patterns'],
    ['chess', 'chess', 'chess against the computer'],
    ['chromedino', 'chrome dino', 'the no internet dino'],
    ['cookieclicker', 'cookie clicker', 'click the cookie. never stop'],
    ['crossyroad', 'crossy road', 'cross the road, dont get hit'],
    ['cuttherope', 'cut the rope', 'feed om nom the candy'],
    ['doodlejump', 'doodle jump', 'jump up forever'],
    ['doom', 'doom', 'the 1993 shareware episode'],
    ['hexgl', 'hexgl', 'anti gravity racing'],
    ['hextris', 'hextris', 'tetris on a spinning hexagon'],
    ['monkeymart', 'monkey mart', 'run a grocery store as a monkey'],
    ['motox3m', 'moto x3m', 'dirt bike stunt levels'],
    ['q1k3', 'q1k3', 'quake in 13kb'],
    ['radiusraid', 'radius raid', 'space shooter'],
    ['retrobowl', 'retro bowl', 'run an american football team'],
    ['slope', 'slope', 'roll down, dont fall off'],
    ['snake', 'google snake', 'the google search snake'],
    ['stack', 'stack', 'stack blocks as high as you can'],
    ['tetris', 'tetris', 'its tetris'],
    ['tinyfishing', 'tiny fishing', 'catch fish, upgrade your line'],
    ['tunnelrush', 'tunnel rush', 'dodge stuff in a spinning tunnel'],
    ['vex3', 'vex 3', 'stickman platformer, lots of spikes'],
    ['webecomewhatwebehold', 'we become what we behold', 'short game about the news'],
    ['worldshardestgame2', 'worlds hardest game 2', 'red square, blue dots, pain'],
  ];

  const CLOAKS = {
    none: { name: 'off' },
    docs: { name: 'google docs', title: 'Untitled document - Google Docs', icon: 'docs.google.com' },
    classroom: { name: 'google classroom', title: 'Classes', icon: 'classroom.google.com' },
    drive: { name: 'google drive', title: 'My Drive - Google Drive', icon: 'drive.google.com' },
    slides: { name: 'google slides', title: 'Untitled presentation - Google Slides', icon: 'slides.google.com' },
    canvas: { name: 'canvas', title: 'Dashboard', icon: 'instructure.com' },
    clever: { name: 'clever', title: 'Clever | Portal', icon: 'clever.com' },
    khan: { name: 'khan academy', title: 'Dashboard | Khan Academy', icon: 'khanacademy.org' },
    quizlet: { name: 'quizlet', title: 'Your Sets | Quizlet', icon: 'quizlet.com' },
    custom: { name: 'custom' },
  };
  const icon = domain => `https://www.google.com/s2/favicons?sz=64&domain=${domain}`;

  const DEFAULTS = { cloak: 'none', customTitle: '', customIcon: '', panicKey: '`', panicUrl: 'https://classroom.google.com/', autoBlank: false };
  const get = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('bob')) }; } catch (e) { return { ...DEFAULTS }; } };
  const set = patch => { const s = { ...get(), ...patch }; try { localStorage.setItem('bob', JSON.stringify(s)); } catch (e) {} applyCloak(); return s; };
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };

  // ---- tab cloak: swap the tab title and icon for something boring ----
  let realTitle = document.title;
  function applyCloak() {
    const s = get(), c = CLOAKS[s.cloak] || CLOAKS.none;
    let title = realTitle, ic = '/assets/bob.png';
    if (s.cloak === 'custom') { title = s.customTitle || realTitle; ic = s.customIcon || ic; }
    else if (c.title) { title = c.title; ic = icon(c.icon); }
    document.title = title;
    let l = document.querySelector('link[rel~="icon"]');
    if (!l) { l = document.createElement('link'); l.rel = 'icon'; document.head.appendChild(l); }
    l.href = ic;
  }
  function setTitle(t) { realTitle = t; applyCloak(); }

  // ---- panic key: one key and you're on classroom ----
  function panic() {
    const url = get().panicUrl || DEFAULTS.panicUrl;
    try { window.top.location.replace(url); } catch (e) { location.replace(url); }
  }
  function onKey(e) {
    const k = get().panicKey;
    if (!k || e.repeat) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return;
    if (e.key === k) { e.preventDefault(); panic(); }
  }
  addEventListener('keydown', onKey, true);
  // games run in iframes on this site, so the key has to be listened for in there too
  function hookFrame(f) {
    const hook = () => { try { f.contentWindow.addEventListener('keydown', onKey, true); } catch (e) {} };
    f.addEventListener('load', hook); hook();
  }

  // ---- about:blank: the tab shows about:blank and nothing goes in history ----
  function launchBlank(url = location.href) {
    const w = window.open('about:blank', '_blank');
    if (!w) return false;
    const d = w.document;
    d.title = (CLOAKS[get().cloak] || {}).title || 'Google Docs';
    d.body.style.cssText = 'margin:0;height:100vh;overflow:hidden;background:#111514';
    const f = d.createElement('iframe');
    f.src = url;
    f.style.cssText = 'border:0;width:100%;height:100%;display:block';
    f.allow = 'fullscreen; autoplay; gamepad; pointer-lock; clipboard-write';
    f.setAttribute('allowfullscreen', '');
    d.body.appendChild(f);
    return true;
  }
  const inBlank = (() => { try { return window.top !== window && window.top.location.href === 'about:blank'; } catch (e) { return false; } })();
  // browsers only allow popups after a click, so auto mode waits for the first one
  if (get().autoBlank && window.top === window) {
    addEventListener('pointerdown', function go(e) {
      if (e.target.closest && e.target.closest('[data-no-blank]')) return;
      removeEventListener('pointerdown', go, true);
      if (launchBlank()) location.replace(get().panicUrl || DEFAULTS.panicUrl);
    }, true);
  }

  // ---- offline worker ----
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('/sw.js').catch(() => {});

  // ---- header and footer ----
  const NAV = [['/', 'home'], ['/games/', 'games'], ['/check/', 'checker'], ['/bookmarklets/', 'bookmarklets'], ['/settings/', 'settings']];
  function header(on) {
    const h = document.createElement('header');
    h.className = 'top';
    h.innerHTML = `<div class="wrap"><a class="brand" href="/"><img src="/assets/bob.png" class="pixel" alt="">bob unblocking co.</a>
      <span class="net" id="bobNet">online</span>
      <nav>${NAV.map(([href, n]) => `<a href="${href}"${n === on ? ' class="on"' : ''}>${n}</a>`).join('')}</nav></div>`;
    document.body.prepend(h);
    const f = document.createElement('footer');
    f.innerHTML = `bob unblocking co. press <code>${esc(get().panicKey || 'nothing')}</code> to panic. <a href="https://landon.cool/">landon.cool</a>`;
    document.body.appendChild(f);
    const net = () => { const el = document.getElementById('bobNet'); if (!el) return; el.textContent = navigator.onLine ? 'online' : 'offline, saved stuff still works'; el.classList.toggle('off', !navigator.onLine); };
    addEventListener('online', net); addEventListener('offline', net); net();
  }

  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const mb = n => n >= 1e6 ? (n / 1e6).toFixed(1) + ' mb' : Math.max(1, Math.round(n / 1e3)) + ' kb';

  // ---- saving games for offline ----
  const GCACHE = 'bob-games';
  let filesP = null;
  const files = () => filesP || (filesP = fetch('/g/files.json').then(r => r.json()).catch(e => { filesP = null; throw e; }));
  async function saveGame(id, onProgress) {
    const all = (await files())[id];
    if (!all) throw new Error('unknown game');
    const c = await caches.open(GCACHE);
    const list = [...all.files, `/g/${id}/`];
    let done = 0, i = 0, failed = 0;
    async function worker() {
      while (i < list.length) {
        const u = list[i++];
        try {
          if (!(await c.match(u))) { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) await c.put(u, r); else failed++; }
        } catch (e) { failed++; }
        done++; onProgress && onProgress(done / list.length);
      }
    }
    await Promise.all(Array.from({ length: 6 }, worker));
    if (failed) throw new Error(failed + ' files didnt download');
    const s = store.get('bobSaved', {}); s[id] = Date.now(); store.set('bobSaved', s);
  }
  async function unsaveGame(id) {
    const all = (await files())[id];
    const c = await caches.open(GCACHE);
    if (all) await Promise.all([...all.files, `/g/${id}/`].map(u => c.delete(u)));
    const s = store.get('bobSaved', {}); delete s[id]; store.set('bobSaved', s);
  }

  window.BOB = { GAMES, CLOAKS, icon, get, set, store, applyCloak, setTitle, panic, hookFrame, launchBlank, inBlank, header, toast, esc, mb, files, saveGame, unsaveGame };
  applyCloak();
})();
