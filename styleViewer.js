// The Proffie Style Viewer in its own window: every Test Style in the app opens a style here.
// The viewer is a web page (viewer.jmtfoundry.com); a library font goes with the style when the
// door knows one, served read-only through jmt-font://<token>/ with an index.json of its files.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const VIEWER_URL = process.env.JMT_STYLE_VIEWER_URL || 'https://viewer.jmtfoundry.com/';
const SCHEME = 'jmt-font';
const PARTITION = 'persist:jmt-styleviewer';
// The files the viewer reads from a font: its sounds and its config.ini.
const SERVED = /\.(wav|ini)$/i;

// The library folder for a font named as a preset names it ("Defect" or "Defect;common"):
// the first name that is a library font, by folder name, then any case, then a former name.
function resolveFontDir(libraryRoot, spec) {
  const names = String(spec || '').split(';').map((s) => s.trim()).filter(Boolean);
  if (!names.length || !fs.existsSync(libraryRoot)) return null;
  let folders = null;
  const list = () => folders || (folders = fs.readdirSync(libraryRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory()).map((d) => d.name));
  for (const name of names) {
    if (list().includes(name)) return path.join(libraryRoot, name);
    const lower = name.toLowerCase();
    const anyCase = list().find((f) => f.toLowerCase() === lower);
    if (anyCase) return path.join(libraryRoot, anyCase);
    for (const f of list()) {
      try {
        const meta = JSON.parse(fs.readFileSync(path.join(libraryRoot, f, 'meta.json'), 'utf8'));
        if ((meta.formerNames || []).some((n) => String(n).toLowerCase() === lower)) return path.join(libraryRoot, f);
      } catch {}
    }
  }
  return null;
}

// Every sound and config.ini in a font folder, as forward-slash paths relative to it.
function listFontFiles(dir) {
  const out = [];
  const walk = (d, rel) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(path.join(d, e.name), r);
      else if (SERVED.test(e.name)) out.push(r);
    }
  };
  walk(dir, '');
  return out;
}

// The file a jmt-font:// path names inside the font folder, or null for anything outside it or
// not a sound or config.ini.
function fileInFont(dir, rel) {
  let decoded;
  try { decoded = decodeURIComponent(String(rel || '')).replace(/^\/+/, ''); } catch { return null; }
  if (!decoded || !SERVED.test(decoded)) return null;
  const root = path.resolve(dir);
  const full = path.resolve(root, decoded);
  if (!full.startsWith(root + path.sep)) return null;
  return full;
}

// The viewer's window size for a given width: the blade area at 2.4 to 1 plus the controls
// below it, so the page fills the window with no empty space.
const ASPECT = 2.4;
const GUTTER = 22;       // the page's margin on each side of the blade area, together
const BELOW = 98;        // the button row, the credit line and the margins under the blade area
function contentSizeFor(width) {
  const w = Math.round(width);
  return { width: w, height: Math.round((w - GUTTER) / ASPECT + BELOW) };
}

let _win = null;
const _fonts = new Map();   // token -> font folder, for the font the window was last opened with
let _handled = false;

function _serveFonts(ses) {
  if (_handled) return;
  _handled = true;
  // A GIF recorded in the viewer is saved where the person picks, starting in Downloads with the
  // name the viewer gave it. [B-790]
  ses.on('will-download', (_e, item) => {
    try {
      const { app } = require('electron');
      item.setSaveDialogOptions({
        title: 'Save the GIF',
        defaultPath: path.join(app.getPath('downloads'), item.getFilename()),
        filters: [{ name: 'GIF image', extensions: ['gif'] }],
      });
    } catch {}
  });
  ses.protocol.handle(SCHEME, async (req) => {
    const headers = { 'Access-Control-Allow-Origin': '*' };
    let u;
    try { u = new URL(req.url); } catch { return new Response('', { status: 400, headers }); }
    const dir = _fonts.get(u.hostname);
    if (!dir) return new Response('', { status: 404, headers });
    if (u.pathname === '/index.json') {
      return new Response(JSON.stringify({ files: listFontFiles(dir) }),
        { headers: { ...headers, 'Content-Type': 'application/json' } });
    }
    const full = fileInFont(dir, u.pathname);
    if (!full) return new Response('', { status: 404, headers });
    try {
      const body = await fs.promises.readFile(full);
      const type = /\.wav$/i.test(full) ? 'audio/wav' : 'text/plain';
      return new Response(body, { headers: { ...headers, 'Content-Type': type } });
    } catch {
      return new Response('', { status: 404, headers });
    }
  });
}

// Opens (or reuses) the viewer window with `style`, and `font` when given and in the library.
// `parent` is the app window, `libraryRoot` the sound font library folder. `presets`: opened from a
// preset, so the viewer's keys can step through the presets; `newFont`: stepped to from another
// preset, so the viewer plays the font's font sound and does not ignite. [B-787]
async function open({ parent, style, font, libraryRoot, background, icon, presets, newFont, track }) {
  const { BrowserWindow, session, shell, screen } = require('electron');
  const ses = session.fromPartition(PARTITION);
  _serveFonts(ses);
  _fonts.clear();
  let fontBase = '';
  const dir = font ? resolveFontDir(libraryRoot, font) : null;
  if (dir) {
    const token = crypto.randomBytes(8).toString('hex');
    _fonts.set(token, dir);
    fontBase = `${SCHEME}://${token}/`;
  }
  const url = VIEWER_URL + '?S=' + encodeURIComponent(String(style || ''))
    + (fontBase ? '&font=' + encodeURIComponent(fontBase) : '')
    + (presets ? '&presets=1' : '') + (newFont ? '&newfont=1' : '')
    + (trackInFont(dir, track) ? '&track=' + encodeURIComponent(trackInFont(dir, track)) : '');
  // The window's title names the font that is playing, and that it plays from this computer.
  const title = 'Proffie Style Viewer' + (dir ? ' - ' + path.basename(dir) + ' (played from this computer)' : '');

  // The app dims behind the viewer while it is open. [B-787]
  const tellApp = (open) => { try { if (parent && !parent.isDestroyed()) parent.webContents.send('styleViewer:state', { open }); } catch {} };
  // A preset step goes to the open page in place when it can take one: the hilt and the picture
  // stay up, and only the style and the font change.
  if (newFont && _win && !_win.isDestroyed() && _canSwap) {
    tellApp(true);
    _win.setTitle(title);
    _win.webContents.send('styleViewer:swap', { style: String(style || ''), font: fontBase, track: trackInFont(dir, track) });
    return { ok: true, font: dir ? path.basename(dir) : '', swapped: true };
  }
  if (_win && !_win.isDestroyed()) {
    tellApp(true);
    _canSwap = false;
    _win.setTitle(title);
    await _win.loadURL(url).catch(() => {});
    _win.show();
    _win.focus();
    return { ok: true, font: dir ? path.basename(dir) : '' };
  }
  // Wide enough to see the blade well, within the screen the app is on.
  let bounds = contentSizeFor(1100);
  try {
    const area = screen.getDisplayMatching(parent.getBounds()).workArea;
    const width = Math.max(720, Math.min(1280, Math.round(area.width * 0.7)));
    bounds = contentSizeFor(width);
    if (bounds.height > area.height - 80) bounds = contentSizeFor((area.height - 80 - BELOW) * ASPECT + GUTTER);
    bounds.x = Math.round(area.x + (area.width - bounds.width) / 2);
    bounds.y = Math.round(area.y + (area.height - bounds.height) / 2);
  } catch {}
  const bw = new BrowserWindow({
    parent, ...bounds, useContentSize: true, title,
    autoHideMenuBar: true, ...(icon || {}), backgroundColor: background || '#000000',
    webPreferences: {
      partition: PARTITION, sandbox: true, contextIsolation: true,
      preload: path.join(__dirname, 'styleViewerPreload.js'),
      // The font's sounds play as the page opens, with no click first.
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  _win = bw;
  // It only shows a style, so the app stays usable behind it (a click there closes it, below); it
  // stays out of the taskbar, and the app comes forward when it closes.
  try { bw.setSkipTaskbar(true); } catch {}
  // The window's X retracts a lit blade first and closes when the retraction ends; Escape and a
  // click back on the app close it at once (closeAtOnce). A page that cannot retract, or a
  // retraction that never reports back, closes it at once. [B-791]
  let atOnce = false, retracting = false;
  const closeAtOnce = () => { atOnce = true; if (!bw.isDestroyed()) bw.close(); };
  bw._closeAtOnce = closeAtOnce;
  bw.on('close', (ev) => {
    if (!atOnce && !retracting && _canRetract && !_appQuitting && !(parent && parent.isDestroyed())) {
      ev.preventDefault();
      retracting = true;
      bw.webContents.send('styleViewer:retract');
      setTimeout(closeAtOnce, 4000);
      return;
    }
    try { if (parent && !parent.isDestroyed()) parent.focus(); } catch {}
  });
  bw.on('page-title-updated', (ev) => ev.preventDefault());
  // Links on the page (the credit line) open in the browser; the window stays on the viewer.
  const viewerOrigin = new URL(VIEWER_URL).origin;
  bw.webContents.setWindowOpenHandler(({ url: to }) => {
    if (/^https:\/\//i.test(to)) shell.openExternal(to).catch(() => {});
    return { action: 'deny' };
  });
  bw.webContents.on('will-navigate', (ev, to) => {
    let origin = '';
    try { origin = new URL(to).origin; } catch {}
    if (origin === viewerOrigin) return;
    ev.preventDefault();
    if (/^https:\/\//i.test(to)) shell.openExternal(to).catch(() => {});
  });
  // Dismissed as the app's dialogs are: Escape, or a click back on the app's window. Another
  // program coming forward (a link opening in the browser) leaves it open.
  // With the help sheet open, Escape closes the sheet first. [B-787]
  bw.webContents.on('before-input-event', (ev, input) => {
    if (input.type !== 'keyDown' || input.key !== 'Escape') return;
    ev.preventDefault();
    if (_mouseHeld) { _mouseHeld = false; bw.webContents.send('styleViewer:releaseMouse'); return; }
    if (_helpOpen) { _helpOpen = false; bw.webContents.send('styleViewer:closeHelp'); return; }
    closeAtOnce();
  });
  bw.webContents.on('did-start-navigation', (_e, _url, inPlace, isMainFrame) => { if (isMainFrame && !inPlace) { _helpOpen = false; _mouseHeld = false; _canRetract = false; } });
  // When it loses focus, the window that has it now decides: the app's closes it.
  bw.on('blur', () => {
    setTimeout(() => {
      if (!bw.isDestroyed() && parent && BrowserWindow.getFocusedWindow() === parent) closeAtOnce();
    }, 0);
  });
  bw.on('closed', () => { if (_win === bw) _win = null; _canSwap = false; _canRetract = false; _fonts.clear(); tellApp(false); });
  _canSwap = false;
  tellApp(true);
  await bw.loadURL(url).catch(() => {});
  return { ok: true, font: dir ? path.basename(dir) : '' };
}

// jmt-font:// has to be named before the app is ready, so fetch() can read it from the page.
function registerScheme(protocol) {
  protocol.registerSchemesAsPrivileged([{
    scheme: SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  }]);
}

// A preset's track (a path from the card's top, "OldGlory/tracks/x.wav") as a path inside the
// font folder ("tracks/x.wav"), or '' when it is not in that folder. [B-787]
function trackInFont(dir, track) {
  if (!dir || !track) return '';
  const parts = String(track).replace(/\\/g, '/').split('/').filter(Boolean);
  if (parts.length < 2 || parts.includes('..') || parts[0].toLowerCase() !== path.basename(dir).toLowerCase()) return '';
  return parts.slice(1).join('/');
}

// Set when the page loaded in the viewer window says it takes a swap (styleViewerPreload.js).
let _canSwap = false;
// Whether the page's help sheet is open, as the page last said.
let _helpOpen = false;
// Set when the page says it can retract the blade before the window closes. [B-791]
let _canRetract = false;
function markCanRetract(webContents) { if (isViewer(webContents)) _canRetract = true; }
// The page's retraction has ended: the window closes now.
function closeNow(webContents) { if (isViewer(webContents) && _win._closeAtOnce) _win._closeAtOnce(); }
// While the app quits, the viewer closes at once.
let _appQuitting = false;
try { require('electron').app.on('before-quit', () => { _appQuitting = true; }); } catch {}
function setHelpOpen(webContents, open) { if (isViewer(webContents)) _helpOpen = !!open; }
// Whether the page holds the mouse for a swing (pointer lock), as the page last said. [B-797]
let _mouseHeld = false;
function setMouseHeld(webContents, held) { if (isViewer(webContents)) _mouseHeld = !!held; }
function markCanSwap(webContents) { if (isViewer(webContents)) _canSwap = true; }

// True for the viewer window's page, the only sender a preset step is taken from.
function isViewer(webContents) { return !!(_win && !_win.isDestroyed() && _win.webContents === webContents); }

module.exports = { open, registerScheme, resolveFontDir, listFontFiles, fileInFont, contentSizeFor, isViewer, markCanSwap, markCanRetract, closeNow, setHelpOpen, setMouseHeld, trackInFont, VIEWER_URL };
