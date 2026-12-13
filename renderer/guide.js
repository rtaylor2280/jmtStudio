// The getting-started guide: a first-run choice of path, a tour that switches tabs and points at
// controls, and hints the first time something happens afterward. What it says and points at is data
// (guideData.json, kept current by the data rail); what it can do is the fixed set here: switch a tab,
// point at an element, open a link. Nothing from the data is run as code. [B-742]
(function () {
  'use strict';

  const STATE_KEY = 'jmt.guide';
  let guide = null;
  let running = null;          // { steps, i } while a tour is on screen
  let layer = null;            // the tour's elements
  let hintEl = null;

  const loadState = () => {
    try { return JSON.parse(localStorage.getItem(STATE_KEY)) || {}; } catch { return {}; }
  };
  const saveState = (patch) => {
    const s = { ...loadState(), ...patch };
    try { localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch {}
    return s;
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function injectStyle() {
    if (document.getElementById('guide-style')) return;
    const st = document.createElement('style');
    st.id = 'guide-style';
    st.textContent = `
      .guide-shade { position: fixed; inset: 0; z-index: 9000; background: rgba(0,0,0,0.55); }
      .guide-spot { position: fixed; z-index: 9001; border-radius: 6px; pointer-events: none;
        box-shadow: 0 0 0 9999px rgba(0,0,0,0.55), 0 0 0 2px var(--jmt-blue, #2a6edb); transition: all 0.2s ease; }
      .guide-card { position: fixed; z-index: 9002; width: 380px; max-width: calc(100vw - 32px);
        background: var(--c-bg-panel, #1e1e1e); color: var(--c-text, #ddd); border: 1px solid var(--c-border, #333);
        border-radius: 8px; padding: 16px 18px; box-shadow: 0 8px 28px rgba(0,0,0,0.5); font-size: 0.82rem; line-height: 1.5; }
      .guide-card h3 { margin: 0 0 6px; font-size: 0.98rem; font-weight: 600; }
      .guide-card p { margin: 0; color: var(--c-text-muted, #aaa); }
      .guide-row { display: flex; align-items: center; gap: 8px; margin-top: 14px; }
      .guide-row .guide-count { font-size: 0.72rem; color: var(--c-text-dim, #888); margin-right: auto; }
      .guide-link { display: inline-block; margin-top: 10px; color: var(--jmt-blue-light, #6ea8ff); cursor: pointer; text-decoration: underline; }
      .guide-skip { font-size: 0.75rem; color: var(--c-text-dim, #888); cursor: pointer; text-decoration: underline; background: none; border: 0; padding: 0; }
      .guide-choice { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
      .guide-choice button { white-space: normal; text-align: left; padding: 10px 12px; border-radius: 6px; border: 1px solid var(--c-border, #333);
        background: var(--c-bg, #161616); color: var(--c-text, #ddd); cursor: pointer; font-size: 0.85rem; font-weight: 600; }
      .guide-choice button:hover { border-color: var(--jmt-blue, #2a6edb); }
      .guide-choice button span { display: block; font-weight: 400; font-size: 0.76rem; color: var(--c-text-muted, #aaa); margin-top: 2px; }
      .guide-hint { position: fixed; z-index: 8990; max-width: 320px; background: var(--c-bg-panel, #1e1e1e);
        color: var(--c-text, #ddd); border: 1px solid var(--jmt-blue, #2a6edb); border-radius: 8px; padding: 12px 14px;
        box-shadow: 0 6px 22px rgba(0,0,0,0.45); font-size: 0.8rem; line-height: 1.45; }
      .guide-hint .guide-row { margin-top: 10px; }
    `;
    document.head.appendChild(st);
  }

  function clearLayer() {
    if (layer) { layer.forEach(el => el.remove()); layer = null; }
    window.removeEventListener('resize', place);
    document.removeEventListener('keydown', onKey, true);
  }

  function card(html) {
    const c = document.createElement('div');
    c.className = 'guide-card';
    c.innerHTML = html;
    return c;
  }

  function centerCard(c) {
    c.style.left = `${Math.max(16, (window.innerWidth - c.offsetWidth) / 2)}px`;
    c.style.top = `${Math.max(16, (window.innerHeight - c.offsetHeight) / 2)}px`;
  }

  function onKey(e) {
    if (e.key !== 'Escape' || !layer) return;
    e.stopPropagation();
    e.preventDefault();
    endTour();
  }

  // ── The choice of path ──
  function showChooser() {
    if (!guide) return;
    injectStyle();
    clearLayer();
    hideHint();
    const ch = guide.chooser;
    const shade = document.createElement('div');
    shade.className = 'guide-shade';
    const c = card(`<h3>${esc(ch.title)}</h3>${ch.text ? `<p>${esc(ch.text)}</p>` : ''}
      <div class="guide-choice">${ch.paths.map(p => `<button data-path="${esc(p.id)}">${esc(p.label)}${p.note ? `<span>${esc(p.note)}</span>` : ''}</button>`).join('')}</div>
      <div class="guide-row"><span class="guide-count"></span><button class="guide-skip" data-skip>${esc(ch.skip || 'Skip for now')}</button></div>`);
    document.body.append(shade, c);
    layer = [shade, c];
    centerCard(c);
    c.querySelectorAll('[data-path]').forEach(b => b.addEventListener('click', () => {
      saveState({ seen: true, path: b.dataset.path });
      startTour(b.dataset.path);
    }));
    c.querySelector('[data-skip]').addEventListener('click', () => { saveState({ seen: true }); clearLayer(); });
    document.addEventListener('keydown', onKey, true);
  }

  // ── The tour ──
  function startTour(id) {
    const tour = guide && guide.tours[id];
    if (!tour) { clearLayer(); return; }
    running = { steps: tour.steps, i: 0 };
    showStep();
  }

  function endTour() {
    running = null;
    clearLayer();
  }

  async function showStep() {
    if (!running) return;
    const step = running.steps[running.i];
    if (step.tab && typeof window.switchTab === 'function') {
      try { await window.switchTab(step.tab); } catch {}
      await new Promise(r => setTimeout(r, 250));
    }
    clearLayer();
    const spot = document.createElement('div');
    spot.className = 'guide-spot';
    const last = running.i === running.steps.length - 1;
    const c = card(`<h3>${esc(step.title)}</h3><p>${esc(step.text)}</p>
      ${step.link ? `<a class="guide-link" data-link>${esc(step.link.label)}</a>` : ''}
      <div class="guide-row"><span class="guide-count">${running.i + 1} of ${running.steps.length}</span>
        ${running.i > 0 ? '<button class="modal-btn-cancel" data-back>Back</button>' : '<button class="guide-skip" data-end>Skip tour</button>'}
        <button class="modal-btn-primary" data-next>${last ? 'Done' : 'Next'}</button></div>`);
    document.body.append(spot, c);
    layer = [spot, c];
    c.querySelector('[data-next]').addEventListener('click', () => {
      if (last) endTour(); else { running.i++; showStep(); }
    });
    c.querySelector('[data-back]')?.addEventListener('click', () => { running.i--; showStep(); });
    c.querySelector('[data-end]')?.addEventListener('click', endTour);
    c.querySelector('[data-link]')?.addEventListener('click', () => window.electronAPI?.openExternal?.(step.link.url));
    window.addEventListener('resize', place);
    document.addEventListener('keydown', onKey, true);
    place();
  }

  function visibleTarget(sel) {
    if (!sel) return null;
    let el = null;
    try { el = document.querySelector(sel); } catch { return null; }
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r : null;
  }

  function place() {
    if (!running || !layer) return;
    const [spot, c] = layer;
    const r = visibleTarget(running.steps[running.i].target);
    if (!r) {
      // The control is not on screen: no spotlight, the card in the middle.
      spot.style.cssText = 'left:50%;top:50%;width:0;height:0;';
      centerCard(c);
      return;
    }
    const pad = 6;
    spot.style.left = `${r.left - pad}px`; spot.style.top = `${r.top - pad}px`;
    spot.style.width = `${r.width + pad * 2}px`; spot.style.height = `${r.height + pad * 2}px`;
    const below = r.bottom + pad + 12;
    const h = c.offsetHeight, w = c.offsetWidth;
    const top = below + h < window.innerHeight - 16 ? below : Math.max(16, r.top - pad - 12 - h);
    const left = Math.min(Math.max(16, r.left + r.width / 2 - w / 2), window.innerWidth - w - 16);
    c.style.top = `${top}px`; c.style.left = `${left}px`;
  }

  // ── Hints ──
  function hideHint() { if (hintEl) { hintEl.remove(); hintEl = null; } }

  function event(name) {
    if (!guide || running) return;
    const st = loadState();
    if (!st.seen || st.hintsOff) return;
    const seen = new Set(st.hintsSeen || []);
    const hint = guide.hints.find(h => h.event === name && !seen.has(h.id) && (!h.paths || h.paths.includes(st.path)));
    if (!hint) return;
    injectStyle();
    hideHint();
    saveState({ hintsSeen: [...seen, hint.id] });
    const el = document.createElement('div');
    el.className = 'guide-hint';
    el.innerHTML = `<div>${esc(hint.text)}</div><div class="guide-row"><button class="guide-skip" data-off>Don't show tips</button>
      <span style="margin-left:auto"></span><button class="modal-btn-primary" data-ok>Got it</button></div>`;
    document.body.appendChild(el);
    hintEl = el;
    const r = visibleTarget(hint.target);
    if (r) {
      const left = Math.min(Math.max(16, r.right + 12), window.innerWidth - el.offsetWidth - 16);
      el.style.left = `${left}px`;
      el.style.top = `${Math.min(Math.max(16, r.top + 12), window.innerHeight - el.offsetHeight - 16)}px`;
    } else {
      el.style.right = '20px'; el.style.bottom = '60px';
    }
    el.querySelector('[data-ok]').addEventListener('click', hideHint);
    el.querySelector('[data-off]').addEventListener('click', () => { saveState({ hintsOff: true }); hideHint(); });
  }

  async function init() {
    try { guide = await window.electronAPI?.getGuide?.(); } catch { guide = null; }
    window.electronAPI?.onGuideUpdated?.((d) => { if (d) guide = d; });
  }

  // First run only: the choice of path, once the app has settled.
  let startTries = 0;
  function maybeStart() {
    if (!guide) { if (startTries++ < 10) setTimeout(maybeStart, 1000); return; }
    if (loadState().seen) return;
    if (document.querySelector('.modal-overlay.active')) { setTimeout(maybeStart, 3000); return; }
    showChooser();
  }

  // The Sound Fonts list as it was last drawn: a font more than before is an import; the same count
  // with one name gone and one new is a rename.
  let lastNames = null;
  function watchLibrary(entries) {
    const names = new Set((entries || []).map(e => e.name));
    if (lastNames) {
      const added = [...names].filter(n => !lastNames.has(n));
      const gone = [...lastNames].filter(n => !names.has(n));
      if (added.length && names.size > lastNames.size) event('font-imported');
      else if (added.length === 1 && gone.length === 1) event('font-renamed');
    }
    lastNames = names;
  }

  window.jmtGuide = {
    init, maybeStart, event, watchLibrary,
    replay: () => { saveState({ hintsOff: false }); showChooser(); },
    _state: loadState,
  };
  init();
})();
