// The style viewer window [B-785]: which library font a door's font name finds, what of the font is
// served to the page (its sounds and config.ini, nothing outside the folder), and the window's size.
//
// Runs the real styleViewer.js against a small library made in a temp folder.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const sv = require('../styleViewer');

let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}

const lib = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-lib-'));
const mk = (rel, text = 'x') => {
  const p = path.join(lib, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
};
mk('Defect/hum.wav'); mk('Defect/clsh/clsh1.wav'); mk('Defect/clsh/clsh2.wav'); mk('Defect/config.ini');
mk('Defect/meta.json', '{}'); mk('Defect/readme.txt'); mk('Defect/font.png');
mk('Renamed/hum.wav'); mk('Renamed/meta.json', JSON.stringify({ formerNames: ['OldName'] }));
mk('secret.wav');

try {
  console.log('1. which font a name finds');
  check('a folder name', sv.resolveFontDir(lib, 'Defect') === path.join(lib, 'Defect'));
  check("a preset's font list takes the first that is in the library", sv.resolveFontDir(lib, 'Defect;common') === path.join(lib, 'Defect')
    && sv.resolveFontDir(lib, 'Missing;Defect') === path.join(lib, 'Defect'));
  check('any case', sv.resolveFontDir(lib, 'defect') === path.join(lib, 'Defect'));
  check("a font's former name", sv.resolveFontDir(lib, 'OldName') === path.join(lib, 'Renamed'));
  check('not in the library, or none given: no font', sv.resolveFontDir(lib, 'Nowhere') === null && sv.resolveFontDir(lib, '') === null);
  check('a library that is not there: no font', sv.resolveFontDir(path.join(lib, 'none'), 'Defect') === null);

  console.log('2. what the page can read');
  const files = sv.listFontFiles(path.join(lib, 'Defect')).sort();
  check('its sounds and config.ini, by forward-slash path; nothing else', JSON.stringify(files) === JSON.stringify(['clsh/clsh1.wav', 'clsh/clsh2.wav', 'config.ini', 'hum.wav']), JSON.stringify(files));
  const dir = path.join(lib, 'Defect');
  check('a sound in a folder', sv.fileInFont(dir, '/clsh/clsh1.wav') === path.join(dir, 'clsh', 'clsh1.wav'));
  check('an encoded name', sv.fileInFont(dir, '/clsh%2Fclsh2.wav') === path.join(dir, 'clsh', 'clsh2.wav'));
  check('outside the font folder is refused', sv.fileInFont(dir, '/../secret.wav') === null && sv.fileInFont(dir, '/..%2Fsecret.wav') === null);
  check('anything but a sound or config.ini is refused', sv.fileInFont(dir, '/meta.json') === null && sv.fileInFont(dir, '/readme.txt') === null);

  console.log('3. the window fits the page');
  const s = sv.contentSizeFor(1100);
  check('the blade area at 2.4 to 1 plus the controls under it', s.width === 1100 && s.height === Math.round((1100 - 22) / 2.4 + 98), JSON.stringify(s));
  check('it opens the viewer site', /^https:\/\/viewer\.jmtfoundry\.com\/$/.test(sv.VIEWER_URL) || !!process.env.JMT_STYLE_VIEWER_URL, sv.VIEWER_URL);

  console.log('4. wiring');
  const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const preload = fs.readFileSync(path.join(__dirname, '..', 'preload.js'), 'utf8');
  check('the scheme is named before the app is ready', main.indexOf("require('./styleViewer').registerScheme(") > 0
    && main.indexOf("require('./styleViewer').registerScheme(") < main.indexOf('app.whenReady()'));
  check('the app asks main to open it, with the library as the place fonts come from',
    /ipcMain\.handle\('styleViewer:open'/.test(main) && /libraryRoot: require\('\.\/soundFontEntries'\)\.entriesRoot\(app\.getPath\('userData'\)\)/.test(main)
    && /openStyleViewer: \(opts\) => invoke\('styleViewer:open', opts\)/.test(preload));
  const src = fs.readFileSync(path.join(__dirname, '..', 'styleViewer.js'), 'utf8');
  check('Escape, or a click back on the app, closes it at once', /input\.key !== 'Escape'\) return;/.test(src) && /\n    closeAtOnce\(\);\n  \}\);/.test(src.replace(/\r\n/g, '\n'))
    && /bw\.on\('blur'/.test(src) && /BrowserWindow\.getFocusedWindow\(\) === parent\) closeAtOnce\(\)/.test(src));
  // [B-791] The X retracts a lit blade first, only when the page can, and never holds up a quit.
  check('the X asks the page to retract first, and closes at once otherwise', /if \(!atOnce && !retracting && _canRetract && !_appQuitting/.test(src)
    && /bw\.webContents\.send\('styleViewer:retract'\)/.test(src) && /setTimeout\(closeAtOnce, 4000\)/.test(src));
  check('the title names the font and that it plays from this computer',
    /'Proffie Style Viewer' \+ \(dir \? ' - ' \+ path\.basename\(dir\) \+ ' \(played from this computer\)' : ''\)/.test(src));
  check("sound plays without a click, and links leave for the browser", /autoplayPolicy: 'no-user-gesture-required'/.test(src)
    && /setWindowOpenHandler/.test(src) && /will-navigate/.test(src));
} finally {
  fs.rmSync(lib, { recursive: true, force: true });
}

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
