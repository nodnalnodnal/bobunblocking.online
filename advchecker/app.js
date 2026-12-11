// advanced filter checker - bob unblocking co.
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = d => `https://www.google.com/s2/favicons?sz=32&domain=${encodeURIComponent(d)}`;
const API = 'https://api.bobunblocking.online';
const FILTERS = { goguardian: 'goguardian', securly: 'securly', lightspeed: 'lightspeed', linewize: 'linewize', iboss: 'iboss', blocksi: 'blocksi', umbrella: 'cisco umbrella', contentkeeper: 'contentkeeper', deledao: 'deledao', fortinet: 'fortinet', paloalto: 'palo alto', hapara: 'hapara', other: 'other / not sure' };
const FAIL = new Set(['blocked', 'timeout', 'intercept']);

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
let toastT;
function toast(msg, ms = 2600) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, ms); }

function clean(s) {
  s = String(s || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0].replace(/:\d+$/, '').replace(/^\*\./, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s) && s.length <= 253 ? s : '';
}

// ---------- model ----------
// ALL_HOSTS keeps list order so share links can be a single status string
const ALL_HOSTS = [];
const PLATS = [];        // every platform incl. custom
const HOST_PLATS = {};   // host -> [platform ids]
function addPlat(cat, p, i) {
  const plat = { id: `${cat.id}:${i}`, cat: cat.id, n: p.n, d: p.d, eps: p.e.map(s => { const [h, role, img] = s.split('|'); return { h, role: role || 'site', img: img === 'i' }; }) };
  PLATS.push(plat);
  for (const e of plat.eps) {
    if (cat.id !== 'custom' && !ALL_HOSTS.includes(e.h)) ALL_HOSTS.push(e.h);
    (HOST_PLATS[e.h] ||= []).push(plat.id);
  }
  return plat;
}
CATEGORIES.forEach(c => c.platforms.forEach((p, i) => addPlat(c, p, i)));
const CUSTOM_CAT = { id: 'custom', name: 'your sites', platforms: [] };
function loadCustom() {
  for (let i = PLATS.length - 1; i >= 0; i--) if (PLATS[i].cat === 'custom') {
    for (const e of PLATS[i].eps) HOST_PLATS[e.h] = HOST_PLATS[e.h].filter(id => id !== PLATS[i].id);
    PLATS.splice(i, 1);
  }
  CUSTOM_CAT.platforms = store.get('advCustom', []).map(d => ({ n: d, d, e: [`${d}|site|`] }));
  CUSTOM_CAT.platforms.forEach((p, i) => addPlat(CUSTOM_CAT, p, i));
}
loadCustom();
const cats = () => CUSTOM_CAT.platforms.length ? [CUSTOM_CAT, ...CATEGORIES] : CATEGORIES;
const platById = id => PLATS.find(p => p.id === id);

// results: host -> { s: status, ms }
let results = {};
let shared = null; // set when viewing someone's share link
let hist = store.get('advHistory', []);
const baseline = () => hist.find(h => h.base);

function eff(res, h, base) {
  const r = res[h];
  if (!r) return { s: '' };
  if (FAIL.has(r.s) && base && base.res[h] && FAIL.has(base.res[h][0])) return { s: 'na', ms: r.ms };
  return r;
}

function verdict(p, res = results, base = baseline()) {
  const st = p.eps.map(e => eff(res, e.h, base));
  const running = st.some(x => x.s === 'run');
  const tested = st.filter(x => x.s && x.s !== 'run');
  if (!tested.length) return { v: running ? 'run' : 'untested', st };
  const counted = st.filter(x => x.s && x.s !== 'run' && x.s !== 'na');
  if (!counted.length) return { v: 'na', st };
  const primary = st.find(x => x.s !== 'na');
  const failed = p.eps.filter((e, i) => FAIL.has(st[i].s));
  const open = counted.filter(x => x.s === 'open');
  const ms = open.length ? Math.round(open.reduce((a, x) => a + x.ms, 0) / open.length) : null;
  let v = !failed.length ? 'open' : (primary && primary.s && primary.s !== 'open' && primary.s !== 'run') ? 'blocked' : 'partial';
  return { v, st, failed, open: open.length, total: counted.length, ms, running };
}

// ---------- probing ----------
const settings = Object.assign({ timeout: 7000, conc: 8, retry: 1, img: true, mon: false, monMin: 5 }, store.get('advSettings', {}));
const inflight = new Set();

async function reach(h, path = '/favicon.ico') {
  const ac = new AbortController(); inflight.add(ac);
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ac.abort(); }, settings.timeout);
  const t = performance.now();
  try {
    await fetch(`https://${h}${path}?bob=${Date.now().toString(36)}`, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ac.signal });
    return { s: 'open', ms: Math.round(performance.now() - t) };
  } catch (e) {
    return { s: timedOut ? 'timeout' : 'blocked', ms: Math.round(performance.now() - t), aborted: !timedOut && ac.signal.aborted };
  } finally { clearTimeout(timer); inflight.delete(ac); }
}

// true = real image, false = something else came back, null = couldnt tell
function imageOk(h) {
  return new Promise(res => {
    const img = new Image(); let done = false;
    const fin = v => { if (!done) { done = true; img.src = ''; res(v); } };
    img.referrerPolicy = 'no-referrer';
    img.onload = () => fin(img.naturalWidth > 0);
    img.onerror = () => fin(false);
    setTimeout(() => fin(null), settings.timeout);
    img.src = `https://${h}/favicon.ico?bob=${Date.now().toString(36)}`;
  });
}

async function probe(e) {
  let r;
  for (let a = 0; a <= settings.retry; a++) {
    r = await reach(e.h);
    if (r.s === 'open' || r.aborted || stopped) break;
  }
  // bot protection sometimes answers one path in a way the browser hides from us. try another before calling it blocked
  if (r.s === 'blocked' && !stopped) { const r2 = await reach(e.h, '/robots.txt'); if (r2.s === 'open') r = r2; }
  if (r.s === 'open' && e.img && settings.img && !stopped) {
    if (await imageOk(e.h) === false) {
      // one more try before calling it a block page, favicons can be flaky
      if (await imageOk(e.h) === false) r = { s: 'intercept', ms: r.ms };
    }
  }
  return r;
}

// ---------- scanning ----------
let scanning = false, stopped = false, lastScope = null, monTimer = null;

function scopeHosts(scope) {
  const ps = scope === 'all' ? PLATS : scope === 'failed' ? PLATS.filter(p => p.eps.some(e => FAIL.has((results[e.h] || {}).s))) : PLATS.filter(p => p.cat === scope);
  const hs = [];
  for (const p of ps) for (const e of p.eps) if (!hs.some(x => x.h === e.h) && (scope !== 'failed' || FAIL.has((results[e.h] || {}).s))) hs.push(e);
  return hs;
}
const scopeName = s => s === 'all' ? 'everything' : s === 'failed' ? 'retest failed' : (cats().find(c => c.id === s) || {}).name || s;

async function controlsOk() {
  const rs = await Promise.all(CONTROLS.map(h => reach(h)));
  const ok = rs.filter(r => r.s === 'open').length;
  $('nConn').textContent = ok ? `online · ${Math.min(...rs.filter(r => r.s === 'open').map(r => r.ms))}ms` : 'offline?';
  $('nConn').className = ok ? 'c-ok' : 'c-bad';
  return ok > 0;
}

async function scan(scope) {
  if (scanning) return;
  if (shared) exitShared();
  clearTimeout(monTimer);
  scanning = true; stopped = false; lastScope = scope;
  const before = snapshot();
  setBusy(true);
  banner('');
  progress(0, 0, 'checking your connection...');
  if (!await controlsOk()) {
    banner('cant reach google, wikipedia or github, so you probably arent online right now. connect to the network you want to test and try again.');
    scanning = false; setBusy(false); $('prog').hidden = true;
    return;
  }
  const hs = scopeHosts(scope);
  for (const e of hs) { results[e.h] = { s: 'run' }; markHost(e.h); }
  let i = 0, done = 0; const t0 = performance.now();
  progress(0, hs.length);
  await Promise.all(Array.from({ length: Math.min(settings.conc, hs.length) }, async () => {
    while (i < hs.length && !stopped) {
      const e = hs[i++];
      const r = await probe(e);
      results[e.h] = stopped && r.aborted ? (before[e.h] ? { s: before[e.h][0], ms: before[e.h][1] } : undefined) : { s: r.s, ms: r.ms };
      if (!results[e.h]) delete results[e.h];
      done++; markHost(e.h);
      const el = (performance.now() - t0) / done, left = Math.round(el * (hs.length - done) / settings.conc / 1000);
      progress(done, hs.length, `${done}/${hs.length} endpoints${left > 1 ? ` · ~${left}s left` : ''}`);
    }
  }));
  // anything never reached because of stop goes back to what it was
  for (const e of hs) if (results[e.h] && results[e.h].s === 'run') { if (before[e.h]) results[e.h] = { s: before[e.h][0], ms: before[e.h][1] }; else delete results[e.h]; markHost(e.h); }
  scanning = false; setBusy(false);
  progress(1, 1, stopped ? 'stopped' : `done in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
  store.set('advLast', snapshot());
  if (!stopped && done) {
    saveHistory(scope);
    if (hist.length > 1) announceChanges(before);
  }
  renderAll();
  if (settings.mon && !stopped) monTimer = setTimeout(() => scan(lastScope || 'all'), settings.monMin * 60000);
}

function stop() { stopped = true; inflight.forEach(ac => ac.abort()); clearTimeout(monTimer); }

function snapshot(res = results) { const o = {}; for (const [h, r] of Object.entries(res)) if (r.s && r.s !== 'run') o[h] = [r.s, r.ms]; return o; }
const unsnap = o => Object.fromEntries(Object.entries(o).map(([h, [s, ms]]) => [h, { s, ms }]));

function announceChanges(before) {
  const ch = diffVerdicts(unsnap(before), results).filter(c => c.from !== 'untested');
  if (!ch.length) { if (settings.mon) toast('re-scanned, nothing changed'); return; }
  const msg = ch.slice(0, 4).map(c => `${c.p.n} is now ${vName(c.to)}`).join(', ') + (ch.length > 4 ? ` +${ch.length - 4} more` : '');
  toast(msg, 6000);
  if (settings.mon) {
    document.title = `(${ch.length}) changed - adv checker`;
    try { if (Notification.permission === 'granted') new Notification('filter checker: something changed', { body: msg }); } catch (e) {}
  }
}

// ---------- ui: controls ----------
function setBusy(b) {
  $('stop').hidden = !b;
  ['scanAll', 'scanSocial', 'customScan'].forEach(id => $(id).disabled = b);
  document.querySelectorAll('.chip, [data-rescan]').forEach(x => x.disabled = b);
  $('scanFailed').disabled = b || !Object.values(results).some(r => FAIL.has(r.s));
}
function progress(done, total, txt) {
  $('prog').hidden = false;
  $('progBar').style.width = (total ? done / total * 100 : 0) + '%';
  $('progTxt').textContent = txt || '';
}
function banner(html) { $('banner').hidden = !html; $('banner').innerHTML = html; }

function renderCats() {
  $('cats').innerHTML = '<span class="small muted" style="align-self:center">scan just:</span>' + cats().map(c => `<button class="chip" data-scan="${c.id}">${esc(c.name.replace(/ \(.*\)/, ''))}</button>`).join('');
  $('nCount').textContent = `${new Set(PLATS.flatMap(p => p.eps.map(e => e.h))).size} across ${PLATS.length} sites`;
}

// ---------- ui: results ----------
const expanded = new Set();
const vName = v => ({ open: 'open', partial: 'partly blocked', blocked: 'blocked', na: 'down everywhere', untested: 'not tested', run: 'testing' }[v] || v);
const vPill = v => `<span class="pill ${v === 'open' ? 'ok' : v === 'blocked' ? 'bad' : v === 'partial' ? 'warn' : ''}">${vName(v)}</span>`;
const sPill = s => ({ open: '<span class="pill ok">open</span>', blocked: '<span class="pill bad">blocked</span>', timeout: '<span class="pill bad">timed out</span>', intercept: '<span class="pill warn">block page</span>', na: '<span class="pill" title="failed in your baseline scan too">down everywhere</span>', run: '<span class="pill">...</span>' }[s] || '<span class="pill">-</span>');

function brokenRoles(p, vd) {
  return [...new Set(vd.failed.map(e => ROLE_NAMES[e.role] || e.role))];
}

function platHTML(p) {
  const vd = verdict(p), v = vd.v;
  let sub;
  if (v === 'untested') sub = `${p.eps.length} endpoint${p.eps.length > 1 ? 's' : ''}`;
  else if (v === 'run') sub = 'testing...';
  else if (v === 'na') sub = 'failed at home too, probably down';
  else {
    sub = `${vd.open}/${vd.total} reachable`;
    if (v === 'partial') sub += ` · broken: ${brokenRoles(p, vd).join(', ')}`;
    else if (v === 'blocked' && vd.open) sub += ' · main site cut off';
    else if (vd.ms != null) sub += ` · ${vd.ms}ms`;
  }
  const dots = p.eps.length > 1 ? `<span class="dots">${vd.st.map(x => `<i class="${x.s}"></i>`).join('')}</span>` : '';
  const open = expanded.has(p.id);
  let body = '';
  if (open) {
    body = `<div class="pbody">${p.eps.map((e, i) => { const x = vd.st[i]; return `<div class="ep"><div style="min-width:0"><code title="${esc(e.h)}">${esc(e.h)}</code><div class="role">${esc(ROLE_NAMES[e.role] || e.role)}${i === 0 ? ' · main' : ''}${e.img ? ' · block-page check' : ''}</div></div><span class="ms">${x.ms != null && x.s ? x.ms + 'ms' : ''}</span>${sPill(x.s)}</div>`; }).join('')}
      <div class="pfoot">
        <button class="btn sm" data-rescan="${p.id}"${scanning ? ' disabled' : ''}>retest</button>
        <a class="btn sm" href="https://${esc(p.eps[0].h)}/" target="_blank" rel="noopener noreferrer">open site</a>
        ${vd.failed && vd.failed.length ? `<button class="btn sm" data-dns="${p.id}">dns lookup</button>` : ''}
        ${p.cat === 'custom' ? `<button class="btn sm" data-rmcustom="${esc(p.d)}">remove</button>` : ''}
        ${v === 'partial' ? `<span class="note">the site loads but ${esc(brokenRoles(p, vd).join(', '))} ${brokenRoles(p, vd).length > 1 ? 'are' : 'is'} cut off, so parts of it wont work.</span>` : ''}
        ${vd.st.some(x => x.s === 'intercept') ? '<span class="note">block page = the request went through but something answered with a page instead of the real file. thats what filters with a "this site is blocked" screen do.</span>' : ''}
        ${vd.st.some(x => x.s === 'timeout') ? '<span class="note">timed out = the network silently dropped it. could also just be very slow wifi, try retest.</span>' : ''}
      </div><div class="dnsout" data-dnsout="${p.id}"></div></div>`;
  }
  return `<div class="plat ${v}" data-pid="${p.id}"><button class="phead" data-toggle="${p.id}" aria-expanded="${open}"><img src="${icon(p.d)}" alt="" loading="lazy"><span class="nm"><b>${esc(p.n)}</b><span>${esc(sub)}</span></span>${dots}${vPill(v)}</button>${body}</div>`;
}

function updatePlat(id) {
  const el = document.querySelector(`[data-pid="${CSS.escape(id)}"]`);
  if (el) el.outerHTML = platHTML(platById(id));
}

const dirty = new Set(); let raf = 0;
function markHost(h) {
  (HOST_PLATS[h] || []).forEach(id => dirty.add(id));
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; dirty.forEach(updatePlat); dirty.clear(); renderSummary(); });
}

function matches(p, q, f) {
  if (q && !(p.n.toLowerCase().includes(q) || p.eps.some(e => e.h.includes(q)))) return false;
  if (f === 'all') return true;
  const v = verdict(p).v;
  return f === v || (f === 'notopen' && (v === 'blocked' || v === 'partial'));
}
const rank = { blocked: 0, partial: 1, na: 3, open: 2, run: 4, untested: 5 };

function renderAll() {
  const q = $('q').value.trim().toLowerCase(), f = $('fStatus').value, sort = $('fSort').value;
  let html = '', any = false;
  for (const c of cats()) {
    let ps = PLATS.filter(p => p.cat === c.id && matches(p, q, f));
    if (!ps.length) continue;
    any = true;
    if (sort === 'name') ps.sort((a, b) => a.n.localeCompare(b.n));
    else if (sort === 'worst' || sort === 'best') {
      ps.sort((a, b) => { const va = verdict(a), vb = verdict(b); const d = rank[va.v] - rank[vb.v] || (va.open / va.total || 0) - (vb.open / vb.total || 0); return sort === 'worst' ? d : -d; });
    } else if (sort === 'fast') ps.sort((a, b) => (verdict(a).ms ?? 1e9) - (verdict(b).ms ?? 1e9));
    const vs = PLATS.filter(p => p.cat === c.id).map(p => verdict(p).v);
    const cnt = k => vs.filter(v => v === k).length;
    const meta = vs.some(v => v !== 'untested') ? `<span class="small"><span class="c-ok">${cnt('open')} open</span> · <span class="c-warn">${cnt('partial')} partly</span> · <span class="c-bad">${cnt('blocked')} blocked</span></span>` : '';
    html += `<div class="cat"><div class="cathead"><h2>${esc(c.name)}</h2>${c.deep ? '<span class="pill ok">deep scan</span>' : ''}${meta}</div><div class="plats">${ps.map(platHTML).join('')}</div></div>`;
  }
  $('results').innerHTML = any ? html : '<p class="muted">nothing matches that</p>';
  renderSummary();
  setBusy(scanning);
}

function stats(res = results, base = baseline()) {
  const vs = PLATS.map(p => ({ p, ...verdict(p, res, base) }));
  const c = k => vs.filter(x => x.v === k).length;
  const open = c('open'), part = c('partial'), blk = c('blocked'), tot = open + part + blk;
  const hosts = Object.entries(res).filter(([h, r]) => r.s && r.s !== 'run').map(([h]) => eff(res, h, base));
  const counted = hosts.filter(x => x.s !== 'na'), reach = counted.filter(x => x.s === 'open');
  return { vs, open, part, blk, tot, score: tot ? Math.round((open + part * .5) / tot * 100) : 0, epOpen: reach.length, epTot: counted.length, intercept: hosts.filter(x => x.s === 'intercept').length, ms: reach.length ? Math.round(reach.reduce((a, x) => a + x.ms, 0) / reach.length) : null };
}

function renderSummary() {
  const s = stats();
  $('summary').hidden = !s.tot;
  if (!s.tot) return;
  $('scoreNum').textContent = s.score;
  const ring = $('ringVal');
  ring.style.strokeDashoffset = 326.7 * (1 - s.score / 100);
  ring.style.stroke = s.score >= 75 ? 'var(--accent)' : s.score >= 40 ? 'var(--warn)' : 'var(--bad)';
  $('stOpen').textContent = s.open; $('stPart').textContent = s.part; $('stBlk').textContent = s.blk;
  $('stEp').textContent = `${s.epOpen}/${s.epTot}`; $('stInt').textContent = s.intercept; $('stMs').textContent = s.ms != null ? s.ms + 'ms' : '-';
  $('catbars').innerHTML = cats().map(c => {
    const vs = s.vs.filter(x => x.p.cat === c.id && ['open', 'partial', 'blocked'].includes(x.v));
    if (!vs.length) return '';
    const n = vs.length, o = vs.filter(x => x.v === 'open').length, w = vs.filter(x => x.v === 'partial').length, b = n - o - w;
    return `<div class="cb"><span title="${esc(c.name)}">${esc(c.name.replace(/ \(.*\)/, ''))}</span><span class="bar"><i style="width:${o / n * 100}%"></i><i class="w" style="width:${w / n * 100}%"></i><i class="b" style="width:${b / n * 100}%"></i></span><b>${Math.round(o / n * 100)}%</b></div>`;
  }).join('');
  const social = s.vs.filter(x => x.p.cat === 'social');
  const sb = social.filter(x => x.v === 'blocked').map(x => x.p.n), sp = social.filter(x => x.v === 'partial').map(x => x.p.n), so = social.filter(x => x.v === 'open').map(x => x.p.n);
  const school = s.vs.filter(x => x.p.cat === 'school' && x.v === 'blocked').map(x => x.p.n);
  let t = '';
  if (social.some(x => ['open', 'partial', 'blocked'].includes(x.v))) {
    t += `<p><b>social media:</b> ${so.length ? `<span class="c-ok">${esc(so.join(', '))}</span> fully work. ` : 'none fully work. '}${sp.length ? `<span class="c-warn">${esc(sp.join(', '))}</span> load but are missing pieces. ` : ''}${sb.length ? `<span class="c-bad">${esc(sb.join(', '))}</span> are blocked.` : ''}</p>`;
  }
  if (school.length) t += `<p class="c-warn">heads up: ${esc(school.join(', '))} failed too and those are almost never blocked. the network might be flaky, try retest failed.</p>`;
  if (s.intercept) t += `<p>caught ${s.intercept} block page${s.intercept > 1 ? 's' : ''}, so this network shows a "blocked" screen instead of just dropping the connection.</p>`;
  const b = baseline();
  if (b) t += `<p class="muted">comparing against your baseline from ${new Date(b.t).toLocaleString()}. stuff that failed there too is ignored.</p>`;
  $('verdictTxt').innerHTML = t;
  $('verdictTxt').hidden = !t;
}

// ---------- hist ----------
function saveHistory(scope) {
  const s = stats();
  hist.unshift({ id: Date.now().toString(36), t: Date.now(), scope: scopeName(scope), res: snapshot(), base: false, sum: [s.open, s.part, s.blk, s.score] });
  // never drop the baseline
  while (hist.length > 20) { const i = hist.map(h => h.base).lastIndexOf(false); hist.splice(i, 1); }
  store.set('advHistory', hist);
  renderHistory();
}

function renderHistory() {
  if (!hist.length) { $('history').innerHTML = '<p class="muted small">no scans yet</p>'; return; }
  $('history').innerHTML = `<div class="histwrap"><table class="hist"><tr><th>when</th><th>scanned</th><th>score</th><th>open / partly / blocked</th><th></th></tr>${hist.map(h => `<tr>
    <td>${esc(new Date(h.t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}${h.base ? ' <span class="pill ok">baseline</span>' : ''}</td>
    <td>${esc(h.scope)}</td><td>${h.sum[3]}</td><td><span class="c-ok">${h.sum[0]}</span> / <span class="c-warn">${h.sum[1]}</span> / <span class="c-bad">${h.sum[2]}</span></td>
    <td class="act"><button class="btn sm" data-hload="${h.id}">load</button><button class="btn sm" data-hdiff="${h.id}">compare</button><button class="btn sm" data-hbase="${h.id}">${h.base ? 'unset baseline' : 'baseline'}</button><button class="btn sm" data-hdel="${h.id}">x</button></td></tr>`).join('')}</table></div>`;
}

function diffVerdicts(fromRes, toRes) {
  const base = baseline();
  return PLATS.map(p => ({ p, from: verdict(p, fromRes, base).v, to: verdict(p, toRes, base).v }))
    .filter(c => c.from !== c.to && c.to !== 'untested' && c.to !== 'run' && c.from !== 'run');
}

function showDiff(h) {
  const ch = diffVerdicts(unsnap(h.res), results).filter(c => c.from !== 'untested');
  const grp = (title, list, cls) => list.length ? `<b class="${cls}">${title}</b><ul class="difflist">${list.map(c => `<li class="pill ${cls === 'c-ok' ? 'ok' : cls === 'c-bad' ? 'bad' : 'warn'}">${esc(c.p.n)}: ${vName(c.from)} → ${vName(c.to)}</li>`).join('')}</ul>` : '';
  const worse = ch.filter(c => rank[c.to] < rank[c.from]), better = ch.filter(c => rank[c.to] > rank[c.from]);
  $('diff').hidden = false;
  $('diff').innerHTML = `<div class="section-head"><h2>now vs ${esc(new Date(h.t).toLocaleString())}</h2><button class="btn sm" id="diffClose">close</button></div>` +
    (ch.length ? grp('got blocked since then', worse, 'c-bad') + grp('got unblocked since then', better, 'c-ok') : '<p class="muted small">no differences in sites both scans tested.</p>');
  $('diffClose').onclick = () => $('diff').hidden = true;
}

$('history').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const find = id => hist.find(h => h.id === id);
  if (b.dataset.hload) { if (scanning) return; results = unsnap(find(b.dataset.hload).res); if (shared) exitShared(); renderAll(); toast('loaded that scan'); }
  else if (b.dataset.hdiff) showDiff(find(b.dataset.hdiff));
  else if (b.dataset.hbase) { const h = find(b.dataset.hbase), was = h.base; hist.forEach(x => x.base = false); h.base = !was; store.set('advHistory', hist); renderHistory(); renderAll(); toast(h.base ? 'baseline set. failures that also happened in this scan are now ignored' : 'baseline removed'); }
  else if (b.dataset.hdel) { hist = hist.filter(h => h.id !== b.dataset.hdel); store.set('advHistory', hist); renderHistory(); renderAll(); }
};

// ---------- share / export ----------
const CODE = { open: 'o', blocked: 'b', timeout: 't', intercept: 'i' }, DECODE = { o: 'open', b: 'blocked', t: 'timeout', i: 'intercept' };
function shareLink() {
  const str = ALL_HOSTS.map(h => CODE[(results[h] || {}).s] || '-').join('').replace(/-+$/, '');
  return `${location.origin}${location.pathname}#s=${LIST_VERSION}.${Date.now().toString(36)}.${str}`;
}
function readShare() {
  const m = location.hash.match(/^#s=(\d+)\.([a-z0-9]+)\.([obti-]*)$/);
  if (!m) return false;
  if (+m[1] !== LIST_VERSION) { banner('that share link is from an older version of the checker so it cant be shown. run your own scan instead.'); return false; }
  const res = {};
  [...m[3]].forEach((c, i) => { if (DECODE[c] && ALL_HOSTS[i]) res[ALL_HOSTS[i]] = { s: DECODE[c], ms: null }; });
  shared = { t: parseInt(m[2], 36) };
  results = res;
  banner(`you're looking at someone's shared results from ${esc(new Date(shared.t).toLocaleString())}. <button class="link" id="ownScan">run your own scan</button>`);
  $('ownScan').onclick = () => scan('all');
  return true;
}
function exitShared() { shared = null; results = {}; banner(''); if (location.hash) window.history.replaceState(null, '', location.pathname + location.search); }

function rows() {
  const out = [];
  for (const p of PLATS) { const vd = verdict(p); p.eps.forEach((e, i) => { if (vd.st[i].s) out.push({ category: p.cat, site: p.n, verdict: vd.v, host: e.h, role: e.role, status: vd.st[i].s, ms: vd.st[i].ms ?? '' }); }); }
  return out;
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); toast(msg); } catch (e2) { toast('couldnt copy, your browser blocked it'); } t.remove(); }
}
const hasResults = () => rows().length || (toast('run a scan first'), false);
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
$('exCsv').onclick = () => { if (!hasResults()) return; const r = rows(); download(`filter-scan-${stamp()}.csv`, ['category,site,verdict,host,role,status,ms', ...r.map(x => [x.category, `"${x.site.replace(/"/g, '""')}"`, x.verdict, x.host, x.role, x.status, x.ms].join(','))].join('\n'), 'text/csv'); };
$('exJson').onclick = () => { if (!hasResults()) return; const s = stats(); download(`filter-scan-${stamp()}.json`, JSON.stringify({ tool: 'bobunblocking.online/advchecker', time: new Date().toISOString(), score: s.score, sites: { open: s.open, partial: s.part, blocked: s.blk }, endpoints: rows() }, null, 2), 'application/json'); };
$('exShare').onclick = () => { if (!hasResults()) return; copy(shareLink(), 'share link copied'); };
$('exText').onclick = () => {
  if (!hasResults()) return;
  const s = stats(), by = v => s.vs.filter(x => x.v === v);
  const txt = [`filter scan · ${new Date().toLocaleString()}`, `freedom score: ${s.score}/100 · ${s.epOpen}/${s.epTot} endpoints reachable`,
    by('blocked').length ? `blocked: ${by('blocked').map(x => x.p.n).join(', ')}` : '',
    by('partial').length ? `partly blocked: ${by('partial').map(x => `${x.p.n} (${brokenRoles(x.p, x).join(', ')})`).join(', ')}` : '',
    by('open').length ? `open: ${by('open').map(x => x.p.n).join(', ')}` : '',
    `checked with bobunblocking.online/advchecker`].filter(Boolean).join('\n');
  copy(txt, 'summary copied');
};

// ---------- community reports ----------
$('filter').innerHTML = Object.entries(FILTERS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
$('filter').value = store.get('bobFilter', 'goguardian');
$('filter').onchange = () => store.set('bobFilter', $('filter').value);
let repArmed = false;
$('sendReports').onclick = async () => {
  if (shared) return toast('you can only send reports for your own scan');
  const list = PLATS.filter(p => p.cat !== 'custom').map(p => ({ p, v: verdict(p).v })).filter(x => x.v === 'open' || x.v === 'blocked');
  if (!list.length) return toast('run a scan first');
  if (!repArmed) { repArmed = true; $('sendReports').textContent = `send ${list.length} reports?`; setTimeout(() => { repArmed = false; $('sendReports').textContent = 'send reports'; }, 5000); return; }
  repArmed = false; $('sendReports').disabled = true;
  const f = $('filter').value; let ok = 0, dup = 0, fail = 0;
  for (const [i, x] of list.entries()) {
    $('sendReports').textContent = `sending ${i + 1}/${list.length}`;
    try {
      const r = await fetch(`${API}/report`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ d: x.p.d, f, b: x.v === 'blocked' }), signal: AbortSignal.timeout(6000) });
      r.ok ? ok++ : r.status === 429 ? dup++ : fail++;
      if (r.status === 429 && !/already/.test((await r.json().catch(() => ({}))).error || '')) { fail += list.length - i - 1; break; }
    } catch (e) { fail++; if (fail >= 3 && !ok) break; }
  }
  $('sendReports').disabled = false; $('sendReports').textContent = 'send reports';
  $('repMsg').innerHTML = `${ok ? `<span class="c-ok">${ok} sent, thanks.</span> ` : ''}${dup ? `<span class="muted">${dup} you already reported.</span> ` : ''}${fail ? `<span class="c-bad">${fail} didnt go through${!ok && !dup ? ', the reports server might be down' : ''}.</span>` : ''}`;
};

// ---------- network info ----------
$('ipBtn').onclick = async () => {
  $('nIp').textContent = 'looking...';
  try {
    const j = await (await fetch('https://ipwho.is/', { signal: AbortSignal.timeout(6000) })).json();
    if (!j.success) throw 0;
    $('nIp').textContent = `${j.ip} · ${(j.connection && (j.connection.org || j.connection.isp)) || ''}${j.city ? ' · ' + j.city : ''}`;
  } catch (e) {
    try { const j = await (await fetch('https://api.ipify.org?format=json', { signal: AbortSignal.timeout(6000) })).json(); $('nIp').textContent = j.ip; }
    catch (e2) { $('nIp').textContent = 'ip lookups are blocked'; $('nIp').className = 'c-warn'; }
  }
};
async function dohCheck() {
  const tries = [['google', 'https://dns.google/resolve?name=example.com&type=A', {}], ['cloudflare', 'https://cloudflare-dns.com/dns-query?name=example.com&type=A', { headers: { accept: 'application/dns-json' } }]];
  const ok = (await Promise.all(tries.map(async ([n, u, o]) => { try { const j = await (await fetch(u, { ...o, signal: AbortSignal.timeout(6000) })).json(); return j.Status === 0 ? n : null; } catch (e) { return null; } }))).filter(Boolean);
  $('nDoh').textContent = ok.length ? `works (${ok.join(', ')})` : 'blocked';
  $('nDoh').className = ok.length ? 'c-ok' : 'c-warn';
  $('nDoh').title = ok.length ? 'encrypted dns gets past dns-based filters. set it in your browser if a site is blocked by dns.' : '';
}
async function dnsLookup(p) {
  const out = document.querySelector(`[data-dnsout="${CSS.escape(p.id)}"]`);
  const failed = p.eps.filter(e => FAIL.has((results[e.h] || {}).s));
  out.textContent = 'asking dns.google...';
  const lines = await Promise.all(failed.map(async e => {
    try {
      const j = await (await fetch(`https://dns.google/resolve?name=${encodeURIComponent(e.h)}&type=A`, { signal: AbortSignal.timeout(6000) })).json();
      if (j.Status === 3) return `${e.h}  →  doesnt exist (not a block)`;
      const ips = (j.Answer || []).filter(a => a.type === 1).map(a => a.data);
      return `${e.h}  →  ${ips.length ? ips.slice(0, 3).join(', ') + '  (real site exists, so your network is blocking it)' : 'no address'}`;
    } catch (err) { return `${e.h}  →  cant reach dns.google from here`; }
  }));
  out.textContent = lines.join('\n');
}

// ---------- events ----------
$('scanAll').onclick = () => scan('all');
$('scanSocial').onclick = () => scan('social');
$('scanFailed').onclick = () => scan('failed');
$('stop').onclick = stop;
$('cats').onclick = e => { const b = e.target.closest('[data-scan]'); if (b && !b.disabled) scan(b.dataset.scan); };
$('settingsBtn').onclick = () => { $('settings').hidden = !$('settings').hidden; $('settingsBtn').setAttribute('aria-expanded', !$('settings').hidden); };
$('results').onclick = async e => {
  const t = e.target.closest('[data-toggle],[data-rescan],[data-dns],[data-rmcustom]'); if (!t) return;
  if (t.dataset.toggle) { const id = t.dataset.toggle; expanded.has(id) ? expanded.delete(id) : expanded.add(id); updatePlat(id); }
  else if (t.dataset.rescan) {
    if (scanning) return;
    const p = platById(t.dataset.rescan); scanning = true; stopped = false; setBusy(true);
    for (const ep of p.eps) { results[ep.h] = { s: 'run' }; markHost(ep.h); }
    await Promise.all(p.eps.map(async ep => { const r = await probe(ep); results[ep.h] = { s: r.s, ms: r.ms }; markHost(ep.h); }));
    scanning = false; setBusy(false); store.set('advLast', snapshot()); updatePlat(p.id);
  }
  else if (t.dataset.dns) dnsLookup(platById(t.dataset.dns));
  else if (t.dataset.rmcustom) { store.set('advCustom', store.get('advCustom', []).filter(d => d !== t.dataset.rmcustom)); delete results[t.dataset.rmcustom]; loadCustom(); $('custom').value = store.get('advCustom', []).join('\n'); renderCats(); renderAll(); }
};
$('expandAll').onclick = () => {
  const vis = [...document.querySelectorAll('[data-pid]')].map(x => x.dataset.pid);
  const all = vis.every(id => expanded.has(id));
  vis.forEach(id => all ? expanded.delete(id) : expanded.add(id));
  $('expandAll').textContent = all ? 'expand all' : 'collapse all';
  renderAll();
};
let qT; $('q').oninput = () => { clearTimeout(qT); qT = setTimeout(renderAll, 120); };
$('fStatus').onchange = $('fSort').onchange = renderAll;
document.addEventListener('keydown', e => {
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $('q').focus(); }
  if (e.key === 'Escape' && scanning) stop();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && /changed/.test(document.title)) document.title = 'advanced filter checker - bob unblocking co.'; });

$('custom').value = store.get('advCustom', []).join('\n');
$('customScan').onclick = () => {
  const raw = $('custom').value.split(/[\s,]+/).filter(Boolean);
  const good = [...new Set(raw.map(clean).filter(Boolean))].slice(0, 100), bad = raw.length - raw.map(clean).filter(Boolean).length;
  if (!good.length) return toast('none of those look like websites');
  store.set('advCustom', good); $('custom').value = good.join('\n');
  loadCustom(); renderCats(); renderAll();
  if (bad) toast(`skipped ${bad} that didnt look like websites`);
  scan('custom');
};
$('customClear').onclick = () => { store.get('advCustom', []).forEach(d => delete results[d]); store.set('advCustom', []); $('custom').value = ''; loadCustom(); renderCats(); renderAll(); };

// settings
const saveSettings = () => store.set('advSettings', settings);
$('sTimeout').value = settings.timeout; $('sConc').value = settings.conc; $('sRetry').value = settings.retry;
$('sImg').checked = settings.img; $('sMon').checked = settings.mon; $('sMonMin').value = settings.monMin;
$('sTimeout').onchange = () => { settings.timeout = +$('sTimeout').value; saveSettings(); };
$('sConc').onchange = () => { settings.conc = +$('sConc').value; saveSettings(); };
$('sRetry').onchange = () => { settings.retry = +$('sRetry').value; saveSettings(); };
$('sImg').onchange = () => { settings.img = $('sImg').checked; saveSettings(); };
$('sMonMin').onchange = () => { settings.monMin = +$('sMonMin').value; saveSettings(); };
$('sMon').onchange = () => {
  settings.mon = $('sMon').checked; saveSettings();
  if (settings.mon) {
    try { if (Notification.permission === 'default') Notification.requestPermission(); } catch (e) {}
    if (!scanning && Object.keys(results).length) monTimer = setTimeout(() => scan(lastScope || 'all'), settings.monMin * 60000);
    toast(`will re-scan every ${settings.monMin} min while this tab is open`);
  } else clearTimeout(monTimer);
};

// ---------- start ----------
renderCats();
if (!readShare()) results = unsnap(store.get('advLast', {}));
renderAll(); renderHistory();
controlsOk(); dohCheck();
if (new URLSearchParams(location.search).has('run')) scan(new URLSearchParams(location.search).get('run') || 'all');
