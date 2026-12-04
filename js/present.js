import { SLIDES, LINE, DQ, SOURCES } from './content.js';
import { createStage } from './baby.js';
import { relay, isLive, flagged } from './live.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ss = { get(k, d) { try { const v = sessionStorage.getItem('paradice.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { sessionStorage.setItem('paradice.' + k, JSON.stringify(v)); } catch (e) {} } };
const ls = { get(k, d) { try { const v = localStorage.getItem('paradice.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('paradice.' + k, JSON.stringify(v)); } catch (e) {} } };
const money = n => '$' + n.toLocaleString('en-CA');
const PHASES = [['vote', 'Vote'], ['talk', 'Talk'], ['revote', 'Re-vote'], ['result', 'Result']];

const stage = createStage($('#stage'));
let idx = 0, notesOn = false, low = ls.get('low', false);
let phase = ss.get('phase', {});           // dq index -> phase number
const shown = new Set(ss.get('shown', [])), hidden = new Set(ss.get('hidden', []));
let room = ss.get('room', null), roomData = {}, stopListen = null, relayStatus = isLive ? 'connecting' : 'local';

/* ---------- acts strip ---------- */
const ACTS = [...new Set(SLIDES.map(s => s.act))];
$('#acts').innerHTML = ACTS.map(() => '<span></span>').join('');

/* ---------- receipt ---------- */
const firstRc = SLIDES.findIndex(s => s.rc);
function receipt(i) {
  const s = SLIDES[i], r = $('#receipt');
  const show = !s.mode && i >= firstRc;
  r.hidden = !show; if (!show) return;
  const lines = SLIDES.slice(0, i + 1).filter(x => x.rc).map(x => x.rc);
  const prev = r.dataset.n | 0;
  $('#rlines').innerHTML = lines.map(([l, p, note], k) => `<div class="rl${p == null ? ' x' : ''}" style="animation-delay:${k >= prev ? 0.35 : 0}s;${k < prev ? 'animation:none' : ''}"><span>${esc(l)}</span><span>${p == null ? esc(note) : money(p)}</span></div>`).join('');
  r.dataset.n = lines.length;
  $('#rtotal').textContent = money(lines.reduce((a, [, p]) => a + (p || 0), 0));
  r.classList.toggle('big', s.kind === 'receipt');
  const st = $('#stamp'); st.classList.remove('on'); void st.offsetWidth;
  if (s.rc && s.rc[1] == null && /banned|crime/i.test(s.rc[2])) { st.textContent = s.rc[2].toUpperCase(); st.classList.add('on'); }
}

/* ---------- slide words ---------- */
function words(s) {
  if (s.kind === 'title') return `<h1>${s.title}</h1><p class="lead">${s.lead}</p><p class="sub">${s.sub}</p>${s.cast ? `<div class="cast">${s.cast.map(c => `<span>${c}</span>`).join('')}</div>` : ''}`;
  if (s.kind === 'receipt') return `<h1 style="font-size:clamp(48px,6vw,100px)">${s.title}</h1><p class="lead">${s.lead}</p><p class="sub" style="font-size:clamp(22px,2vw,34px);color:var(--ink);font-family:Outfit,sans-serif;font-weight:700">${s.sub}</p>`;
  let h = `<h2>${s.title}</h2>`;
  if (s.lead) h += `<p class="lead" style="margin:0 0 22px">${s.lead}</p>`;
  if (s.cols) h += `<div class="cols">${s.cols.map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('')}</div>`;
  if (s.bullets) h += `<ul>${s.bullets.map(b => `<li>${b}</li>`).join('')}</ul>`;
  if (s.quote) h += `<blockquote class="quote">"${s.quote[0]}"<cite>${s.quote[1]}</cite></blockquote>`;
  return h;
}
let swap;
function go(i, instant) {
  i = Math.max(0, Math.min(SLIDES.length - 1, i));
  const s = SLIDES[i], changed = i !== idx; idx = i;
  stage.go(s.stage);
  $('#act').textContent = s.act;
  const ai = ACTS.indexOf(s.act);
  [...$('#acts').children].forEach((el, k) => el.className = k < ai ? 'on' : k === ai ? 'now' : '');
  $('#num').textContent = `${i + 1} / ${SLIDES.length}`;
  const disc = !!s.mode;
  document.body.classList.toggle('discuss', disc); stage.setDiscuss(disc);
  receipt(i);
  const notes = s.mode === 'dq' ? DQ[s.i].notes : s.notes;
  $('#notes').innerHTML = `<h3>Notes · ${i + 1}</h3><p>${notes || 'No notes for this one.'}</p>`;
  try { history.replaceState(null, '', '#s' + (i + 1)); } catch (e) {}
  if (disc) { ensureRoom(); hub(s); publish(); }
  else {
    const w = $('#words');
    clearTimeout(swap);
    const paint = () => { w.className = 'words'; w.innerHTML = words(s); };
    if (instant || !changed || !w.innerHTML) paint(); else { w.classList.add('out'); swap = setTimeout(paint, 280); }
    if (room) publish();
  }
}

/* ---------- live room ---------- */
function ensureRoom() {
  if (!room) { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; room = Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join(''); ss.set('room', room); }
  if (!stopListen) stopListen = relay.listen(`rooms/${room}`, d => { roomData = d || {}; update(); }, st => { relayStatus = st; update(); });
}
function newRoom() {
  if (stopListen) { stopListen(); stopListen = null; }
  room = null; roomData = {}; phase = {}; shown.clear(); hidden.clear();
  ['room', 'phase', 'shown', 'hidden'].forEach(k => { try { sessionStorage.removeItem('paradice.' + k); } catch (e) {} });
  ensureRoom(); hub(SLIDES[idx]); publish();
}
setInterval(() => { if (SLIDES[idx].mode === 'join') update(); }, 5000);
function publish() {
  if (!room) return;
  const s = SLIDES[idx];
  const st = s.mode === 'dq' ? { mode: 'dq', i: s.i, phase: PHASES[phase[s.i] | 0][0] } : s.mode === 'src' ? { mode: 'end' } : s.mode ? { mode: s.mode } : { mode: 'wait' };
  relay.set(`rooms/${room}/state`, { ...st, t: Date.now() }).catch(() => { relayStatus = 'offline'; update(); });
}
const joinUrl = () => new URL('join.html', location.href).href.split('#')[0] + '#' + room;

/* ---------- discussion layouts ---------- */
function hub(s) {
  const H = $('#hub');
  if (s.mode === 'join') {
    const qr = window.qrcode ? (() => { const q = window.qrcode(0, 'M'); q.addData(joinUrl()); q.make(); return q.createSvgTag({ cellSize: 6, margin: 1, scalable: true }); })() : '';
    H.innerHTML = `<div class="join"><div><h2>${s.title}</h2><ol><li>Scan the code, or open the link</li><li>No sign-in, no names. Everything is anonymous</li><li>Keep the page open: the questions come to you</li></ol><p style="margin:34px 0 0;display:flex;align-items:baseline;gap:14px"><span class="count" id="jcount">0</span><span style="font-size:22px;font-weight:700">in the room</span></p><p class="status" id="status"></p><p style="margin-top:18px"><button class="newroom" id="newRoom">Start a new room</button> <span class="status">Clears all votes and answers. Opening the site in a new tab also starts a new room.</span></p></div>
      <div class="qrbox">${qr}<div class="code">${esc(room)}</div><div class="url">${esc(joinUrl().replace(/^https?:\/\//, ''))}</div></div></div>`;
    $('#newRoom').onclick = newRoom;
  } else if (s.mode === 'line') {
    H.innerHTML = `<div class="qhead"><h2>${s.title}</h2><p class="lead">${s.lead}</p></div><div class="panel rows" id="rows">${LINE.map((l, k) => `<div class="lrow" data-k="${k}"><span>${esc(l)}</span><div class="track"><i style="width:0"></i></div><span class="pct">–</span></div>`).join('')}</div><div class="legend"><span><b style="background:var(--green)"></b>Allow</span><span><b style="background:rgba(212,61,42,.25)"></b>Ban</span><span id="lcount"></span><span class="status" id="status"></span></div>`;
  } else if (s.mode === 'dq') {
    const d = DQ[s.i];
    H.innerHTML = `<div class="qhead"><span class="qnum">Question ${s.i + 1} of ${DQ.length}</span><div class="phases" id="phases">${PHASES.map(([k, l], n) => `<button data-p="${n}">${l}</button>`).join('')}</div></div>
      <h2 class="dq">${esc(d.q)}</h2>
      <div class="axis" id="axis"><div class="bar"></div><span class="pole a">${esc(d.a)}</span><span class="pole b">${esc(d.b)}</span><div class="avg" id="avg" hidden><span>Class average</span></div></div>
      <div class="meta" id="meta"></div><p class="push"><b>Push further:</b> ${esc(d.push)}</p><div class="voices" id="voices"></div><p class="status" id="status"></p>`;
    $('#phases').onclick = e => { const b = e.target.closest('[data-p]'); if (b) setPhase(+b.dataset.p); };
    $('#voices').onclick = e => {
      const v = e.target.closest('.voice'); if (!v) return; const k = v.dataset.k;
      if (e.target.closest('button')) { hidden.add(k); ss.set('hidden', [...hidden]); v.remove(); return; }
      if (shown.has(k)) shown.delete(k); else shown.add(k); ss.set('shown', [...shown]); v.classList.toggle('blur', !shown.has(k));
    };
  } else if (s.mode === 'cloud') {
    H.innerHTML = `<div class="qhead"><h2>${esc(s.title)}</h2></div><div class="panel cloud" id="cloud"></div><p class="status" id="status"></p>`;
  } else if (s.mode === 'src') {
    H.innerHTML = `<h2>${s.title}</h2><div class="panel src">${SOURCES.map(([a, u]) => u ? `<div><a href="${u}" target="_blank" rel="noopener">${esc(a)}</a></div>` : `<div>${esc(a)}</div>`).join('')}</div>`;
  }
  update();
}
function setPhase(n) { const s = SLIDES[idx]; if (s.mode !== 'dq') return; phase[s.i] = Math.max(0, Math.min(3, n)); ss.set('phase', phase); publish(); update(); }

function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }
function update() {
  const s = SLIDES[idx]; if (!s.mode) return;
  const st = $('#status');
  if (st) {
    const msg = relayStatus === 'local' ? 'Demo mode: phones can connect once the Firebase URL is added to js/config.js.' : relayStatus === 'offline' || relayStatus === 'blocked' ? 'Phones can\'t reach the live relay on this network right now. Keep talking: hands up works too.' : relayStatus === 'connecting' ? 'Connecting…' : '';
    st.textContent = msg; st.classList.toggle('bad', relayStatus === 'offline' || relayStatus === 'blocked');
  }
  const D = roomData || {};
  if (s.mode === 'join') { const now = Date.now(); const n = Object.values(D.joins || {}).filter(v => typeof v === 'number' && now - v < 45000).length; const c = $('#jcount'); if (c) c.textContent = n; }
  if (s.mode === 'line') {
    const all = Object.values(D.line || {}); $('#lcount').textContent = `${all.length} answered`;
    let cut = -1;
    LINE.forEach((_, k) => {
      const ans = all.map(a => a && a[k]).filter(v => v === 0 || v === 1); const p = ans.length ? Math.round(ans.filter(v => v === 1).length / ans.length * 100) : null;
      const row = $(`.lrow[data-k="${k}"]`); row.querySelector('i').style.width = (p ?? 0) + '%'; row.querySelector('.pct').textContent = p == null ? '–' : `${p}% allow`;
      if (cut < 0 && p != null && p < 50) cut = k;
      row.dataset.p = p ?? '';
    });
    document.querySelectorAll('.lrow').forEach((r, k) => r.classList.toggle('cut', k === cut && cut > 0));
  }
  if (s.mode === 'dq') {
    const ph = phase[s.i] | 0, round2 = ph >= 2;
    document.querySelectorAll('#phases button').forEach((b, n) => b.classList.toggle('on', n === ph));
    const V = (D.votes || {})['q' + s.i] || {}, r1 = V.r1 || {}, r2 = V.r2 || {};
    const ax = $('#axis'), W = ax.clientWidth;
    const want = new Map();
    for (const [p, v] of Object.entries(r1)) want.set('o' + p, { v, old: round2, p });
    if (round2) for (const [p, v] of Object.entries(r2)) want.set('n' + p, { v, old: false, p });
    else want.forEach((x, k) => { x.old = false; });
    ax.querySelectorAll('.dot').forEach(el => { if (!want.has(el.dataset.k)) el.remove(); });
    for (const [k, x] of want) {
      let el = ax.querySelector(`.dot[data-k="${k}"]`);
      if (!el) { el = document.createElement('i'); el.className = 'dot'; el.dataset.k = k; el.style.left = '50%'; el.style.top = '40px'; ax.appendChild(el); }
      const v = Math.max(0, Math.min(100, +x.v || 0)); el.classList.toggle('old', x.old);
      requestAnimationFrame(() => { el.style.left = (v / 100 * W) + 'px'; el.style.top = (12 + (hash(x.p) % 5) * 11) + 'px'; });
    }
    const cur = Object.values(round2 ? r2 : r1).map(Number).filter(n => !isNaN(n));
    const avg = $('#avg');
    if (cur.length) { avg.hidden = false; avg.style.left = (cur.reduce((a, b) => a + b, 0) / cur.length / 100 * W) + 'px'; } else avg.hidden = true;
    let meta = `<span><b>${Object.keys(r1).length}</b> voted${round2 ? ` · <b>${Object.keys(r2).length}</b> re-voted` : ''}</span>`;
    if (ph === 3) {
      let a = 0, b = 0, held = 0; const d = DQ[s.i];
      for (const [p, v] of Object.entries(r2)) { if (!(p in r1)) continue; const diff = v - r1[p]; if (diff <= -10) a++; else if (diff >= 10) b++; else held++; }
      meta += `<span>Moved toward <b>${esc(d.a)}</b>: ${a}</span><span>Moved toward <b>${esc(d.b)}</b>: ${b}</span><span>Held their ground: ${held}</span>`;
    } else if (ph === 0) meta += '<span>Vote on your phone. You can still change it.</span>';
    else if (ph === 1) meta += '<span>Argue it out. Phones can add one sentence about why.</span>';
    else meta += '<span>Changed your mind? Vote again on your phone.</span>';
    $('#meta').innerHTML = meta;
    const box = $('#voices'), says = (D.says || {})['q' + s.i] || {};
    for (const [k, x] of Object.entries(says)) {
      if (hidden.has(k) || box.querySelector(`[data-k="${CSS.escape(k)}"]`) || !x || !x.t) continue;
      const el = document.createElement('div'); el.className = 'voice'; el.dataset.k = k;
      const v = +x.v; if (!isNaN(v) && x.v !== null) el.classList.add(v < 40 ? 'l' : v > 60 ? 'r' : 'm');
      if (!shown.has(k)) el.classList.add('blur');
      if (flagged(x.t)) { shown.delete(k); el.classList.add('blur'); }
      const sp = document.createElement('span'); sp.textContent = String(x.t).slice(0, 160); el.appendChild(sp);
      const del = document.createElement('button'); del.setAttribute('aria-label', 'Hide this answer'); del.textContent = '×'; el.appendChild(del);
      box.prepend(el);
    }
  }
  if (s.mode === 'cloud') {
    const counts = {};
    for (const w of Object.values(D.cloud || {})) { const k = String(w || '').trim().toLowerCase().replace(/[^\p{L}\p{N}' -]/gu, '').slice(0, 24); if (k && !flagged(k)) counts[k] = (counts[k] || 0) + 1; }
    const max = Math.max(1, ...Object.values(counts)), box = $('#cloud'), cols = ['#0b8a66', '#ff7a1a', '#14201d', '#2f5bd3', '#55635f'];
    for (const [w, n] of Object.entries(counts)) {
      let el = [...box.children].find(c => c.dataset.w === w);
      if (!el) { el = document.createElement('span'); el.dataset.w = w; el.textContent = w; el.style.color = cols[hash(w) % cols.length]; box.appendChild(el); }
      el.style.fontSize = `clamp(18px, ${1.4 + (n / max) * 4.6}vw, ${30 + (n / max) * 90}px)`;
    }
  }
}

/* ---------- controls ---------- */
function next() { const s = SLIDES[idx]; if (s.mode === 'dq' && (phase[s.i] | 0) < 3) setPhase((phase[s.i] | 0) + 1); else go(idx + 1); }
function prev() { const s = SLIDES[idx]; if (s.mode === 'dq' && (phase[s.i] | 0) > 0) setPhase((phase[s.i] | 0) - 1); else go(idx - 1); }
$('#bNext').onclick = next; $('#bPrev').onclick = prev;
$('#bNotes').onclick = () => { notesOn = !notesOn; $('#notes').hidden = !notesOn; $('#bNotes').classList.toggle('on', notesOn); $('#bNotes').setAttribute('aria-pressed', notesOn); };
$('#bFull').onclick = () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {} };
const setLow = v => { low = v; ls.set('low', v); stage.setLow(v); $('#bLow').classList.toggle('on', v); $('#bLow').setAttribute('aria-pressed', v); };
$('#bLow').onclick = () => setLow(!low);
setLow(low);
stage.onSlow = () => { if (!low) { setLow(true); const b = document.createElement('div'); b.className = 'banner'; b.textContent = 'Switched to low power so the animation stays smooth'; document.body.appendChild(b); setTimeout(() => b.remove(), 4000); } };
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea')) return;
  const k = e.key;
  if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && e.target.tagName !== 'BUTTON')) { e.preventDefault(); next(); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); prev(); }
  else if (k === 'Home') go(0); else if (k === 'End') go(SLIDES.length - 1);
  else if (k === 'n' || k === 'N') $('#bNotes').click();
  else if (k === 'f' || k === 'F') $('#bFull').click();
  else if (k === 'l' || k === 'L') setLow(!low);
});
$('#stage').addEventListener('click', () => { if (!SLIDES[idx].mode) next(); });
addEventListener('resize', () => update());
const m = /^#s(\d+)$/.exec(location.hash);
go(m ? +m[1] - 1 : 0, true);
