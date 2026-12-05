// Tiny live relay. With a Firebase Realtime Database URL it uses Firebase's REST + streaming API
// (no SDK, no sign-in). Without one it runs a same-browser demo through localStorage, for testing.
import { FIREBASE_URL } from './config.js';

const clean = v => JSON.parse(JSON.stringify(v ?? null));
const parts = p => p.split('/').filter(Boolean);
function getAt(tree, path) { let o = tree; for (const k of parts(path)) { if (o == null || typeof o !== 'object') return null; o = o[k]; } return o ?? null; }
function setAt(tree, path, val) {
  const ks = parts(path); if (!ks.length) return clean(val) ?? {};
  let o = tree; for (let i = 0; i < ks.length - 1; i++) { if (typeof o[ks[i]] !== 'object' || o[ks[i]] === null) o[ks[i]] = {}; o = o[ks[i]]; }
  if (val === null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = clean(val);
  return tree;
}
const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function firebaseRelay(base) {
  base = base.replace(/\/+$/, '');
  const url = p => `${base}/${parts(p).join('/')}.json`;
  return {
    mode: 'firebase',
    // A live stream, plus a backup: phones often let a stream go quiet without any error
    // (screen dims, switching apps, wifi to data). So we also re-check the data every few
    // seconds, restart a stream that has been silent too long, and re-check when the page comes back.
    listen(path, cb, onStatus, opts = {}) {
      let tree = null, es, dead = false, retry, last = Date.now(), seen = '';
      const emit = () => { const j = JSON.stringify(tree); if (j === seen) return; seen = j; cb(tree); };
      const open = () => {
        try { es && es.close(); } catch (e) {}
        last = Date.now();
        es = new EventSource(url(path));
        es.onopen = () => { last = Date.now(); };
        es.addEventListener('put', e => { last = Date.now(); const { path: p, data } = JSON.parse(e.data); tree = p === '/' ? clean(data) : setAt(tree && typeof tree === 'object' ? tree : {}, p, data); emit(); onStatus && onStatus('live'); });
        es.addEventListener('patch', e => { last = Date.now(); const { path: p, data } = JSON.parse(e.data); tree = tree && typeof tree === 'object' ? tree : {}; for (const k in data) setAt(tree, parts(p).concat(k).join('/'), data[k]); emit(); });
        es.addEventListener('keep-alive', () => { last = Date.now(); });
        es.addEventListener('cancel', () => onStatus && onStatus('blocked'));
        es.onerror = () => { onStatus && onStatus('offline'); if (es.readyState === 2 && !dead) { clearTimeout(retry); retry = setTimeout(open, 2000); } };
      };
      const poll = async () => {
        if (dead || document.hidden) return;
        try {
          const r = await fetch(url(path) + '?t=' + Date.now(), { cache: 'no-store' });
          if (!r.ok || dead) return;
          tree = clean(await r.json()); emit(); onStatus && onStatus('live');
        } catch (e) {}
      };
      open();
      const watch = setInterval(() => { if (!dead && !document.hidden && Date.now() - last > 40000) open(); }, 5000);
      const timer = opts.poll ? setInterval(poll, opts.poll) : null;
      const back = () => { if (document.hidden || dead) return; poll(); if (!es || es.readyState === 2 || Date.now() - last > 40000) open(); };
      document.addEventListener('visibilitychange', back);
      addEventListener('pageshow', back); addEventListener('online', back); addEventListener('focus', back);
      return () => { dead = true; clearTimeout(retry); clearInterval(watch); clearInterval(timer); document.removeEventListener('visibilitychange', back); removeEventListener('pageshow', back); removeEventListener('online', back); removeEventListener('focus', back); try { es && es.close(); } catch (e) {} };
    },
    async set(path, val) { const r = await fetch(url(path), { method: 'PUT', body: JSON.stringify(val) }); if (!r.ok) throw new Error('write ' + r.status); },
    async push(path, val) { const r = await fetch(url(path), { method: 'POST', body: JSON.stringify(val) }); if (!r.ok) throw new Error('write ' + r.status); },
    async remove(path, keepalive) { await fetch(url(path), { method: 'DELETE', keepalive: !!keepalive }); }
  };
}

function localRelay() {
  const KEY = 'paradice.localdb';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const subs = new Set();
  let bc = null; try { bc = new BroadcastChannel('paradice'); bc.onmessage = () => notify(); } catch (e) {}
  addEventListener('storage', e => { if (e.key === KEY) notify(); });
  const notify = () => { const t = load(); subs.forEach(s => s(t)); };
  const write = fn => { const t = load(); fn(t); try { localStorage.setItem(KEY, JSON.stringify(t)); } catch (e) {} bc && bc.postMessage(1); notify(); };
  return {
    mode: 'local',
    listen(path, cb, onStatus) { const s = t => cb(clean(getAt(t, path))); subs.add(s); setTimeout(() => { s(load()); onStatus && onStatus('local'); }, 0); return () => subs.delete(s); },
    async set(path, val) { write(t => setAt(t, path, val)); },
    async push(path, val) { write(t => setAt(t, parts(path).concat(newKey()).join('/'), val)); },
    async remove(path) { write(t => setAt(t, path, null)); }
  };
}

// The editor's preview (?draft) never touches the real rooms.
const draft = new URLSearchParams(location.search).has('draft');
export const isLive = !!FIREBASE_URL && !draft;
export const relay = isLive ? firebaseRelay(FIREBASE_URL) : localRelay();

export function playerId() {
  const q = new URLSearchParams(location.search).get('pid'); if (q) return 'p' + q.replace(/[^a-z0-9]/gi, '').slice(0, 20);
  try { let id = localStorage.getItem('paradice.pid'); if (!id) { id = 'p' + newKey(); localStorage.setItem('paradice.pid', id); } return id; }
  catch (e) { return 'p' + newKey(); }
}
