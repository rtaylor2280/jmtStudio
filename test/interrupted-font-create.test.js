// A font folder a kill left half made is removed at the next start-up, and the pool files only it
// linked are released after it [B-502].
//
// A real library in a temp folder, with real hardlinks into the pool, run in the start-up order
// main.js uses: sweepInterruptedCreates, then releasePoolOrphans. The pool's link counts are read
// with fs.statSync beside each result, so the check does not rest on the code under test.
//
// Run: node test/interrupted-font-create.test.js
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const entries = require('../soundFontEntries');
const contentIndex = require('../soundFontContentIndex');

let failed = 0;
const ok = (name, cond, why) => {
  if (!cond) failed++;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}` + (cond || !why ? '' : `\n       ${why}`));
};

const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'b502-'));
const lib = path.join(userData, 'soundFonts', 'library');
const pool = path.join(userData, 'soundFonts', 'pool');
fs.mkdirSync(lib, { recursive: true });
fs.mkdirSync(pool, { recursive: true });

const poolFile = (name, text) => { const p = path.join(pool, name); fs.writeFileSync(p, text); return p; };
const linkInto = (from, dir, name) => { fs.mkdirSync(dir, { recursive: true }); fs.linkSync(from, path.join(dir, name)); };
const nlink = (p) => fs.statSync(p).nlink;

// Half made: marker, files linked from the pool, no meta.json.
const pHalf = poolFile('half.wav', 'only the half-made font uses this');
linkInto(pHalf, path.join(lib, 'HalfMade'), 'hum.wav');
fs.writeFileSync(path.join(lib, '.creating-HalfMade'), '');

// Finished before the kill: marker and meta.json.
const pDone = poolFile('done.wav', 'the finished font uses this');
linkInto(pDone, path.join(lib, 'Finished'), 'hum.wav');
fs.writeFileSync(path.join(lib, 'Finished', 'meta.json'), JSON.stringify({ name: 'Finished' }));
fs.writeFileSync(path.join(lib, '.creating-Finished'), '');

// Healthy, never marked.
const pHealthy = poolFile('healthy.wav', 'a healthy font uses this');
linkInto(pHealthy, path.join(lib, 'Healthy'), 'hum.wav');
fs.writeFileSync(path.join(lib, 'Healthy', 'meta.json'), JSON.stringify({ name: 'Healthy' }));

// No meta.json and no marker (as from before this change): never touched.
const pOld = poolFile('old.wav', 'an unmarked folder uses this');
linkInto(pOld, path.join(lib, 'Unmarked'), 'hum.wav');

// A marker whose folder is already gone.
fs.writeFileSync(path.join(lib, '.creating-Gone'), '');

console.log('before');
ok('the half-made font holds its pool file (nlink 2)', nlink(pHalf) === 2, String(nlink(pHalf)));

console.log('start-up, in main.js order');
const sw = entries.sweepInterruptedCreates(userData);
const pr = contentIndex.releasePoolOrphans(userData);

ok('the half-made folder is removed', !fs.existsSync(path.join(lib, 'HalfMade')));
ok('and reported by name', sw.removed.length === 1 && sw.removed[0] === 'HalfMade', JSON.stringify(sw));
ok('its pool file is released after it', !fs.existsSync(pHalf) && pr.removed === 1, JSON.stringify(pr));
ok('a font finished before the kill stays', fs.existsSync(path.join(lib, 'Finished', 'meta.json'))
  && fs.existsSync(path.join(lib, 'Finished', 'hum.wav')));
ok('and its pool file stays linked (nlink 2)', fs.existsSync(pDone) && nlink(pDone) === 2);
ok('a healthy font is untouched', fs.existsSync(path.join(lib, 'Healthy', 'hum.wav')) && nlink(pHealthy) === 2);
ok('an unmarked folder with no meta.json is untouched', fs.existsSync(path.join(lib, 'Unmarked', 'hum.wav')) && nlink(pOld) === 2);
ok('every marker is gone', fs.readdirSync(lib).filter(f => f.startsWith('.creating-')).length === 0,
  fs.readdirSync(lib).join(', '));
ok('a second start-up finds nothing', entries.sweepInterruptedCreates(userData).removed.length === 0);

console.log('the markers are written and cleared around the build');
const S = fs.readFileSync(path.join(__dirname, '..', 'soundFontEntries.js'), 'utf8').replace(/\r\n/g, '\n');
const create = S.slice(S.indexOf('async function createEntry('), S.indexOf('\n}\n', S.indexOf('async function createEntry(')));
ok('createEntry marks before it makes the folder', /_markCreating\(root, entryName\);\n    fs\.mkdirSync\(entryDir/.test(create));
ok('createEntry clears it right after meta.json', /writeFileSync\(path\.join\(entryDir, 'meta\.json'\)[^\n]*\n    _clearCreating\(root, entryName\);/.test(create));
ok('createEntry clears it on failure', /rmSync\(entryDir[^\n]*\n    _clearCreating\(root, entryName\);/.test(create));

console.log('duplicate (real call): marker cleared, meta.json written last, original untouched');
fs.mkdirSync(path.join(lib, 'Orig', 'swng'), { recursive: true });
fs.writeFileSync(path.join(lib, 'Orig', 'hum.wav'), 'hum');
fs.writeFileSync(path.join(lib, 'Orig', 'swng', 'swng1.wav'), 'swing');
fs.writeFileSync(path.join(lib, 'Orig', 'meta.json'), JSON.stringify({ schemaVersion: 1, entryUuid: 'orig-uuid', name: 'Orig' }));
(async () => {
  const d = await entries.duplicateEntry({ userData, sourceName: 'Orig', newName: 'Orig_2' });
  ok('the duplicate is made', d && d.ok, JSON.stringify(d));
  ok('it has its own meta.json', JSON.parse(fs.readFileSync(path.join(lib, 'Orig_2', 'meta.json'), 'utf8')).entryUuid !== 'orig-uuid');
  ok('its files are links to the original', nlink(path.join(lib, 'Orig', 'hum.wav')) === 2);
  ok('the original meta.json is not linked to it', nlink(path.join(lib, 'Orig', 'meta.json')) === 1);
  ok('no marker is left', !fs.existsSync(path.join(lib, '.creating-Orig_2')));
  const dup = S.slice(S.indexOf('async function duplicateEntry('), S.indexOf('\n}\n', S.indexOf('async function duplicateEntry(')));
  ok('the copy skips the original meta.json, so a half-made duplicate has none',
    /if \(sd === srcDir && ent\.name === 'meta\.json'\) continue;/.test(dup));
  ok('duplicate marks before it copies', /_markCreating\(root, sanitized\);\n      walkCopy\(srcDir, destDir\);/.test(dup));

  try { fs.rmSync(userData, { recursive: true, force: true }); } catch {}
  console.log(failed ? `\n${failed} FAILED` : '\nall passed');
  process.exit(failed ? 1 : 0);
})();
