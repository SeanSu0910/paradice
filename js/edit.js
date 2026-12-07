import { STAGES, TYPES, LIVE_TYPES, DRAFT_KEY, esc } from './content.js';

/* ---------- where the slides are published ---------- */
let OWNER = 'SeanSu0910', REPO = 'paradice';
if (location.hostname.endsWith('.github.io')) {
  OWNER = location.hostname.split('.')[0];
  const seg = location.pathname.split('/').filter(Boolean)[0];
  if (seg && !/\.html?$/.test(seg)) REPO = seg;
}
const BRANCH = 'main', FILE = 'content.json';
const API = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${FILE}`;
const TOKEN_KEY = 'paradice.ghToken', BASE_KEY = 'paradice.draftBase', SAVED_KEY = 'paradice.draftSaved';

const $ = s => document.querySelector(s);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const norm = t => { try { return JSON.stringify(JSON.parse(t)); } catch (e) { return null; } };
const plain = s => String(s ?? '').replace(/\*\*|\*/g, '');
const clone = o => JSON.parse(JSON.stringify(o));
const b64 = s => { const u = new TextEncoder().encode(s); let b = ''; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(b); };
const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(String(s).replace(/\s/g, '')), c => c.charCodeAt(0)));

// Three-way merge: keep every change from both sides. Where both changed the same thing, yours wins.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function merge(base, mine, theirs) {
  if (same(mine, base)) return clone(theirs);
  if (same(theirs, base) || same(mine, theirs)) return clone(mine);
  const obj = v => v && typeof v === 'object' && !Array.isArray(v);
  if (obj(mine) && obj(theirs)) {
    const b = obj(base) ? base : {}, out = {};
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      const inM = k in mine, inT = k in theirs, inB = k in b;
      if (inM && inT) out[k] = merge(b[k], mine[k], theirs[k]);
      else if (inM) { if (!(inB && same(b[k], mine[k]))) out[k] = clone(mine[k]); }      // they deleted it: keep only if you changed it
      else if (inT) { if (!(inB && same(b[k], theirs[k]))) out[k] = clone(theirs[k]); }  // you deleted it: keep only if they changed it
    }
    return out;
  }
  if (Array.isArray(mine) && Array.isArray(theirs) && Array.isArray(base) && mine.length === theirs.length && mine.length === base.length && mine.every(x => x && typeof x === 'object'))
    return mine.map((m, i) => merge(base[i], m, theirs[i]));
  if (Array.isArray(mine) && Array.isArray(theirs) && Array.isArray(base) && mine.length === theirs.length && mine.length === base.length)
    return mine.map((m, i) => merge(base[i], m, theirs[i]));
  return clone(mine);
}
let doc = null;            // what you're editing
let pubText = '';          // the published content.json, as text
let sel = 0;
const undo = [], redo = []; let lastKey = '', lastAt = 0;

/* ---------- small UI helpers ---------- */
function toast(t, ms = 2600) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), ms); }
function ask(title, text, buttons) {
  return new Promise(res => {
    const d = $('#dlgAsk'); $('#askT').textContent = title; $('#askP').textContent = text;
    $('#askB').innerHTML = buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('');
    $('#askB').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; d.close(); res(buttons[+b.dataset.i].value); };
    d.onclose = () => res(null); d.showModal();
  });
}
const dirty = () => doc && JSON.stringify(doc) !== norm(pubText);
function setState(t, cls = '') { const s = $('#state'); s.textContent = t; s.className = 'state ' + cls; }
function refreshState() {
  const d = dirty();
  $('#bPublish').disabled = !d; $('#bDiscard').disabled = !d;
  $('#bUndo').disabled = !undo.length; $('#bRedo').disabled = !redo.length;
  if (!publishing) setState(d ? 'Unpublished changes (saved in this browser)' : 'Up to date with the live site', d ? 'dirty' : 'ok');
}

/* ---------- saving the draft + preview ---------- */
let pvT;
function saveDraft() {
  store.set(DRAFT_KEY, JSON.stringify(doc));
  store.set(SAVED_KEY, new Date().toISOString());
  if (!store.get(BASE_KEY)) store.set(BASE_KEY, norm(pubText) || '');
  clearTimeout(pvT); pvT = setTimeout(() => preview(true), 160);
}
let frameReady = false;
function preview(reload) {
  const f = $('#frame');
  if (!frameReady) { f.src = `index.html?draft=1#s${sel + 1}`; frameReady = true; return; }
  try { f.contentWindow.postMessage({ type: 'paradice-go', slide: sel, reload: !!reload }, location.origin); } catch (e) {}
  $('#bOpen').href = `index.html?draft=1#s${sel + 1}`;
}
function fitFrame() {
  const sc = $('#screen'), f = $('#frame'); const w = sc.clientWidth, h = sc.clientHeight; if (!w || !h) return;
  const k = Math.min(w / 1366, h / 768); f.style.transform = `translate(${(w - 1366 * k) / 2}px, ${(h - 768 * k) / 2}px) scale(${k})`;
}
new ResizeObserver(fitFrame).observe($('#screen'));

/* ---------- editing ---------- */
function commit(fn, key, rerenderForm) {
  const now = Date.now();
  if (!(key && key === lastKey && now - lastAt < 1500)) { undo.push(JSON.stringify({ doc, sel })); if (undo.length > 200) undo.shift(); }
  lastKey = key || ''; lastAt = now; redo.length = 0;
  fn();
  sel = Math.max(0, Math.min(doc.slides.length - 1, sel));
  saveDraft(); renderList(); if (rerenderForm) renderForm(); refreshState();
}
function restore(snap) { const o = JSON.parse(snap); doc = o.doc; sel = Math.max(0, Math.min(doc.slides.length - 1, o.sel)); lastKey = ''; saveDraft(); renderList(); renderForm(); refreshState(); }
function doUndo() { if (!undo.length) return; redo.push(JSON.stringify({ doc, sel })); restore(undo.pop()); }
function doRedo() { if (!redo.length) return; undo.push(JSON.stringify({ doc, sel })); restore(redo.pop()); }

function getAt(o, path) { for (const k of path.split('.')) { if (o == null) return undefined; o = o[k]; } return o; }
function setAt(o, path, v) {
  const ks = path.split('.');
  for (let i = 0; i < ks.length - 1; i++) { const k = ks[i]; if (o[k] == null || typeof o[k] !== 'object') o[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; o = o[k]; }
  o[ks[ks.length - 1]] = v;
}

/* ---------- slide list ---------- */
const TAG = { text: '', title: 'Title', receipt: 'Receipt', join: 'Join', line: 'Line', question: 'Vote', pick: 'Pick one', sources: 'Sources' };
function renderList() {
  const L = $('#list'); let h = '', act = null;
  doc.slides.forEach((s, i) => {
    if ((s.act || '') !== act) { act = s.act || ''; h += `<div class="actsep">${esc(act || 'No act')}</div>`; }
    const tag = TAG[s.type] ?? s.type;
    h += `<div class="row${i === sel ? ' sel' : ''}" draggable="true" data-i="${i}" title="Drag to reorder"><span class="n">${i + 1}</span><span class="t">${esc(plain(s.title) || '(no title)')}</span>${tag ? `<span class="k${LIVE_TYPES.has(s.type) ? ' live' : ''}">${esc(tag)}</span>` : '<span></span>'}</div>`;
  });
  h += `<div class="listtools"><button class="btn sm" id="lAdd">+ Add slide</button><button class="btn sm" id="lDup">Duplicate</button><button class="btn sm" id="lUp" title="Move up (Alt+↑)">↑</button><button class="btn sm" id="lDown" title="Move down (Alt+↓)">↓</button><button class="btn sm danger" id="lDel">Delete</button></div>`;
  L.innerHTML = h;
  $('#lAdd').onclick = addSlide; $('#lDup').onclick = dupSlide; $('#lUp').onclick = () => move(sel, sel - 1); $('#lDown').onclick = () => move(sel, sel + 1); $('#lDel').onclick = delSlide;
  $('#lUp').disabled = sel <= 0; $('#lDown').disabled = sel >= doc.slides.length - 1; $('#lDel').disabled = doc.slides.length <= 1;
  const r = L.querySelector('.row.sel'); if (r && !renderList.noScroll) r.scrollIntoView({ block: 'nearest' });
}
function select(i) { sel = Math.max(0, Math.min(doc.slides.length - 1, i)); renderList(); renderForm(); preview(false); }
function move(from, to) {
  if (to < 0 || to >= doc.slides.length || from === to) return;
  commit(() => { const [s] = doc.slides.splice(from, 1); doc.slides.splice(to, 0, s); sel = to; }, '', true); preview(true);
}
function addSlide() {
  const cur = doc.slides[sel] || {};
  commit(() => { doc.slides.splice(sel + 1, 0, { type: 'text', act: cur.act || '', stage: LIVE_TYPES.has(cur.type) ? 'pod' : (cur.stage || 'void'), title: 'New slide', bullets: ['First point'] }); sel++; }, '', true);
  preview(true); setTimeout(() => { const t = $('[data-p="title"]'); if (t) { t.focus(); t.select(); } }, 30);
}
function dupSlide() { commit(() => { doc.slides.splice(sel + 1, 0, clone(doc.slides[sel])); sel++; }, '', true); preview(true); toast('Slide duplicated'); }
function delSlide() {
  if (doc.slides.length <= 1) return;
  const t = plain(doc.slides[sel].title) || 'slide';
  commit(() => { doc.slides.splice(sel, 1); }, '', true); preview(true); toast(`Deleted "${t.slice(0, 40)}". Press Undo to bring it back.`, 4000);
}
// drag to reorder
let dragFrom = -1;
$('#list').addEventListener('click', e => { const r = e.target.closest('.row'); if (r) select(+r.dataset.i); });
$('#list').addEventListener('dragstart', e => { const r = e.target.closest('.row'); if (!r) return; dragFrom = +r.dataset.i; r.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(dragFrom)); } catch (x) {} });
$('#list').addEventListener('dragend', () => { dragFrom = -1; document.querySelectorAll('.row').forEach(r => r.classList.remove('drag', 'over-top', 'over-bot')); });
$('#list').addEventListener('dragover', e => {
  const r = e.target.closest('.row'); if (!r || dragFrom < 0) return; e.preventDefault();
  const b = r.getBoundingClientRect(), top = e.clientY < b.top + b.height / 2;
  document.querySelectorAll('.row').forEach(x => x.classList.remove('over-top', 'over-bot')); r.classList.add(top ? 'over-top' : 'over-bot');
});
$('#list').addEventListener('drop', e => {
  const r = e.target.closest('.row'); if (!r || dragFrom < 0) return; e.preventDefault();
  const b = r.getBoundingClientRect(), top = e.clientY < b.top + b.height / 2;
  let to = +r.dataset.i + (top ? 0 : 1); if (to > dragFrom) to--;
  const from = dragFrom; dragFrom = -1; move(from, to);
});

/* ---------- the form ---------- */
const HELP_FMT = 'Use **two stars** for bold and *one star* for italics.';
const fld = (p, label, o = {}) => {
  const v = getAt(doc.slides[sel], p);
  const val = o.kind === 'lines' ? (v || []).join('\n') : o.kind === 'csv' ? (v || []).join(', ') : o.kind === 'pairs' ? (v || []).map(x => x.filter(Boolean).join(' | ')).join('\n') : (v ?? '');
  const attrs = `id="f_${p}" data-p="${p}" data-kind="${o.kind || ''}" placeholder="${esc(o.ph || '')}"${o.list ? ` list="${o.list}"` : ''}`;
  const input = o.area || o.kind === 'lines' || o.kind === 'pairs' ? `<textarea ${attrs} rows="${o.rows || 3}">${esc(val)}</textarea>` : `<input ${attrs} value="${esc(val)}">`;
  return `<div class="f"><label for="f_${p}">${label}</label>${input}${o.help ? `<small>${o.help}</small>` : ''}</div>`;
};
function renderForm() {
  const s = doc.slides[sel], F = $('#form'); if (!s) { F.innerHTML = ''; return; }
  const acts = [...new Set(doc.slides.map(x => x.act).filter(Boolean))];
  let h = `<h2>Slide ${sel + 1}</h2><p class="hint">Changes save in this browser right away and show in the preview. Press <b>Publish</b> to put them on the live site.</p>
    <div class="two"><div class="f"><label for="fType">Kind of slide</label><select id="fType">${TYPES.map(([k, l]) => `<option value="${k}"${s.type === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
    <div class="f"><label for="fStage">The baby on this slide</label><select id="fStage">${STAGES.map(([k, l]) => `<option value="${k}"${(s.stage || 'void') === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div></div>
    ${fld('act', 'Section (top-left label)', { list: 'actlist', help: 'Slides with the same section share one bar in the progress strip.' })}<datalist id="actlist">${acts.map(a => `<option value="${esc(a)}">`).join('')}</datalist>`;
  const T = s.type;
  if (T === 'question') {
    h += fld('title', 'The question', { area: true, rows: 2 });
    h += `<div class="two">${fld('a', 'Left end of the scale', { ph: 'Never' })}${fld('b', 'Right end of the scale', { ph: 'Always' })}</div>`;
    h += fld('push', 'Push further (shown under the question, bigger during Talk)', { area: true, rows: 2, help: HELP_FMT });
  } else if (T === 'line') {
    h += fld('title', 'Title') + fld('lead', 'Instruction', { ph: 'For each one: allow it or ban it?' });
    h += fld('options', 'Options, one per line', { kind: 'lines', rows: 9, help: 'Phones tap Allow or Ban for each. Put them in order from least to most controversial so the "line" makes sense.' });
  } else if (T === 'pick') {
    h += fld('title', 'The question', { area: true, rows: 2 });
    h += fld('options', 'Answers, one per line', { kind: 'lines', rows: 6, help: 'Phones tap one answer. The screen shows how many picked each.' });
    h += `<div class="f"><label><input type="checkbox" id="fPhases"${s.phases ? ' checked' : ''} style="width:auto;margin-right:8px">Run it as Vote → Talk → Re-vote → Result</label><small>Like the slider questions: vote, talk it out, vote again, then see who changed their mind.</small></div>`;
    if (s.phases) h += fld('push', 'Push further (shown under the answers, bigger during Talk)', { area: true, rows: 2, help: HELP_FMT });
  } else if (T === 'join') {
    h += fld('title', 'Title', { ph: 'Grab your phone' });
  } else if (T === 'sources') {
    h += fld('title', 'Title');
    h += fld('items', 'Sources, one per line', { kind: 'pairs', rows: 14, help: 'Write the name, then a | and the link (optional). Example: NPR: Designer babies (2026) | https://www.npr.org/…' });
  } else {
    h += fld('title', T === 'title' ? 'Big title' : 'Title', { help: HELP_FMT });
    h += fld('lead', T === 'text' ? 'Intro line (optional)' : 'Line under the title', { area: true, rows: 2 });
    if (T === 'title' || T === 'receipt') h += fld('sub', T === 'receipt' ? 'Closing question' : 'Small line under that', { area: true, rows: 2 });
    if (T === 'title') h += fld('cast', 'Presenters (separate with commas)', { kind: 'csv', ph: 'Sean, Amir, Matthew, Ylan' });
    if (T === 'text') {
      h += fld('bullets', 'Bullet points, one per line', { kind: 'lines', rows: 6, help: HELP_FMT + ' Three is usually enough; say the rest out loud.' });
      h += `<div class="f"><label>Two cards side by side (optional)</label><div class="two"><div class="box">${fld('cols.0.0', 'Card 1 heading')}${fld('cols.0.1', 'Card 1 text', { area: true })}</div><div class="box">${fld('cols.1.0', 'Card 2 heading')}${fld('cols.1.1', 'Card 2 text', { area: true })}</div></div></div>`;
      h += `<div class="f"><label>Quote (optional)</label><div class="box">${fld('quote.0', 'Words (no quotation marks)', { area: true, rows: 2 })}${fld('quote.1', 'Who said it, where')}</div></div>`;
      const rc = (Array.isArray(s.rc) && Array.isArray(s.rc[0]) ? s.rc : s.rc ? [s.rc] : []);
      h += `<div class="f"><label>Receipt lines added on this slide (optional)</label><small>Give a price, or leave the price empty and write a note like "Banned in Canada" (a red stamp appears for banned / crime / illegal).</small><div class="box" id="rcBox">${rc.map((l, k) => `<div class="rc"><input data-rc="${k}" data-c="0" value="${esc(l[0] ?? '')}" placeholder="Item"><input data-rc="${k}" data-c="1" type="number" min="0" step="100" value="${l[1] ?? ''}" placeholder="Price"><input data-rc="${k}" data-c="2" value="${esc(l[2] ?? '')}" placeholder="Note if no price"><button class="x" data-rcdel="${k}" aria-label="Remove line">×</button></div>`).join('')}<div><button class="btn sm" id="rcAdd">+ Add receipt line</button></div></div></div>`;
    }
  }
  h += fld('notes', 'Presenter notes (press N during the presentation)', { area: true, rows: 4, help: 'Who presents this slide and what to say. Only presenters see these.' });
  F.innerHTML = h;

  $('#fType').onchange = e => commit(() => {
    const t = e.target.value, x = doc.slides[sel]; x.type = t;
    if (t === 'question') { x.a = x.a || 'Disagree'; x.b = x.b || 'Agree'; }
    if ((t === 'line' || t === 'pick') && !(x.options || []).length) x.options = ['Option 1', 'Option 2'];
    if (LIVE_TYPES.has(t) && !x.stage) x.stage = 'pod';
    x.act = LIVE_TYPES.has(t) && !x.act ? 'Discussion' : x.act;
  }, '', true);
  const fp = $('#fPhases'); if (fp) fp.onchange = e => commit(() => { const x = doc.slides[sel]; if (e.target.checked) x.phases = true; else delete x.phases; }, '', true);
  $('#fStage').onchange = e => commit(() => { doc.slides[sel].stage = e.target.value; }, '');
  const rb = $('#rcAdd'); if (rb) rb.onclick = () => commit(() => { const x = doc.slides[sel]; x.rc = Array.isArray(x.rc) && Array.isArray(x.rc[0]) ? x.rc : x.rc ? [x.rc] : []; x.rc.push(['', 1000]); }, '', true);
}
$('#form').addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.p) {
    const p = el.dataset.p, k = el.dataset.kind; let v = el.value;
    if (k === 'lines') v = v.split('\n').map(l => l.trimEnd()).filter(l => l.trim());
    else if (k === 'csv') v = v.split(',').map(x => x.trim()).filter(Boolean);
    else if (k === 'pairs') v = v.split('\n').map(l => l.split('|').map(x => x.trim())).filter(x => x[0]).map(([a, u]) => u ? [a, u] : [a]);
    commit(() => setAt(doc.slides[sel], p, v), sel + ':' + p);
  } else if (el.dataset.rc != null) {
    const k = +el.dataset.rc, c = +el.dataset.c;
    commit(() => { const x = doc.slides[sel]; if (!Array.isArray(x.rc[0])) x.rc = [x.rc]; const l = x.rc[k]; l[c] = c === 1 ? (el.value === '' ? null : Math.max(0, Number(el.value) || 0)) : el.value; }, sel + ':rc' + k + c);
  }
});
$('#form').addEventListener('click', e => { const d = e.target.closest('[data-rcdel]'); if (d) commit(() => { const x = doc.slides[sel]; if (!Array.isArray(x.rc[0])) x.rc = [x.rc]; x.rc.splice(+d.dataset.rcdel, 1); if (!x.rc.length) delete x.rc; }, '', true); });

/* ---------- cleaning before publish ---------- */
function cleaned() {
  const out = clone(doc);
  out.slides = out.slides.map(s => {
    const x = { ...s };
    if (x.cols) { x.cols = x.cols.filter(c => c && (String(c[0] || '').trim() || String(c[1] || '').trim())).map(c => [c[0] || '', c[1] || '']); if (!x.cols.length) delete x.cols; }
    if (x.quote && !String(x.quote[0] || '').trim()) delete x.quote;
    if (x.rc) { const l = (Array.isArray(x.rc[0]) ? x.rc : [x.rc]).filter(r => String(r[0] || '').trim()).map(r => r[1] == null || r[1] === '' ? [r[0], null, r[2] || ''] : [r[0], Number(r[1])]); if (l.length) x.rc = l; else delete x.rc; }
    for (const k of Object.keys(x)) if (x[k] === '' || (Array.isArray(x[k]) && !x[k].length)) delete x[k];
    if (!x.type) x.type = 'text';
    return x;
  });
  return out;
}

/* ---------- publishing to GitHub ---------- */
let publishing = false;
const headers = tok => ({ Authorization: `Bearer ${tok}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' });
function tokenDialog(msg) {
  const d = $('#dlgToken');
  $('#repoName').textContent = `${OWNER}/${REPO}`; $('#repoName2').textContent = REPO;
  $('#ghEdit').href = `https://github.com/${OWNER}/${REPO}/edit/${BRANCH}/${FILE}`;
  $('#tok').value = store.get(TOKEN_KEY) || '';
  if (msg) toast(msg, 5000);
  d.showModal();
}
$('#bGear').onclick = () => tokenDialog();
$('#tokCancel').onclick = () => $('#dlgToken').close();
$('#tokForget').onclick = () => { store.del(TOKEN_KEY); $('#tok').value = ''; toast('Token removed from this browser'); };
$('#tokSave').onclick = () => { const t = $('#tok').value.trim(); if (!t) return; store.set(TOKEN_KEY, t); $('#dlgToken').close(); if (dirty()) publish(); else toast('Token saved'); };

async function publish() {
  if (publishing || !dirty()) return;
  const tok = store.get(TOKEN_KEY); if (!tok) return tokenDialog();
  const out = cleaned();
  if (!out.slides.length) return toast('Add at least one slide first');
  const bad = out.slides.findIndex(s => s.type === 'question' && (!s.a || !s.b || !s.title));
  if (bad >= 0) { const go = await ask('A question slide is missing something', `Slide ${bad + 1} needs a question and both ends of the scale.`, [{ label: 'Fix it', value: false, cls: 'primary' }, { label: 'Publish anyway', value: true }]); if (!go) return select(bad); }
  publishing = true; $('#bPublish').disabled = true; setState('Publishing…');
  try {
    let r = await fetch(`${API}?ref=${BRANCH}&t=${Date.now()}`, { headers: headers(tok), cache: 'no-store' });
    if (r.status === 401) throw Object.assign(new Error('GitHub didn\'t accept the token. Paste a new one.'), { tok: true });
    let sha, remote = '';
    if (r.ok) { const j = await r.json(); sha = j.sha; remote = unb64(j.content); }
    else if (r.status !== 404) throw new Error(`GitHub said ${r.status} when reading the slides.`);
    if (remote && norm(remote) !== norm(pubText)) {
      const c = await ask('The live slides changed', 'Someone published other changes since you opened the editor. "Combine" keeps their changes and yours (yours win where you both changed the same thing).', [{ label: 'Cancel', value: 'no' }, { label: 'Load theirs (lose mine)', value: 'theirs' }, { label: 'Replace with mine', value: 'mine' }, { label: 'Combine both', value: 'merge', cls: 'primary' }]);
      if (c === 'merge') { const m = merge(JSON.parse(pubText), doc, JSON.parse(remote)); pubText = remote; store.set(BASE_KEY, norm(remote)); doc = m; Object.assign(out, cleaned()); out.slides = cleaned().slides; renderList(); renderForm(); }
      if (c === 'theirs') { pubText = remote; doc = JSON.parse(remote); undo.length = redo.length = 0; store.set(BASE_KEY, norm(remote)); saveDraft(); select(Math.min(sel, doc.slides.length - 1)); refreshState(); return; }
      else if (c !== 'mine') return;
    }
    out.updated = new Date().toISOString();
    try { out.site = Math.max(out.site | 0, JSON.parse(remote || pubText).site | 0); } catch (e) {}
    if (!out.site) delete out.site;
    const body = JSON.stringify(out, null, 2) + '\n';
    r = await fetch(API, { method: 'PUT', headers: { ...headers(tok), 'Content-Type': 'application/json' }, body: JSON.stringify({ message: `Edit slides (${out.slides.length} slides)`, content: b64(body), branch: BRANCH, ...(sha ? { sha } : {}) }) });
    if (r.status === 401) throw Object.assign(new Error('GitHub didn\'t accept the token. Paste a new one.'), { tok: true });
    if (r.status === 403 || r.status === 404) throw Object.assign(new Error(`This token can't change ${OWNER}/${REPO}. Check that it's for this repo with Contents: Read and write.`), { tok: true });
    if (r.status === 409 || r.status === 422) throw new Error('The slides changed on GitHub at the same moment. Press Publish again.');
    if (!r.ok) throw new Error(`GitHub said ${r.status}. Try again in a minute.`);
    pubText = body; doc = out; store.set(BASE_KEY, norm(body)); saveDraft(); renderList(); renderForm();
    publishing = false; refreshState();
    setState('Published. The live site updates in about a minute…', 'ok');
    waitLive(out.updated);
  } catch (e) {
    setState(e.message, 'bad'); if (e.tok) tokenDialog(e.message); else toast(e.message, 6000);
  } finally { publishing = false; if ($('#state').textContent === 'Publishing…') refreshState(); $('#bPublish').disabled = !dirty(); }
}
async function waitLive(stamp) {
  for (let n = 0; n < 45; n++) {
    await new Promise(r => setTimeout(r, 6000));
    if (dirty()) return;
    try { const r = await fetch(`content.json?v=${Date.now()}`, { cache: 'no-store' }); const j = await r.json(); if (j.updated === stamp) { setState('Live on the site ✓ Refresh the presentation to see it.', 'ok'); toast('Your changes are live'); return; } } catch (e) {}
  }
  setState('Published. GitHub is taking a while; check the site in a few minutes.', 'ok');
}
$('#bPublish').onclick = publish;
$('#bDiscard').onclick = async () => {
  const ok = await ask('Discard your changes?', 'This goes back to the version on the live site. Your unpublished edits will be lost.', [{ label: 'Keep editing', value: false }, { label: 'Discard changes', value: true, cls: 'dark' }]);
  if (!ok) return; undo.push(JSON.stringify({ doc, sel })); doc = JSON.parse(pubText); sel = Math.min(sel, doc.slides.length - 1); saveDraft(); renderList(); renderForm(); refreshState(); toast('Back to the live version. Undo brings your edits back.');
};
$('#bUndo').onclick = doUndo; $('#bRedo').onclick = doRedo;
addEventListener('keydown', e => {
  const typing = e.target.matches('input,textarea,select');
  const mod = e.ctrlKey || e.metaKey;
  if (mod && !typing && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); }
  else if (mod && !typing && e.key.toLowerCase() === 'y') { e.preventDefault(); doRedo(); }
  else if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); toast(dirty() ? 'Saved in this browser. Press Publish to put it on the live site.' : 'Nothing new to publish'); }
  else if (e.altKey && !typing && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); move(sel, sel + (e.key === 'ArrowUp' ? -1 : 1)); }
  else if (!typing && !mod && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); select(sel + (e.key === 'ArrowUp' ? -1 : 1)); }
});

/* ---------- start ---------- */
async function start() {
  try {
    const r = await fetch(`content.json?v=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    pubText = await r.text(); if (norm(pubText) == null) throw new Error('content.json is not valid');
  } catch (e) { setState('Couldn\'t load the slides: ' + e.message, 'bad'); return; }
  doc = JSON.parse(pubText);
  let draft = null; try { draft = JSON.parse(store.get(DRAFT_KEY)); } catch (e) {}
  const m = /^#s(\d+)$/.exec(location.hash); if (m) sel = Math.max(0, Math.min(doc.slides.length - 1, +m[1] - 1));
  if (draft && Array.isArray(draft.slides) && JSON.stringify(draft) !== norm(pubText)) {
    const when = store.get(SAVED_KEY), changedSince = store.get(BASE_KEY) && store.get(BASE_KEY) !== norm(pubText);
    if (changedSince) {   // the live slides changed after this draft was started: fold those changes in, keep yours
      try { draft = merge(JSON.parse(store.get(BASE_KEY)), draft, JSON.parse(pubText)); store.set(BASE_KEY, norm(pubText)); } catch (e) {}
    }
    if (JSON.stringify(draft) === norm(pubText)) { doc = JSON.parse(pubText); store.set(DRAFT_KEY, JSON.stringify(doc)); renderList(); renderForm(); refreshState(); preview(false); fitFrame(); return; }
    const B = $('#banner');
    B.innerHTML = `<span>${changedSince ? 'Your unpublished changes were combined with the newest live version. ' : ''}You have unpublished changes saved in this browser${when ? ` (${new Date(when).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' })})` : ''}.</span><span class="sp"></span><button class="btn sm primary" id="keep">Keep my changes</button><button class="btn sm" id="drop">Start from the live version</button>`;
    B.classList.add('on');
    doc = draft;
    $('#keep').onclick = () => { B.classList.remove('on'); };
    $('#drop').onclick = () => { undo.push(JSON.stringify({ doc, sel })); doc = JSON.parse(pubText); store.set(BASE_KEY, norm(pubText)); sel = Math.min(sel, doc.slides.length - 1); saveDraft(); renderList(); renderForm(); refreshState(); B.classList.remove('on'); };
  } else store.set(BASE_KEY, norm(pubText));
  sel = Math.min(sel, doc.slides.length - 1);
  store.set(DRAFT_KEY, JSON.stringify(doc));
  renderList(); renderForm(); refreshState(); preview(false); fitFrame();
}
start();
