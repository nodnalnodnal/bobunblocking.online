// reports api for bobunblocking.online/check
// people say if a site is blocked or works on their school filter, this counts it
import http from 'node:http';
import fs from 'node:fs';

const PORT = 8080;
const FILE = process.env.DATA || '/data/reports.json';
const ORIGINS = /^https?:\/\/(localhost(:\d+)?|127\.0\.0\.1(:\d+)?|(.+\.)?bobunblocking\.online|(.+\.)?landon\.cool)$/;
const FILTERS = new Set(['goguardian', 'securly', 'lightspeed', 'linewize', 'iboss', 'blocksi', 'umbrella', 'contentkeeper', 'deledao', 'fortinet', 'paloalto', 'hapara', 'other']);
const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const MAX_DOMAINS = 50000;

// { "youtube.com": { "goguardian": [blocked, works, lastReportMs] } }
let db = {};
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
let dirty = false;
setInterval(() => {
  if (!dirty) return;
  dirty = false;
  fs.writeFile(FILE + '.tmp', JSON.stringify(db), e => !e && fs.rename(FILE + '.tmp', FILE, () => {}));
}, 10000);

// one vote per ip per site per filter every 6 hours, and 40 votes an hour per ip total
const voted = new Map(), hourly = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [k, t] of voted) if (now - t > 6 * 3600e3) voted.delete(k);
  hourly.clear();
}, 3600e3);

function clean(s) {
  s = String(s || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0].replace(/:\d+$/, '').replace(/^www\./, '');
  return DOMAIN.test(s) && s.length <= 100 ? s : '';
}

let topCache = null, topAt = 0;
function top() {
  if (topCache && Date.now() - topAt < 60e3) return topCache;
  const rows = Object.entries(db).map(([d, f]) => {
    let b = 0, o = 0;
    for (const v of Object.values(f)) { b += v[0]; o += v[1]; }
    return { d, b, o };
  });
  // only show sites a few people agree on, so one person cant put junk on the front page
  const blocked = rows.filter(r => r.b >= 3 && r.b > r.o * 2).sort((a, b) => b.b - a.b).slice(0, 15);
  const open = rows.filter(r => r.o >= 3 && r.o > r.b * 2).sort((a, b) => b.o - a.o).slice(0, 15);
  topCache = { blocked, open }; topAt = Date.now();
  return topCache;
}

function send(res, code, obj, origin) {
  const h = { 'content-type': 'application/json', 'cache-control': 'no-store' };
  if (origin && ORIGINS.test(origin)) { h['access-control-allow-origin'] = origin; h.vary = 'origin'; }
  res.writeHead(code, h);
  res.end(JSON.stringify(obj));
}

http.createServer((req, res) => {
  const origin = req.headers.origin;
  const url = new URL(req.url, 'http://x');
  const path = url.pathname.replace(/^\/api/, '');
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

  if (req.method === 'OPTIONS') {
    res.writeHead(204, origin && ORIGINS.test(origin) ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' } : {});
    return res.end();
  }

  if (req.method === 'GET' && path === '/check') {
    const d = clean(url.searchParams.get('d'));
    if (!d) return send(res, 400, { error: 'thats not a website' }, origin);
    const f = db[d] || {}, filters = {};
    for (const [k, v] of Object.entries(f)) filters[k] = { b: v[0], o: v[1], t: v[2] };
    return send(res, 200, { d, filters }, origin);
  }

  if (req.method === 'GET' && path === '/top') return send(res, 200, top(), origin);

  if (req.method === 'GET' && path === '/') return send(res, 200, { ok: true, sites: Object.keys(db).length }, origin);

  if (req.method === 'POST' && path === '/report') {
    if (!origin || !ORIGINS.test(origin)) return send(res, 403, { error: 'nope' }, origin);
    let body = '';
    req.on('data', c => { body += c; if (body.length > 2000) req.destroy(); });
    req.on('end', () => {
      let j; try { j = JSON.parse(body); } catch { return send(res, 400, { error: 'bad json' }, origin); }
      const d = clean(j.d), f = String(j.f || ''), b = j.b === true;
      if (!d) return send(res, 400, { error: 'thats not a website' }, origin);
      if (!FILTERS.has(f)) return send(res, 400, { error: 'pick a filter' }, origin);
      if ((hourly.get(ip) || 0) >= 40) return send(res, 429, { error: 'slow down, try again in a bit' }, origin);
      const key = ip + '|' + d + '|' + f;
      if (voted.has(key)) return send(res, 429, { error: 'you already reported this one, thanks' }, origin);
      if (!db[d] && Object.keys(db).length >= MAX_DOMAINS) return send(res, 503, { error: 'too many sites tracked' }, origin);
      voted.set(key, Date.now());
      hourly.set(ip, (hourly.get(ip) || 0) + 1);
      const row = (db[d] ||= {})[f] ||= [0, 0, 0];
      row[b ? 0 : 1]++; row[2] = Date.now();
      dirty = true; topCache = null;
      return send(res, 200, { ok: true }, origin);
    });
    return;
  }

  send(res, 404, { error: 'not here' }, origin);
}).listen(PORT, () => console.log('bob api on ' + PORT));
