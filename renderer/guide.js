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
  const hintQueue = [];
  let hintShown = null;
  let stepTimer = null;        // a step that moves on by itself (its `seconds`)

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
      .guide-spot { position: fixed; inset: 0; z-index: 9001; pointer-events: none; background: rgba(0,0,0,0.6); }
      .guide-tab-ring { position: fixed; z-index: 9001; pointer-events: none; border-radius: 6px;
        box-shadow: 0 0 0 2px var(--jmt-blue, #2a6edb), 0 0 14px 2px rgba(42,110,219,0.55); }
      .guide-card { position: fixed; z-index: 9002; width: 380px; max-width: calc(100vw - 32px);
        background: var(--c-bg-card, #1e1e1e); color: var(--c-text, #ddd); border: 1px solid var(--c-border, #333);
        border-radius: 8px; padding: 16px 18px; box-shadow: 0 8px 28px rgba(0,0,0,0.5); font-size: 0.82rem; line-height: 1.5; }
      .guide-card.guide-welcome { border-color: var(--jmt-blue, #2a6edb);
        box-shadow: 0 0 0 1px var(--jmt-blue, #2a6edb), 0 0 18px 3px rgba(42,110,219,0.5), 0 8px 28px rgba(0,0,0,0.5); }
      .guide-card h3 { margin: 0 0 6px; font-size: 0.98rem; font-weight: 600; }
      .guide-card p { margin: 0; color: var(--c-text-muted, #aaa); }
      .guide-row { display: flex; align-items: center; gap: 8px; margin-top: 14px; }
      .guide-row .guide-count { font-size: 0.72rem; color: var(--c-text-dim, #888); margin-right: auto; }
      .guide-link { display: inline-block; margin-top: 10px; color: var(--jmt-blue-light, #6ea8ff); cursor: pointer; text-decoration: underline; }
      .guide-skip { font-size: 0.75rem; color: var(--c-text-dim, #888); cursor: pointer; text-decoration: underline; background: none; border: 0; padding: 0; }
      .guide-choice { display: grid; grid-template-columns: repeat(var(--guide-cols, 1), minmax(0, 1fr)); gap: 8px; margin-top: 14px; }
      .guide-choice button { display: flex; flex-direction: column; justify-content: var(--guide-align, flex-start); white-space: normal; text-align: left; padding: 10px 12px; border-radius: 6px; border: 1px solid var(--c-border, #333);
        background: var(--c-bg, #161616); color: var(--c-text, #ddd); cursor: pointer; font-size: 0.85rem; font-weight: 600; }
      .guide-choice button:hover { border-color: var(--jmt-blue, #2a6edb); }
      .guide-choice button span { display: block; font-weight: 400; font-size: 0.76rem; color: var(--c-text-muted, #aaa); margin-top: 2px; }
      .guide-hint { position: fixed; z-index: 8990; max-width: 320px; background: var(--c-bg-card, #1e1e1e);
        color: var(--c-text, #ddd); border: 1px solid var(--jmt-blue, #2a6edb); border-radius: 8px; padding: 12px 14px;
        box-shadow: 0 6px 22px rgba(0,0,0,0.45); font-size: 0.8rem; line-height: 1.45; }
      .guide-hint .guide-row { margin-top: 10px; }
      .guide-pulse { position: fixed; z-index: 9003; pointer-events: none; border-radius: 6px;
        box-shadow: 0 0 0 2px var(--jmt-blue, #2a6edb); animation: guide-pulse 1.1s ease-in-out infinite; }
      @keyframes guide-pulse { 0%, 100% { box-shadow: 0 0 0 2px rgba(42,110,219,0.95), 0 0 0 0 rgba(42,110,219,0.6); }
        50% { box-shadow: 0 0 0 2px rgba(42,110,219,0.95), 0 0 0 10px rgba(42,110,219,0); } }
      .guide-pulse.highlight { animation: none; box-shadow: 0 0 18px 8px rgba(42,110,219,0.16);
        background: radial-gradient(ellipse at center, rgba(42,110,219,0.26) 0%, rgba(42,110,219,0.16) 55%, rgba(42,110,219,0.04) 100%); border-radius: 10px; }
      .guide-underline { position: fixed; z-index: 9003; pointer-events: none; border-radius: 999px; overflow: hidden; display: block; }
      .guide-pulse.washed { background: radial-gradient(ellipse at center, rgba(42,110,219,0.26) 0%, rgba(42,110,219,0.16) 55%, rgba(42,110,219,0.04) 100%); }
      .guide-pulse.steady { animation: none; box-shadow: 0 0 0 2px var(--jmt-blue, #2a6edb), 0 0 12px 2px rgba(42,110,219,0.45); }
      .guide-spotlight { position: fixed; inset: 0; z-index: 8985; pointer-events: none; transition: opacity 0.2s; }
      .guide-help-mark { position: fixed; z-index: 8980; width: 18px; height: 18px; padding: 0; border-radius: 50%; border: 1px solid var(--jmt-blue, #2a6edb);
        background: var(--c-bg-card, #1e1e1e); color: var(--jmt-blue, #2a6edb); font-size: 11px; font-weight: 700; line-height: 16px; text-align: center; cursor: pointer; opacity: 0.85; }
      .guide-help-mark:hover { opacity: 1; background: var(--jmt-blue, #2a6edb); color: #fff; }
      .guide-keep { display: inline-flex; align-items: center; gap: 6px; font-size: 0.72rem; color: var(--c-text-muted, #aaa); cursor: pointer; margin-top: 10px; }
      .guide-row .guide-keep { margin-top: 0; }
      .guide-more { margin-top: 12px; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; }
      .guide-more-head { width: 100%; font-size: 0.72rem; color: var(--c-text-dim, #888); text-transform: uppercase; letter-spacing: 0.04em; }
      .guide-more .guide-link { margin-top: 0; background: none; border: 0; padding: 0; font: inherit; font-size: 0.8rem; }
    `;
    document.head.appendChild(st);
  }

  function clearLayer() {
    clearTimeout(stepTimer); stepTimer = null;
    clearPulse();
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
  function showChooser(again) {
    if (!guide) return;
    injectStyle();
    clearLayer();
    hideHint();
    const ch = guide.chooser;
    const shade = document.createElement('div');
    shade.className = 'guide-shade';
    const c = card(`<h3>${esc(ch.title)}</h3>${ch.text ? `<p>${esc(ch.text)}</p>` : ''}
      <div class="guide-choice">${ch.paths.map(p => `<button data-path="${esc(p.id)}">${esc(p.label)}${p.note ? `<span>${esc(p.note)}</span>` : ''}</button>`).join('')}</div>
      ${again ? moreTours(ch) : ''}
      <div class="guide-row"><span class="guide-count"></span><button class="guide-skip" data-skip${ch.skipHint ? ` title="${esc(ch.skipHint)}"` : ''}>${esc(ch.skip || 'Skip for now')}</button></div>`);
    c.classList.add('guide-welcome');
    // `columns` lays the choices in a grid; `width` sets the card's width (unset: sized to the columns).
    const cols = Math.min(4, Math.max(1, ch.columns || 1));
    c.style.setProperty('--guide-cols', String(cols));
    c.style.setProperty('--guide-align', ch.align === 'center' ? 'center' : 'flex-start');
    c.style.width = `${ch.width || (cols === 1 ? 380 : 260 * cols)}px`;
    document.body.append(shade, c);
    layer = [shade, c];
    centerCard(c);
    c.querySelectorAll('[data-path]').forEach(b => b.addEventListener('click', () => {
      const chosen = ch.paths.find(x => x.id === b.dataset.path);
      saveState({ seen: true, path: b.dataset.path, level: (chosen && chosen.level) || 'intermediate', hintsOff: false });
      startTour(b.dataset.path);
    }));
    c.querySelectorAll('[data-more]').forEach(b => b.addEventListener('click', () => { saveState({ seen: true }); startTour(b.dataset.more); }));
    c.querySelector('[data-skip]').addEventListener('click', () => { saveState({ seen: true, level: ch.skipLevel || 'intermediate', hintsOff: false }); clearLayer(); });
    // `skipMark`: while the pointer is on Skip, light and mark where the tour can be found again.
    const sm = ch.skipMark;
    if (sm && sm.target) {
      const skip = c.querySelector('[data-skip]');
      skip.addEventListener('mouseenter', () => {
        const r = visibleTarget(sm.target);
        if (!r) return;
        const pad = 6, W = window.innerWidth, H = window.innerHeight;
        shade.style.clipPath = `path(evenodd, 'M0 0 H${W} V${H} H0 Z M${r.left - pad} ${r.top - pad} h${r.width + pad * 2} v${r.height + pad * 2} h${-(r.width + pad * 2)} Z')`;
        pulseAt(r, Array.isArray(sm.mark) ? sm.mark : [sm.mark || 'ring'], sm.target, sm);
      });
      skip.addEventListener('mouseleave', () => { shade.style.clipPath = ''; clearPulse(); });
    }
    document.addEventListener('keydown', onKey, true);
  }

  // Opened again from the gear: the mini tours (a tour with a `title` that is not a welcome path) too.
  // The engine's own words. `labels` in the guide overrides any of them; these are the defaults.
  const LABELS = { keepTour: 'Keep showing this tour', keepTip: 'Keep showing this tip', moreTours: 'More tours',
    skipTour: 'Skip tour', back: 'Back', next: 'Next', done: 'Done', gotIt: 'Got it', dontShowTips: "Don't show tips" };
  const L = (k) => (guide && guide.labels && typeof guide.labels[k] === 'string' && guide.labels[k]) || LABELS[k];

  function moreTours(ch) {
    const inPaths = new Set(ch.paths.map(p => p.id));
    const more = Object.entries(guide.tours || {}).filter(([id, t]) => !inPaths.has(id) && t.title);
    if (!more.length) return '';
    return `<div class="guide-more"><div class="guide-more-head">${esc(L('moreTours'))}</div>${more.map(([id, t]) => `<button class="guide-link" data-more="${esc(id)}">${esc(t.title)}</button>`).join('')}</div>`;
  }

  // ── The tour ──
  function startTour(id, fromMark) {
    const tour = guide && guide.tours[id];
    if (!tour) { clearLayer(); return; }
    const steps = tour.steps.filter(whenHolds);
    if (!steps.length) { clearLayer(); return; }
    running = { steps, i: 0, mark: fromMark || null };
    clearMarks();
    showStep();
  }

  function endTour() {
    // A tour opened from a ? whose Keep showing box was cleared: that ? is hidden.
    if (running && running.mark && running.keep === false) hideMark(running.mark.id);
    running = null;
    clearLayer();
    placeMarks();
  }

  // ── Help marks ──
  // `helpMarks` in the guide puts a small ? beside a target. It opens a mini tour (`tour`) or a tip
  // (`text`). Marks follow the tip level (a mark's `level` works as a tip's does) and hide when tips are
  // Off or a tour is running. A mark is dismissible unless `dismissible` is false: what it opens shows
  // a Keep showing box, checked, on every step; clearing it hides that ?. Show tips again in Settings
  // brings hidden marks back.
  const markEls = new Map();
  function clearMarks() { for (const el of markEls.values()) el.remove(); markEls.clear(); }
  function marksDue() {
    const st = loadState();
    const lv = levelOf(st);
    if (!guide || running || !st.seen || lv === 'off' || !Array.isArray(guide.helpMarks)) return [];
    const hidden = new Set(st.hiddenMarks || []);
    return guide.helpMarks.filter(m => !hidden.has(m.id) && (RANK[m.level || 'beginner'] ?? 0) >= RANK[lv]);
  }
  function placeMarks() {
    const due = marksDue();
    const keep = new Set();
    for (const m of due) {
      const r = visibleTarget(m.target);
      if (!r) continue;
      keep.add(m.id);
      let el = markEls.get(m.id);
      if (!el) {
        injectStyle();
        el = document.createElement('button');
        el.className = 'guide-help-mark';
        el.textContent = '?';
        el.title = m.label || 'Show me how this works';
        el.addEventListener('click', (e) => { e.stopPropagation(); openMark(m); });
        document.body.appendChild(el);
        markEls.set(m.id, el);
      }
      el.style.left = `${Math.round(r.right - 9)}px`;
      el.style.top = `${Math.round(r.top - 9)}px`;
    }
    for (const [id, el] of markEls) if (!keep.has(id)) { el.remove(); markEls.delete(id); }
  }
  function openMark(m) {
    if (m.tour && guide.tours && guide.tours[m.tour]) { hideHint(); startTour(m.tour, m); return; }
    if (m.text) { hideHint(); showHint({ id: `mark:${m.id}`, text: m.text, target: m.target, place: m.place, mark: m.mark || 'ring', spotlightDim: m.spotlightDim, _mark: m }); }
  }
  function hideMark(id) {
    const st = loadState();
    saveState({ hiddenMarks: [...new Set([...(st.hiddenMarks || []), id])] });
    placeMarks();
  }
  setInterval(placeMarks, 1000);
  window.addEventListener('resize', placeMarks);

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
    const ring = document.createElement('div');
    ring.className = 'guide-tab-ring';
    const last = running.i === running.steps.length - 1;
    const c = card(`<h3>${esc(step.title)}</h3><p>${esc(step.text)}</p>
      ${step.link ? `<a class="guide-link" data-link>${esc(step.link.label)}</a>` : ''}
      ${running.mark && running.mark.dismissible !== false ? `<label class="guide-keep"><input type="checkbox" data-keep${running.keep !== false ? ' checked' : ''}> ${esc(running.mark.keepLabel || L('keepTour'))}</label>` : ''}
      <div class="guide-row"><span class="guide-count">${running.i + 1} of ${running.steps.length}</span>
        ${running.i > 0 ? `<button class="modal-btn-cancel" data-back>${esc(L('back'))}</button>` : `<button class="guide-skip" data-end>${esc(L('skipTour'))}</button>`}
        <button class="modal-btn-primary" data-next>${esc(last ? L('done') : L('next'))}</button></div>`);
    document.body.append(spot, ring, c);
    layer = [spot, c, ring];
    c.querySelector('[data-next]').addEventListener('click', () => {
      if (last) endTour(); else { running.i++; showStep(); }
    });
    c.querySelector('[data-back]')?.addEventListener('click', () => { running.i--; showStep(); });
    c.querySelector('[data-end]')?.addEventListener('click', endTour);
    c.querySelector('[data-keep]')?.addEventListener('change', (e) => { running.keep = e.target.checked; });
    c.querySelector('[data-link]')?.addEventListener('click', () => window.electronAPI?.openExternal?.(step.link.url));
    window.addEventListener('resize', place);
    document.addEventListener('keydown', onKey, true);
    place();
    if (step.seconds) {
      const at = running.i;
      stepTimer = setTimeout(() => {
        if (!running || running.i !== at) return;
        if (last) endTour(); else { running.i++; showStep(); }
      }, step.seconds * 1000);
    }
  }

  // `target` can be one selector or a list: the first one on screen is used (a fallback chain).
  function rectOf(sel) {
    let el = null;
    try { el = document.querySelector(sel); } catch { return null; }
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r : null;
  }
  function resolveSel(sel) {
    if (!sel) return null;
    const list = Array.isArray(sel) ? sel : [sel];
    for (const x of list) if (typeof x === 'string' && rectOf(x)) return x;
    return null;
  }
  function visibleTarget(sel) { const x = resolveSel(sel); return x ? rectOf(x) : null; }
  // `when`: 'config-open' or 'no-config'. A step or tip with a when that does not hold is left out.
  function whenHolds(o) {
    if (!o || !o.when) return true;
    const none = document.body.classList.contains('no-config');
    return o.when === 'no-config' ? none : !none;
  }


  // The dim covers everything but two holes: the tab the step is about, ringed so it reads as where
  // you are, and the thing the step points at.
  function place() {
    if (!running || !layer) return;
    const [spot, c, ring] = layer;
    const step = running.steps[running.i];
    const tabRect = step.tab ? visibleTarget(`.tab[data-tab="${step.tab}"]`) : null;
    const r = visibleTarget(step.target);
    const pad = 6, W = window.innerWidth, H = window.innerHeight;
    const hole = (b) => `M${b.left - pad} ${b.top - pad} h${b.width + pad * 2} v${b.height + pad * 2} h${-(b.width + pad * 2)} Z`;
    spot.style.clipPath = `path(evenodd, 'M0 0 H${W} V${H} H0 Z ${tabRect ? hole(tabRect) : ''} ${r && !(tabRect && r.left === tabRect.left && r.top === tabRect.top) ? hole(r) : ''}')`;
    if (tabRect) {
      ring.style.display = '';
      ring.style.left = `${tabRect.left - pad}px`; ring.style.top = `${tabRect.top - pad}px`;
      ring.style.width = `${tabRect.width + pad * 2}px`; ring.style.height = `${tabRect.height + pad * 2}px`;
    } else ring.style.display = 'none';
    const anchor = r || tabRect;
    if (running.marked !== running.i) { running.marked = running.i; pulseAt(r || tabRect, markOf(step), r ? resolveSel(step.target) : (step.tab ? `.tab[data-tab="${step.tab}"]` : null), step); }
    else if (!markOf(step).includes('zoom')) pulseAt(r || tabRect, markOf(step));
    if (!anchor || step.place === 'center') { centerCard(c); return; }
    // Where the card sits: the step's `place`, or below the target (above when there is no room).
    const h = c.offsetHeight, w = c.offsetWidth, gap = pad + 12;
    const clampX = x => Math.min(Math.max(16, x), W - w - 16);
    const clampY = y => Math.min(Math.max(16, y), H - h - 16);
    const midX = anchor.left + anchor.width / 2 - w / 2, midY = anchor.top + anchor.height / 2 - h / 2;
    let top, left;
    if (step.place === 'above') { top = anchor.top - gap - h; left = midX; }
    else if (step.place === 'left') { top = midY; left = anchor.left - gap - w; }
    else if (step.place === 'right') { top = midY; left = anchor.right + gap; }
    else if (step.place === 'below') { top = anchor.bottom + gap; left = midX; }
    else { top = anchor.bottom + gap + h < H - 16 ? anchor.bottom + gap : anchor.top - gap - h; left = midX; }
    c.style.top = `${clampY(top)}px`; c.style.left = `${clampX(left)}px`;
  }

  // A pulsing ring on a target, for a step or hint with `pulse`. Gone when the step or hint closes.
  let pulseEl = null;
  // `mark` is none (the default), ring (steady) or pulse; `pulse: true` is the same as mark pulse.
  // `mark` is one name or a list of them, e.g. ["highlight", "pulse"].
  const markOf = (o) => { const m = o.mark || (o.pulse ? 'pulse' : 'none'); return Array.isArray(m) ? m : [m]; };
  // zoom: the target itself grows, holds, and settles back into place, once.
  // Where a zoom grows from. auto: the anchor that keeps the enlarged item on screen.
  const ORIGINS = { center: 'center center', top: 'center top', bottom: 'center bottom', left: 'left center', right: 'right center',
    'top-left': 'left top', 'top-right': 'right top', 'bottom-left': 'left bottom', 'bottom-right': 'right bottom' };
  function zoomOrigin(el, from, scale) {
    if (from && from !== 'auto') return ORIGINS[from] || 'center center';
    const r = el.getBoundingClientRect(), gw = r.width * (scale - 1) / 2, gh = r.height * (scale - 1) / 2;
    const x = r.right + gw > window.innerWidth - 8 ? 'right' : r.left - gw < 8 ? 'left' : 'center';
    const y = r.bottom + gh > window.innerHeight - 8 ? 'bottom' : r.top - gh < 8 ? 'top' : 'center';
    return `${x} ${y}`;
  }
  function zoomEl(el, hold = 0.6, from = 'auto', scale = 1.6, then = null) {
    if (!el || !el.animate) { if (then) then(); return; }
    const prev = { position: el.style.position, zIndex: el.style.zIndex };
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.style.zIndex = '9004';
    const prevOrigin = el.style.transformOrigin;
    el.style.transformOrigin = zoomOrigin(el, from, scale);
    // 0.4 s to grow, `zoomHold` seconds held, 0.4 s back.
    const total = 0.8 + hold, up = 0.4 / total, down = 1 - 0.4 / total;
    const a = el.animate([
      { transform: 'scale(1)' }, { transform: `scale(${scale})`, offset: up },
      { transform: `scale(${scale})`, offset: down }, { transform: 'scale(1)' },
    ], { duration: total * 1000, easing: 'ease-in-out' });
    a.onfinish = a.oncancel = () => { el.style.position = prev.position; el.style.zIndex = prev.zIndex; el.style.transformOrigin = prevOrigin; if (then) then(); };
  }
  function pulseAt(rect, mark = ['pulse'], sel = null, opts = {}) {
    clearPulse();
    const marks = (Array.isArray(mark) ? mark : [mark]).filter(m => m && m !== 'none');
    const draw = () => {
      // underline: a line under the item; a bright segment sweeps along it (`underlineSpeed` s, 0 = still).
      if (rect && marks.includes('underline')) {
        const th = Math.min(8, Math.max(1, opts.underlineThickness || 4));
        underlineEl = document.createElement('canvas');
        underlineEl.className = 'guide-underline';
        Object.assign(underlineEl.style, { left: `${rect.left}px`, top: `${rect.bottom + 4}px`, width: `${rect.width}px`, height: `${th}px` });
        document.body.appendChild(underlineEl);
        drawScanner(underlineEl, opts);
      }
      // spotlight: everything darkens except the target (`spotlightDim`, 10 to 90 %, 60 if unset). A tour
      // dims around its target already, so a step does not add a second one.
      if (rect && marks.includes('spotlight') && !running) {
        const pad = 6, W = window.innerWidth, H = window.innerHeight;
        const dim = Math.min(90, Math.max(10, opts.spotlightDim == null ? 60 : opts.spotlightDim)) / 100;
        spotlightEl = document.createElement('div');
        spotlightEl.className = 'guide-spotlight';
        spotlightEl.style.background = `rgba(0,0,0,${dim})`;
        spotlightEl.style.clipPath = `path(evenodd, 'M0 0 H${W} V${H} H0 Z M${rect.left - pad} ${rect.top - pad} h${rect.width + pad * 2} v${rect.height + pad * 2} h${-(rect.width + pad * 2)} Z')`;
        document.body.appendChild(spotlightEl);
      }
      const kinds = marks.filter(m => m !== 'zoom' && m !== 'underline' && m !== 'spotlight');
      if (!rect || !kinds.length) return;
      pulseEl = document.createElement('div');
      // ring, pulse and highlight on one overlay: a wash, an outline, and the outline's beat.
      const ring = kinds.includes('ring'), beat = kinds.includes('pulse'), wash = kinds.includes('highlight');
      pulseEl.className = ['guide-pulse', ring && !beat ? 'steady' : '', wash && (ring || beat) ? 'washed' : '',
        wash && !ring && !beat ? 'highlight' : ''].filter(Boolean).join(' ');
      const pad = 6;
      Object.assign(pulseEl.style, { left: `${rect.left - pad}px`, top: `${rect.top - pad}px`,
        width: `${rect.width + pad * 2}px`, height: `${rect.height + pad * 2}px` });
      document.body.appendChild(pulseEl);
    };
    if (marks.includes('zoom')) {
      let el = null;
      try { el = sel && document.querySelector(sel); } catch {}
      zoomEl(el, opts.zoomHold, opts.zoomFrom, opts.zoomScale, draw);
    } else draw();
  }
  let underlineEl = null;
  let spotlightEl = null;
  function clearPulse() { if (pulseEl) { pulseEl.remove(); pulseEl = null; } if (underlineEl) { underlineEl.remove(); underlineEl = null; } if (spotlightEl) { spotlightEl.remove(); spotlightEl = null; } }

  // The underline: a KITT scanner in JMT Blue, drawn on a canvas. Always lit at the base glow, a
  // diffused band sweeping on an eased curve with a fading trail. speed 0: a still, evenly lit line.
  function drawScanner(cv, o) {
    const B = [2, 81, 146];
    const P = { spd: o.underlineSpeed == null ? 2 : o.underlineSpeed, base: (o.underlineBase == null ? 30 : o.underlineBase) / 100,
      wid: (o.underlineWidth == null ? 50 : o.underlineWidth) / 100, trl: (o.underlineTrail == null ? 50 : o.underlineTrail) / 100 };
    const x = cv.getContext('2d');
    const d = window.devicePixelRatio || 1;
    const W = Math.max(2, Math.round(cv.clientWidth * d)), H = Math.max(2, Math.round(cv.clientHeight * d));
    cv.width = W; cv.height = H;
    const trail = new Float32Array(W);
    const col = (i) => {
      const t = Math.min(i, 1.6); let r = B[0] * t, g = B[1] * t, b = B[2] * t;
      if (t > 1) { const w = (t - 1) / 0.6; r += (120 - r) * w * 0.5; g += (190 - g) * w * 0.5; b += (255 - b) * w * 0.5; }
      return [r, g, b];
    };
    const t0 = performance.now();
    const frame = (now) => {
      if (!cv.isConnected) return;
      let pos = 0.5;
      if (P.spd > 0) { const s = (now - t0) / 1000 / P.spd, ph = s % 2, lin = ph < 1 ? ph : 2 - ph; pos = 0.5 - 0.5 * Math.cos(lin * Math.PI); }
      const sig = P.wid / 2.6, decay = Math.pow(P.trl, 1 / 2.2) * 0.97;
      const img = x.createImageData(W, H), px = img.data, row = new Float32Array(W);
      for (let i = 0; i < W; i++) {
        const spot = P.spd > 0 ? Math.exp(-0.5 * Math.pow((i / (W - 1) - pos) / sig, 2)) : 0.55;
        trail[i] = Math.max(spot, trail[i] * decay);
        row[i] = P.base + trail[i] * (1.5 - P.base);
      }
      for (let y = 0; y < H; y++) {
        const v = y / (H - 1) - 0.5, vf = Math.exp(-v * v * 7);
        for (let i = 0; i < W; i++) {
          // Light, not paint: the dim parts are see-through, so there is no box around the line.
          const k = (y * W + i) * 4, I = row[i] * vf, c = col(I), al = Math.min(1, I);
          const s = al > 0.001 ? 1 / al : 0;
          px[k] = Math.min(255, c[0] * s); px[k + 1] = Math.min(255, c[1] * s); px[k + 2] = Math.min(255, c[2] * s); px[k + 3] = Math.round(al * 255);
        }
      }
      x.putImageData(img, 0, 0);
      if (P.spd > 0) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  // ── Hints ──
  let hintTimer = null;
  function hideHint() { clearTimeout(hintTimer); hintTimer = null; if (hintEl) { hintEl.remove(); hintEl = null; } hintShown = null; if (!running) clearPulse(); }

  // A tip that comes due while another is open waits its turn. When a tip is dismissed (Got it, or it
  // closes by itself), `dismissed:<id>` fires, so the guide can chain tips; then the next waiting one shows.
  function finishHint() {
    const id = hintShown && hintShown.id;
    hideHint();
    if (id) event(`dismissed:${id}`);
    setTimeout(() => { if (!hintEl && hintQueue.length) showHint(hintQueue.shift()); }, 50);
  }

  // A hint's `event` is one of:
  //   a named app event      config-opened, config-saved, compile-done, compile-failed, flash-done,
  //                          flash-failed, font-imported, font-renamed, style-added, version-installed
  //   tab:<name>             the tab is opened (config, styles, soundfonts, versions)
  //   dialog:<id>            a dialog (.modal-overlay with that id) opens
  //   click:<selector>       an element matching the selector is clicked
  //   focus:<selector>       one gets focus
  //   change:<selector>      one changes (a dropdown, a field, a checkbox)
  //   hover:<selector>       the pointer rests on one without clicking (`dwell` seconds, 1.5 if unset)
  //   config:<pattern>       the open config's text matches (checked when a config opens or saves)
  //   dismissed:<hint id>    that tip was dismissed, or closed by itself
  //   chose:<hint id>:<choice id>  one of that tip's choices was picked
  //   source-opened          a source's detail opens (Sound Fonts); font-opened: a font's detail opens
  //   board-connected        a Proffieboard shows up on a port
  //   config-changed         the open config gets its first unsaved change
  // Each hint shows once. `count` waits for the Nth time, `after` for another hint to have shown,
  // `delay` for that many seconds, and `paths` limits it to the tour paths named.
  // Tip levels. The user's level comes from the welcome (each path's `level`; Skip gives skipLevel)
  // and Settings. A tip's `level` is the most experienced level that still gets it: beginner tips
  // reach Beginner only, intermediate tips Beginner and Intermediate, expert tips everyone.
  const RANK = { beginner: 0, intermediate: 1, expert: 2 };
  const levelOf = (st) => (st.hintsOff ? 'off' : st.level || 'intermediate');
  function eligible(st) {
    const lv = levelOf(st);
    if (!guide || running || !st.seen || lv === 'off') return [];
    const seen = new Set(st.hintsSeen || []);
    return guide.hints.filter(h => !seen.has(h.id) && whenHolds(h) && afterOk(h, st) && (!h.paths || h.paths.includes(st.path)) && (!h.after || seen.has(h.after))
      && (RANK[h.level || 'beginner'] ?? 0) >= RANK[lv]);
  }

  function fire(hint) {
    const st = loadState();
    const counts = { ...(st.hintCounts || {}) };
    counts[hint.id] = (counts[hint.id] || 0) + 1;
    if (counts[hint.id] < (hint.count || 1)) { saveState({ hintCounts: counts }); return; }
    saveState({ hintCounts: counts, hintsSeen: [...new Set([...(st.hintsSeen || []), hint.id])] });
    setTimeout(() => showHint(hint), (hint.delay || 0) * 1000);
  }

  // Which events have happened, for `afterEvents`: kept on this computer by name only (ever), and in
  // memory for this run of Studio (session).
  const sessionEvents = new Set();
  function record(name) {
    sessionEvents.add(name);
    const st = loadState();
    const seen = st.events || {};
    if (!seen[name]) saveState({ events: { ...seen, [name]: 1 } });
  }
  function afterOk(h, st) {
    const list = Array.isArray(h.afterEvents) ? h.afterEvents : (h.afterEvents ? [h.afterEvents] : []);
    if (!list.length) return true;
    const ever = st.events || {};
    return list.every(n => (h.afterScope === 'session' ? sessionEvents.has(n) : !!ever[n] || sessionEvents.has(n)));
  }

  function event(name) {
    const st = loadState();
    const hint = eligible(st).find(h => h.event === name);
    if (hint) fire(hint);
    record(name);
    if (name === 'config-opened' || name === 'config-saved') checkConfig();
  }

  function checkConfig() {
    const text = typeof window.getEditorContent === 'function' ? window.getEditorContent() : '';
    if (!text) return;
    for (const h of eligible(loadState())) {
      if (!h.event.startsWith('config:')) continue;
      let re = null;
      try { re = new RegExp(h.event.slice(7), 'm'); } catch { continue; }
      if (re.test(text)) { fire(h); return; }
    }
  }

  function domEvent(kind, target) {
    if (!(target instanceof Element)) return;
    // A click, focus, change or hover named in some tip's afterEvents is recorded when it happens.
    if (guide && Array.isArray(guide.hints)) {
      for (const h of guide.hints) for (const n of (Array.isArray(h.afterEvents) ? h.afterEvents : h.afterEvents ? [h.afterEvents] : [])) {
        if (typeof n !== 'string' || !n.startsWith(`${kind}:`)) continue;
        try { if (target.closest(n.slice(kind.length + 1))) record(n); } catch {}
      }
    }
    for (const h of eligible(loadState())) {
      if (!h.event.startsWith(`${kind}:`)) continue;
      let hit = null;
      try { hit = target.closest(h.event.slice(kind.length + 1)); } catch { continue; }
      if (hit) { fire(h); return; }
    }
  }

  function prefixed(prefix, value) {
    const h = eligible(loadState()).find(x => x.event === `${prefix}:${value}`);
    if (h) fire(h);
    record(`${prefix}:${value}`);
  }

  // Tabs and dialogs are watched through their classes, so every one is covered without a hook.
  function watchScreen() {
    for (const kind of ['click', 'focusin', 'change']) {
      document.addEventListener(kind, (e) => {
        if (e.target instanceof Element && e.target.closest('.guide-card, .guide-hint')) return;
        domEvent(kind === 'focusin' ? 'focus' : kind, e.target);
      }, true);
    }
    // hover: the pointer rests on a match for its dwell time; leaving it or clicking cancels.
    let hoverTimer = null, hoverEl = null;
    const cancelHover = () => { clearTimeout(hoverTimer); hoverTimer = null; hoverEl = null; };
    document.addEventListener('mouseover', (e) => {
      if (!(e.target instanceof Element) || e.target.closest('.guide-card, .guide-hint')) return;
      for (const h of eligible(loadState())) {
        if (!h.event.startsWith('hover:')) continue;
        let hit = null;
        try { hit = e.target.closest(h.event.slice(6)); } catch { continue; }
        if (!hit || hit === hoverEl) continue;
        cancelHover();
        hoverEl = hit;
        hoverTimer = setTimeout(() => { const el = hoverEl; cancelHover(); if (el && el.isConnected) fire(h); }, (h.dwell || 1.5) * 1000);
        return;
      }
    }, true);
    document.addEventListener('mouseout', (e) => { if (hoverEl && !(e.relatedTarget instanceof Node && hoverEl.contains(e.relatedTarget))) cancelHover(); }, true);
    document.addEventListener('mousedown', cancelHover, true);
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        const el = r.target;
        if (!(el instanceof Element) || !el.classList.contains('active')) continue;
        if (r.oldValue && /\bactive\b/.test(r.oldValue)) continue;
        if (el.classList.contains('tab') && el.dataset.tab) prefixed('tab', el.dataset.tab);
        else if (el.classList.contains('modal-overlay') && el.id) {
          prefixed('dialog', el.id);
          // Friendly names for dialogs a guide is likely to want. [B-805]
          const named = { 'modal-sf-source-detail': 'source-opened', 'modal-sf-entry-detail': 'font-opened' }[el.id];
          if (named) event(named);
        }
      }
    });
    mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  }

  let lastStyles = null;
  function watchStyles(n) {
    if (lastStyles != null && n > lastStyles) event('style-added');
    lastStyles = n;
  }

  // markOnly: no card, only the mark, for `markSeconds` (or until the target is clicked, with untilClick).
  let markTimer = null, markClick = null;
  function endMark() {
    clearTimeout(markTimer); markTimer = null;
    if (markClick) { document.removeEventListener('click', markClick, true); markClick = null; }
    clearPulse();
  }
  function showMarkOnly(hint) {
    const r = visibleTarget(hint.target);
    if (!r) return;
    endMark();
    pulseAt(r, markOf(hint), resolveSel(hint.target), hint);
    if (hint.markSeconds) markTimer = setTimeout(endMark, hint.markSeconds * 1000);
    if (hint.untilClick) {
      markClick = (e) => { try { if (e.target instanceof Element && e.target.closest(resolveSel(hint.target) || '#__none')) endMark(); } catch {} };
      document.addEventListener('click', markClick, true);
    }
  }

  function showHint(hint) {
    if (running) return;
    if (hint.markOnly) { showMarkOnly(hint); return; }
    if (hintEl) { hintQueue.push(hint); return; }
    injectStyle();
    hideHint();
    const el = document.createElement('div');
    el.className = 'guide-hint';
    // `button`: the Got it button's words, or false for no button; only a timed tip can have none.
    const choices = Array.isArray(hint.choices) && hint.choices.length ? hint.choices : null;
    const buttons = choices
      ? choices.map((c, i) => `<button class="${i === 0 ? 'modal-btn-primary' : 'modal-btn-cancel'}" data-choice="${i}">${esc(c.label)}</button>`).join('')
      : hint.button === false && hint.seconds ? '' : `<button class="modal-btn-primary" data-ok>${esc(hint.button || L('gotIt'))}</button>`;
    const fromMark = hint._mark && hint._mark.dismissible !== false;
    el.innerHTML = `<div>${esc(hint.text)}</div><div class="guide-row">${fromMark ? `<label class="guide-keep"><input type="checkbox" data-keep checked> ${esc(hint._mark.keepLabel || L('keepTip'))}</label>` : `<button class="guide-skip" data-off>${esc(L('dontShowTips'))}</button>`}
      <span style="margin-left:auto"></span>${buttons}</div>`;
    document.body.appendChild(el);
    hintEl = el;
    hintShown = hint;
    const r = visibleTarget(hint.target);
    pulseAt(r, markOf(hint), resolveSel(hint.target), hint);
    const W = window.innerWidth, H = window.innerHeight, w = el.offsetWidth, h = el.offsetHeight;
    const cx = x => Math.min(Math.max(16, x), W - w - 16), cy = y => Math.min(Math.max(16, y), H - h - 16);
    if (r && hint.place !== 'center') {
      const pos = {
        right: [r.right + 12, r.top], left: [r.left - 12 - w, r.top],
        above: [r.left, r.top - 12 - h], below: [r.left, r.bottom + 12],
      }[hint.place || 'right'];
      el.style.left = `${cx(pos[0])}px`; el.style.top = `${cy(pos[1])}px`;
    } else if (hint.place === 'center') {
      el.style.left = `${cx((W - w) / 2)}px`; el.style.top = `${cy((H - h) / 2)}px`;
    } else {
      el.style.right = '20px'; el.style.bottom = '60px';
    }
    el.querySelector('[data-ok]')?.addEventListener('click', finishHint);
    const keepBox = el.querySelector('[data-keep]');
    if (keepBox) el.querySelectorAll('[data-ok], [data-choice]').forEach(b => b.addEventListener('click', () => { if (!keepBox.checked) hideMark(hint._mark.id); }, true));
    el.querySelectorAll('[data-choice]').forEach(b => b.addEventListener('click', () => {
      const c = choices[Number(b.dataset.choice)];
      hideHint();
      event(`chose:${hint.id}:${c.id}`);
      if (c.link) window.electronAPI?.openExternal?.(c.link);
      if (c.tour && guide && guide.tours && guide.tours[c.tour]) { hintQueue.length = 0; startTour(c.tour); return; }
      setTimeout(() => { if (!hintEl && hintQueue.length) showHint(hintQueue.shift()); }, 50);
    }));
    el.querySelector('[data-off]').addEventListener('click', () => { saveState({ hintsOff: true }); hintQueue.length = 0; hideHint(); });
    // `seconds`: the tip closes by itself, as a toast does; the pointer over it holds it open.
    if (hint.seconds) {
      let left = hint.seconds * 1000, started = Date.now();
      const run = () => { started = Date.now(); hintTimer = setTimeout(() => { if (hintEl === el) { if (keepBox && !keepBox.checked) hideMark(hint._mark.id); finishHint(); } }, left); };
      el.addEventListener('mouseenter', () => { clearTimeout(hintTimer); left -= Date.now() - started; });
      el.addEventListener('mouseleave', () => { if (hintEl === el) run(); });
      run();
    }
  }

  async function init() {
    try { guide = await window.electronAPI?.getGuide?.(); } catch { guide = null; }
    window.electronAPI?.onGuideUpdated?.((d) => { if (d) guide = d; });
  }

  // First run only: the choice of path, once the app has settled.
  let startTries = 0;
  let freshChecked = false;
  async function maybeStart() {
    if (!guide) { if (startTries++ < 10) setTimeout(maybeStart, 1000); return; }
    if (loadState().seen) return;
    if (document.querySelector('.modal-overlay.active')) { setTimeout(maybeStart, 3000); return; }
    // The welcome waits for the data rail's guide check, so a guide published after this build is the
    // one it opens on. [B-805]
    if (!freshChecked) {
      freshChecked = true;
      try { const g = await window.electronAPI?.checkGuideNow?.(); if (g) guide = g; } catch {}
      if (loadState().seen) return;
      if (document.querySelector('.modal-overlay.active')) { setTimeout(maybeStart, 3000); return; }
    }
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
    init, maybeStart, event, watchLibrary, watchStyles,
    setLevel: (lv) => { saveState({ level: lv === 'off' ? loadState().level : lv, hintsOff: lv === 'off' }); if (lv === 'off') { hideHint(); endMark(); } },
    level: () => levelOf(loadState()),
    replay: () => showChooser(true),
    // Settings: every tip shows again the next time it comes due, and hidden ? marks come back.
    resetTips: () => { saveState({ hintsSeen: [], hintCounts: {}, hiddenMarks: [] }); placeMarks(); },
    _state: loadState,
  };
  init();
  watchScreen();
})();
