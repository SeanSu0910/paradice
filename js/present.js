import { loadContent, fmt, esc, isDraft, DRAFT_KEY, LIVE_TYPES } from './content.js';
import { createStage } from './baby.js';
import { relay, isLive } from './live.js';

const $ = s => document.querySelector(s);
const ss = { get(k, d) { try { const v = sessionStorage.getItem('paradice.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { sessionStorage.setItem('paradice.' + k, JSON.stringify(v)); } catch (e) {} } };
const ls = { get(k, d) { try { const v = localStorage.getItem('paradice.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('paradice.' + k, JSON.stringify(v)); } catch (e) {} } };
const money = n => '$' + Number(n).toLocaleString('en-CA');
const PHASES = [['vote', 'Vote'], ['talk', 'Talk'], ['revote', 'Re-vote'], ['result', 'Result']];
const BINS = 10;
const SITE = 4;   // bump when the site's code changes; content.json carries the same number

/* ---------- content ---------- */
let SLIDES = [], ACTS = [];
const qnum = [], pnum = [], dnum = []; // slide index -> slider question no. / pick no. / number shown on screen
function useContent(c) {
  SLIDES = (c.slides || []).filter(s => s && typeof s === 'object');
  if (!SLIDES.length) SLIDES = [{ type: 'title', act: '', stage: 'void', title: 'No slides yet', lead: 'Add one in the editor.' }];
  let q = 0, p = 0, d = 0; qnum.length = pnum.length = dnum.length = 0;
  SLIDES.forEach((s, k) => { qnum[k] = s.type === 'question' ? q++ : -1; pnum[k] = s.type === 'pick' ? p++ : -1; dnum[k] = s.type === 'question' || s.type === 'pick' ? d++ : -1; });
  ACTS = [...new Set(SLIDES.map(s => s.act || ''))];
  $('#acts').innerHTML = ACTS.map(() => '<span></span>').join('');
}
// If this browser is holding old copies of the site's files, fetch fresh ones and reload once.
async function refreshSite(v) {
  try { if (sessionStorage.getItem('paradice.healed') === String(v)) return false; sessionStorage.setItem('paradice.healed', String(v)); } catch (e) { return false; }
  const files = ['index.html', 'join.html', 'edit.html', 'css/site.css', 'js/present.js', 'js/content.js', 'js/baby.js', 'js/live.js', 'js/join.js', 'js/edit.js', 'js/config.js'];
  await Promise.all(files.map(f => fetch(new URL('../' + f, import.meta.url), { cache: 'reload' }).catch(() => {})));
  location.reload(); return true;
}
let content;
try { content = await loadContent(); if (!isDraft && (content.site | 0) > SITE && await refreshSite(content.site)) await new Promise(() => {}); useContent(content); }
catch (e) {
  document.body.innerHTML = `<div style="padding:60px;font:18px/1.5 Manrope,sans-serif;max-width:640px"><h1 style="font-family:Outfit,sans-serif">The slides didn't load</h1><p>Check the internet connection and refresh. If you just published from the editor, a mistake in content.json can cause this: open the editor and publish again.</p><p style="color:#8a9692">${esc(e.message)}</p></div>`;
  throw e;
}
// Slider questions always run Vote → Talk → Re-vote → Result; a pick-one slide does too when its "phases" box is ticked.
const hasPhases = s => s && (s.type === 'question' || (s.type === 'pick' && !!s.phases));
const phKey = i => SLIDES[i].type === 'question' ? qnum[i] : 'p' + pnum[i];
const QCOUNT = () => SLIDES.filter(s => s.type === 'question' || s.type === 'pick').length;

const stage = createStage($('#stage'));
let idx = 0, notesOn = false, low = ls.get('low', false);
let phase = ss.get('phase', {});           // question number -> phase number
let room = ss.get('room', null), roomData = {}, stopListen = null, relayStatus = isLive ? 'connecting' : 'local';

/* ---------- receipt ---------- */
const rcLines = s => !s || !s.rc ? [] : (Array.isArray(s.rc[0]) ? s.rc : [s.rc]).filter(l => Array.isArray(l) && l[0]);
function receipt(i) {
  const s = SLIDES[i], r = $('#receipt');
  const firstRc = SLIDES.findIndex(x => rcLines(x).length);
  const show = !LIVE_TYPES.has(s.type) && firstRc >= 0 && i >= firstRc;
  r.hidden = !show; if (!show) return;
  const lines = SLIDES.slice(0, i + 1).flatMap(rcLines);
  const prev = r.dataset.n | 0;
  $('#rlines').innerHTML = lines.map(([l, p, note], k) => { const x = p == null || p === ''; return `<div class="rl${x ? ' x' : ''}" style="animation-delay:${k >= prev ? 0.35 + (k - prev) * 0.25 : 0}s;${k < prev ? 'animation:none' : ''}"><span>${esc(l)}</span><span>${x ? esc(note || '') : money(p)}</span></div>`; }).join('');
  r.dataset.n = lines.length;
  $('#rtotal').textContent = money(lines.reduce((a, [, p]) => a + (Number(p) || 0), 0));
  r.classList.toggle('big', s.type === 'receipt');
  const st = $('#stamp'); st.classList.remove('on'); void st.offsetWidth;
  const banned = rcLines(s).find(([, p, note]) => (p == null || p === '') && /banned|crime|illegal/i.test(note || ''));
  if (banned) { st.textContent = banned[2].toUpperCase(); st.classList.add('on'); }
}

/* ---------- slide words ---------- */
function words(s) {
  if (s.type === 'title') return `<h1>${fmt(s.title)}</h1>${s.lead ? `<p class="lead">${fmt(s.lead)}</p>` : ''}${s.sub ? `<p class="sub">${fmt(s.sub)}</p>` : ''}${s.cast && s.cast.length ? `<div class="cast">${s.cast.filter(Boolean).map(c => `<span>${esc(c)}</span>`).join('')}</div>` : ''}`;
  if (s.type === 'receipt') return `<h1 class="rh">${fmt(s.title)}</h1>${s.lead ? `<p class="lead">${fmt(s.lead)}</p>` : ''}${s.sub ? `<p class="sub rsub">${fmt(s.sub)}</p>` : ''}`;
  let h = `<h2>${fmt(s.title)}</h2>`;
  if (s.lead) h += `<p class="lead" style="margin:0 0 22px">${fmt(s.lead)}</p>`;
  const cols = (s.cols || []).filter(c => c && (c[0] || c[1]));
  if (cols.length) h += `<div class="cols">${cols.map(([a, b]) => `<div><b>${fmt(a)}</b>${fmt(b)}</div>`).join('')}</div>`;
  const bl = (s.bullets || []).filter(b => String(b || '').trim());
  if (bl.length) h += `<ul>${bl.map(b => `<li>${fmt(b)}</li>`).join('')}</ul>`;
  if (s.quote && s.quote[0]) h += `<blockquote class="quote">"${fmt(s.quote[0])}"${s.quote[1] ? `<cite>${fmt(s.quote[1])}</cite>` : ''}</blockquote>`;
  return h;
}
// Tell the 3D stage where the free space is (right of the text, left of the receipt), so it can centre the baby there.
function textRight() {
  const w = $('#words'); let r = 0;
  const it = document.createTreeWalker(w, NodeFilter.SHOW_TEXT), rg = document.createRange();
  while (it.nextNode()) { const n = it.currentNode; if (!n.textContent.trim()) continue; rg.selectNodeContents(n); for (const b of rg.getClientRects()) r = Math.max(r, b.right); }
  w.querySelectorAll('.cols > div, .cast span, blockquote').forEach(e => r = Math.max(r, e.getBoundingClientRect().right));
  return r;
}
function frameStage() {
  if (!stage.setFrame) return;
  const W = innerWidth, H = innerHeight, s = SLIDES[idx];
  if (W <= 900 || LIVE_TYPES.has(s.type)) { stage.setFrame(null); return; }
  // centre halfway between the end of the text and the right edge of the screen
  let left = Math.max(textRight(), W * 0.3) + 24, right = W - 24;
  const rc = $('#receipt');
  // only the big receipt on the receipt slide needs room of its own
  if (!rc.hidden && s.type === 'receipt') { const cs = getComputedStyle(rc); right = Math.min(right, W - (parseFloat(cs.right) || 0) - rc.offsetWidth - 32); }
  if (right - left < 300) left = Math.max(W * 0.3, right - 300);
  const top = ($('header') ? $('header').getBoundingClientRect().bottom : 70) + 16, bottom = H - 96;
  stage.setFrame({ left, right, top, bottom });
}
addEventListener('resize', () => requestAnimationFrame(frameStage));
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => frameStage());
let swap;
function go(i, instant) {
  if (pending && !LIVE_TYPES.has((pending.slides[Math.max(0, Math.min(pending.slides.length - 1, i | 0))] || {}).type)) { useContent(pending); content = pending; pending = null; stamp(); }
  i = Math.max(0, Math.min(SLIDES.length - 1, i | 0));
  const s = SLIDES[i], changed = i !== idx; idx = i;
  stage.go(s.stage || 'void');
  $('#act').textContent = s.act || '';
  const ai = ACTS.indexOf(s.act || '');
  [...$('#acts').children].forEach((el, k) => el.className = k < ai ? 'on' : k === ai ? 'now' : '');
  $('#num').textContent = `${i + 1} / ${SLIDES.length}`;
  const disc = LIVE_TYPES.has(s.type);
  document.body.classList.toggle('discuss', disc); stage.setDiscuss(disc);
  document.body.classList.toggle('titleslide', s.type === 'title');
  receipt(i);
  $('#notes').innerHTML = `<h3>Notes · ${i + 1}</h3><p>${s.notes ? fmt(s.notes) : 'No notes for this one.'}</p>`;
  if (!isDraft) { try { history.replaceState(null, '', '#s' + (i + 1)); } catch (e) {} }
  if (disc) { stage.setFrame && stage.setFrame(null); if (s.type !== 'sources') ensureRoom(); hub(s); publish(); }
  else {
    const w = $('#words');
    clearTimeout(swap);
    const paint = () => { w.className = 'words'; w.innerHTML = words(s); requestAnimationFrame(frameStage); };
    if (instant || !changed || !w.innerHTML) paint(); else { w.classList.add('out'); swap = setTimeout(paint, 280); }
    if (room) publish();
  }
}

/* ---------- live room ---------- */
function ensureRoom() {
  if (!room) { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; room = Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join(''); ss.set('room', room); }
  if (!stopListen) stopListen = relay.listen(`rooms/${room}`, d => { roomData = d || {}; update(); }, st => { relayStatus = st; update(); }, { poll: 3000 });
}
function newRoom() {
  if (stopListen) { stopListen(); stopListen = null; }
  room = null; roomData = {}; phase = {};
  ['room', 'phase'].forEach(k => { try { sessionStorage.removeItem('paradice.' + k); } catch (e) {} });
  ensureRoom(); hub(SLIDES[idx]); publish();
}
setInterval(() => { if (SLIDES[idx].type === 'join') update(); }, 5000);
function stateFor(i) {
  const s = SLIDES[i];
  if (s.type === 'join') return { mode: 'join' };
  if (s.type === 'line') return { mode: 'line', title: s.title || 'Where is your line?', opts: (s.options || []).filter(Boolean) };
  if (s.type === 'question') { const n = qnum[i]; return { mode: 'dq', i: n, d: dnum[i], n: QCOUNT(), q: s.title || '', a: s.a || '', b: s.b || '', phase: PHASES[phase[n] | 0][0] }; }
  if (s.type === 'pick') return { mode: 'pick', i: pnum[i], d: dnum[i], n: QCOUNT(), q: s.title || '', opts: (s.options || []).filter(Boolean), ...(s.phases ? { phase: PHASES[phase[phKey(i)] | 0][0] } : {}) };
  if (s.type === 'sources') return { mode: 'end' };
  return { mode: 'wait' };
}
function publish() {
  if (!room) return;
  relay.set(`rooms/${room}/state`, { ...stateFor(idx), site: SITE, t: Date.now() }).catch(() => { relayStatus = 'offline'; update(); });
}
const joinUrl = () => new URL('join.html', location.href).href.split(/[?#]/)[0] + '#' + room;

/* ---------- discussion layouts ---------- */
const binColor = k => { const t = (k + 0.5) / BINS, A = [11, 138, 102], M = [176, 188, 184], B = [255, 122, 26]; const [x, y, u] = t < 0.5 ? [A, M, t * 2] : [M, B, (t - 0.5) * 2]; return `rgb(${x.map((v, j) => Math.round(v + (y[j] - v) * u)).join(',')})`; };
function hub(s) {
  const H = $('#hub');
  if (s.type === 'join') {
    const qr = window.qrcode ? (() => { const q = window.qrcode(0, 'M'); q.addData(joinUrl()); q.make(); return q.createSvgTag({ cellSize: 6, margin: 1, scalable: true }); })() : '';
    H.innerHTML = `<div class="join"><div><h2>${fmt(s.title || 'Grab your phone')}</h2><ol><li>Scan the code, or open the link</li><li>No sign-in, no names. Everything is anonymous</li><li>Keep the page open: the questions come to you</li></ol><p style="margin:34px 0 0;display:flex;align-items:baseline;gap:14px"><span class="count" id="jcount">0</span><span style="font-size:22px;font-weight:700">in the room</span></p><p class="status" id="status"></p><p style="margin-top:18px"><button class="newroom" id="newRoom">Start a new room</button> <span class="status">Clears all votes. Opening the site in a new tab also starts a new room.</span></p></div>
      <div class="qrbox">${qr}<div class="code">${esc(room)}</div><div class="url">${esc(joinUrl().replace(/^https?:\/\//, ''))}</div></div></div>`;
    $('#newRoom').onclick = newRoom;
  } else if (s.type === 'line') {
    const opts = (s.options || []).filter(Boolean);
    H.innerHTML = `<div class="qhead"><h2>${fmt(s.title)}</h2>${s.lead ? `<p class="lead">${fmt(s.lead)}</p>` : ''}</div><div class="panel rows" id="rows">${opts.map((l, k) => `<div class="lrow" data-k="${k}"><span>${esc(l)}</span><div class="track"><i style="width:0"></i></div><span class="pct">–</span></div>`).join('')}</div><div class="legend"><span><b style="background:var(--green)"></b>Allow</span><span><b style="background:rgba(212,61,42,.25)"></b>Ban</span><span id="lcount"></span><span class="status" id="status"></span></div>`;
  } else if (s.type === 'question') {
    const n = qnum[idx];
    H.innerHTML = `<div class="qhead"><span class="qnum">Question ${dnum[idx] + 1} of ${QCOUNT()}</span><div class="phases" id="phases">${PHASES.map(([k, l], j) => `<button data-p="${j}">${l}</button>`).join('')}</div></div>
      <h2 class="dq">${fmt(s.title)}</h2>
      <div class="panel axwrap"><div class="axis" id="axis"><div class="hist" id="hist">${Array.from({ length: BINS }, (_, k) => `<div class="bin"><i class="g"></i><i class="f" style="background:${binColor(k)}"></i><em></em></div>`).join('')}</div>
        <div class="avg old" id="avg0" hidden><span>Before</span></div><div class="avg" id="avg" hidden><span>Class average</span></div>
        <div class="bar"></div><span class="pole a">${esc(s.a)}</span><span class="pole b">${esc(s.b)}</span></div></div>
      <div class="meta" id="meta"></div>${s.push ? `<p class="push" id="push"><b>Push further:</b> ${fmt(s.push)}</p>` : ''}<p class="status" id="status"></p>`;
    $('#phases').onclick = e => { const b = e.target.closest('[data-p]'); if (b) setPhase(+b.dataset.p); };
  } else if (s.type === 'pick') {
    const opts = (s.options || []).filter(Boolean);
    H.innerHTML = `<div class="qhead"><span class="qnum">Question ${dnum[idx] + 1} of ${QCOUNT()}</span>${s.phases ? `<div class="phases" id="phases">${PHASES.map(([k, l], j) => `<button data-p="${j}">${l}</button>`).join('')}</div>` : ''}</div><h2 class="dq">${fmt(s.title)}</h2><div class="panel rows picks" id="picks">${opts.map((o, k) => `<div class="prow" data-k="${k}"><span>${esc(o)}</span><div class="track"><i style="width:0"></i><b class="was"></b></div><span class="pct">–</span></div>`).join('')}</div><div class="legend"><span id="pcount"></span><span class="status" id="status"></span></div>${s.phases && s.push ? `<p class="push" id="push"><b>Push further:</b> ${fmt(s.push)}</p>` : ''}`;
    if (s.phases) $('#phases').onclick = e => { const b = e.target.closest('[data-p]'); if (b) setPhase(+b.dataset.p); };
  } else if (s.type === 'sources') {
    H.innerHTML = `<h2>${fmt(s.title || 'Sources')}</h2><div class="panel src">${(s.items || []).filter(x => x && x[0]).map(([a, u]) => /^https?:\/\//.test(u || '') ? `<div><a href="${esc(u)}" target="_blank" rel="noopener">${esc(a)}</a></div>` : `<div>${esc(a)}</div>`).join('')}</div>`;
  }
  update();
}
function setPhase(j) { const s = SLIDES[idx]; if (!hasPhases(s)) return; phase[phKey(idx)] = Math.max(0, Math.min(3, j)); ss.set('phase', phase); publish(); update(); }

const nums = o => Object.values(o || {}).map(Number).filter(v => !isNaN(v)).map(v => Math.max(0, Math.min(100, v)));
const binsOf = vals => { const c = Array(BINS).fill(0); vals.forEach(v => c[Math.min(BINS - 1, Math.floor(v / (100 / BINS)))]++); return c; };
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
function update() {
  const s = SLIDES[idx]; if (!LIVE_TYPES.has(s.type)) return;
  const st = $('#status');
  if (st) {
    const msg = relayStatus === 'local' ? (isDraft ? 'Preview: phones are not connected in the editor.' : 'Demo mode: phones can connect once the Firebase URL is added to js/config.js.') : relayStatus === 'offline' || relayStatus === 'blocked' ? 'Phones can\'t reach the live relay on this network right now. Keep talking: hands up works too.' : relayStatus === 'connecting' ? 'Connecting…' : '';
    st.textContent = msg; st.classList.toggle('bad', relayStatus === 'offline' || relayStatus === 'blocked');
  }
  const D = roomData || {};
  if (s.type === 'join') { const now = Date.now(); const n = Object.values(D.joins || {}).filter(v => typeof v === 'number' && now - v < 45000).length; const c = $('#jcount'); if (c) c.textContent = n; }
  if (s.type === 'line') {
    const all = Object.values(D.line || {}); $('#lcount').textContent = `${all.length} answered`;
    const rows = [...document.querySelectorAll('.lrow')];
    let cut = -1;
    rows.forEach((row, k) => {
      const ans = all.map(a => a && a[k]).filter(v => v === 0 || v === 1); const p = ans.length ? Math.round(ans.filter(v => v === 1).length / ans.length * 100) : null;
      row.querySelector('i').style.width = (p ?? 0) + '%'; row.querySelector('.pct').textContent = p == null ? '–' : `${p}% allow`;
      if (cut < 0 && p != null && p < 50) cut = k;
    });
    rows.forEach((r, k) => r.classList.toggle('cut', k === cut && cut > 0));
  }
  if (s.type === 'question') {
    const n = qnum[idx], ph = phase[n] | 0, round2 = ph >= 2;
    document.querySelectorAll('#phases button').forEach((b, j) => b.classList.toggle('on', j === ph));
    const V = (D.votes || {})['q' + n] || {};
    const v1 = nums(V.r1), v2 = nums(V.r2), cur = round2 ? v2 : v1;
    const c1 = binsOf(v1), c2 = binsOf(v2), cc = round2 ? c2 : c1;
    const max = Math.max(1, ...c1, ...(round2 ? c2 : []));
    document.querySelectorAll('#hist .bin').forEach((b, k) => {
      const f = b.querySelector('.f'), g = b.querySelector('.g'), em = b.querySelector('em');
      f.style.height = (cc[k] / max * 100) + '%';
      g.style.height = round2 ? (c1[k] / max * 100) + '%' : '0%';
      g.style.opacity = round2 && c1[k] ? 1 : 0;
      em.textContent = cc[k] || ''; em.style.bottom = `calc(${Math.max(cc[k], round2 ? c1[k] : 0) / max * 100}% + 4px)`;
    });
    const avg = $('#avg'), avg0 = $('#avg0');
    if (cur.length) { avg.hidden = false; avg.style.left = mean(cur) + '%'; } else avg.hidden = true;
    if (ph === 3 && v1.length && v2.length) { avg0.hidden = false; avg0.style.left = mean(v1) + '%'; } else avg0.hidden = true;
    // keep the two labels from sitting on top of each other
    const a1 = avg0.hidden ? null : mean(v1), a2 = cur.length ? mean(cur) : null;
    const lab = (el, side) => el.querySelector('span').style.transform = side < 0 ? 'translateX(calc(-100% - 2px))' : side > 0 ? 'translateX(2px)' : 'translateX(-50%)';
    if (a1 != null && a2 != null && Math.abs(a1 - a2) < 14) { lab(avg0, a1 <= a2 ? -1 : 1); lab(avg, a1 <= a2 ? 1 : -1); } else { lab(avg0, 0); lab(avg, 0); }
    const r1 = V.r1 || {}, r2 = V.r2 || {};
    let meta = `<span><b>${v1.length}</b> voted${round2 ? ` · <b>${v2.length}</b> re-voted` : ''}</span>`;
    if (ph === 3) {
      let a = 0, b = 0, held = 0;
      for (const [p, v] of Object.entries(r2)) { if (!(p in r1)) continue; const diff = v - r1[p]; if (diff <= -10) a++; else if (diff >= 10) b++; else held++; }
      meta += `<span>Moved toward <b>${esc(s.a)}</b>: ${a}</span><span>Moved toward <b>${esc(s.b)}</b>: ${b}</span><span>Held their ground: ${held}</span>`;
    } else if (ph === 0) meta += '<span>Vote on your phone. You can still change it.</span>';
    else if (ph === 1) meta += '<span>Talk it out: argue for your side out loud.</span>';
    else meta += '<span>Changed your mind? Vote again on your phone. Outlines show the first vote.</span>';
    $('#meta').innerHTML = meta;
    const push = $('#push'); if (push) push.classList.toggle('big', ph === 1);
  }
  if (s.type === 'pick') {
    const ph = s.phases ? phase[phKey(idx)] | 0 : 0, round2 = ph >= 2;
    document.querySelectorAll('#phases button').forEach((b, j) => b.classList.toggle('on', j === ph));
    const V = (D.votes || {})['p' + pnum[idx]] || {};
    const ints = o => Object.values(o || {}).map(Number).filter(v => Number.isInteger(v));
    const v1 = ints(V.r1), v2 = ints(V.r2), vals = round2 ? v2 : v1;
    const rows = [...document.querySelectorAll('.prow')];
    const cnt = a => rows.map((_, k) => a.filter(v => v === k).length);
    const counts = cnt(vals), before = cnt(v1), top = Math.max(0, ...counts);
    rows.forEach((row, k) => {
      const p = vals.length ? Math.round(counts[k] / vals.length * 100) : null, p1 = v1.length ? Math.round(before[k] / v1.length * 100) : 0;
      row.querySelector('i').style.width = (p ?? 0) + '%';
      const was = row.querySelector('.was'); was.style.width = round2 ? p1 + '%' : '0'; was.style.opacity = round2 && before[k] ? 1 : 0;
      const d = counts[k] - before[k];
      row.querySelector('.pct').textContent = p == null ? '–' : `${counts[k]} · ${p}%` + (ph === 3 && v2.length && d ? (d > 0 ? ` (+${d})` : ` (${d})`) : '');
      row.classList.toggle('win', top > 0 && counts[k] === top);
    });
    let txt = `${v1.length} answered` + (round2 ? ` · ${v2.length} re-voted` : '');
    if (s.phases) {
      if (ph === 0) txt += ' · Tap an answer on your phone. You can still change it.';
      else if (ph === 1) txt += ' · Talk it out: who should decide, and why?';
      else if (ph === 2) txt += ' · Changed your mind? Pick again. Outlines show the first vote.';
      else { const r1 = V.r1 || {}, r2 = V.r2 || {}; let moved = 0, same = 0; for (const [p, v] of Object.entries(r2)) { if (!(p in r1)) continue; if (+v === +r1[p]) same++; else moved++; } txt += ` · ${moved} changed their answer · ${same} stayed`; }
    }
    $('#pcount').textContent = txt;
    const push = $('#push'); if (push) push.classList.toggle('big', ph === 1);
  }
}

/* ---------- controls ---------- */
function next() { const s = SLIDES[idx]; if (hasPhases(s) && (phase[phKey(idx)] | 0) < 3) setPhase((phase[phKey(idx)] | 0) + 1); else go(idx + 1); }
function prev() { const s = SLIDES[idx]; if (hasPhases(s) && (phase[phKey(idx)] | 0) > 0) setPhase((phase[phKey(idx)] | 0) - 1); else go(idx - 1); }
$('#bNext').onclick = next; $('#bPrev').onclick = prev;
$('#bNotes').onclick = () => { notesOn = !notesOn; $('#notes').hidden = !notesOn; $('#bNotes').classList.toggle('on', notesOn); $('#bNotes').setAttribute('aria-pressed', notesOn); };
$('#bFull').onclick = () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {} };
const setLow = v => { low = v; ls.set('low', v); stage.setLow(v); $('#bLow').classList.toggle('on', v); $('#bLow').setAttribute('aria-pressed', v); };
$('#bLow').onclick = () => setLow(!low);
setLow(low);
stage.onSlow = () => { if (!low) { setLow(true); const b = document.createElement('div'); b.className = 'banner'; b.textContent = 'Switched to low power so the animation stays smooth'; document.body.appendChild(b); setTimeout(() => b.remove(), 4000); } };
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,select')) return;
  const k = e.key;
  if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && e.target.tagName !== 'BUTTON')) { e.preventDefault(); next(); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); prev(); }
  else if (k === 'Home') go(0); else if (k === 'End') go(SLIDES.length - 1);
  else if (k === 'n' || k === 'N') $('#bNotes').click();
  else if (k === 'f' || k === 'F') $('#bFull').click();
  else if (k === 'l' || k === 'L') setLow(!low);
});
$('#stage').addEventListener('click', () => { if (!LIVE_TYPES.has(SLIDES[idx].type)) next(); });

/* ---------- keep an open presentation up to date ---------- */
let pending = null;
function stamp() { const v = $('#ver'); if (v && content && content.updated && !isDraft) { const d = new Date(content.updated); if (!isNaN(d)) v.textContent = ' · slides updated ' + d.toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } }
stamp();
if (!isDraft) setInterval(async () => {
  if (document.hidden) return;
  try {
    const c = await loadContent();
    if ((c.site | 0) > SITE) { if (!LIVE_TYPES.has(SLIDES[idx].type)) refreshSite(c.site); return; }
    if (c.updated === (pending || content).updated) return;
    if (LIVE_TYPES.has(SLIDES[idx].type)) { pending = c; return; }   // don't reshuffle slides mid-discussion
    content = c; pending = null; useContent(c); go(idx, true); stamp();
    const b = document.createElement('div'); b.className = 'banner'; b.textContent = 'Slides updated'; document.body.appendChild(b); setTimeout(() => b.remove(), 3000);
  } catch (e) {}
}, 30000);

/* ---------- editor preview ---------- */
if (isDraft) {
  document.body.classList.add('preview');
  const reload = () => { try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY)); if (d && Array.isArray(d.slides)) { useContent(d); go(idx, true); } } catch (e) {} };
  addEventListener('storage', e => { if (e.key === DRAFT_KEY) reload(); });
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'paradice-go') return;
    if (e.data.reload) reload();
    go(e.data.slide, true);
  });
}

const m = /^#s(\d+)$/.exec(location.hash);
go(m ? +m[1] - 1 : 0, true);
