// move game progress between computers. every game on bob shares one origin, so
// all their saves live in this site's localStorage and indexeddb. this dumps
// both to a file and puts them back
(() => {
  const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const b64 = buf => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };

  // json can't hold binary, so tag anything special
  async function enc(v) {
    if (v === null || typeof v !== 'object') return v;
    if (v instanceof ArrayBuffer) return { $t: 'ab', d: b64(v) };
    if (ArrayBuffer.isView(v)) return { $t: 'ta', c: v.constructor.name, d: b64(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)) };
    if (v instanceof Blob) return { $t: 'blob', type: v.type, d: b64(await v.arrayBuffer()) };
    if (v instanceof Date) return { $t: 'date', v: v.getTime() };
    if (Array.isArray(v)) return Promise.all(v.map(enc));
    const o = {};
    for (const k of Object.keys(v)) o[k] = await enc(v[k]);
    return '$t' in v ? { $t: 'obj', v: o } : o;
  }
  function dec(v) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(dec);
    switch (v.$t) {
      case 'ab': return unb64(v.d);
      case 'ta': { const C = globalThis[v.c] || Uint8Array; return C === DataView ? new DataView(unb64(v.d)) : new C(unb64(v.d)); }
      case 'blob': return new Blob([unb64(v.d)], { type: v.type });
      case 'date': return new Date(v.v);
      case 'obj': { const o = {}; for (const k of Object.keys(v.v)) o[k] = dec(v.v[k]); return o; }
    }
    const o = {};
    for (const k of Object.keys(v)) o[k] = dec(v[k]);
    return o;
  }

  async function dump() {
    const out = { bob: 1, at: Date.now(), ls: {}, idb: [] };
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); out.ls[k] = localStorage.getItem(k); }
    const dbs = indexedDB.databases ? await indexedDB.databases() : [];
    for (const { name } of dbs) {
      if (!name) continue;
      const db = await req(indexedDB.open(name));
      const stores = [];
      for (const sn of db.objectStoreNames) {
        const st = db.transaction(sn, 'readonly').objectStore(sn);
        const meta = { name: sn, keyPath: st.keyPath, autoIncrement: st.autoIncrement, indexes: [...st.indexNames].map(n => { const ix = st.index(n); return { name: n, keyPath: ix.keyPath, unique: ix.unique, multiEntry: ix.multiEntry }; }) };
        const [keys, vals] = await Promise.all([req(st.getAllKeys()), req(st.getAll())]);
        meta.rows = await Promise.all(keys.map(async (k, i) => [await enc(k), await enc(vals[i])]));
        stores.push(meta);
      }
      out.idb.push({ name, version: db.version, stores });
      db.close();
    }
    return out;
  }

  async function restore(data) {
    if (!data || data.bob !== 1) throw new Error('thats not a bob save file');
    for (const [k, v] of Object.entries(data.ls || {})) { try { localStorage.setItem(k, v); } catch (e) {} }
    for (const d of data.idb || []) {
      await new Promise(ok => { const r = indexedDB.deleteDatabase(d.name); r.onsuccess = r.onerror = r.onblocked = ok; });
      const open = indexedDB.open(d.name, d.version || 1);
      open.onupgradeneeded = () => {
        const db = open.result;
        for (const s of d.stores) {
          const st = db.createObjectStore(s.name, { keyPath: s.keyPath === null ? undefined : s.keyPath, autoIncrement: s.autoIncrement });
          for (const ix of s.indexes) st.createIndex(ix.name, ix.keyPath, { unique: ix.unique, multiEntry: ix.multiEntry });
        }
      };
      const db = await req(open);
      for (const s of d.stores) {
        if (!s.rows.length) continue;
        const tx = db.transaction(s.name, 'readwrite'), st = tx.objectStore(s.name);
        for (const [k, v] of s.rows) s.keyPath === null ? st.put(dec(v), dec(k)) : st.put(dec(v));
        await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = () => no(tx.error); });
      }
      db.close();
    }
  }

  async function download() {
    const data = await dump();
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `bob-saves-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return { size: blob.size, dbs: data.idb.length, keys: Object.keys(data.ls).length };
  }

  window.BOBSAVES = { dump, restore, download };
})();
