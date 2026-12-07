import { relay, isLive, playerId } from './live.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pid = playerId();
const app = $('#app');
let code = (location.hash.slice(1) || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
let stop = null, lastKey = '', beat = null, lastT = 0;
const checkIn = () => { if (code.length === 4 && !document.hidden) relay.set(`rooms/${code}/joins/${pid}`, Date.now()).catch(() => status('Can\'t reach the room. Check your connection.', true)); };
addEventListener('pagehide', () => { if (code.length === 4) relay.remove(`rooms/${code}/joins/${pid}`, true).catch(() => {}); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkIn(); });
const mine = (() => { const K = () => 'paradice.mine.' + code; return { get() { try { return JSON.parse(localStorage.getItem(K() + '.' + pid)) || {}; } catch (e) { return {}; } }, set(v) { try { localStorage.setItem(K() + '.' + pid, JSON.stringify(v)); } catch (e) {} } }; })();

function status(t, bad) { const s = $('#status'); s.textContent = t || ''; s.classList.toggle('bad', !!bad); }

function askCode() {
  app.innerHTML = `<div class="card"><h1 style="margin-bottom:10px">Join the discussion</h1><p class="muted">Type the 4-letter room code on the screen.</p><form id="f"><input type="text" id="c" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="ABCD" style="text-transform:uppercase;font:800 30px Outfit,sans-serif;letter-spacing:.2em;text-align:center"><div style="height:12px"></div><button class="big" type="submit">Join</button></form></div>`;
  $('#f').onsubmit = e => { e.preventDefault(); const v = $('#c').value.toUpperCase().replace(/[^A-Z]/g, ''); if (v.length === 4) { code = v; location.hash = v; start(); } };
}

function start() {
  $('#roomlbl').textContent = 'Room ' + code;
  checkIn();
  clearInterval(beat); beat = setInterval(checkIn, 15000);
  if (stop) stop();
  lastT = 0;
  stop = relay.listen(`rooms/${code}/state`, st => { st = st || { mode: 'wait' }; if (st.t && st.t < lastT) return; if (st.t) lastT = st.t; render(st); }, s => {
    if (s === 'offline' || s === 'blocked') status('Can\'t reach the room on this network. Try mobile data.', true);
    else if (s === 'local') status('Demo mode (same computer only).'); else status('');
  }, { poll: 2000 });
}

const SITE = 4;
let healed = false;
function render(st) {
  if ((st.site | 0) > SITE && !healed) {   // this phone has old copies of the page: refresh them once
    healed = true;
    try { if (sessionStorage.getItem('paradice.healed') !== String(st.site)) { sessionStorage.setItem('paradice.healed', String(st.site)); Promise.all(['join.html', 'js/join.js', 'js/live.js', 'js/config.js', 'css/site.css'].map(f => fetch(f, { cache: 'reload' }).catch(() => {}))).then(() => location.reload()); return; } } catch (e) {}
  }
  const key = [st.mode, st.i, st.phase, st.q, (st.opts || []).join('~')].join('|');
  if (key === lastKey) return; lastKey = key;
  app.onclick = null;
  const M = mine.get();
  if (st.mode === 'line') {
    const ans = M.line || {}, opts = st.opts || [];
    app.innerHTML = `<div class="card"><p class="q">${esc(st.title || 'Where is your line?')}</p><p class="muted">Allow it or ban it. Tap to change any time.</p>${opts.map((l, k) => `<div class="row"><span>${esc(l)}</span><div class="seg" data-k="${k}"><button class="a${ans[k] === 1 ? ' on' : ''}" data-v="1">Allow</button><button class="b${ans[k] === 0 ? ' on' : ''}" data-v="0">Ban</button></div></div>`).join('')}<p class="ok" id="ok"></p></div>`;
    app.onclick = e => {
      const b = e.target.closest('[data-v]'); if (!b) return; const seg = b.parentElement, k = +seg.dataset.k, v = +b.dataset.v;
      seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      const m = mine.get(); m.line = m.line || {}; m.line[k] = v; mine.set(m);
      relay.set(`rooms/${code}/line/${pid}`, m.line).then(() => $('#ok').textContent = 'Saved ✓').catch(() => status('Didn\'t send. Try again.', true));
    };
  } else if (st.mode === 'dq') {
    if (!st.q) return wait();
    const r = st.phase === 'revote' || st.phase === 'result' ? 'r2' : 'r1', K = 'q' + st.i;
    const my = M[K] || {}, prev = my[r] ?? my.r1 ?? 50;
    if (st.phase === 'result') {
      app.innerHTML = `<div class="card wait"><div class="orb"></div><p class="q">Look up at the screen</p><p class="muted">${my.r1 == null ? '' : `You started at ${my.r1}/100${my.r2 == null ? '' : ` and ended at ${my.r2}/100`}.`}</p></div>`;
      return;
    }
    const head = st.phase === 'revote' ? 'Changed your mind? Vote again.' : st.phase === 'talk' ? 'Talk it out. You can still change your vote.' : `Question ${(st.d ?? st.i) + 1}${st.n ? ` of ${st.n}` : ''}`;
    app.innerHTML = `<div class="card"><p class="muted" style="font-weight:700">${head}</p><p class="q">${esc(st.q)}</p>
      <div class="poles"><span>${esc(st.a)}</span><span>${esc(st.b)}</span></div><input type="range" id="rng" min="0" max="100" value="${prev}" aria-label="Your answer from ${esc(st.a)} to ${esc(st.b)}">
      <button class="big alt" id="lock">${my[r] != null ? 'Update my vote' : 'Lock in my vote'}</button><p class="ok" id="ok">${my[r] != null ? 'Vote saved ✓' : ''}</p></div>`;
    $('#lock').onclick = () => {
      const v = +$('#rng').value, m = mine.get(); m[K] = m[K] || {}; m[K][r] = v; mine.set(m);
      relay.set(`rooms/${code}/votes/${K}/${r}/${pid}`, v).then(() => { $('#ok').textContent = 'Vote saved ✓'; $('#lock').textContent = 'Update my vote'; }).catch(() => status('Didn\'t send. Try again.', true));
    };
  } else if (st.mode === 'pick') {
    const K = 'p' + st.i, opts = st.opts || [];
    const r = st.phase === 'revote' || st.phase === 'result' ? 'r2' : 'r1';
    const my = st.phase ? (M[K] && typeof M[K] === 'object' ? M[K] : {}) : null;
    const cur = st.phase ? (my[r] ?? (r === 'r2' ? my.r1 : undefined)) : M[K];
    if (st.phase === 'result') {
      const name = v => v == null ? null : opts[v];
      app.innerHTML = `<div class="card wait"><div class="orb"></div><p class="q">Look up at the screen</p><p class="muted">${name(my.r1) ? `You picked "${esc(name(my.r1))}"${name(my.r2) != null && my.r2 !== my.r1 ? `, then switched to "${esc(name(my.r2))}"` : ''}.` : ''}</p></div>`;
      return;
    }
    const head = st.phase === 'revote' ? 'Changed your mind? Pick again.' : st.phase === 'talk' ? 'Talk it out. You can still change your answer.' : (st.d != null ? `Question ${st.d + 1}${st.n ? ` of ${st.n}` : ''}` : '');
    const saved = st.phase ? my[r] != null : cur != null;
    app.innerHTML = `<div class="card">${head ? `<p class="muted" style="font-weight:700">${head}</p>` : ''}<p class="q">${esc(st.q)}</p><p class="muted">Pick one. Tap another to change.</p><div class="opts">${opts.map((o, k) => `<button class="opt${cur === k ? ' on' : ''}" data-k="${k}">${esc(o)}</button>`).join('')}</div><p class="ok" id="ok">${saved ? 'Saved ✓' : ''}</p></div>`;
    app.onclick = e => {
      const b = e.target.closest('[data-k]'); if (!b) return; const k = +b.dataset.k;
      app.querySelectorAll('.opt').forEach(x => x.classList.toggle('on', x === b));
      const m = mine.get();
      if (st.phase) { m[K] = m[K] && typeof m[K] === 'object' ? m[K] : {}; m[K][r] = k; } else m[K] = k;
      mine.set(m);
      relay.set(`rooms/${code}/votes/${K}/${r}/${pid}`, k).then(() => $('#ok').textContent = 'Saved ✓').catch(() => status('Didn\'t send. Try again.', true));
    };
  } else if (st.mode === 'end') {
    app.innerHTML = `<div class="card wait"><div class="orb"></div><p class="q">Thanks for discussing</p><p class="muted">You can close this page.</p></div>`;
  } else wait(st.mode === 'join');
}
function wait(joined) { app.onclick = null; app.innerHTML = `<div class="card wait"><div class="orb"></div><p class="q">${joined ? 'You\'re in' : 'Watch the screen'}</p><p class="muted">The next question will appear here by itself.</p></div>`; }

if (!isLive) status('Demo mode (same computer only).');
if (code.length === 4) start(); else askCode();
addEventListener('hashchange', () => { const c = location.hash.slice(1).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); if (c.length === 4 && c !== code) { code = c; lastKey = ''; start(); } });
