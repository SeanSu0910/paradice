import { LINE, DQ } from './content.js';
import { relay, isLive, playerId } from './live.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pid = playerId();
const app = $('#app');
let code = (location.hash.slice(1) || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
let stop = null, lastKey = '', beat = null;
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
  stop = relay.listen(`rooms/${code}/state`, st => render(st || { mode: 'wait' }), s => {
    if (s === 'offline' || s === 'blocked') status('Can\'t reach the room on this network. Try mobile data.', true);
    else if (s === 'local') status('Demo mode (same computer only).'); else status('');
  });
}

function render(st) {
  const key = [st.mode, st.i, st.phase].join('|');
  if (key === lastKey) return; lastKey = key;
  app.onclick = null;
  const M = mine.get();
  if (st.mode === 'line') {
    const ans = M.line || {};
    app.innerHTML = `<div class="card"><p class="q">Where is your line?</p><p class="muted">Allow it or ban it. Tap to change any time.</p>${LINE.map((l, k) => `<div class="row"><span>${esc(l)}</span><div class="seg" data-k="${k}"><button class="a${ans[k] === 1 ? ' on' : ''}" data-v="1">Allow</button><button class="b${ans[k] === 0 ? ' on' : ''}" data-v="0">Ban</button></div></div>`).join('')}<p class="ok" id="ok"></p></div>`;
    app.onclick = e => {
      const b = e.target.closest('[data-v]'); if (!b) return; const seg = b.parentElement, k = +seg.dataset.k, v = +b.dataset.v;
      seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      const m = mine.get(); m.line = m.line || {}; m.line[k] = v; mine.set(m);
      relay.set(`rooms/${code}/line/${pid}`, m.line).then(() => $('#ok').textContent = 'Saved ✓').catch(() => status('Didn\'t send. Try again.', true));
    };
  } else if (st.mode === 'dq') {
    const d = DQ[st.i]; if (!d) return wait();
    const r = st.phase === 'revote' || st.phase === 'result' ? 'r2' : 'r1';
    const prev = (M['q' + st.i] || {})[r] ?? (M['q' + st.i] || {}).r1 ?? 50;
    const sent = (M['said' + st.i] || 0);
    if (st.phase === 'result') {
      const a = (M['q' + st.i] || {}).r1, b = (M['q' + st.i] || {}).r2;
      app.innerHTML = `<div class="card wait"><div class="orb"></div><p class="q">Look up at the screen</p><p class="muted">${a == null ? '' : `You started at ${a}/100${b == null ? '' : ` and ended at ${b}/100`}.`}</p></div>`;
      return;
    }
    app.innerHTML = `<div class="card"><p class="muted" style="font-weight:700">${st.phase === 'revote' ? 'Changed your mind? Vote again.' : `Question ${st.i + 1} of ${DQ.length}`}</p><p class="q">${esc(d.q)}</p>
      <div class="poles"><span>${esc(d.a)}</span><span>${esc(d.b)}</span></div><input type="range" id="rng" min="0" max="100" value="${prev}" aria-label="Your answer from ${esc(d.a)} to ${esc(d.b)}">
      <button class="big alt" id="lock">${(M['q' + st.i] || {})[r] != null ? 'Update my vote' : 'Lock in my vote'}</button><p class="ok" id="ok">${(M['q' + st.i] || {})[r] != null ? 'Vote saved ✓' : ''}</p></div>
      <div class="card"><p style="font-weight:800">Why? One sentence (optional)</p><p class="muted" style="font-size:14px">It shows up anonymously on the screen.</p><textarea id="why" maxlength="140" placeholder="Because…"></textarea><div style="height:10px"></div><button class="big" id="send" ${sent >= 3 ? 'disabled' : ''}>${sent >= 3 ? 'Thanks, that\'s 3!' : 'Send'}</button><p class="ok" id="ok2"></p></div>`;
    const save = () => {
      const v = +$('#rng').value, m = mine.get(); m['q' + st.i] = m['q' + st.i] || {}; m['q' + st.i][r] = v; mine.set(m);
      relay.set(`rooms/${code}/votes/q${st.i}/${r}/${pid}`, v).then(() => { $('#ok').textContent = 'Vote saved ✓'; $('#lock').textContent = 'Update my vote'; }).catch(() => status('Didn\'t send. Try again.', true));
    };
    $('#lock').onclick = save;
    $('#send').onclick = () => {
      const t = $('#why').value.trim().slice(0, 140); if (!t) return;
      const m = mine.get(); const v = (m['q' + st.i] || {})[r] ?? null;
      relay.push(`rooms/${code}/says/q${st.i}`, { t, v, ts: Date.now() }).then(() => {
        m['said' + st.i] = (m['said' + st.i] || 0) + 1; mine.set(m); $('#why').value = ''; $('#ok2').textContent = 'Sent ✓';
        if (m['said' + st.i] >= 3) { $('#send').disabled = true; $('#send').textContent = 'Thanks, that\'s 3!'; }
      }).catch(() => status('Didn\'t send. Try again.', true));
    };
  } else if (st.mode === 'cloud') {
    const words = M.cloud || [];
    app.innerHTML = `<div class="card"><p class="q">In one word: what is Atwood warning us about?</p><form id="f"><input type="text" id="w" maxlength="24" autocomplete="off" placeholder="One word"><div style="height:10px"></div><button class="big alt" type="submit" ${words.length >= 3 ? 'disabled' : ''}>Send</button></form><p class="muted" style="font-size:14px;margin-top:10px">Up to 3 words.</p><div class="chips" id="chips">${words.map(w => `<span>${esc(w)}</span>`).join('')}</div></div>`;
    $('#f').onsubmit = e => {
      e.preventDefault(); const w = $('#w').value.trim().split(/\s+/)[0]?.slice(0, 24); if (!w) return;
      const m = mine.get(); m.cloud = m.cloud || []; if (m.cloud.length >= 3) return;
      relay.push(`rooms/${code}/cloud`, w).then(() => { m.cloud.push(w); mine.set(m); $('#w').value = ''; $('#chips').innerHTML = m.cloud.map(x => `<span>${esc(x)}</span>`).join(''); if (m.cloud.length >= 3) e.target.querySelector('button').disabled = true; }).catch(() => status('Didn\'t send. Try again.', true));
    };
  } else if (st.mode === 'end') {
    app.innerHTML = `<div class="card wait"><div class="orb"></div><p class="q">Thanks for discussing</p><p class="muted">You can close this page.</p></div>`;
  } else wait(st.mode === 'join');
}
function wait(joined) { app.onclick = null; app.innerHTML = `<div class="card wait"><div class="orb"></div><p class="q">${joined ? 'You\'re in' : 'Watch the screen'}</p><p class="muted">The next question will appear here by itself.</p></div>`; }

if (!isLive) status('Demo mode (same computer only).');
if (code.length === 4) start(); else askCode();
addEventListener('hashchange', () => { const c = location.hash.slice(1).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); if (c.length === 4 && c !== code) { code = c; lastKey = ''; start(); } });
