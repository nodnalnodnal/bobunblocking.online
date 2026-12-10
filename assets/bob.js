// shared stuff for every bob page: header, settings, tab cloak, panic key, offline worker
(() => {
  const GAMES = [
    ['2048', '2048', 'slide tiles, make 2048', 'puzzle'],
    ['adarkroom', 'a dark room', 'text adventure that gets way bigger than it looks', 'story'],
    ['asteroids', 'asteroids', 'the arcade classic', 'arcade'],
    ['astray', 'astray', '3d ball maze', 'puzzle'],
    ['backcountry', 'backcountry', 'wild west bounty hunter fps', 'shooter'],
    ['basketrandom', 'basket random', 'one button basketball chaos, 2 players', 'sports'],
    ['blackholesquare', 'black hole square', 'tap squares into a black hole', 'puzzle'],
    ['bounceback', 'bounce back', 'bullet hell, made for js13k', 'arcade'],
    ['breaklock', 'breaklock', 'mastermind with phone unlock patterns', 'puzzle'],
    ['btd4', 'bloons td 4', 'pop balloons with monkey towers', 'strategy'],
    ['captaincallisto', 'captain callisto', 'space shooter, made for js13k', 'shooter'],
    ['chess', 'chess', 'chess against the computer', 'puzzle'],
    ['chromaincident', 'the chroma incident', 'arena shooter with gamepad support', 'shooter'],
    ['chromedino', 'chrome dino', 'the no internet dino', 'arcade'],
    ['clickerheroes', 'clicker heroes', 'click monsters, hire heroes', 'idle'],
    ['clusterrush', 'cluster rush', 'jump across moving trucks', 'platformer'],
    ['connect3', 'connect 3', 'match colors, clear the board', 'puzzle'],
    ['cookieclicker', 'cookie clicker', 'click the cookie. never stop', 'idle'],
    ['crossyroad', 'crossy road', 'cross the road, dont get hit', 'arcade'],
    ['cubefield', 'cubefield', 'dodge cubes at full speed', 'arcade'],
    ['cubitomayhem', 'cubito mayhem', 'cube platformer chaos', 'platformer'],
    ['cuttherope', 'cut the rope', 'feed om nom the candy', 'puzzle'],
    ['deathrun3d', 'death run 3d', 'fly through a deadly tunnel', 'arcade'],
    ['doodlejump', 'doodle jump', 'jump up forever', 'arcade'],
    ['doom', 'doom', 'the 1993 shareware episode', 'shooter'],
    ['drivemad', 'drive mad', 'monster truck physics levels', 'racing'],
    ['ducklife', 'duck life', 'train your duck, win races', 'sim'],
    ['ducklife2', 'duck life 2', 'world champion duck', 'sim'],
    ['ducklife3', 'duck life 3', 'evolution. breed better ducks', 'sim'],
    ['ducklife4', 'duck life 4', 'train, race, repeat', 'sim'],
    ['ducklife5', 'duck life space', 'duck life, in space', 'sim'],
    ['edgenotfound', 'edge not found', 'weird puzzle about edges', 'puzzle'],
    ['evilglitch', 'evil glitch', 'one screen shooter, made for js13k', 'shooter'],
    ['factoryballsforever', 'factory balls forever', 'paint the ball to match the order', 'puzzle'],
    ['flappy2048', 'flappy 2048', 'flappy bird meets 2048', 'arcade'],
    ['gopherkart', 'gopher kart', 'kart racing with the go gopher', 'racing'],
    ['hexgl', 'hexgl', 'anti gravity racing', 'racing'],
    ['hextris', 'hextris', 'tetris on a spinning hexagon', 'puzzle'],
    ['highwaytraffic', 'highway traffic', 'weave through traffic, dont crash', 'racing'],
    ['konnekt', 'konnekt', 'connect the dots puzzle', 'puzzle'],
    ['learntofly2', 'learn to fly 2', 'launch a penguin as far as you can', 'sim'],
    ['letssurf', 'lets ski', 'endless downhill run', 'arcade'],
    ['mergeroundracers', 'merge round racers', 'merge cars, race laps', 'idle'],
    ['monkeymart', 'monkey mart', 'run a grocery store as a monkey', 'idle'],
    ['motox3m', 'moto x3m', 'dirt bike stunt levels', 'racing'],
    ['ninjavsevilcorp', 'ninja vs evilcorp', 'wall jumping ninja, made for js13k', 'platformer'],
    ['packabunchas', 'packabunchas', 'packing puzzle, made for js13k', 'puzzle'],
    ['pacman', 'ms. pac-man', 'eat dots, dodge ghosts', 'arcade'],
    ['particleclicker', 'particle clicker', 'click particles, discover physics', 'idle'],
    ['pushback', 'push back', 'box pushing puzzle', 'puzzle'],
    ['q1k3', 'q1k3', 'quake in 13kb', 'shooter'],
    ['racer', 'racer', 'retro outrun style driving', 'racing'],
    ['radiusraid', 'radius raid', 'space shooter', 'shooter'],
    ['redball4', 'red ball 4', 'roll the red ball through levels', 'platformer'],
    ['retrobowl', 'retro bowl', 'run an american football team', 'sports'],
    ['retrohaunt', 'retro haunt', 'retro ghost platformer', 'platformer'],
    ['riddleschool2', 'riddle school 2', 'point and click, escape school', 'story'],
    ['roadblocks', 'roadblocks', 'slide the blocks puzzle', 'puzzle'],
    ['rooftopsnipers', 'rooftop snipers', '2 player rooftop gun duel', 'sports'],
    ['shuttledeck', 'shuttledeck', 'tiny space game, made for js13k', 'arcade'],
    ['sleepingbeauty', 'sleeping beauty', 'ascii text adventure', 'story'],
    ['slope', 'slope', 'roll down, dont fall off', 'arcade'],
    ['slope2', 'slope 2', 'slope, again', 'arcade'],
    ['snake', 'google snake', 'the google search snake', 'arcade'],
    ['snowbattle', 'snow battle', 'push everyone off the ice', 'arcade'],
    ['spacecompany', 'space company', 'build a space empire, idle', 'idle'],
    ['spacegarden', 'space garden', 'grow things in space, made for js13k', 'idle'],
    ['spacehuggers', 'space huggers', 'platformer, made for js13k', 'platformer'],
    ['spaceinvaders', 'space invaders', 'the other arcade classic', 'arcade'],
    ['stack', 'stack', 'stack blocks as high as you can', 'arcade'],
    ['stickmanhook', 'stickman hook', 'swing on ropes', 'platformer'],
    ['tetris', 'tetris', 'its tetris', 'puzzle'],
    ['themazeofspacegoblins', 'maze of space goblins', 'retro maze, made for js13k', 'platformer'],
    ['timeshooter', 'time shooter', 'time only moves when you move', 'shooter'],
    ['timeshooter3', 'time shooter 3', 'swat edition', 'shooter'],
    ['tinyfishing', 'tiny fishing', 'catch fish, upgrade your line', 'idle'],
    ['towermaster', 'tower master', 'drop floors, build a tower', 'arcade'],
    ['trimps', 'trimps', 'deep idle strategy', 'idle'],
    ['tunnelrush', 'tunnel rush', 'dodge stuff in a spinning tunnel', 'arcade'],
    ['vex3', 'vex 3', 'stickman platformer, lots of spikes', 'platformer'],
    ['vex4', 'vex 4', 'more spikes', 'platformer'],
    ['vex5', 'vex 5', 'even more spikes', 'platformer'],
    ['vex6', 'vex 6', 'all the spikes', 'platformer'],
    ['webecomewhatwebehold', 'we become what we behold', 'short game about the news', 'story'],
    ['worldshardestgame2', 'worlds hardest game 2', 'red square, blue dots, pain', 'platformer'],
    ['xx142b2exe', 'xx142-b2.exe', 'hack out as an ai virus', 'shooter'],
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

  const DEFAULTS = { theme: 'mint', cloak: 'none', customTitle: '', customIcon: '', panicKey: '`', panicUrl: '/docs/', autoBlank: false };
  const get = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('bob')) }; } catch (e) { return { ...DEFAULTS }; } };
  const set = patch => { const s = { ...get(), ...patch }; try { localStorage.setItem('bob', JSON.stringify(s)); } catch (e) {} applyCloak(); if (patch.theme) applyTheme(); return s; };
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
    const url = new URL(get().panicUrl || DEFAULTS.panicUrl, location.origin).href;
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
      if (launchBlank()) location.replace(new URL(get().panicUrl || DEFAULTS.panicUrl, location.origin).href);
    }, true);
  }

  // ---- offline worker ----
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('/sw.js').catch(() => {});

  // ---- header and footer ----
  const NAV = [['/', 'home'], ['/games/', 'games'], ['/tools/', 'tools'], ['/check/', 'checker'], ['/bookmarklets/', 'bookmarklets'], ['/settings/', 'settings']];
  function header(on) {
    const h = document.createElement('header');
    h.className = 'top';
    h.innerHTML = `<div class="wrap"><a class="brand" href="/"><img src="/assets/bob.png" class="pixel" alt="">bob unblocking co.</a>
      <span class="net" id="bobNet">online</span>
      <nav>${NAV.map(([href, n]) => `<a href="${href}"${n === on ? ' class="on"' : ''}>${n}</a>`).join('')}</nav></div>`;
    document.body.prepend(h);
    const f = document.createElement('footer');
    f.innerHTML = `bob unblocking co. · <code>${esc(get().panicKey || 'none')}</code> panic · <code>/</code> search · <code>r</code> random game · <code>g</code> games · <code>f</code> fullscreen · <a href="https://landon.cool/">landon.cool</a><div class="b88"><a href="/"><img src="/assets/bob88x31.gif" width="88" height="31" alt="bob unblocking co"></a> <a href="https://landon.cool/"><img src="https://landon.cool/assets/buttons/landoncool.gif" width="88" height="31" alt="landon.cool"></a></div>`;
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


  // ---- themes ----
  const THEMES = {
    mint: ['#3ddc97', '#2bb37a', '#111514', '#171d1b'],
    ocean: ['#4cc2ff', '#2a9fe0', '#0f1419', '#151c23'],
    grape: ['#b388ff', '#9061f0', '#130f19', '#1a1522'],
    bubblegum: ['#ff7ac6', '#e85aab', '#170f14', '#20151c'],
    lava: ['#ff7a45', '#e85d2a', '#17110e', '#211813'],
    gold: ['#f5c542', '#d9a822', '#141210', '#1c1915'],
    mono: ['#e8e8e8', '#bdbdbd', '#0e0e0e', '#161616'],
  };
  function applyTheme() {
    const t = THEMES[get().theme] || THEMES.mint, r = document.documentElement.style;
    r.setProperty('--accent', t[0]); r.setProperty('--accent2', t[1]); r.setProperty('--bg', t[2]); r.setProperty('--bg2', t[3]);
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t[2];
  }
  applyTheme();

  // ---- play time ----
  const times = () => store.get('bobTime', {});
  function addTime(id, sec) { const t = times(); t[id] = (t[id] || 0) + sec; store.set('bobTime', t); }
  function fmtTime(sec) {
    sec = Math.floor(sec || 0);
    if (sec < 60) return sec ? '<1m' : '0m';
    const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60);
    return h ? `${h}h ${m}m` : `${m}m`;
  }

  // ---- keyboard shortcuts ----
  addEventListener('keydown', e => {
    const t = e.target;
    if (e.ctrlKey || e.metaKey || e.altKey || (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName)))) return;
    if (e.key === '/') { const q = document.querySelector('[data-search]'); if (q) { e.preventDefault(); q.focus(); } }
    if (e.key === 'g' && !location.pathname.startsWith('/games')) location.href = '/games/';
    if (e.key === 'r') { const g = GAMES[Math.floor(Math.random() * GAMES.length)]; location.href = '/games/?g=' + g[0]; }
  });

  window.BOB = { GAMES, CLOAKS, icon, get, set, store, applyCloak, setTitle, panic, hookFrame, launchBlank, inBlank, header, toast, esc, mb, files, saveGame, unsaveGame, THEMES, applyTheme, times, addTime, fmtTime };
  applyCloak();
})();
