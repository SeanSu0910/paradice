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
    listen(path, cb, onStatus) {
      let tree = null, es, dead = false, retry;
      const open = () => {
        es = new EventSource(url(path));
        es.addEventListener('put', e => { const { path: p, data } = JSON.parse(e.data); tree = p === '/' ? clean(data) : setAt(tree && typeof tree === 'object' ? tree : {}, p, data); cb(tree); onStatus && onStatus('live'); });
        es.addEventListener('patch', e => { const { path: p, data } = JSON.parse(e.data); tree = tree && typeof tree === 'object' ? tree : {}; for (const k in data) setAt(tree, parts(p).concat(k).join('/'), data[k]); cb(tree); });
        es.addEventListener('cancel', () => onStatus && onStatus('blocked'));
        es.onerror = () => { onStatus && onStatus('offline'); if (es.readyState === 2 && !dead) { clearTimeout(retry); retry = setTimeout(open, 3000); } };
      };
      open();
      return () => { dead = true; clearTimeout(retry); es && es.close(); };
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

export const relay = FIREBASE_URL ? firebaseRelay(FIREBASE_URL) : localRelay();
export const isLive = !!FIREBASE_URL;

export function playerId() {
  const q = new URLSearchParams(location.search).get('pid'); if (q) return 'p' + q.replace(/[^a-z0-9]/gi, '').slice(0, 20);
  try { let id = localStorage.getItem('paradice.pid'); if (!id) { id = 'p' + newKey(); localStorage.setItem('paradice.pid', id); } return id; }
  catch (e) { return 'p' + newKey(); }
}

// Words nobody should see on a projector get blurred until a presenter reveals them.
const BAD = /\b(f+u+c+k\w*|sh[i1]t\w*|b[i1]tch\w*|c+u+n+t\w*|d[i1]ck\w*|pussy|cock\w*|n[i1]gg\w*|fag\w*|retard\w*|slut\w*|whore\w*|porn\w*|sex+y)\b/i;
export const flagged = s => BAD.test(String(s || ''));
