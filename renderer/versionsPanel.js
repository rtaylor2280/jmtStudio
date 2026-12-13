// @ts-nocheck
/**
 * versionsPanel.js
 * Renderer-side logic for the OS Version Manager tab.
 * Loaded by index.html when the Versions tab is first activated.
 */

let _vpVersions       = [];
let _vpLoadedOnce     = false;   // [B-742] a version count that grows after the first load is an install
let _vpSelected       = null;
let _vpFileViewer     = null; // Monaco editor instance for file viewer
let _vpNotesOriginal  = '';   // tracks saved state for dirty detection
let _vpNotesDirty     = false;

async function _vpDoSaveNotes() {
  const notesEl  = document.getElementById('vp-notes');
  const saveBtn  = document.getElementById('vp-btn-save-notes');
  const statusEl = document.getElementById('vp-notes-status');
  if (!_vpSelected || !notesEl) return;
  // _btnBusy/_btnIdle live in index.html's script, which has already run by the
  // time this file is injected. Label without the ellipsis; the class animates it.
  if (saveBtn) saveBtn.disabled = true;
  _btnBusy(saveBtn, 'Saving');
  const result = await window.electronAPI.writeVersionNotes(_vpSelected.name, notesEl.value);
  if (result.ok) {
    _vpNotesOriginal = notesEl.value;
    _vpNotesDirty    = false;
    _vpSelected.notes       = notesEl.value;
    _vpSelected.notesPreview = notesEl.value.split('\n').find(l => l.trim()) || null;
    if (statusEl) { statusEl.textContent = 'Saved'; setTimeout(() => { if (statusEl) statusEl.textContent = ''; }, 2000); }
    _vpRenderCards();
  } else {
    if (statusEl) statusEl.textContent = `Error: ${result.error}`;
  }
  _btnIdle(saveBtn, 'Save Notes');
  if (saveBtn) saveBtn.disabled = notesEl.value === _vpNotesOriginal;
}

// ── Helpers ────────────────────────────────────────────

function _vpFmtBytes(b) {
  if (!b || b === 0) return '0 B';
  if (b < SIZE.M) return `${(b / SIZE.K).toFixed(1)} KB`;
  return `${(b / SIZE.M).toFixed(1)} MB`;
}

function _vpEsc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function _vpFmtDate(iso) {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch { return '—'; }
}

function _vpLang(filename) {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  const map = {
    h: 'cpp', cpp: 'cpp', c: 'cpp', ino: 'cpp', cc: 'cpp',
    md: 'markdown', markdown: 'markdown',
    json: 'json',
    py: 'python',
    yml: 'yaml', yaml: 'yaml',
    txt: 'plaintext', log: 'plaintext', csv: 'plaintext',
    sh: 'shell', bat: 'bat',
    js: 'javascript', ts: 'typescript',
    xml: 'xml', html: 'html', css: 'css',
  };
  return map[ext] || 'plaintext';
}

function _vpFileIcon(name) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  const isHidden = name.startsWith('.');
  if (isHidden) return '·';
  const map = { h: 'h', cpp: 'c', ino: 'c', c: 'c', cc: 'c', md: 'm', json: 'j', txt: 't', yml: 'y', yaml: 'y', py: 'p', sh: 's', bat: 's', gitignore: 'g', gitattributes: 'g', mk: 'k', makefile: 'k' };
  return map[ext] || '·';
}

// ── Semver helpers ─────────────────────────────────────

function _semverCompare(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = pa[i] || 0, nb = pb[i] || 0;
    if (na > nb) return  1;
    if (na < nb) return -1;
  }
  return 0;
}

// ── Init ───────────────────────────────────────────────

async function initVersionsPanel(initialName) {
  await vpRefresh(initialName);
}

async function vpRefresh(preferName) {
  const versions = await window.electronAPI.listVersionsDetails();
  // The starred default is read here as well as by the config dropdown, because
  // this panel can be opened before anything has repopulated that dropdown.
  await window.loadDefaultOSVersion?.();
  if (_vpLoadedOnce && versions.length > _vpVersions.length) window.jmtGuide?.event('version-installed');   // [B-742]
  _vpLoadedOnce = true;
  _vpVersions = versions;
  _vpRenderCards();
  const preferred = preferName ? versions.find(v => v.name === preferName) : null;
  const still     = _vpSelected ? versions.find(v => v.name === _vpSelected.name) : null;
  _vpSelectVersion(preferred || still || versions[0] || null);
}

// ── Default version ────────────────────────────────────
// The star state is owned by index.html, not by this panel — the config
// dropdown needs the answer at boot and this file is only loaded when the
// Versions tab is first opened. Both helpers degrade to null/no-op if that
// script has not defined them yet.

function _vpDefaultName() {
  return window.getEffectiveDefaultOSVersion?.(_vpVersions.map(v => v.name)) ?? null;
}

async function _vpSetDefault(name) {
  if (!name) return;
  // Deliberately NOT guarded against the currently-shown star. Until something
  // is stored the shown default is the versions[0] fallback, which drifts the
  // moment a higher-sorting name is imported; clicking it is how the user pins
  // it. setDefaultOSVersion guards against a redundant write itself.
  await window.setDefaultOSVersion?.(name);
  _vpRenderCards();
  // Patch the detail badge in place rather than re-rendering the pane —
  // _vpRenderDetail resets _vpNotesOriginal from the stored record, which would
  // silently drop whatever the user has typed into the notes box.
  _vpUpdateDetailDefaultBadge();
}

function _vpUpdateDetailDefaultBadge() {
  const slot = document.getElementById('vp-detail-default-badge');
  if (!slot) return;
  const show = _vpVersions.length > 1 && _vpSelected && _vpSelected.name === _vpDefaultName();
  slot.innerHTML = show
    ? '<span class="vp-badge lg" title="Pre-selected for new configs">&#9733; Default</span>'
    : '';
}

// The sidebar is only a selector — its header holds a title and nothing else,
// and every field on a card is repeated in the detail pane. With fewer than two
// versions there is no selection to make, so it goes away entirely rather than
// collapsing: a collapsed chooser still advertises a decision that does not
// exist. Download / Import live in the view's top-right chrome, not in here, so
// nothing becomes unreachable.
function _vpApplyLayout() {
  document.querySelector('.vp-sidebar')?.classList.toggle('is-hidden', _vpVersions.length < 2);
}

// ── Cards ──────────────────────────────────────────────

function _vpRenderCards() {
  _vpApplyLayout();
  const list = document.getElementById('vp-list');
  if (!list) return;
  list.innerHTML = '';

  if (_vpVersions.length === 0) {
    list.innerHTML = '<div class="vp-empty-list">No versions installed.</div>';
    return;
  }

  // With a single version installed there is no choice to express, so the star
  // is hidden entirely — same gate the common folder cards use.
  const showStars   = _vpVersions.length > 1;
  const defaultName = _vpDefaultName();

  _vpVersions.forEach(v => {
    const card = document.createElement('div');
    card.className = 'vp-card' + (v.name === _vpSelected?.name ? ' active' : '');
    card.dataset.name = v.name;
    const isDefault = v.name === defaultName;
    const starBtn = showStars
      ? `<button class="vp-card-star${isDefault ? ' is-starred' : ''}" data-star-name="${_vpEsc(v.name)}" title="${isDefault ? 'Default OS version for new configs' : 'Set as default'}">${isDefault ? '&#9733;' : '&#9734;'}</button>`
      : '';
    card.innerHTML = `
      <div class="vp-card-top">
        <span class="vp-card-name">${_vpEsc(v.name)}</span>
        ${starBtn}
      </div>
      <div class="vp-card-meta">
        <span class="vp-card-size">${_vpFmtBytes(v.size)}</span>
        ${v.modified ? `<span class="vp-card-date">${_vpFmtDate(v.modified)}</span>` : ''}
      </div>
      ${v.proffieVersion ? `<div class="vp-card-proffie-ver">ProffieOS ${_vpEsc(v.proffieVersion)}</div>` : ''}
      ${v.notesPreview ? `<div class="vp-card-notes-preview">${_vpEsc(v.notesPreview)}</div>` : ''}
    `;
    card.addEventListener('click', async (e) => {
      // The star sits inside the card, so its click would otherwise also
      // select the card and run the unsaved-notes prompt on the way.
      const starEl = e.target.closest?.('.vp-card-star');
      if (starEl) {
        e.stopPropagation();
        await _vpSetDefault(starEl.dataset.starName);
        return;
      }
      if (_vpNotesDirty) {
        const choice = await (window.promptUnsaved?.('Unsaved notes. Save before switching versions?') ?? Promise.resolve('discard'));
        if (choice === 'cancel') return;
        if (choice === 'save') await _vpDoSaveNotes();
      }
      _vpSelectVersion(v);
    });
    list.appendChild(card);
  });
}

// ── Detail pane ────────────────────────────────────────

function _vpSelectVersion(v) {
  _vpSelected = v;
  document.querySelectorAll('.vp-card').forEach(c => {
    c.classList.toggle('active', c.dataset.name === v?.name);
  });
  _vpRenderDetail(v);
}

function _vpRenderDetail(v) {
  const pane = document.getElementById('vp-detail');
  if (!pane) return;

  if (!v) {
    // Two different nothings. With versions installed this is a transient
    // no-selection state and the sidebar is on screen to fix it. With none
    // installed it is the first thing a new user sees, and the sidebar that
    // used to carry "No versions installed." is hidden — so the route to a
    // version has to be named here or the pane dead-ends.
    pane.innerHTML = _vpVersions.length === 0
      // Same card as the empty Sound Fonts and Style Library tabs. [B-804]
      ? `<div class="sf-empty-wrap" style="min-height:calc(100vh - 220px)"><div class="sf-empty-card">
           <svg class="sf-empty-icon" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
           <h2 class="sf-empty-title">Download your first ProffieOS version</h2>
           <p class="sf-empty-desc">JMT Studio builds your config against a copy of the ProffieOS source on this computer. Download an official release to get started.</p>
           <button class="sf-empty-action" data-vp-empty-go="btn-vp-download">Download Version</button>
           <div class="sf-import-alt-links"><p>Already have a ProffieOS folder? <a href="#" data-vp-empty-go="btn-vp-import">Import it</a></p></div>
         </div></div>`
      : '<div class="vp-no-selection">Select a version to view details.</div>';
    pane.querySelectorAll('[data-vp-empty-go]').forEach(el => el.addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById(el.dataset.vpEmptyGo)?.click();
    }));
    return;
  }

  const notesVal = _vpEsc(v.notes || '');
  _vpNotesOriginal = v.notes || '';

  pane.innerHTML = `
    <div class="vp-detail-header">
      <div class="vp-detail-title-row">
        <h2 class="vp-detail-name">${_vpEsc(v.name)}</h2>
        <span id="vp-detail-default-badge"></span>
      </div>
      <div class="vp-detail-stats">
        <span>${_vpFmtBytes(v.size)}</span>
        ${v.modified ? `<span>·</span><span>Modified ${_vpFmtDate(v.modified)}</span>` : ''}
        <span>·</span><span style="color:${v.proffieVersion ? 'var(--c-text-sub)' : 'var(--c-text-dim)'}">ProffieOS ${v.proffieVersion || 'version unknown'}</span>
      </div>
    </div>

    <div class="vp-detail-actions">
      <button class="vp-action-btn" id="vp-btn-duplicate" title="Create a copy of this version">⧉ Duplicate</button>
      <button class="vp-action-btn" id="vp-btn-export" title="Copy version folder to a location you choose">↗ Export</button>
      <button class="vp-action-btn" id="vp-btn-rename" title="Rename this version">✎ Rename</button>
      <button class="vp-action-btn danger" id="vp-btn-delete" title="Permanently delete this version">✕ Delete</button>
      <!-- Duplicate / Export / Rename / Delete all act on the version AS A RECORD:
           copy it, move it, name it, remove it. Import Prop reaches INSIDE it and
           adds a file, which is a different kind of act, and mid-row it read as a
           peer of Rename. The divider is the ui-divider element the Config Manager
           toolbar uses between its own groups. [B-446]
           (It said toolbar-divider until 2026-09-30: that was a second class doing
           the same job, and [B-448] migrated every site onto ui-divider and deleted
           it. test/divider-convention.test.js now fails if either comes back.)
           It does NOT belong in the right-hand cluster despite being the other
           handler that writes into a version tree: that group is scoped to JMT
           add-ons, with its own version label and Learn more, and Import Prop is not
           a JMT feature. Same category by mechanism, different thing to a reader.
           NOTE: no backticks in this comment, on purpose. It lives inside a template
           literal, so a backtick here CLOSES the string and the text after it parses
           as code. An earlier version wrote a class name in backticks and shipped
           ".toolbar - divider" as a subtraction, which is valid syntax, passes
           node --check, and throws ReferenceError at render. -->
      <div class="ui-divider"></div>
      <button class="vp-action-btn" id="vp-btn-import-prop" title="Add your own prop .h file to this version's props folder">＋ Import Prop</button>
      <div style="margin-left:auto;display:flex;flex-direction:column;align-items:flex-end;gap:4px;">
        <div style="display:flex;align-items:center;gap:10px;">
          ${v.jmtVersion ? `<span id="vp-jmt-version-label" style="font-size:0.75rem;color:var(--c-text-dim);">Includes JMT Add-ons v${_vpEsc(v.jmtVersion)}</span>` : '<span id="vp-jmt-version-label" style="display:none;font-size:0.75rem;color:var(--c-text-dim);"></span>'}
          <button class="vp-action-btn vp-jmt-btn" id="vp-btn-jmt" title="${v.jmtVersion ? 'Check for updates to JMT add-on files' : 'Add JMT add-on files to this version'}">
            ${v.jmtVersion ? '⚙ Check for Updates' : '⚙ Add JMT Features'}
          </button>
        </div>
        <a href="#" id="vp-jmt-learn-more" title="https://jmtfoundry.com/jmt-addons" style="font-size:0.74rem;color:#4a9edd;text-decoration:underline;">Learn more</a>
        ${window._jmtDevMode ? `
        <div id="vp-jmt-branch-toggle" style="display:flex;align-items:center;gap:6px;font-size:0.7rem;margin-top:2px;" title="Dev-only: switch JMT add-ons source between main and dev branches">
          <span style="color:var(--c-text-faint);">Source:</span>
          <button id="vp-jmt-branch-main" style="border:1px solid var(--c-border);background:transparent;color:var(--c-text-muted);padding:1px 8px;border-radius:9px;cursor:pointer;font-size:0.7rem;line-height:1;">main</button>
          <button id="vp-jmt-branch-dev"  style="border:1px solid var(--c-border);background:transparent;color:var(--c-text-muted);padding:1px 8px;border-radius:9px;cursor:pointer;font-size:0.7rem;line-height:1;">DEV</button>
        </div>` : ''}
      </div>
    </div>

    <div id="vp-jmt-panel" style="display:none;margin-bottom:18px;padding:12px;background:var(--c-bg-inset);border:1px solid var(--c-border);border-radius:5px;font-size:0.82rem;"></div>

    <div class="vp-section" id="vp-core-section">
      <div class="vp-section-label">Proffieboard Plugin</div>
      <div id="vp-core-body" style="font-size:0.82rem;color:var(--c-text-dim);">Loading…</div>
    </div>

    <div class="vp-section">
      <div class="vp-section-label">Notes</div>
      <textarea id="vp-notes" class="vp-notes-editor" spellcheck="false" placeholder="Add notes about this version: changes, known issues, source, etc.">${notesVal}</textarea>
      <div class="vp-notes-footer">
        <span id="vp-notes-status" class="vp-notes-status"></span>
        <button class="vp-action-btn primary" id="vp-btn-save-notes" disabled>Save Notes</button>
      </div>
    </div>

    <div class="vp-section">
      <div class="vp-section-label" style="display:flex;align-items:center;gap:6px;">
        File Browser
        <button id="vp-btn-open-folder" title="Open in system folder" style="background:none;border:none;padding:1px 3px;cursor:pointer;font-size:0.85rem;opacity:0.5;line-height:1;border-radius:3px;filter:grayscale(1);" onmouseover="this.style.opacity='1'" onmouseout="this.style.opacity='0.5'">📂</button>
      </div>
      <div class="vp-search-wrap">
        <input type="text" id="vp-search" class="vp-search-input" placeholder="Search files and folders…" autocomplete="off" spellcheck="false" />
        <span id="vp-search-clear" class="vp-search-clear" style="display:none;">&#10005;</span>
      </div>
      <div id="vp-tree" class="vp-tree"></div>
    </div>
  `;

  // Notes
  const notesEl  = document.getElementById('vp-notes');
  const saveBtn  = document.getElementById('vp-btn-save-notes');
  const statusEl = document.getElementById('vp-notes-status');

  _vpNotesDirty = false;

  notesEl.addEventListener('focus', () => { notesEl.spellcheck = true; });
  notesEl.addEventListener('blur',  () => { notesEl.spellcheck = false; });

  notesEl.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); saveBtn.click(); }
  });

  notesEl.addEventListener('input', () => {
    const dirty = notesEl.value !== _vpNotesOriginal;
    _vpNotesDirty = dirty;
    saveBtn.disabled = !dirty;
    statusEl.textContent = dirty ? 'Unsaved changes' : '';
  });

  saveBtn.addEventListener('click', async () => {
    saveBtn.disabled = true;
    _btnBusy(saveBtn, 'Saving');
    const result = await window.electronAPI.writeVersionNotes(v.name, notesEl.value);
    if (result.ok) {
      _vpNotesOriginal = notesEl.value;
      _vpNotesDirty = false;
      v.notes = notesEl.value;
      v.notesPreview = notesEl.value.split('\n').find(l => l.trim()) || null;
      statusEl.textContent = 'Saved';
      setTimeout(() => { statusEl.textContent = ''; }, 2000);
      _vpRenderCards();
    } else {
      statusEl.textContent = `Error: ${result.error}`;
    }
    _btnIdle(saveBtn, 'Save Notes');
    saveBtn.disabled = notesEl.value === _vpNotesOriginal;
  });

  // Action buttons
  _vpUpdateDetailDefaultBadge();
  document.getElementById('vp-btn-duplicate')?.addEventListener('click', () => _vpDuplicate(v));
  document.getElementById('vp-btn-open-folder')?.addEventListener('click', () => window.electronAPI.openVersionFolder(v.name));
  document.getElementById('vp-btn-export')?.addEventListener('click', () => _vpExport(v));
  document.getElementById('vp-btn-import-prop')?.addEventListener('click', () => _vpImportProp(v));
  document.getElementById('vp-btn-rename')?.addEventListener('click', () => _vpRename(v));
  document.getElementById('vp-btn-delete')?.addEventListener('click', () => _vpDelete(v));
  document.getElementById('vp-btn-jmt')?.addEventListener('click', () => _vpJmtFlow(v));

  // Populated after render because it needs the board index, which can touch
  // the network. Rendering the pane synchronously and filling this in keeps a
  // slow or unreachable index from stalling the whole detail view.
  _vpRenderCoreSection(v);

  // Dev-mode branch toggle. Only present when window._jmtDevMode is true (set via
  // the 7-tap unlock in Settings). Flipping the branch refetches the manifest and
  // re-runs the same JMT flow as the regular button — hashes won't match across
  // branches, so the existing integrity path naturally prompts to reinstall.
  if (window._jmtDevMode) {
    const mainPill = document.getElementById('vp-jmt-branch-main');
    const devPill  = document.getElementById('vp-jmt-branch-dev');
    const applyPillState = (branch) => {
      if (!mainPill || !devPill) return;
      const isDev = branch === 'dev';
      mainPill.style.background  = isDev ? 'transparent' : 'var(--c-bg-card)';
      mainPill.style.color       = isDev ? 'var(--c-text-muted)' : 'var(--c-text)';
      mainPill.style.fontWeight  = isDev ? '400' : '700';
      mainPill.style.borderColor = isDev ? 'var(--c-border)' : 'var(--c-text-faint)';
      devPill.style.background  = isDev ? '#e44' : 'transparent';
      devPill.style.color       = isDev ? '#fff' : 'var(--c-text-muted)';
      devPill.style.fontWeight  = isDev ? '700' : '400';
      devPill.style.borderColor = isDev ? '#e44' : 'var(--c-border)';
    };
    window.electronAPI.getAddonBranch().then(applyPillState).catch(() => applyPillState('main'));
    const flip = async (branch) => {
      const r = await window.electronAPI.setAddonBranch(branch);
      if (r?.ok) applyPillState(r.branch);
      _vpJmtFlow(v);
    };
    mainPill?.addEventListener('click', () => flip('main'));
    devPill?.addEventListener('click',  () => flip('dev'));
  }

  document.getElementById('vp-jmt-learn-more')?.addEventListener('click', (e) => {
    e.preventDefault();
    window.electronAPI?.openExternal?.('https://jmtfoundry.com/jmt-addons');
  });

  // File tree — start inside ProffieOS/
  // Provenance is warmed BEFORE the tree is built, not alongside it. The rows read
  // it synchronously, so a fetch racing the render paints every prop in the default
  // color and only corrects on the next repaint - which looks like the feature not
  // working rather than like a race.
  const treeEl = document.getElementById('vp-tree');
  _vpWarmAddedProps(v.name).then(() => _vpInitVersionTree(v.name, treeEl));

  // Search
  let _searchTimer = null;
  const searchEl = document.getElementById('vp-search');
  const searchClear = document.getElementById('vp-search-clear');
  searchEl.addEventListener('input', () => {
    clearTimeout(_searchTimer);
    const q = searchEl.value.trim();
    searchClear.style.display = q ? '' : 'none';
    if (!q) { _vpInitVersionTree(v.name, treeEl); return; }
    _searchTimer = setTimeout(() => _vpSearch(v.name, q, treeEl), 260);
  });
  searchClear.addEventListener('click', () => {
    searchEl.value = '';
    searchClear.style.display = 'none';
    _vpInitVersionTree(v.name, treeEl);
    searchEl.focus();
  });
}

// ── Version tree: ProffieOS as the fixed root ──────────

// Which Proffieboard Plugin version this ProffieOS version compiles with.
//
// Called "Proffieboard Plugin" throughout, never "core" and never "build tools".
// That is the community's own name for it, verified rather than assumed
// (2026-08-12): Arduino's Boards Manager lists the package as literally
// "Proffieboard Plugin", pod.hubbe.net's setup page tells users to install
// "the latest version Proffieboard Plugin", and profezzorn titles the
// release threads "Arduino-Proffieboard Plugin v3.6 beta" / "Arduino-proffieboard
// plugin 4.6 beta". In running copy the forum shortens it to "plugin 4.6".
//
// "core" is arduino-cli's word (`core install`) and stays internal. "Build
// tools" was OUR invention and was worse than both: it matched nothing the user
// had ever seen. Someone who set this up in Arduino IDE has read the exact
// string "Proffieboard Plugin", so using it is free recognition.
//
// Worth a control rather than a constant because the choice decides whether a
// build links at all: a style-heavy config can fit on 3.6 and overflow 4.6 by
// kilobytes, which on a 256 KB V2 or V2.2 is a quarter of the board.
//
// There is deliberately no "follow latest" option. A version that followed
// latest would change compiler the day a new release shipped - cache misses, an
// unrequested download, and a config that only just fitted possibly failing to
// link. Versions are pinned; a newer release is reported as a fact to act on.
//
// The select is styled inline on purpose. A class name renders an unstyled
// native control; the declarations below are copied from the include-common
// picker, which is the reference for selects in this app.
// The three phases arduino-cli actually reports, and the words the panel shows
// for them. Module scope because BOTH install paths paint them now: one started
// from the dropdown here, one started by ensureCore at startup. Same work, so
// the same labels and the same moving bar. (2026-08-15)
// Local three-part normalizer. The panel cannot require coreVersions, and
// `3.6` vs `3.6.0` from two different senders would otherwise never match.
// Keeps a JMT mark, as the main process does: "4.6-jmt" -> "4.6.0-jmt" [B-668].
const coreVersions_normalize = v => {
  const s = String(v || '').trim(), jmt = /[\s-]+jmt(?:\.\d+)?\s*$/i.test(s);
  const n = s.replace(/[\s-]+jmt(?:\.\d+)?\s*$/i, '').split('.').slice(0, 3)
    .concat(['0', '0', '0']).slice(0, 3).join('.');
  return jmt ? n + '-jmt' : n;
};
// How a plugin version reads to a person: "4.6.0-jmt" is "4.6.0 JMT".
const _vpPluginLabel = v => String(v || '').replace(/-jmt$/i, ' JMT');

// Beside the selector [B-668]: the amber warning on a stock plugin that has a JMT version, and the
// green note on the JMT version itself. Both return HTML.
// "3.6.0", "3.6.0 and 4.6.0", "3.6.0, 4.6.0 and 4.7.0": the plugin versions named in a sentence.
const _vpJmtList = list => {
  const v = [...new Set(list.map(b => coreVersions_normalize(b).replace(/-jmt$/, '')))].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }));
  const text = v.length < 2 ? (v[0] || '') : `${v.slice(0, -1).join(', ')} and ${v[v.length - 1]}`;
  return { text, plural: v.length > 1 };
};
const _vpJmtWarning = (base, bugBases = [base]) => {
  const b = _vpJmtList(bugBases);
  return `<strong>Consider using ${_vpEsc(base)} JMT.</strong> ${b.plural ? 'Plugins' : 'Plugin'} ` +
  `${_vpEsc(b.text)} ${b.plural ? 'use' : 'uses'} STMicroelectronics' USB ` +
  `code from 2015, which has a bug in its Mass Storage handling: with an SD card larger than 4 GB ` +
  `(nearly every card sold today), reading or writing the card from a computer can corrupt it. It ` +
  `depends on where data sits on the card, not how full it is. STMicroelectronics ` +
  `fixed this in their own code in 2020, and ${_vpEsc(base)} JMT has that fix. It patches only the ` +
  `USB Mass Storage code and uses the rest of the plugin as written.`;
};
const _vpJmtNote = base =>
  `STMicroelectronics' 2015 USB code has a bug in its Mass Storage handling that can corrupt an SD card ` +
  `larger than 4 GB (nearly every card sold today) when a computer reads or writes it. ` +
  `STMicroelectronics fixed this in their own code in 2020, and ${_vpEsc(base)} JMT has that fix. It ` +
  `patches only the USB Mass Storage code and uses the rest of the plugin as written. Added by JMT ` +
  `Sabers · jmtfoundry.com.`;

const _VP_PHASE = {
  index:       'Checking for plugin',
  downloading: 'Downloading plugin',
  installing:  'Installing plugin',
};
// Unsubscribed and re-taken on every render, so a repaint cannot leave a
// listener behind writing into an element that no longer exists.
let _vpPhaseUnsub = null;

const _VP_SELECT_CSS =
  'width:100%;max-width:320px;padding:6px 8px;background:var(--c-bg-inset);' +
  'color:var(--c-text);border:1px solid var(--c-border-strong);border-radius:3px;' +
  'font-size:0.82rem;';

// opts.autoInstall: the user just PICKED this core, so if it is missing, fetch it
// without making them confirm the thing they already said. Deliberately not the
// default: merely rendering the panel must never start a several-hundred-megabyte
// download, so the button still exists for that state and for retrying a failure.
async function _vpRenderCoreSection(v, opts = {}) {
  const body = document.getElementById('vp-core-body');
  if (!body) return;

  let avail, current;
  try {
    [avail, current] = await Promise.all([
      window.electronAPI.listCoreVersions(),
      window.electronAPI.getCoreForVersion(v.name),
    ]);
  } catch {
    body.textContent = 'Could not read the list of available Proffieboard Plugin versions.';
    return;
  }
  // The pane may have moved on to another version while this was in flight.
  if (!document.getElementById('vp-core-body') || current.name !== v.name) return;

  const sources = avail.sources || {};

  // Already filtered and newest-first by the main process: at or above the
  // floor, plus anything present on the machine. Every entry is a real choice.
  //
  // "system" and "installed" are different facts and the user should see which.
  // A system core lives in their own Arduino tree - usable, but never ours to
  // remove - while an installed one we downloaded and a reset can reclaim.
  const notes   = avail.notes || {};
  const options = (avail.versions || []).map(ver => {
    const src   = sources[ver];
    const badge = src === 'system' ? ' · system' : src === 'jmt' ? ' · installed' : '';
    return `<option value="${_vpEsc(ver)}"${current.pinned === ver ? ' selected' : ''}>` +
           `${_vpEsc(_vpPluginLabel(ver))}${badge}</option>`;
  }).join('');
  const noteFor = ver => notes[ver] || '';
  // Beside the selector [B-668], or under it once beside would run past about six lines: on a JMT version, its note; on a stock version that has a JMT
  // version, an amber warning about the bug, and a Get button while the JMT version is not on
  // this computer (once it is, picking it in the list is the way to it).
  const pinBase   = coreVersions_normalize(current.pinned || '');
  const jmtOfPin  = pinBase + '-jmt';
  const onStock   = !/-jmt$/.test(pinBase) && !!notes[jmtOfPin];
  const jmtHere   = !!sources[jmtOfPin];
  const sideHtml  = noteFor(pinBase)
    ? `<span id="vp-core-note" style="font-size:12px;color:var(--c-text-sub);">${_vpJmtNote(pinBase.replace(/-jmt$/, ''))}</span>`
    : onStock
      ? `<span id="vp-core-warn" style="font-size:12px;color:var(--c-warn-text);">${_vpJmtWarning(pinBase, Object.keys(notes))}</span>`
      : '';

  // Tooltip on the plugin dropdown only, so it never covers the notice beside it.
  const sectionTitle =
    'The Proffieboard Plugin version this ProffieOS version compiles with - the same ' +
    'plugin you would install in Arduino IDE. Each plugin brings its own compiler, so ' +
    'the version you pick changes how large the firmware is and can decide whether a ' +
    'big config fits on a 256 KB board. Which one comes out smaller depends on the ' +
    'ProffieOS version, so it is worth trying both. This never changes on its own.';

  body.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;align-items:flex-start;gap:12px;">
      <div style="display:flex;flex-direction:column;gap:8px;flex:0 0 auto;">
        <div style="display:flex;align-items:flex-start;gap:12px;">
          <select id="vp-core-select" title="${_vpEsc(sectionTitle)}" style="${_VP_SELECT_CSS}width:320px;flex:0 0 auto;">${options}</select>
          ${onStock && !jmtHere ? `<button id="vp-core-jmt" class="vp-action-btn vp-jmt-btn" style="flex:0 0 auto;">⚙ Install JMT Patch</button>` : ''}
        </div>
        <div id="vp-core-status" style="display:flex;align-items:center;gap:10px;min-height:24px;"></div>
      </div>
      ${sideHtml ? `<div style="flex:1 1 ${onStock && !noteFor(pinBase) ? 600 : 440}px;min-width:0;max-width:900px;">${sideHtml}</div>` : ''}
    </div>
  `;

  try { _vpPhaseUnsub?.(); } catch {}
  _vpPhaseUnsub = null;

  const sel    = document.getElementById('vp-core-select');
  const status = document.getElementById('vp-core-status');
  document.getElementById('vp-core-jmt')?.addEventListener('click', async () => {
    const done = await window.offerJmtPlugin?.({ base: current.pinned, reason: 'button' });
    if (done) _vpRenderCoreSection(v);
  });

  // A render can land WHILE an install is running - this function re-renders
  // itself on success, and a refresh can come from elsewhere - and each one
  // builds a fresh select that is enabled by default. Re-apply the lock, or the
  // race reopens for whatever is left of the download. (2026-08-15)
  if (sel && window._coreInstallInFlight) sel.disabled = true;

  // Runs the download and owns the whole visible arc of it. Shared by the auto
  // path and the button so there is one behavior, not two that drift.
  async function doInstall(pinned, revertTo = null) {
    // One at a time, whatever the entry point. The select is locked while an
    // install runs, but this function is also reached from the Install button
    // and from autoInstall on a re-render, and two concurrent arduino-cli runs
    // against overlapping trees is the failure this whole lock exists to stop.
    if (window._coreInstallInFlight || window._backgroundPluginInstall) return;

    // Several hundred megabytes with no percentage available, so a static line
    // is indistinguishable from a hung app. Same moving bar the build modal uses.
    // Three labels, and they DO flip back and forth - that is correct, not a defect.
    //
    // arduino-cli works package by package: download a tool, install it, download the platform,
    // install it. So the display crosses between Downloading and Installing more than once, and it
    // is reporting exactly what is happening at that moment. Collapsing them into one label was
    // tried on 2026-08-14 and reverted the same hour: it hid real work to make the sequence look
    // tidier, which is a lie about a thing the user can otherwise watch happen.
    // Do not "fix" the flipping. Let it do its thing.
    const PHASE = _VP_PHASE;
    const paintPhase = (label) => {
      const t = document.getElementById('vp-core-phase');
      if (t) t.textContent = `${label} ${pinned}…`;
    };
    // Open on the FIRST REAL PHASE, not a placeholder. This used to read "Getting plugin X…"
    // until the first progress event replaced it, which put a state in front of the user that
    // never described anything: getting, then downloading, then installing, where the first was
    // only "we have not heard back yet". Starting at `index` costs nothing - it is what is
    // actually happening at that instant - and the sequence loses a step nobody needed.
    // (2026-08-14)
    // Cancel is the way out, since the dropdown is locked for the duration. It
    // is not merely a stop: the handler removes the partially written tree, so
    // the machine ends where it started rather than holding a plugin that is
    // present, unusable, and reported as installed. (2026-08-15)
    status.innerHTML =
      `<span id="vp-core-phase" style="color:var(--c-text-dim);">${PHASE.index} ${_vpEsc(pinned)}…</span>` +
      `<span class="vp-wait-track"><div class="bm-bar-knightrider"></div></span>` +
      `<button class="vp-action-btn" id="vp-core-cancel">Cancel</button>`;

    let canceled = false;
    document.getElementById('vp-core-cancel')?.addEventListener('click', async () => {
      canceled = true;
      const btn = document.getElementById('vp-core-cancel');
      // Was hand-rolled here; routed through the shared helper so this file has one
      // way of showing a working state. (2026-08-15)
      if (btn) btn.disabled = true;
      _btnBusy(btn, 'Canceling');
      const phaseEl = document.getElementById('vp-core-phase');
      if (phaseEl) phaseEl.textContent = 'Stopping and cleaning up…';
      const res = await window.electronAPI.cancelCoreInstall?.(pinned).catch(() => null);
      // The install's own finally runs too and re-renders; this only reports a
      // cleanup that FAILED, since a clean cancel needs no announcement.
      if (res && !res.ok) {
        const s = document.getElementById('vp-core-status');
        if (s) s.innerHTML = `<span style="color:#e44;">${_vpEsc(res.error)}</span>`;
      }
    });

    // Downloading and installing are two long waits, and giving both one label
    // makes the second one look like the first has stalled.
    const stopPhase = window.electronAPI.onCoreInstallProgress?.(({ phase }) => {
      if (phase && PHASE[phase]) paintPhase(PHASE[phase]);
    });

    // Compile must not be available against a plugin that is still arriving.
    window._coreInstallInFlight = pinned;
    window.updateCompileButton?.();
    // Neither may the SELECT. It was live for the whole download, and switching
    // during one started a second install while the first was still running:
    // two arduino-cli processes against overlapping trees, two phase listeners
    // repainting a status element that a re-render had already replaced, and a
    // visible error before it settled. The pin is a one-line write and the
    // download is minutes, so the control has to be held for the long half.
    //
    // Held rather than canceled, deliberately. Aborting mid-install leaves a
    // partially written plugin tree, and there is no cleanup for that today -
    // refusing the change is honest, while a Cancel that strands a half tree
    // would be worse than the race it replaced. (2026-08-15)
    sel.disabled = true;
    // ...and the status bar must not still read "Toolchain ready" while it arrives. That indicator
    // is written at startup and never revisited, so without this the app disabled Compile for a
    // reason its own status line contradicted. (2026-08-14)
    window.setToolchainBusy?.(`Installing Proffieboard Plugin ${_vpPluginLabel(pinned)}...`);
    let res = null;
    try {
      res = await window.electronAPI.installCoreVersion(pinned);
    } catch { res = null; }
    finally {
      // Every install would otherwise leave a live listener behind, and each one
      // repaints a status element from an install that already finished.
      try { stopPhase?.(); } catch {}
      window._coreInstallInFlight = null;
      window.updateCompileButton?.();
      window.clearToolchainBusy?.();
      // The element may have been replaced by a re-render while we waited, so
      // re-read rather than trusting the captured reference.
      const live = document.getElementById('vp-core-select');
      if (live) live.disabled = false;
    }
    if (res && res.ok) {
      _vpRenderCoreSection(v);
      // A plugin just arrived: its JMT version is offered now, once [B-668].
      window.checkJmtPluginOffer?.();
      return;
    }
    // A canceled install is not a failure and must not be reported as one. The
    // killed CLI returns not-ok exactly like a real error would, so without this
    // the user's own deliberate stop came back as "Could not get the plugin."
    // Re-render instead: the tree is gone, so it lands on the honest
    // "not installed yet" state with an Install button. (2026-08-15)
    if (canceled) {
      // Put the pin back where it was. Choosing a plugin and downloading it are
      // ONE action from the user's side - the pick is what starts the download -
      // so canceling has to undo both halves. Leaving the pin on a plugin that
      // is now provably absent is the state that made the toolbar lie.
      //
      // `revertTo` is null when the install came from the Install button rather
      // than from a change: there the pin was already what the user wanted and
      // only the download was canceled, so moving it would undo a decision they
      // never revisited. (2026-08-15)
      if (revertTo && revertTo !== pinned) {
        try {
          const back = await window.electronAPI.setCoreForVersion(v.name, revertTo);
          if (back && back.ok && back.appliedToActive) {
            window.onCoreVersionChanged?.(`Proffieboard Plugin changed to ${back.pinned}, recompile needed`);
          }
        } catch { /* the re-render below still shows the truth */ }
      }
      _vpRenderCoreSection(v);
      return;
    }
    // Failure is where the button earns its place: offline is the common case,
    // and the choice stays pinned so it can simply be retried later.
    paintStatus(pinned, false, avail.stale, current.newerAvailable,
                (res && res.error) || 'Could not get the plugin.', current.dormant);
  }

  function paintStatus(pinned, installed, stale, newerAvailable, failure, dormant) {
    // Keep the build toolbar honest. This panel is the only place that knows the
    // pinned plugin is absent, and the toolbar's indicator is a startup snapshot
    // that would otherwise keep saying "Toolchain ready" over a plugin the next
    // build has to download first. Only speaks for the version being BUILT with;
    // editing another version's pin must not change what the toolbar reports.
    // (2026-08-15)
    const activeVersion = document.getElementById('input-version')?.value || null;
    if (!activeVersion || activeVersion === v.name) {
      window.setToolchainPluginMissing?.(installed ? null : pinned);
    }
    const bits = [];
    // An install started by the MAIN process - ensureCore, at startup or on a
    // version switch - is running right now. "Not installed" is TRUE at this
    // instant and completely useless: the plugin is on its way, and the button
    // beside it offers to fetch what is already being fetched.
    //
    // Not merely disabled. doInstall refuses re-entry while the flag is set, so
    // the button was already inert - and an inert button is a dead click, which
    // reads as the app having stopped responding. Show the work instead, with
    // the same moving bar the panel's own installs use. (2026-08-15)
    // Either kind of install running in the main process: the startup/toolchain
    // one, or a background repair of this very plugin.
    const healing = window._backgroundPluginInstall &&
                    coreVersions_normalize(window._backgroundPluginInstall) === coreVersions_normalize(pinned);
    const mainInstalling = !installed && (!!window._coreInstallInFlight || !!healing);

    if (mainInstalling) {
      const flag  = window._coreInstallInFlight || window._backgroundPluginInstall;
      const which = typeof flag === 'string' ? flag : pinned;
      bits.push(
        `<span id="vp-core-phase" style="color:var(--c-text-dim);">` +
        `${_VP_PHASE.index} ${_vpEsc(which)}…</span>` +
        `<span class="vp-wait-track"><div class="bm-bar-knightrider"></div></span>`
      );
    } else if (!installed) {
      // NO "Install X" BUTTON, and no "not installed yet". (2026-08-15)
      //
      // "yet" claims the plugin was never here, and this panel cannot know that -
      // it may have been removed five minutes ago by another Arduino tool. Nor
      // can it say "anymore". So it states what IS true: not installed, and what
      // will happen about it.
      //
      // The button went for a plainer reason: it was never the thing that got a
      // plugin onto the machine. Installs fire on their own - when the pin
      // changes, at startup, and again the next time the toolchain initializes,
      // which is what quietly fixes it when a connection comes back. The button
      // duplicated all of that and only ever appeared in the window where it
      // could not work.
      //
      // "Try again" survives, because after a FAILURE the user has just been told
      // something went wrong and offering the retry is the coherent next move.
      // "missing" and "not installed" are different facts, and only the record
      // can tell them apart. Missing means JMT Studio put it here and something
      // took it away - a machine that has drifted. Not installed means it was
      // simply never fetched. Neither says what will happen next, because
      // offline that is not knowable. (2026-08-15)
      // Two facts, no story: it is expected, and it is not here. Saying it "was
      // installed by JMT Studio and has been removed since" names an agent and
      // an event we cannot know - hand deletion today, a backup restore that
      // omitted it tomorrow, or something else entirely. (2026-08-15)
      const absence = dormant
        ? `Proffieboard Plugin ${_vpEsc(_vpPluginLabel(pinned))} is expected but is not on this computer. ` +
          `Saved builds made with it are kept.`
        : `Proffieboard Plugin ${_vpEsc(_vpPluginLabel(pinned))} is not installed.`;
      bits.push(
        failure
          ? `<span style="color:var(--c-text-dim);">${absence}</span>` +
            `<span style="color:#e44;">${_vpEsc(failure)}</span>` +
            `<button class="vp-action-btn" id="vp-core-install">Try again</button>`
          : `<span style="color:var(--c-text-dim);">${absence}</span>`
      );
    } else {
      bits.push(`<span style="color:var(--c-text-dim);">Building with ${_vpEsc(_vpPluginLabel(pinned))}.</span>`);
    }
    // A fact, not a nudge. Someone pinned to 3.6 because 4.6 overflows their
    // board needs to know a newer release exists without being pushed toward a
    // build that cannot link for them, so this states it and offers nothing.
    // The dropdown above is how they take it, if they want it.
    if (newerAvailable) {
      bits.push(`<span style="color:var(--c-text-faint);">${_vpEsc(newerAvailable)} is available.</span>`);
    }
    // Said plainly rather than hidden, because "newest" from a cached list is a
    // claim we cannot currently stand behind.
    if (stale) {
      bits.push('<span style="color:var(--c-text-faint);">Could not reach the board index, so this list may be out of date.</span>');
    }
    status.innerHTML = bits.join('');

    // Follow the phases of an install we did not start. Without this the line
    // sat on "Checking" for the whole download, which is the static-label
    // problem the moving bar exists to avoid, just one level up.
    if (mainInstalling) {
      const flag2  = window._coreInstallInFlight || window._backgroundPluginInstall;
      const which2 = typeof flag2 === 'string' ? flag2 : pinned;
      _vpPhaseUnsub = window.electronAPI.onCoreInstallProgress?.(({ phase }) => {
        const t = document.getElementById('vp-core-phase');
        if (t && phase && _VP_PHASE[phase]) t.textContent = `${_VP_PHASE[phase]} ${which2}…`;
      }) || null;
    }

    document.getElementById('vp-core-install')
      // No revertTo: this button installs the pin the user is already on, so
      // canceling stops a download without undoing a choice they did not just make.
      ?.addEventListener('click', () => doInstall(pinned));
  }

  paintStatus(current.pinned, current.installed, avail.stale, current.newerAvailable, null, current.dormant);

  // Picking a core IS asking for it. Making someone click Install afterwards is
  // asking them to confirm what they just said, so the only time that button is
  // the right answer is when getting it failed, or when the panel is merely
  // showing a pin that predates the tools being present.
  if (opts.autoInstall && !current.installed) doInstall(current.pinned, opts.revertTo || null);

  // Tracks the last committed selection so a canceled or failed change can put
  // the control back. Reassigned on success: a value captured once at render
  // would revert to the original choice after the second change, not the last.
  let previousValue = sel.value;

  sel.addEventListener('change', async () => {
    const choice   = sel.value;
    const priorPin = previousValue;

    // Warn before the switch, not after. Changing the build tools changes the
    // cache key, so builds cached under the old ones stop being reachable.
    //
    // They are NOT deleted, and saying so matters. evictOldEntries is scoped to
    // one build-package directory, so compiling with the new tools only evicts
    // within their own directory, and the orphan sweep keeps anything whose
    // ProffieOS hash still matches an installed version AND whose tools are
    // still installed. Switching back therefore hits the old builds again.
    // Calling that "lost" would push people into copying things they do not need
    // to copy, and would make a reversible choice feel permanent.
    //
    // Stated from what is recorded, never estimated - the rule the Clear-cache
    // dialog set after an invented duration turned out to be wrong by 25x.
    const impact = await window.electronAPI
      .coreSwitchImpact(v.name, choice)
      .catch(() => null);

    if (impact && impact.ok && impact.changed && impact.losing > 0) {
      const one    = impact.losing === 1;
      const builds = one ? '1 cached build' : `${impact.losing} cached builds`;
      const lines  = [
        `<p>${builds} for <strong>${_vpEsc(v.name)}</strong> ` +
        `${one ? 'was' : 'were'} compiled with plugin ` +
        `<strong>${_vpEsc(impact.fromCore)}</strong> and cannot be reused with ` +
        `<strong>${_vpEsc(_vpPluginLabel(impact.toCore))}</strong>. The first compile of each config ` +
        `with the new plugin runs from scratch.</p>`,
        // The reassurance is the important half. Nothing is deleted, so this is
        // a reversible choice and nobody needs to copy anything to keep it.
        `<p style="color:var(--c-text-dim);">${one ? 'It is' : 'They are'} not deleted. ` +
        `Switch back to ${_vpEsc(_vpPluginLabel(impact.fromCore))} later and ${one ? 'it' : 'they'} ` +
        `will be reused again.</p>`,
      ];
      if (impact.keeping > 0) {
        lines.push(`<p style="color:var(--c-text-dim);">${impact.keeping} build` +
                   `${impact.keeping === 1 ? '' : 's'} already cached against ` +
                   `${_vpEsc(impact.toCore)} will still be reused.</p>`);
      }
      if (!impact.installed) {
        lines.push(`<p style="color:var(--c-text-dim);">Plugin ${_vpEsc(impact.toCore)} ` +
                   `is not installed yet and will need to be downloaded.</p>`);
      }

      const go = await window.promptConfirm({
        title:       'Change the Proffieboard Plugin?',
        messageHtml: lines.join(''),
        confirmText: 'Change',
        confirmKind: 'danger',
      });
      if (!go) { sel.value = previousValue; return; }
    }

    sel.disabled = true;
    const res = await window.electronAPI.setCoreForVersion(v.name, choice);
    sel.disabled = false;
    if (!res || !res.ok) {
      sel.value = previousValue;
      status.innerHTML = `<span style="color:#e44;">${_vpEsc((res && res.error) || 'Could not save that choice.')}</span>`;
      return;
    }
    v.coreVersion = res.pinned;
    previousValue = sel.value;
    // Re-render rather than repaint: the newer-available line depends on what is
    // now pinned, and a stale one would claim an update exists after it is taken.
    // autoInstall, because reaching here means the user chose this core.
    // The pin before this change, so a canceled download can put it back. It
    // has to travel through opts: the re-render replaces this closure, and
    // `previousValue` does not survive it.
    _vpRenderCoreSection(v, { autoInstall: true, revertTo: priorPin });

    // If this is the version being built with, the compiled state is now stale.
    // Drop it the same way a board or USB change does, or Flash stays armed
    // over a binary made by the previous tools.
    if (res.appliedToActive && window.onCoreVersionChanged) {
      window.onCoreVersionChanged(`Proffieboard Plugin changed to ${_vpPluginLabel(res.pinned)}, recompile needed`);
    }
  });
}

// Which props the user added, per version, cached so a TREE ROW can ask the question
// synchronously while it renders. [B-446]
//
// The context menu deliberately does NOT read this cache - it re-fetches. A menu
// opens on demand and must answer for the state right now; a row is painted in bulk
// and cannot await. Two readers, two correct answers, and the difference is the cost
// of being wrong: a stale ROW is the wrong color until the next render, a stale MENU
// offers to delete something that is not there.
let _vpAddedPropsCache = Object.create(null);

function _vpAddedPropsFor(versionName) {
  return _vpAddedPropsCache[versionName] || [];
}

async function _vpWarmAddedProps(versionName) {
  try {
    _vpAddedPropsCache[versionName] = await window.electronAPI.addedProps(versionName) || [];
  } catch {
    _vpAddedPropsCache[versionName] = [];
  }
}

// Anything that changes what is in a props folder invalidates this. Called from the
// import, copy and remove paths rather than left to the next full render, because
// the row color is the only thing on screen that reports provenance.
function _vpForgetAddedProps(versionName) {
  if (versionName) delete _vpAddedPropsCache[versionName];
  else _vpAddedPropsCache = Object.create(null);
}

function _vpInitVersionTree(versionName, container) {
  container.innerHTML = '';
  // Static ProffieOS root row — no toggle, always expanded
  const rootRow = document.createElement('div');
  rootRow.className = 'vp-tree-row vp-tree-dir vp-tree-root';
  rootRow.innerHTML = `
    <span class="vp-tree-toggle"></span>
    <span class="vp-tree-icon">📂</span>
    <span class="vp-tree-name" style="font-weight:600;color:var(--c-text-bright);">ProffieOS</span>
  `;
  const childWrap = document.createElement('div');
  childWrap.className = 'vp-tree-children';
  container.appendChild(rootRow);
  container.appendChild(childWrap);
  _vpLoadTree(versionName, 'ProffieOS', childWrap, 1);
}

async function _vpSearch(versionName, query, container) {
  container.innerHTML = '<div class="vp-tree-loading">Searching…</div>';
  const result = await window.electronAPI.searchVersionFiles(versionName, query);
  container.innerHTML = '';
  if (!result.ok) {
    container.innerHTML = `<div class="vp-tree-error">${_vpEsc(result.error)}</div>`;
    return;
  }
  if (result.results.length === 0) {
    container.innerHTML = '<div class="vp-tree-empty">No matches found.</div>';
    return;
  }

  // Summary line
  const nameCount    = result.results.filter(r => r.matchType === 'name').length;
  const contentCount = result.results.filter(r => r.matchType === 'content').length;
  const parts = [];
  if (nameCount)    parts.push(`${nameCount} name match${nameCount    !== 1 ? 'es' : ''}`);
  if (contentCount) parts.push(`${contentCount} file${contentCount !== 1 ? 's' : ''} with content`);
  const summary = document.createElement('div');
  summary.className = 'vp-search-summary';
  summary.textContent = parts.join(' · ');
  container.appendChild(summary);

  result.results.forEach(entry => {
    const row = document.createElement('div');
    row.className = `vp-tree-row vp-tree-${entry.type} vp-search-result`;
    row.style.paddingLeft = '10px';

    if (entry.type === 'dir') {
      row.innerHTML = `
        <span class="vp-tree-toggle"></span>
        <span class="vp-tree-icon">📁</span>
        <div class="vp-search-result-body">
          <span class="vp-tree-name">${_vpEsc(entry.path)}</span>
        </div>
      `;
    } else {
      const icon = _vpFileIcon(entry.name);
      const badge = entry.matchType === 'content'
        ? `<span class="vp-search-badge">${entry.matchCount} match${entry.matchCount !== 1 ? 'es' : ''}</span>`
        : '';
      const preview = entry.matchLine
        ? `<div class="vp-search-preview">${_vpEsc(entry.matchLine)}</div>`
        : '';
      row.innerHTML = `
        <span class="vp-tree-toggle"></span>
        <span class="vp-tree-file-icon">${icon}</span>
        <div class="vp-search-result-body">
          <div class="vp-search-result-top">
            <span class="vp-tree-name">${_vpEsc(entry.path)}</span>
            ${badge}
            <span class="vp-tree-size">${entry.size != null ? _vpFmtBytes(entry.size) : ''}</span>
          </div>
          ${preview}
        </div>
      `;
      row.title = `Click to view ${entry.name}`;
      row.addEventListener('click', () => _vpOpenFile(versionName, entry.path, entry.name, query));
      _vpAttachPropCtxMenu(row, entry.path, entry.name, versionName);
    }
    container.appendChild(row);
  });

  if (result.results.length >= 300) {
    const cap = document.createElement('div');
    cap.className = 'vp-tree-empty';
    cap.textContent = 'Results capped at 300. Narrow your search.';
    container.appendChild(cap);
  }
}

// ── File tree ──────────────────────────────────────────

async function _vpLoadTree(versionName, subPath, container, depth) {
  container.innerHTML = '<div class="vp-tree-loading">Loading…</div>';
  const result = await window.electronAPI.listVersionDir(versionName, subPath);
  container.innerHTML = '';

  if (!result.ok) {
    container.innerHTML = `<div class="vp-tree-error">${_vpEsc(result.error)}</div>`;
    return;
  }

  result.entries.forEach(entry => {
    const row = document.createElement('div');
    row.className = `vp-tree-row vp-tree-${entry.type}`;
    row.style.paddingLeft = `${depth * 16 + 10}px`;

    if (entry.type === 'dir') {
      row.innerHTML = `
        <span class="vp-tree-toggle">▶</span>
        <span class="vp-tree-icon dir-icon">📁</span>
        <span class="vp-tree-name">${_vpEsc(entry.name)}</span>
      `;
      const childWrap = document.createElement('div');
      childWrap.className = 'vp-tree-children';
      childWrap.style.display = 'none';
      let loaded = false;

      row.addEventListener('click', async () => {
        const expanded = row.dataset.expanded === '1';
        if (!expanded) {
          row.dataset.expanded = '1';
          row.querySelector('.vp-tree-toggle').textContent = '▼';
          row.querySelector('.dir-icon').textContent = '📂';
          if (!loaded) {
            loaded = true;
            const childPath = subPath ? `${subPath}/${entry.name}` : entry.name;
            await _vpLoadTree(versionName, childPath, childWrap, depth + 1);
          }
          childWrap.style.display = 'block';
        } else {
          row.dataset.expanded = '0';
          row.querySelector('.vp-tree-toggle').textContent = '▶';
          row.querySelector('.dir-icon').textContent = '📁';
          childWrap.style.display = 'none';
        }
      });

      container.appendChild(row);
      container.appendChild(childWrap);
    } else {
      const icon = _vpFileIcon(entry.name);
      row.innerHTML = `
        <span class="vp-tree-toggle"></span>
        <span class="vp-tree-file-icon">${icon}</span>
        <span class="vp-tree-name">${_vpEsc(entry.name)}</span>
        <span class="vp-tree-size">${entry.size != null ? _vpFmtBytes(entry.size) : ''}</span>
      `;
      const filePath = subPath ? `${subPath}/${entry.name}` : entry.name;
      row.title = `Click to view ${entry.name}`;
      // A prop the user brought here reads in JMT blue, the marker color this app
      // already uses everywhere for a file the user touched rather than one that
      // shipped (ui-conventions: the Customized badge, "the marker's color
      // everywhere else"). [B-446]
      // The knowledge was already there - addedProps decides whether Remove and
      // Copy are even offered - so this exposes a fact the menu was already acting
      // on rather than computing a second one.
      if (_vpAddedPropsFor(versionName).includes(entry.name)
          && window._isLinkablePropPath?.(filePath)) {
        row.querySelector('.vp-tree-name').style.color = 'var(--jmt-blue)';
        row.title = `${entry.name}, added by you. Click to view.`;
      }
      row.addEventListener('click', () => _vpOpenFile(versionName, filePath, entry.name));
      _vpAttachPropCtxMenu(row, filePath, entry.name, versionName);
      container.appendChild(row);
    }
  });

  if (result.entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'vp-tree-empty';
    empty.style.paddingLeft = `${(depth + 1) * 16 + 10}px`;
    empty.textContent = '(empty)';
    container.appendChild(empty);
  }
}

// ── File viewer ────────────────────────────────────────

// The prop currently open in the viewer as { filePath, versionName }, or null.
// versionName matters because the tree can be browsing a version the config does
// not build with. Read by the Link Prop button in index.html.
let _vpViewerProp = null;

// Already the open config's prop: the Prop dropdown names this file, for the version it builds
// with. One answer for the viewer's button and the tree's menu.
function _vpIsLinkedProp(fileName, versionName) {
  return document.getElementById('input-prop')?.value === fileName
    && document.getElementById('input-version')?.value === versionName;
}

// Link Prop is only offered for a prop header, and only when there is a config
// open for it to be written into.
function _vpUpdateLinkPropBtn() {
  const btn = document.getElementById('vp-file-modal-link-prop-btn');
  if (!btn) return;
  const eligible = !!_vpViewerProp && !!(window.isConfigOpen && window.isConfigOpen());
  btn.style.display = eligible ? '' : 'none';
  // Already this config's prop (the Prop dropdown says so, for the version it builds with):
  // shown but grayed, so it still says which prop is in use rather than vanishing.
  const name = eligible ? _vpViewerProp.filePath.split('/').pop() : '';
  const linked = eligible && _vpIsLinkedProp(name, _vpViewerProp.versionName);
  btn.disabled = !!linked;
  btn.title = linked ? `${name} is already this config's prop` : 'Make this the prop for the config you have open';
}

async function _vpOpenFile(versionName, filePath, fileName, searchQuery) {
  const modal    = document.getElementById('vp-file-modal');
  const titleEl  = document.getElementById('vp-file-modal-title');
  const editorEl = document.getElementById('vp-file-modal-editor');

  _vpViewerProp = (window._isLinkablePropPath && window._isLinkablePropPath(filePath))
    ? { filePath, versionName }
    : null;
  _vpUpdateLinkPropBtn();

  titleEl.textContent = filePath;
  modal.classList.add('active');
  editorEl.innerHTML = '<div style="padding:20px;color:var(--c-text-muted);font-size:0.82rem;">Loading…</div>';

  // Dispose previous editor
  if (_vpFileViewer) { _vpFileViewer.dispose(); _vpFileViewer = null; }

  const result = await window.electronAPI.readVersionFile(versionName, filePath);
  editorEl.innerHTML = '';

  if (!result.ok) {
    editorEl.innerHTML = `<div style="padding:20px;color:#e44;font-size:0.82rem;">${_vpEsc(result.error)}</div>`;
    return;
  }

  const isDark = !document.documentElement.classList.contains('light-mode');
  _vpFileViewer = monaco.editor.create(editorEl, {
    value: result.content,
    language: _vpLang(fileName),
    theme: isDark ? 'vs-dark' : 'vs',
    readOnly: true,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    automaticLayout: true,
    fontSize: 13,
    lineNumbers: 'on',
    wordWrap: 'off',
    find: { seedSearchStringFromSelection: 'always' },
  });

  // If opened from a search result, select first match so Monaco seeds the find widget from it.
  if (searchQuery) {
    requestAnimationFrame(() => {
      if (!_vpFileViewer) return;
      const editor = _vpFileViewer;
      const model  = editor.getModel();
      if (!model) return;

      const matches = model.findMatches(searchQuery, true, false, false, null, false, 1);
      const firstMatch = matches[0];
      if (firstMatch) {
        editor.setSelection(firstMatch.range);
        editor.revealRangeInCenter(firstMatch.range);
      }
      editor.focus();
      editor.getAction('actions.find')?.run();
    });
  }
}

// Find in OS tree [B-589]: the config editor's right-click opens this viewer over Config
// Manager with every file in the version that holds the name down the left, the same search
// and the same rows as the File Browser. Click a file to read it with the name highlighted;
// the first one opens straight away. Nothing is filtered: this is for reading the code, not
// checking a config, so props and config examples count too.
async function _vpFindInVersion(versionName, query) {
  const modal = document.getElementById('vp-file-modal');
  const inner = modal.querySelector('.vp-file-modal-inner');
  const rail  = document.getElementById('vp-file-modal-rail');
  const head  = `<div class="vp-rail-head"><b>${_vpEsc(query)}</b> in ${_vpEsc(versionName)}</div>`;
  inner.classList.add('with-rail');
  rail.style.display = '';
  rail.innerHTML = head + '<div class="vp-tree-loading">Searching…</div>';
  document.getElementById('vp-file-modal-title').textContent = '';
  document.getElementById('vp-file-modal-editor').innerHTML = '';
  if (_vpFileViewer) { _vpFileViewer.dispose(); _vpFileViewer = null; }
  modal.classList.add('active');

  let result = null;
  try { result = await window.electronAPI.searchVersionFiles(versionName, query); } catch { result = null; }
  if (!modal.classList.contains('active') || rail.style.display === 'none') return; // closed meanwhile
  if (!result || !result.ok) {
    rail.innerHTML = head + `<div class="vp-tree-error">${_vpEsc(result?.error || 'Search failed.')}</div>`;
    return;
  }
  // A dev build compiles in the installed tree, so its config/ holds the last compile's copy of
  // the open config and library. Left out so dev reads like a release build, which stages in a
  // private workspace and leaves the tree as it came.
  const STAGED = new Set(['ProffieOS/config/my_config.h', 'ProffieOS/config/my_styles.h']);
  const files = result.results.filter(r => r.type === 'file' && !STAGED.has(r.path));
  if (!files.length) {
    rail.innerHTML = head + '<div class="vp-tree-empty">No file in this version contains it.</div>';
    return;
  }
  rail.innerHTML = head + `<div class="vp-search-summary">${files.length} file${files.length !== 1 ? 's' : ''}</div>`;
  const rows = files.map(entry => {
    const row = document.createElement('div');
    row.className = 'vp-tree-row vp-tree-file vp-search-result';
    row.style.paddingLeft = '10px';
    const badge = entry.matchType === 'content'
      ? `<span class="vp-search-badge">${entry.matchCount} match${entry.matchCount !== 1 ? 'es' : ''}</span>`
      : '';
    const preview = entry.matchLine ? `<div class="vp-search-preview">${_vpEsc(entry.matchLine)}</div>` : '';
    row.innerHTML = `
      <span class="vp-tree-file-icon">${_vpFileIcon(entry.name)}</span>
      <div class="vp-search-result-body">
        <div class="vp-search-result-top">
          <span class="vp-tree-name">${_vpEsc(entry.path.replace(/^ProffieOS\//, ''))}</span>
          ${badge}
        </div>
        ${preview}
      </div>
    `;
    row.title = entry.path;
    row.addEventListener('click', () => {
      rows.forEach(r => r.classList.toggle('active', r === row));
      _vpOpenFile(versionName, entry.path, entry.name, query);
    });
    rail.appendChild(row);
    return row;
  });
  if (result.results.length >= 300) {
    const cap = document.createElement('div');
    cap.className = 'vp-tree-empty';
    cap.textContent = 'Results capped at 300.';
    rail.appendChild(cap);
  }
  rows[0].click();
}

function _vpCloseFileModal() {
  document.getElementById('vp-file-modal').classList.remove('active');
  const rail = document.getElementById('vp-file-modal-rail');
  if (rail) { rail.style.display = 'none'; rail.innerHTML = ''; }
  document.querySelector('#vp-file-modal .vp-file-modal-inner')?.classList.remove('with-rail');
  if (_vpFileViewer) { _vpFileViewer.dispose(); _vpFileViewer = null; }
  _vpViewerProp = null;
  _vpUpdateLinkPropBtn();
}

// Right-click a prop header in the tree to link it without opening it first.
// Reuses the shared preset-ctx-menu DOM every other browser in the app uses,
// including its mousedown-to-activate convention.
// Shared submenu DOM, a SIBLING of preset-ctx-menu rather than a child, so the
// document-level dismissal listener does not fight it. Same construction as the
// Sound Fonts card menu's own submenu, deliberately - a second implementation would
// need its own positioning and its own teardown, and teardown is where that one has
// already had to be fixed.
const _vpCtxSubmenu = (() => {
  let el = null;
  return () => {
    if (!el) {
      el = document.createElement('div');
      el.className = 'preset-ctx-menu';
      el.style.display = 'none';
      document.body.appendChild(el);
    }
    return el;
  };
})();

function _vpCloseCtxMenus() {
  const main = document.getElementById('preset-ctx-menu');
  if (main) { main.style.display = 'none'; main.style.minWidth = ''; }
  const sub = _vpCtxSubmenu();
  if (sub) { sub.style.display = 'none'; sub.innerHTML = ''; }
}

// Right-click a prop in the tree. [B-446]
//
// Four items, each conditional on something real:
//   🔗 Link as this config's prop   only with a config open
//   Copy to <version>               only with exactly ONE other version
//   Copy to… ▸                      only with TWO OR MORE
//   Copy to All OS Versions         only with TWO OR MORE
//   ✕ Remove                        only for props THIS APP added
//
// THE CONFIG-OPEN GUARD USED TO GATE THE WHOLE MENU, because Link was the only
// item. Copy and Remove need no config, so the guard moved onto the Link item; left
// where it was, the two new actions would have been unreachable on the one screen
// that is most natural for them.
//
// NO CONFIRM DIALOGS ANYWHERE IN HERE, by design. The destination ROW says what
// it will do - "(replaces)", "(different major)" - so picking it IS the consent. A
// confirm interrupts after the decision and asks you to make it twice; a labeled
// row tells you while you are still choosing. Nothing may be replaced by a row that
// did not say it replaces.
function _vpAttachPropCtxMenu(row, filePath, fileName, versionName) {
  if (!window._isLinkablePropPath || !window._isLinkablePropPath(filePath)) return;
  row.addEventListener('contextmenu', async e => {
    e.preventDefault();
    const menu = document.getElementById('preset-ctx-menu');
    if (!menu) return;
    menu.innerHTML = '';
    _vpCtxSubmenu().style.display = 'none';

    const mkItem = (label, opts, onPick) => {
      const it = document.createElement('div');
      it.className = 'preset-ctx-item' + (opts && opts.cls ? ` ${opts.cls}` : '');
      it.textContent = label;
      if (onPick) {
        it.addEventListener('mousedown', ev => {
          ev.stopPropagation();
          ev.preventDefault();
          _vpCloseCtxMenus();
          onPick();
        });
      }
      menu.appendChild(it);
      return it;
    };

    const configOpen = !!(window.isConfigOpen && window.isConfigOpen());
    if (configOpen) {
      // Same rule as Delete below: the menu is on this file, so it does not name it.
      // This item predates [B-446] and read "Link scorpio.h as this config's prop".
      if (_vpIsLinkedProp(fileName, versionName)) {
        // Shown grayed, like the viewer's button, so it still says which prop is in use.
        mkItem(`\u{1F517} Already this config's prop`, { cls: 'disabled' }, null);
      } else {
        mkItem(`\u{1F517} Link as this config's prop`, null, () => {
          if (window._linkPropFromVersion) window._linkPropFromVersion(filePath, versionName);
        });
      }
    }

    // Provenance decides what is on offer, and it gates COPY as well as REMOVE.
    // A stock prop already exists in every version that ships it, so copying one
    // across overwrites the destination's own correct copy with a file from a
    // different OS release. Only a prop the user brought is ours to move.
    let added = [];
    try { added = await window.electronAPI.addedProps(versionName) || []; } catch {}
    const userAdded = added.includes(fileName);

    // Destinations are every OTHER installed version. The one you are in is not one.
    const others = !userAdded ? []
      : (_vpVersions || []).map(v => v.name).filter(n => n !== versionName);

    // One rule about the COUNT, not a pile of conditions. With one destination
    // "Copy to…" and "Copy to All" are synonyms AND the submenu would be a flyout
    // wrapping a single row, so a flat item naming the version answers both.
    if (others.length === 1) {
      const [only] = others;
      const [plan] = await window.electronAPI.planPropCopy(versionName, fileName, [only]) || [];
      mkItem(`Copy to ${only}${_vpCopyRowSuffix(plan)}`, null,
             () => _vpDoPropCopy(versionName, fileName, [only]));
    } else if (others.length > 1) {
      const copyTo = mkItem('Copy to…', { cls: 'has-submenu' }, null);
      _vpWirePropCopySubmenu(copyTo, versionName, fileName, others);
      // The only item that cannot name its destinations inline, so it is the one
      // that still has to speak: the toast afterwards says what it replaced, where.
      mkItem(`Copy to All OS Versions (${others.length})`, null,
             () => _vpDoPropCopy(versionName, fileName, others));
    }

    // Remove is offered ONLY for a prop this app put here. Absence says "we do not
    // know", which is true; a disabled row claiming the file is protected would be
    // asserting a permission we do not hold.
    if (userAdded) {
      // The menu is already ON this file, so naming it again is telling the reader
      // something their cursor is pointing at. The DESTINATION earns its place - there
      // are seven versions and the row must say which one it acts on - the subject does
      // not. "Delete" rather than "Remove" because Delete is this app's word for it
      // already, on the version card and in the Sound Fonts card menu.
      mkItem(`✕ Delete from ${versionName}`, null,
             () => _vpDoPropRemove(versionName, fileName));
    }

    if (!menu.children.length) return;   // nothing to offer, so offer nothing
    menu.style.left = Math.min(e.clientX, window.innerWidth - 340) + 'px';
    menu.style.top  = Math.min(e.clientY, window.innerHeight - 60) + 'px';
    menu.style.display = 'block';
  });
}

// What a destination row admits to, before anything is written. This IS the consent
// mechanism, so it must never be silently empty when something would be replaced.
function _vpCopyRowSuffix(plan) {
  if (!plan) return '';
  const notes = [];
  if (plan.replaces)     notes.push('replaces');
  if (plan.majorDiffers) notes.push('different major');
  return notes.length ? `  (${notes.join(', ')})` : '';
}

function _vpWirePropCopySubmenu(parentItem, fromVersion, fileName, others) {
  const build = async () => {
    const sub = _vpCtxSubmenu();
    sub.innerHTML = '';
    sub.style.minWidth = '260px';
    // Seven versions is already normal for the user, so the list gets the sized variant
    // with its own scroll rather than running off the bottom of the screen.
    sub.classList.add('preset-ctx-submenu-sized');

    const head = document.createElement('div');
    head.className = 'preset-ctx-submenu-section';
    head.textContent = 'OS VERSIONS';
    sub.appendChild(head);

    let plans = [];
    try { plans = await window.electronAPI.planPropCopy(fromVersion, fileName, others) || []; } catch {}
    others.forEach((name, i) => {
      const it = document.createElement('div');
      it.className = 'preset-ctx-item';
      it.textContent = `${name}${_vpCopyRowSuffix(plans[i])}`;
      it.addEventListener('mousedown', ev => {
        ev.stopPropagation();
        ev.preventDefault();
        _vpCloseCtxMenus();
        _vpDoPropCopy(fromVersion, fileName, [name]);
      });
      sub.appendChild(it);
    });

    const rect = parentItem.getBoundingClientRect();
    sub.style.display = 'block';
    sub.style.left = `${rect.right - 2}px`;
    sub.style.top  = `${rect.top - 4}px`;
    requestAnimationFrame(() => {
      const r = sub.getBoundingClientRect();
      if (r.right  > window.innerWidth  - 8) sub.style.left = `${Math.max(8, rect.left - r.width + 2)}px`;
      if (r.bottom > window.innerHeight - 8) sub.style.top  = `${Math.max(8, window.innerHeight - r.height - 8)}px`;
    });
  };
  parentItem.addEventListener('mouseenter', build);
  parentItem.addEventListener('mousedown', ev => { ev.stopPropagation(); ev.preventDefault(); build(); });
}

async function _vpDoPropCopy(fromVersion, fileName, toVersions) {
  const res = await window.electronAPI.copyProp(fromVersion, fileName, toVersions);
  if (!res) return;
  // Partial success is reported as partial. A blanket "copied" over a run where one
  // destination failed is the report reading better than the result.
  if (res.failed && res.failed.length) {
    window.promptError('Copy prop',
      `${fileName} could not be copied to: ${res.failed.map(f => `${f.version} (${f.error})`).join(', ')}` +
      (res.done.length ? `\n\nCopied to ${res.done.length} other version(s).` : ''));
  } else {
    const replaced = res.done.filter(d => d.replaced).length;
    const where = res.done.length === 1 ? res.done[0].version : `${res.done.length} versions`;
    window.showToast?.(replaced
      ? `${fileName} copied to ${where}, replacing ${replaced}.`
      : `${fileName} copied to ${where}.`);
  }
  // Provenance just changed for this version, so the cached answer the tree rows
  // paint from is now wrong. Cleared here, beside the change, rather than trusted
  // to the next full render. [B-446]
  _vpForgetAddedProps();
  window._populatePropSelect?.();
}

async function _vpDoPropRemove(versionName, fileName) {
  // Warn when the OPEN config names this prop: removing it turns a working build
  // into "No such file or directory" at compile. Not a refusal - the Prop field
  // already goes red and the preflight already blocks, so the honest move is to say
  // so and let them decide.
  if (window._propFileFromConfig && window.isConfigOpen && window.isConfigOpen()) {
    const inUse = window._propFileFromConfig(window._getEditorContent?.() || '');
    if (inUse === fileName) {
      const ok = await window.promptConfirm({
        title:       'This config uses that prop',
        message:     `The open config names ${fileName}. Deleting it from ${versionName} means this config will not compile until you pick another prop.\n\nDelete it anyway?`,
        confirmText: 'Delete',
        confirmKind: 'danger',
      });
      if (!ok) return;
    }
  }
  const res = await window.electronAPI.removeProp(versionName, fileName);
  if (!res?.ok) {
    if (res?.error) window.promptError('Delete prop', res.error);
    return;
  }
  // Before the render, for the reason spelled out in _vpImportProp: a clear that
  // lands after _vpRenderDetail wipes the cache between its fetch and its .then().
  _vpForgetAddedProps();
  window.showToast?.(`${fileName} deleted from ${versionName}.`);
  if (_vpSelected) _vpRenderDetail(_vpSelected);
  window._populatePropSelect?.();
}

// ── Version actions ────────────────────────────────────

function _vpDuplicate(v) {
  // Hand off to the import modal running in duplicate mode
  if (window.openImportVersionModalForDuplicate) {
    window.openImportVersionModalForDuplicate(v.name);
  }
}

async function _vpExport(v) {
  const result = await window.electronAPI.exportVersion(v.name);
  if (!result.ok && result.error !== 'canceled') {
    // No native-alert fallback: this file is lazy-loaded from index.html
    // (index.html:33923), which defines promptError long before the panel exists.
    window.promptError('Export failed', result.error);
  }
  // On success, shell.showItemInFolder is called from main process
}

// Add someone's own prop to THIS version's props/ folder. [B-446]
//
// The alternative it replaces is the 📂 button, which opens the app's userData
// folder in a file manager - teaching the exact habit the app exists to remove.
//
// Shared with the Prop dropdown's ＋ Import prop… row (index.html), which is why
// the whole flow lives in one exported function rather than twice. The two entry
// points differ only in what happens afterwards: the dropdown selects what it just
// imported, the version card refreshes its file tree.
async function _vpImportProp(v, opts) {
  const o = opts || {};
  let res = await window.electronAPI.importProp(v.name);
  if (res?.canceled) return null;

  // A collision is a QUESTION, not a failure: re-importing your own prop after
  // editing it is the obvious second use of this button. The confirm names the file
  // and the version, and the second call reuses the SAME path main handed back, so
  // the file cannot change between the question and the answer.
  if (res && res.exists) {
    const ok = await window.promptConfirm({
      title:       'Replace this prop?',
      message:     `${v.name} already has a prop called ${res.file}.\n\nReplace it with the file you chose?`,
      confirmText: 'Replace',
      confirmKind: 'danger',
    });
    if (!ok) return null;
    res = await window.electronAPI.importProp(v.name, res.sourcePath, true);
  }

  if (!res?.ok) {
    if (res?.error) window.promptError('Import Prop failed', res.error);
    return null;
  }
  // INVALIDATE BEFORE RENDERING, NEVER AFTER, AND THIS ORDER IS THE WHOLE BUG.
  // _vpRenderDetail starts `_vpWarmAddedProps(...).then(buildTree)`. Clearing the
  // cache on the line AFTER that call runs synchronously, lands between the fetch and
  // its .then(), and the tree then paints from an empty cache - every prop in the
  // default color, with the context menu correctly offering Delete on a row that
  // does not look added. The guard defeated the thing it was guarding. [B-446]
  _vpForgetAddedProps();
  // THE VERSION NAME STAYS. I cut it on 2026-10-04 to make the toast fit one line, and he
  // put it back: *"i want it back... chance of someone importing from card a prop is low."* The
  // two-line wrap it causes is a cosmetic cost on a rare path, and the name is worth more than the
  // layout. Do not trim this again for wrapping reasons.
  const _propLead = res.replaced
    ? `${res.file} replaced in ${v.name}`
    : `${res.file} added to ${v.name}`;
  if (!o.quiet) {
    // The file browser below is now stale by exactly the file just added, and it is
    // the surface the person is looking at when they press this button.
    _vpRenderDetail(v);
  }
  // The Prop dropdown lists this folder too - whichever door was used. Fired here
  // rather than at each call site, because a refresh written beside one caller is
  // exactly the kind that never reaches the other.
  window._populatePropSelect?.();
  if (!o.quiet) {
    // [B-424] ONE TOAST, CARRYING THE EJECT - not a second one beside it. The rule:
    // *"the eject offer needs to ride along with whatever is there not something new."*
    // The first cut of this LEFT the plain `showToast` here and added an eject toast after it,
    // which stacked two toasts for one action. `_sfOfferEjectInToast` already builds a toast from
    // the lead it is given, so the existing sentence became that lead and the second toast went.
    // It is not only an eject surface: with a non-removable source it offers **Show**
    // instead, so this still ends with a toast when the prop came off an ordinary disk.
    // INSIDE the quiet guard, where the toast it replaces lived. The first cut had it
    // outside, so a quiet import would have toasted.
    // LAST, after the tree and dropdown refresh, so it never sits over a stale list.
    if (res.sourcePath && window._sfOfferEjectInToast) {
      await window._sfOfferEjectInToast(res.sourcePath, _propLead, 'from');
    } else {
      window.showToast?.(`${_propLead}.`);
    }
  }
  return res;
}
window._vpImportProp = _vpImportProp;

function _vpRename(v) {
  const nameEl = document.querySelector('.vp-detail-name');
  if (!nameEl || nameEl.dataset.renaming) return;
  nameEl.dataset.renaming = '1';

  const original = v.name;
  const wrap = nameEl.parentElement;

  const input = document.createElement('input');
  input.value = original;
  input.style.cssText = 'flex:1;font-size:1.05rem;font-weight:700;padding:2px 6px;background:var(--c-bg-inset);border:1px solid var(--c-border-strong);border-radius:3px;color:var(--c-text-bright);outline:none;min-width:0;';

  const confirm = document.createElement('button');
  confirm.textContent = '✓';
  confirm.className   = 'vp-action-btn primary';
  confirm.style.cssText = 'padding:2px 8px;font-size:0.8rem;';

  const cancel = document.createElement('button');
  cancel.textContent = '✕';
  cancel.className   = 'vp-action-btn';
  cancel.style.cssText = 'padding:2px 8px;font-size:0.8rem;';

  const errEl = document.createElement('span');
  errEl.style.cssText = 'font-size:0.75rem;color:#e44;margin-left:6px;';

  nameEl.replaceWith(input);
  wrap.appendChild(confirm);
  wrap.appendChild(cancel);
  wrap.appendChild(errEl);
  input.focus();
  input.select();

  const finish = () => {
    confirm.remove(); cancel.remove(); errEl.remove();
    input.replaceWith(nameEl);
    delete nameEl.dataset.renaming;
  };

  const doRename = async () => {
    const trimmed = input.value.trim();
    if (!trimmed || trimmed === original) { finish(); return; }
    confirm.disabled = cancel.disabled = true;
    const result = await window.electronAPI.renameVersion(original, trimmed);
    if (result.ok) {
      _vpSelected = { ...v, name: result.newName };
      finish();
      await vpRefresh();
      window.vpSelectVersion(result.newName);
      if (window.refreshVersionDropdown) {
        const verSel = document.getElementById('input-version');
        const currentSel = verSel?.value;
        await window.refreshVersionDropdown(currentSel === original ? result.newName : currentSel);
      }
    } else {
      errEl.textContent = result.error;
      confirm.disabled = cancel.disabled = false;
      input.focus();
    }
  };

  confirm.addEventListener('click', doRename);
  cancel.addEventListener('click', finish);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter')  doRename();
    if (e.key === 'Escape') finish();
  });
}

function _vpDelete(v) {
  const panel = document.getElementById('vp-jmt-panel');
  if (!panel) return;

  panel.style.display = '';
  panel.innerHTML = `
    <div style="margin-bottom:10px;"><strong>Delete "${_vpEsc(v.name)}"?</strong></div>
    <div style="font-size:0.8rem;color:var(--c-text-sub);margin-bottom:12px;">This will permanently remove the version folder and cannot be undone.</div>
    <div style="display:flex;gap:8px;">
      <button id="vp-del-confirm" class="vp-action-btn danger">Delete</button>
      <button id="vp-del-cancel"  class="vp-action-btn">Cancel</button>
      <span   id="vp-del-error"   style="font-size:0.78rem;color:#e44;"></span>
    </div>
  `;

  document.getElementById('vp-del-cancel').addEventListener('click', () => {
    panel.style.display = 'none';
    panel.innerHTML = '';
  });

  document.getElementById('vp-del-confirm').addEventListener('click', async () => {
    document.getElementById('vp-del-confirm').disabled = true;
    document.getElementById('vp-del-cancel').disabled  = true;
    const result = await window.electronAPI.deleteVersion(v.name);
    if (result.ok) {
      _vpSelected = null;
      await vpRefresh();
      if (window.refreshVersionDropdown) await window.refreshVersionDropdown();
    } else {
      document.getElementById('vp-del-error').textContent = result.error;
      document.getElementById('vp-del-confirm').disabled = false;
      document.getElementById('vp-del-cancel').disabled  = false;
    }
  });
}

// ── JMT Features flow ──────────────────────────────────

function _vpJmtWireConfirm(v, btn, panel, isFirstTime, isMajorUpdate) {
  const _setAllDisabled = (disabled) => {
    ['vp-jmt-copy-update', 'vp-jmt-confirm', 'vp-jmt-cancel'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.disabled = disabled;
    });
  };

  document.getElementById('vp-jmt-cancel')?.addEventListener('click', () => {
    panel.style.display = 'none';
    panel.innerHTML     = '';
    btn.disabled        = false;
  });

  if (isMajorUpdate) {
    document.getElementById('vp-jmt-copy-update')?.addEventListener('click', async () => {
      const statusEl = document.getElementById('vp-jmt-status');
      _setAllDisabled(true);
      if (statusEl) statusEl.textContent = 'Creating backup...';
      const backupName = v.name + ' (backup)';
      const dupResult = await window.electronAPI.duplicateVersion(v.name, backupName);
      if (!dupResult.ok) {
        if (statusEl) statusEl.textContent = 'Backup failed: ' + dupResult.error;
        _setAllDisabled(false);
        return;
      }
      if (statusEl) statusEl.textContent = 'Backup created. Applying update...';
      _vpDoApply(v, btn, panel, isFirstTime, (applyResult) => {
        panel.innerHTML = `<span style="color:#4a4;">✓ Backup created and JMT Add-ons v${_vpEsc(applyResult.jmtVersion)} applied successfully.</span>`;
        setTimeout(async () => {
          panel.style.display = 'none';
          panel.innerHTML = '';
          if (window.vpRefresh) await window.vpRefresh();
          if (window.refreshVersionDropdown) await window.refreshVersionDropdown();
        }, 3000);
      });
    });
  }

  document.getElementById('vp-jmt-confirm')?.addEventListener('click', () => {
    _setAllDisabled(true);
    _vpDoApply(v, btn, panel, isFirstTime);
  });
}

async function _vpDoApply(v, btn, panel, isFirstTime, onSuccess) {
  const statusEl = document.getElementById('vp-jmt-status');

  const unsub = window.electronAPI.onJmtProgress(({ file, done, total }) => {
    if (statusEl) statusEl.textContent = `${done}/${total}: ${file}`;
  });

  const applyResult = await window.electronAPI.applyJmtFeatures(v.name);
  unsub();

  if (!applyResult.ok) {
    panel.innerHTML = `<span style="color:#e44;">Failed: ${_vpEsc(applyResult.error)}</span>`;
    btn.disabled = false;
    return;
  }

  v.jmtVersion    = applyResult.jmtVersion;
  btn.disabled    = false;
  btn.textContent = '⚙ Check for Updates';

  const labelEl = document.getElementById('vp-jmt-version-label');
  if (labelEl) {
    labelEl.textContent = `Includes JMT Add-ons v${applyResult.jmtVersion}`;
    labelEl.style.display = '';
  }

  if (isFirstTime && !v.name.includes('+JMT')) {
    // Pick the first available `+JMT` / `+JMT2` / `+JMT3` … name. If the user already
    // has a folder named `<v.name> +JMT` (e.g. an earlier copy of the same version
    // that's already JMT-tagged), the rename collides — fall forward to a numbered
    // suffix instead of silently failing and leaving the version with its original
    // un-tagged name (which previously caused the toolbar "Link JMT Add-ons" button
    // to not pick up the new state on the next config switch).
    let renameResult = null;
    for (let n = 1; n <= 99; n++) {
      const candidate = n === 1 ? `${v.name} +JMT` : `${v.name} +JMT${n}`;
      renameResult    = await window.electronAPI.renameVersion(v.name, candidate);
      if (renameResult.ok) break;
      // Only retry on name-collision errors — bail on permission / validation issues
      // where another attempt won't help.
      if (!/already exists/i.test(renameResult.error || '')) break;
    }
    if (renameResult?.ok) {
      _vpSelected = { ...v, name: renameResult.newName, jmtVersion: applyResult.jmtVersion };
      await vpRefresh();
      window.vpSelectVersion(renameResult.newName);
      if (window.refreshVersionDropdown) {
        const verSel = document.getElementById('input-version');
        const currentSel = verSel?.value;
        await window.refreshVersionDropdown(currentSel === v.name ? renameResult.newName : currentSel);
      }
    }
  }

  // Apply changed files on disk — any active file-browser search is now potentially
  // stale (results may reference deleted files, or miss newly-added ones). Clear the
  // search input and re-initialize the tree against the current state so the user
  // isn't reading invalidated data. For first-time + rename, vpRefresh already
  // rebuilt the detail view, so these elements are fresh — the calls are no-ops.
  const _searchEl    = document.getElementById('vp-search');
  const _searchClear = document.getElementById('vp-search-clear');
  const _treeEl      = document.getElementById('vp-tree');
  if (_searchEl) {
    _searchEl.value = '';
    if (_searchClear) _searchClear.style.display = 'none';
  }
  if (_treeEl) _vpInitVersionTree(_vpSelected?.name || v.name, _treeEl);

  // The just-applied version's source files changed — main.js already invalidated
  // its cached folder hash. If this version is the one the build panel is currently
  // compiling against, re-run the same recheck the OS-version dropdown does so the
  // Compile button picks up the new buildPkg identity. Skip when modifying a
  // non-active version (its compile state isn't affected).
  try {
    // getSelectedVersion's IPC returns `{ name }`, not a bare string — comparing
    // the object directly to `modifiedName` is always false, which silently
    // disabled the post-apply invalidate hook. Pull the name out explicitly.
    const activeSel    = await window.electronAPI.getSelectedVersion();
    const activeName   = activeSel?.name || null;
    const modifiedName = _vpSelected?.name || v.name;
    if (activeName && activeName === modifiedName && typeof window.onOsVersionChange === 'function') {
      window.onOsVersionChange();
    }
  } catch {}

  if (onSuccess) {
    onSuccess(applyResult);
  } else {
    panel.innerHTML = `<span style="color:#4a4;">✓ JMT Add-ons v${_vpEsc(applyResult.jmtVersion)} ${isFirstTime ? 'added' : 'updated'} successfully.</span>`;
    setTimeout(() => { panel.style.display = 'none'; panel.innerHTML = ''; }, 3000);
  }
}

async function _vpJmtFlow(v) {
  const panel  = document.getElementById('vp-jmt-panel');
  const btn    = document.getElementById('vp-btn-jmt');
  if (!panel || !btn) return;

  btn.disabled   = true;
  panel.style.display = '';
  panel.innerHTML = '<span style="color:var(--c-text-sub);">Fetching manifest…</span>';

  const result = await window.electronAPI.fetchJmtManifest();
  if (!result.ok) {
    panel.innerHTML = `<span style="color:#e44;">Could not fetch JMT manifest: ${_vpEsc(result.error)}</span>`;
    btn.disabled = false;
    return;
  }

  const manifest      = result.manifest;
  const installedVer  = v.jmtVersion || null;
  const hasUpdate     = installedVer && _semverCompare(manifest.version, installedVer) > 0;
  const isFirstTime   = !installedVer;
  const proffieVer    = v.proffieVersion || null;

  // Studio version gate — addons can require a minimum JMT Studio version when a
  // release introduces coupling Studio must know about (new hardcoded guard symbol,
  // changed manifest schema, etc.). Null / missing means no requirement. Hard refusal:
  // the Studio code that would handle the addon's contract doesn't exist yet.
  if (manifest.minStudioVersion) {
    let studioVer = null;
    try { studioVer = await window.electronAPI.getAppVersion(); } catch {}
    if (studioVer && _semverCompare(studioVer, manifest.minStudioVersion) < 0) {
      panel.innerHTML = `<span style="color:#e44;">⛔ Requires JMT Studio ${_vpEsc(manifest.minStudioVersion)} or higher. Current version is ${_vpEsc(studioVer)}. Update JMT Studio first.</span>`;
      btn.disabled = false;
      return;
    }
  }

  // Compatibility
  let compatHtml = '';
  if (!proffieVer) {
    compatHtml = `<div style="color:var(--c-text-dim);margin-bottom:8px;">⚠ ProffieOS version unknown, so compatibility cannot be verified.</div>`;
  } else if (_semverCompare(proffieVer, manifest.minProffieVersion) < 0) {
    panel.innerHTML = `<span style="color:#e44;">⛔ Requires ProffieOS ${_vpEsc(manifest.minProffieVersion)} or higher. This version is ${_vpEsc(proffieVer)}.</span>`;
    btn.disabled = false;
    return;
  } else if (_semverCompare(proffieVer, manifest.testedUpTo) > 0) {
    compatHtml = `<div style="color:#c90;margin-bottom:8px;">⚠ Not yet tested with ProffieOS ${_vpEsc(proffieVer)} (tested up to ${_vpEsc(manifest.testedUpTo)}). Proceed at your own risk.</div>`;
  } else {
    compatHtml = `<div style="color:#4a4;margin-bottom:8px;">✓ Compatible with ProffieOS ${_vpEsc(proffieVer)}.</div>`;
  }

  // Always fetch integrity so toRemove is available even when the manifest has no
  // hashes. `bad` is only meaningful when hashes exist; toRemove just needs the path
  // list, which is always present.
  const integrity   = await window.electronAPI.checkJmtIntegrity(v.name, manifest.files);
  const hasHashes   = manifest.files.some(f => f.sha256);
  const bad         = (integrity.ok && hasHashes) ? integrity.results.filter(r => r.status !== 'ok') : [];
  const toRemove    = integrity.ok ? (integrity.toRemove || []) : [];
  const removeListHtml = toRemove.length > 0
    ? `<div style="color:#c90;margin-bottom:6px;">The following file${toRemove.length > 1 ? 's are' : ' is'} no longer part of JMT Add-ons and will be removed:</div>
       <ul style="margin:0 0 12px 16px;padding:0;font-size:0.78rem;">${toRemove.map(p => `<li style="color:var(--c-text-sub);margin:2px 0;">${_vpEsc(p)}</li>`).join('')}</ul>`
    : '';

  if (!isFirstTime && !hasUpdate) {
    if (bad.length > 0 || toRemove.length > 0) {
      const badHtml = bad.length > 0
        ? `<div style="color:#c90;margin-bottom:8px;">⚠ ${bad.length} JMT file${bad.length > 1 ? 's have' : ' has'} been modified or is missing:</div>
           <ul style="margin:0 0 12px 16px;padding:0;font-size:0.78rem;">${bad.map(r => `<li style="color:var(--c-text-sub);margin:2px 0;">${_vpEsc(r.path)} <span style="color:#e44;">(${r.status})</span></li>`).join('')}</ul>`
        : '';
      panel.innerHTML = `
        ${compatHtml}
        ${badHtml}
        ${removeListHtml}
        <div style="display:flex;gap:8px;align-items:center;">
          <button id="vp-jmt-confirm" class="vp-action-btn primary">Reinstall</button>
          <button id="vp-jmt-cancel"  class="vp-action-btn">Cancel</button>
          <span   id="vp-jmt-status"  style="font-size:0.78rem;color:var(--c-text-sub);"></span>
        </div>`;
      _vpJmtWireConfirm(v, btn, panel, false);
      return;
    }
    panel.innerHTML = `${compatHtml}<span style="color:var(--c-text-sub);">JMT Add-ons v${_vpEsc(installedVer)} is up to date.</span>`;
    btn.disabled = false;
    return;
  }

  const action   = isFirstTime ? 'Add' : 'Update';
  const fromTo   = isFirstTime ? `v${_vpEsc(manifest.version)}` : `v${_vpEsc(installedVer)} → v${_vpEsc(manifest.version)}`;
  const fileList = manifest.files.map(f => `<li style="color:var(--c-text-sub);margin:2px 0;">${_vpEsc(f.path)}</li>`).join('');

  const installedMajor = installedVer ? parseInt(installedVer.split('.')[0], 10) : null;
  const manifestMajor  = parseInt(manifest.version.split('.')[0], 10);
  const isMajorUpdate  = !isFirstTime && installedMajor !== null && manifestMajor > installedMajor;

  const majorWarnHtml = isMajorUpdate
    ? `<div style="color:#c90;margin-bottom:8px;font-size:0.8rem;">⚠ This is a major version update. Your existing configs may reference features that have changed. Review them after updating.</div>`
    : '';

  const overwriteNote = !isFirstTime
    ? `<div style="margin-bottom:12px;font-size:0.75rem;color:var(--c-text-dim);font-style:italic;">Existing JMT files will be overwritten. Your ProffieOS source files are not modified.</div>`
    : `<div style="margin-bottom:12px;font-size:0.75rem;color:var(--c-text-dim);font-style:italic;">These files do not modify existing ProffieOS source files and are only used if included in a config. Any existing copies will be replaced.</div>`;

  // What's New — render changelog entries newer than installedVer (and ≤ manifest.version)
  // so the user can see what they're getting before clicking Update. Skipped for first-time
  // installs (no anchor version to filter from) and when the manifest doesn't carry a
  // changelog field (graceful degradation for older manifests).
  let releaseNotesHtml = '';
  if (!isFirstTime && Array.isArray(manifest.changelog) && manifest.changelog.length > 0) {
    const relevant = manifest.changelog
      .filter(c => c && c.version
        && _semverCompare(c.version, installedVer)    > 0
        && _semverCompare(c.version, manifest.version) <= 0)
      .sort((a, b) => _semverCompare(b.version, a.version));
    if (relevant.length > 0) {
      const entries = relevant.map(c => `
        <div style="margin-bottom:8px;">
          <div style="font-size:0.78rem;font-weight:600;color:var(--c-text);">v${_vpEsc(c.version)}${c.date ? ` <span style="color:var(--c-text-dim);font-weight:400">· ${_vpEsc(c.date)}</span>` : ''}</div>
          <div style="font-size:0.75rem;color:var(--c-text-sub);white-space:pre-wrap;margin-top:2px;">${_vpEsc(c.notes || '').replace(/\n/g, '<br>')}</div>
        </div>`).join('');
      releaseNotesHtml = `
        <div style="margin-bottom:12px;border:1px solid var(--c-border);border-radius:4px;padding:8px 10px;background:var(--c-bg-inset);">
          <div style="font-size:0.7rem;color:var(--c-text-muted);margin-bottom:6px;text-transform:uppercase;letter-spacing:0.06em;">What's New</div>
          ${entries}
        </div>`;
    }
  }

  panel.innerHTML = `
    ${compatHtml}
    ${majorWarnHtml}
    <div style="margin-bottom:8px;"><strong>${action} JMT Add-ons ${fromTo}</strong></div>
    ${releaseNotesHtml}
    <div style="margin-bottom:8px;color:var(--c-text-dim);font-size:0.78rem;">The following files will be ${isFirstTime ? 'added to' : 'updated in'} this ProffieOS version:</div>
    <ul style="margin:0 0 8px 16px;padding:0;font-size:0.78rem;">${fileList}</ul>
    ${removeListHtml}
    ${overwriteNote}
    <div style="display:flex;gap:8px;align-items:center;">
      ${isMajorUpdate ? `<button id="vp-jmt-copy-update" class="vp-action-btn primary">Copy &amp; Update</button>` : ''}
      <button id="vp-jmt-confirm" class="vp-action-btn${isMajorUpdate ? '' : ' primary'}">${action}</button>
      <button id="vp-jmt-cancel"  class="vp-action-btn">Cancel</button>
      <span   id="vp-jmt-status"  style="font-size:0.78rem;color:var(--c-text-sub);"></span>
    </div>
  `;

  _vpJmtWireConfirm(v, btn, panel, isFirstTime, isMajorUpdate);
}

// ── Exports ────────────────────────────────────────────

window.initVersionsPanel = initVersionsPanel;
window.vpRefresh         = vpRefresh;
window.vpCloseFileModal  = _vpCloseFileModal;
window.vpFindInVersion   = _vpFindInVersion;
window.vpUpdateLinkPropBtn = _vpUpdateLinkPropBtn;
window.vpOpenFind        = () => { if (_vpFileViewer) _vpFileViewer.trigger('keyboard', 'actions.find', null); };
window.vpViewerProp      = () => _vpViewerProp;
window.vpSelectVersion   = (name) => {
  const v = _vpVersions.find(x => x.name === name);
  if (v) _vpSelectVersion(v);
};
window.vpSelectedName    = () => _vpSelected?.name || null;
window.vpHasUnsavedNotes = () => _vpNotesDirty;
window.vpSaveCurrentNotes = _vpDoSaveNotes;


// ── The JMT plugin offer [B-668] ───────────────────────
// One dialog for every way in: once per plugin version the first time Studio has it, the button
// beside the selector, and live when a Mass Storage USB type is picked. Accepting makes "<base> JMT"
// beside <base> and moves every ProffieOS version set to <base> onto it; <base> stays selectable.
// Answering either way is recorded, so the once-per-version offer never repeats; the button stays.
// Resolves true when the upgrade was made.
window.offerJmtPlugin = async function offerJmtPlugin({ base, reason = 'button', others = null } = {}) {
  base = coreVersions_normalize(base).replace(/-jmt$/, '');
  const jmt = `${base} JMT`;
  // Every plugin version with the bug is named, and accepting fixes every one on this computer, so
  // the others are listed whichever way the offer was reached.
  let st = null;
  try { st = await window.electronAPI.jmtPluginOfferState(); } catch {}
  // The other patched versions, installed or not: the fix applies to each when it is here.
  if (!others) others = ((st && st.supported) || []).filter(b => coreVersions_normalize(b) !== base);
  const bugBases = _vpJmtList((st && st.supported) || [base]);
  const go = await window.promptConfirm({
    title: 'Reduce the risk of SD card corruption',
    messageHtml:
      `<p>${_vpEsc(bugBases.plural ? 'Plugins' : 'Plugin')} ${_vpEsc(bugBases.text)} ` +
      `${bugBases.plural ? 'use' : 'uses'} STMicroelectronics' USB code from 2015, which has a bug in its ` +
      `Mass Storage handling: with an SD card larger than 4 GB (nearly every card sold today), reading ` +
      `or writing the card from a computer can corrupt it. It depends on where data sits on the card, ` +
      `not how full it is.</p>` +
      `<p>STMicroelectronics fixed this in their own code in 2020, and <strong>${_vpEsc(jmt)}</strong> ` +
      `has that fix. It patches only the USB Mass Storage code and uses the rest of the plugin as ` +
      `written.</p>` +
      `<p style="color:var(--c-text-dim);">It is added beside ${_vpEsc(base)}, which is not changed. ` +
      `Every ProffieOS version set to ${_vpEsc(base)} moves to ${_vpEsc(jmt)}, and any of them can ` +
      `go back to ${_vpEsc(base)} in OS Versions.</p>` +
      ((others && others.length)
        ? `<p style="color:var(--c-text-dim);">${others.length === 1 ? 'Plugin' : 'Plugins'} ` +
          `${_vpEsc(_vpJmtList(others).text)} ${others.length === 1 ? 'gets' : 'get'} the same fix, now or ` +
          `whenever ${others.length === 1 ? 'it is' : 'they are'} added.</p>`
        : ''),
    // The click patches, then sets the JMT version for every ProffieOS version on <base>.
    confirmText: `Patch and Use ${jmt}`,
    confirmKind: 'primary',
    cancelText:  'Not now',
    // Never is remembered in Settings > Remembered choices, where it can be set back [B-561 pattern].
    middleText:  reason === 'button' ? null : "Don't offer again",
    rememberedButtons: reason === 'button' ? [] : ['middle'],
  });
  if (go === 'middle') {
    try { await window.electronAPI.setSetting('jmtPluginChoice', 'never'); } catch {}
    try { await window.electronAPI.jmtPluginOfferAnswered(base); } catch {}
    return false;
  }
  if (!go || go === 'cancel') { try { await window.electronAPI.jmtPluginOfferAnswered(base); } catch {} return false; }
  const res = await _vpJmtUpgradeWithProgress(base);
  if (!res || !res.ok) {
    await window.promptConfirm({ title: `Proffieboard Plugin ${jmt}`, message: (res && res.error) || `Could not make ${jmt}.`,
                                 confirmText: 'OK', confirmKind: 'primary', hideCancel: true });
    return false;
  }
  const n = (res.moved || []).length;
  window.showToast?.(`${jmt} is ready${n ? `, and ${n} ProffieOS version${n === 1 ? '' : 's'} moved to it` : ''}.`);
  if (res.appliedToActive && window.onCoreVersionChanged) {
    window.onCoreVersionChanged(`Proffieboard Plugin changed to ${jmt}, recompile needed`);
  }
  // Accepted now, so every other plugin version on this computer gets fixed too, without asking.
  await window.checkJmtPluginOffer?.();
  return true;
};

// The Mass Storage offer once the JMT plugin is accepted: this ProffieOS version is set to the
// standard plugin, so switch just this version. Its own remembered choice, jmtSwitchChoice
// (Settings > Remembered choices): Not now asks again next time, Always switches without asking,
// Never stops asking.
window.switchToJmtPlugin = async function switchToJmtPlugin({ versionName, base }) {
  base = coreVersions_normalize(base).replace(/-jmt$/, '');
  const jmt = `${base} JMT`;
  const remembered = await window._jmtRememberedChoice?.('jmtSwitchChoice');
  if (remembered === 'never') return false;
  if (remembered !== 'always') {
    const choice = await window.promptConfirm({
      title: 'Reduce the risk of SD card corruption',
      messageHtml:
        `<p><strong>${_vpEsc(versionName)}</strong> builds with plugin ${_vpEsc(base)}, which uses ` +
        `STMicroelectronics' USB code from 2015. A bug in its Mass Storage handling can corrupt an SD ` +
        `card larger than 4 GB (nearly every card sold today) when a computer reads or writes it. ` +
        `STMicroelectronics fixed this in their own code in 2020, and <strong>${_vpEsc(jmt)}</strong>, ` +
        `already installed, has that fix.</p>`,
      leadText:    'Never switch',
      cancelText:  'Not now',
      middleText:  'Switch',
      confirmText: 'Always switch',
      confirmKind: 'primary',
      closeX:      true,
    });
    if (choice === 'lead') { try { await window.electronAPI.setSetting('jmtSwitchChoice', 'never'); } catch {} }
    if (choice !== 'middle' && choice !== 'confirm') return false;
    if (choice === 'confirm') { try { await window.electronAPI.setSetting('jmtSwitchChoice', 'always'); } catch {} }
  }
  const res = await window.electronAPI.setCoreForVersion(versionName, `${base}-jmt`);
  if (!res || !res.ok) {
    await window.promptConfirm({ title: `Switch to ${jmt}?`, message: (res && res.error) || `Could not switch to ${jmt}.`,
                                 confirmText: 'OK', confirmKind: 'primary', hideCancel: true });
    return false;
  }
  window.showToast?.(`${versionName} now builds with ${jmt}.`);
  if (res.appliedToActive) window.onCoreVersionChanged?.(`Proffieboard Plugin changed to ${jmt}, recompile needed`);
  else window._refreshSelectedVersionJmtState?.();
  if (_vpSelected && _vpSelected.name === versionName && document.getElementById('vp-core-body')) {
    _vpRenderCoreSection(_vpSelected);
  }
  return true;
};

// Making a JMT version, shown the way a plugin install is: the status bar, the locked Compile and
// selector, and in OS Versions the phase line with the moving bar.
async function _vpJmtUpgradeWithProgress(base) {
  const jmt = `${base} JMT`;
  window._coreInstallInFlight = `${base}-jmt`;
  window.updateCompileButton?.();
  window.setToolchainBusy?.(`Installing Proffieboard Plugin ${jmt}...`);
  const sel    = document.getElementById('vp-core-select');
  const status = document.getElementById('vp-core-status');
  if (sel) sel.disabled = true;
  if (status) {
    status.innerHTML =
      `<span id="vp-core-phase" style="color:var(--c-text-dim);">${_VP_PHASE.installing} ${_vpEsc(jmt)}…</span>` +
      `<span class="vp-wait-track"><div class="bm-bar-knightrider"></div></span>`;
  }
  const stopPhase = window.electronAPI.onCoreInstallProgress?.(({ phase }) => {
    const t = document.getElementById('vp-core-phase');
    if (t && phase && _VP_PHASE[phase]) t.textContent = `${_VP_PHASE[phase]} ${jmt}…`;
  });
  let res = null;
  try { res = await window.electronAPI.upgradeToJmtPlugin(base); }
  catch (e) { res = { ok: false, error: e && e.message }; }
  finally {
    try { stopPhase?.(); } catch {}
    window._coreInstallInFlight = null;
    window.updateCompileButton?.();
    window.clearToolchainBusy?.();
    if (_vpSelected && document.getElementById('vp-core-body')) _vpRenderCoreSection(_vpSelected);
  }
  return res;
}

// Why a JMT version made at startup could not be made, in plain words. The raw error names folders
// and checks; it stays in main's record, and this says what happened and what still works. [B-677]
function _vpJmtFailureWords(base, error) {
  const jmt = `${base} JMT`;
  const why = /compiler it would share/i.test(String(error || ''))
    ? `the compiler it shares with ${base} is not the official release, so it was left alone`
    : 'something went wrong while adding it';
  return `Could not add ${jmt}: ${why}. ${base} works as before, and Install JMT Patch in OS Versions tries again.`;
}

// Accepted once: every stock plugin on this computer without its JMT version gets one, no question.
// Not yet accepted: asked only on a first run of JMT Studio (opts.ask), once the plugin is set up;
// everyone else first meets the offer when they pick a Mass Storage USB type.
window.checkJmtPluginOffer = async function checkJmtPluginOffer(opts = {}) {
  let st; try { st = await window.electronAPI.jmtPluginOfferState(); } catch { return; }
  if (!st || (!st.accepted && !(opts.ask && st.freshInstall))) return;
  for (const base of (st && st.due) || []) {
    if (st.accepted) {
      // Already said yes once: a plugin added since gets its JMT version as the default, no question.
      const res = await _vpJmtUpgradeWithProgress(base);
      if (res && res.ok) {
        window.showToast?.(`${base} JMT added and set as the default for ${base}.`);
        if (res.appliedToActive) window.onCoreVersionChanged?.(`Proffieboard Plugin changed to ${base} JMT, recompile needed`);
      } else {
        // Said once: main records the failure, so this base is not tried again at startup until
        // the JMT fix or JMT Studio changes. [B-677]
        window.showToast?.(_vpJmtFailureWords(base, res && res.error), { kind: 'error', durationMs: 12000 });
      }
    } else {
      // ONE question covers every plugin version on this computer: a yes
      // fixes them all (offerJmtPlugin comes back here as accepted), a no is recorded for all.
      const yes = await window.offerJmtPlugin({ base, reason: 'first' });
      if (!yes) for (const b of st.due) { try { await window.electronAPI.jmtPluginOfferAnswered(b); } catch {} }
      return;
    }
  }
};
