// The slides live in /content.json. Edit them at edit.html (or edit content.json on GitHub).
// This file loads the newest version every time, so a published change shows up on the next page load.

export const DRAFT_KEY = 'paradice.draft';
export const isDraft = new URLSearchParams(location.search).has('draft');

// What the 3D baby looks like on a slide. Order matters: it is the order the baby is built in.
export const STAGES = [
  ['void', 'Blank canvas (a dot)'],
  ['egg', 'Egg'],
  ['cells', 'Embryo (8 cells)'],
  ['lineup', 'Embryos lined up, one picked'],
  ['helix', 'DNA helix being cut'],
  ['fetus', 'Baby forms'],
  ['healthy', 'Baby + health halo'],
  ['sex', 'Baby, side view'],
  ['looks', 'Close-up: green eyes and hair'],
  ['brain', 'Glowing brain'],
  ['edit', 'Orange CRISPR rings'],
  ['ghosts', 'Grey unchosen babies circle'],
  ['ghosts2', 'Grey babies, closer'],
  ['price', 'Ghosts fading'],
  ['craker', 'Full Craker (skin colours, glowing eyes, purring)'],
  ['craker2', 'Craker, other angle'],
  ['tarkan', 'Craker, softer'],
  ['pod', 'Sealed in the pod']
];

export const TYPES = [
  ['text', 'Normal slide'],
  ['title', 'Title slide'],
  ['receipt', 'The receipt (big total)'],
  ['join', 'Discussion: join with phones (QR)'],
  ['line', 'Discussion: Where is your line? (allow/ban)'],
  ['question', 'Discussion: debate question (slider vote)'],
  ['pick', 'Discussion: pick one answer'],
  ['sources', 'Sources list']
];
export const LIVE_TYPES = new Set(['join', 'line', 'question', 'pick', 'sources']);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// **bold** and *italic* only. Everything else is shown as plain text.
export const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<i>$2</i>');
export { esc };

function readDraft() { try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY)); return d && Array.isArray(d.slides) ? d : null; } catch (e) { return null; } }

export async function loadContent() {
  if (isDraft) { const d = readDraft(); if (d) return d; }
  let lastErr;
  for (let n = 0; n < 3; n++) {
    try {
      const r = await fetch(new URL('../content.json', import.meta.url).href + '?v=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      if (!Array.isArray(d.slides) || !d.slides.length) throw new Error('content.json has no slides');
      return d;
    } catch (e) { lastErr = e; await new Promise(res => setTimeout(res, 600)); }
  }
  throw lastErr;
}
