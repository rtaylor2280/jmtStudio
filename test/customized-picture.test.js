// A customized copy in an export is already in the library when the library's font holds the same sounds, even
// with its picture at the top of its folder: an export carries the picture separately. Before, the picture made
// the digests differ, so re-importing an export just imported offered to restore its customized font again.
// A picture never makes a font Customized either ([B-511]). [B-824]
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..');
const S = require(path.join(ROOT, 'soundFontSources'));
const E = require(path.join(ROOT, 'soundFontEntries'));
const C = require(path.join(ROOT, 'soundFontCuration'));
let failures = 0;
function check(label, ok, detail) { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`); if (!ok) failures++; }
function wav(p) { const d = Buffer.from(p); const h = Buffer.alloc(44); h.write('RIFF', 0, 'ascii'); h.writeUInt32LE(36 + d.length, 4); h.write('WAVE', 8, 'ascii'); h.write('fmt ', 12, 'ascii'); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36, 'ascii'); h.writeUInt32LE(d.length, 40); return Buffer.concat([h, d]); }
const font = (dir, tag) => { fs.mkdirSync(dir, { recursive: true }); for (const n of ['hum', 'out', 'in', 'clsh', 'swing1', 'swing2']) fs.writeFileSync(path.join(dir, n + '.wav'), wav(`${tag}-${n}`)); };

(async () => {
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-custpic-ud-'));
  const lib = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-custpic-lib-'));
  font(path.join(lib, 'Father'), 'STOCK');
  const src = await S.importSource({ userData: ud, sourcePath: lib, originalName: 'Father', metadata: {} });
  // The customized font in the library: its own sounds, plus its picture at the top of its folder.
  const made = await E.createEntry({ userData: ud, sourceUuid: src.uuid, candidate: { path: 'Father', name: 'Father' }, name: 'Father' });
  const dir = path.join(E.entriesRoot(ud), made.name || 'Father');
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.wav')) fs.rmSync(path.join(dir, f));
  font(dir, 'CUSTOM');
  fs.writeFileSync(path.join(dir, 'father.png'), Buffer.from('PNG-PICTURE'));
  // The export's copy of it: the same sounds, no picture.
  const exp = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-custpic-exp-'));
  font(path.join(exp, '.jmt-curation', 'customized', '0'), 'CUSTOM');
  font(path.join(exp, '.jmt-curation', 'customized', '1'), 'OTHER');
  const payload = { customized: [{ dir: '.jmt-curation/customized/0', entryName: 'Father', curation: { name: 'Father' } },
    { dir: '.jmt-curation/customized/1', entryName: 'Father_Other', curation: { name: 'Father_Other' } }] };
  const missing = await C.missingCustomized(ud, src.uuid, payload, exp);
  check('the copy whose font holds a picture is not missing; the one the library lacks is', JSON.stringify(missing) === '[1]', JSON.stringify(missing));
  const present = await C.presentCustomized(ud, payload, exp);
  check('it is present, under its own name', present.get(0) === (made.name || 'Father') && !present.has(1), JSON.stringify([...present]));
  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
