// The card's record (jmt-studio-manifest.json) is kept on removable media only: created there if
// absent, updated if present, by every door that writes a font, common or tracks folder. A
// destination that is not removable gets no write; a record already there is still read. [B-673]
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const D = require(path.join(ROOT, 'exportDestination'));
const P = require(path.join(ROOT, 'exportProvenance'));
const sync = require(path.join(ROOT, 'sfSyncManifest'));
let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}
const dirs = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-b673-')); dirs.push(d); return d; };

(async () => {
  console.log('1. the rule');
  const real = D.driveKind;
  for (const [kind, want, label] of [
    [{ removable: true, kind: 'removable' }, true, 'removable keeps the record'],
    [{ removable: false, kind: 'fixed' }, false, 'not removable writes no record'],
    [null, true, 'cannot tell keeps the record'],
  ]) {
    D.driveKind = async () => kind;
    check(label, (await D.keepsSyncRecord('X:\\')) === want);
  }
  D.driveKind = async () => { throw new Error('probe failed'); };
  check('a failed probe counts as cannot tell', (await D.keepsSyncRecord('X:\\')) === true);
  D.driveKind = real;

  console.log('2. the SD Export provenance write follows it');
  {
    const dest = tmp();
    P.writeProvenance({ destDir: dest, fontCount: 1, keepRecord: false });
    check('not removable: no record is created', !fs.existsSync(sync.manifestPath(dest)));
    const dest2 = tmp();
    P.writeProvenance({ destDir: dest2, fontCount: 1, keepRecord: true });
    check('removable: the record is created', fs.existsSync(sync.manifestPath(dest2)));
    const before = fs.readFileSync(sync.manifestPath(dest2), 'utf8');
    P.writeProvenance({ destDir: dest2, fontCount: 2, keepRecord: false });
    check('not removable: a record already there is left as it was',
      fs.readFileSync(sync.manifestPath(dest2), 'utf8') === before);
  }

  console.log('3. wiring');
  const main = fs.readFileSync(path.join(ROOT, 'main.js'), 'utf8');
  const commit = main.slice(main.indexOf("ipcMain.handle('syncManifest:commit'"), main.indexOf("ipcMain.handle('provenance:write'"));
  check('every record write from a door goes through the commit handler, which checks first',
    /if \(!\(await _keepsSyncRecord\(destDir\)\)\) return \{ ok: true, wrote: false, notRemovable: true \};[\s\S]*mergeItems/.test(commit));
  check('the provenance write is told whether to keep the record',
    /keepRecord: await _keepsSyncRecord\(params\.destDir\)/.test(main));
  const writers = ['soundFontEntries.js', 'soundFontCommon.js', 'soundFontSharedTracks.js', 'main.js', 'exportProvenance.js']
    .filter((f) => /sync(Manifest'\))?\.(write|mergeItems?|forgetItem)\(/i.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
  check('the record is written only by the commit handler and the provenance write',
    JSON.stringify(writers.sort()) === JSON.stringify(['exportProvenance.js', 'main.js']), JSON.stringify(writers));

  const h = fs.readFileSync(path.join(ROOT, 'renderer', 'index.html'), 'utf8');
  check('Export font folder no longer turns the record off', !/syncManifest: false/.test(h));
  const font = h.slice(h.indexOf("const _rec = new Map(), _recComplete = new Set();"), h.indexOf('onCompleted: async () => {', h.indexOf("const _rec = new Map(), _recComplete = new Set();")));
  check('font door: the compare\'s observations are kept', /_rec\.set\(nm, mm\.observed\);/.test(font));
  check('font door: a finished font records what the copy wrote', /_rec\.set\(_one\.observedItem, _one\.observed\);/.test(font));
  check('font door: a font that did not finish records nothing', /_rec\.delete\(nm\); _recComplete\.delete\(nm\);\s*if \(_one && _one\.canceled\)/.test(font));
  check('font door: committed after the copies, and when the user backs out',
    /\}\s*await _commitRec\(\);/.test(font) && /if \(_picked === null\) \{ await _commitRec\(\); return null; \}/.test(font));
  const cmn = h.slice(h.indexOf("let _recObs = null, _recComplete = false;"), h.indexOf('onCompleted: async () => {', h.indexOf("let _recObs = null, _recComplete = false;")));
  check('common door: the compare\'s observations are kept', /_recObs = m\.observed; _recComplete = m\.complete === true;/.test(cmn));
  check('common door: the copy\'s observations replace them, and a stop or failure records nothing',
    /_recObs = \(r && r\.ok && !r\.canceled && Array\.isArray\(r\.observed\)\) \? r\.observed : null;/.test(cmn));
  check('common door: committed after the copy and on backing out',
    /await _commitRec\(\);\s*return r;/.test(cmn) && /if \(picked === null\) \{ await _commitRec\(\); return null; \}/.test(cmn));

  for (const d of dirs) { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} }
  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})();
