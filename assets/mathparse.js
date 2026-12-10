// small math parser for the calculator and grapher. turns "2sin(x)^2 + 3x" into a
// function without eval. supports + - * / ^ % ! ( ), implicit multiply, functions and constants
(() => {
  const FN = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs,
    ln: Math.log, log: Math.log10, log2: Math.log2, exp: Math.exp, floor: Math.floor, ceil: Math.ceil,
    round: Math.round, sign: Math.sign,
  };
  const TRIG = new Set(['sin', 'cos', 'tan']), ATRIG = new Set(['asin', 'acos', 'atan']);
  const CONST = { pi: Math.PI, e: Math.E, tau: Math.PI * 2, phi: (1 + Math.sqrt(5)) / 2 };
  const fact = n => { if (n < 0 || !Number.isInteger(n)) return NaN; if (n > 170) return Infinity; let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };

  function tokenize(s) {
    s = s.replace(/\s+/g, '').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/−/g, '-');
    const out = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      const num = s.slice(i).match(/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i);
      if (num) { out.push({ t: 'n', v: parseFloat(num[0]) }); i += num[0].length; continue; }
      const id = s.slice(i).match(/^[a-z]+\d*/i);
      if (id) {
        let w = id[0].toLowerCase();
        // split things like "xsin" or "pix" into known pieces
        while (w) {
          if (/^\d/.test(w)) { out.push({ t: 'n', v: parseFloat(w) }); break; }
          const names = [...Object.keys(FN), ...Object.keys(CONST), 'ans', 'x'].sort((a, b) => b.length - a.length);
          const hit = names.find(n => w.startsWith(n));
          if (!hit) throw new Error(`dont know "${w}"`);
          out.push(FN[hit] ? { t: 'f', v: hit } : { t: 'id', v: hit });
          w = w.slice(hit.length);
        }
        i += id[0].length; continue;
      }
      if ('+-*/^%!(),'.includes(c)) { out.push({ t: 'o', v: c }); i++; continue; }
      throw new Error(`what is "${c}"`);
    }
    // implicit multiplication: 2x, 2(x), (a)(b), x sin(x), 3pi
    const res = [];
    for (let k = 0; k < out.length; k++) {
      const a = res[res.length - 1], b = out[k];
      const endsValue = a && (a.t === 'n' || a.t === 'id' || (a.t === 'o' && (a.v === ')' || a.v === '!')));
      const startsValue = b.t === 'n' || b.t === 'id' || b.t === 'f' || (b.t === 'o' && b.v === '(');
      if (endsValue && startsValue) res.push({ t: 'o', v: '*' });
      res.push(b);
    }
    return res;
  }

  // recursive descent: expr -> term (+|- term)*, term -> unary (*|/|% unary)*, unary -> -unary | power, power -> postfix (^ unary)?
  function compile(src) {
    const toks = tokenize(src);
    let p = 0;
    const peek = () => toks[p], eat = v => { const t = toks[p]; if (!t || t.v !== v) throw new Error(`expected ${v}`); p++; };
    function expr() {
      let l = term();
      while (peek() && (peek().v === '+' || peek().v === '-')) { const op = toks[p++].v, r = term(), a = l; l = op === '+' ? (s => a(s) + r(s)) : (s => a(s) - r(s)); }
      return l;
    }
    function term() {
      let l = unary();
      while (peek() && '*/%'.includes(peek().v) && peek().t === 'o') {
        const op = toks[p++].v, r = unary(), a = l;
        l = op === '*' ? (s => a(s) * r(s)) : op === '/' ? (s => a(s) / r(s)) : (s => a(s) % r(s));
      }
      return l;
    }
    function unary() {
      if (peek() && peek().v === '-') { p++; const u = unary(); return s => -u(s); }
      if (peek() && peek().v === '+') { p++; return unary(); }
      return power();
    }
    function power() {
      const b = postfix();
      if (peek() && peek().v === '^') { p++; const e = unary(); return s => Math.pow(b(s), e(s)); }
      return b;
    }
    function postfix() {
      let v = atom();
      while (peek() && peek().v === '!') { p++; const a = v; v = s => fact(a(s)); }
      return v;
    }
    function atom() {
      const t = toks[p++];
      if (!t) throw new Error('unfinished');
      if (t.t === 'n') return () => t.v;
      if (t.t === 'id') {
        if (t.v === 'x') return s => s.x;
        if (t.v === 'ans') return s => s.ans || 0;
        return () => CONST[t.v];
      }
      if (t.t === 'f') {
        const f = FN[t.v];
        let arg;
        if (peek() && peek().v === '(') { p++; arg = expr(); eat(')'); } else arg = power();
        if (TRIG.has(t.v)) return s => f(s.deg ? arg(s) * Math.PI / 180 : arg(s));
        if (ATRIG.has(t.v)) return s => { const r = f(arg(s)); return s.deg ? r * 180 / Math.PI : r; };
        return s => f(arg(s));
      }
      if (t.v === '(') { const e = expr(); if (peek() && peek().v === ')') p++; return e; }
      throw new Error(`unexpected "${t.v}"`);
    }
    if (!toks.length) throw new Error('empty');
    const fn = expr();
    if (p < toks.length) throw new Error(`unexpected "${toks[p].v}"`);
    return fn;
  }

  function fmt(n) {
    if (typeof n !== 'number' || isNaN(n)) return 'error';
    if (!isFinite(n)) return n > 0 ? 'infinity' : '-infinity';
    if (Math.abs(n) < 1e-12) return '0';
    const a = Math.abs(n);
    if (a >= 1e15 || a < 1e-6) return n.toExponential(8).replace(/\.?0+e/, 'e');
    return String(parseFloat(n.toPrecision(12)));
  }

  window.MATH = { compile, fmt, eval: (src, scope = {}) => compile(src)(scope) };
})();
