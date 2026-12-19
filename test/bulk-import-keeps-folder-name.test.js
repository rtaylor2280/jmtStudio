// A font brought in under another name than its folder's (renamed in the review) keeps the folder
// name as a former name, so opening a config written for that folder (the card's, typically)
// offers the new name. Any bulk import, however the review was reached: from the card screens,
// from a folder, or from a zip.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..');
const E = require(path.join(ROOT, 'soundFontEntries'));
const B = require(path.join(ROOT, 'soundFontBulkImport'));
let failures = 0;
function check(label, ok, detail) { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`); if (!ok) failures++; }
function wav(p) { const d = Buffer.from(p); const h = Buffer.alloc(44); h.write('RIFF', 0, 'ascii'); h.writeUInt32LE(36 + d.length, 4); h.write('WAVE', 8, 'ascii'); h.write('fmt ', 12, 'ascii'); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36, 'ascii'); h.writeUInt32LE(d.length, 40); return Buffer.concat([h, d]); }
function font(dir, tag) {
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 1; i <= 8; i++) fs.writeFileSync(path.join(dir, `swing${i}.wav`), wav(`${tag}-SW${i}`));
  for (const n of ['font', 'out', 'in', 'clsh', 'blst', 'boot', 'hum']) fs.writeFileSync(path.join(dir, n + '.wav'), wav(tag + '-' + n));
  fs.writeFileSync(path.join(dir, 'config.ini'), 'humStart=1\n');
}
const tmp = (t) => fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-foldername-' + t + '-'));
const metaOf = (ud, n) => { try { return JSON.parse(fs.readFileSync(path.join(E.entriesRoot(ud), n, 'meta.json'), 'utf8')); } catch { return null; } };
const zip = (dir, out) => new Promise((res, rej) => {
  const o = fs.createWriteStream(out); const z = require('archiver')('zip');
  o.on('close', res); z.on('error', rej); z.pipe(o); z.directory(dir, false); z.finalize();
});

async function run(kind) {
  const ud = tmp('ud'), root = tmp('root');
  if (kind === 'zip') {
    const pack = tmp('pack');
    font(pack, 'CARLZIP');
    await zip(pack, path.join(root, 'Carl.zip'));
    try { fs.rmSync(pack, { recursive: true, force: true }); } catch {}
  } else {
    font(path.join(root, 'Carl'), 'CARL' + kind);
  }
  font(path.join(root, 'Vader'), 'VADER' + kind);
  const plan = B.scanForBulkImport({ rootDir: root }).plan;
  if (kind === 'card') plan.fromSdCard = true;
  for (const s of plan.sources) if (path.basename(s.absPath).replace(/\.zip$/i, '') === 'Carl') s.guidedName = 'Cal_Kestis';
  const r = await B.runBulkImport({ plan, userData: ud });
  const out = { r, cal: metaOf(ud, 'Cal_Kestis'), vader: metaOf(ud, 'Vader') };
  for (const d of [ud, root]) try { fs.rmSync(d, { recursive: true, force: true }); } catch {}
  return out;
}

(async () => {
  for (const [kind, label] of [['card', 'from the card screens'], ['folder', 'from a folder'], ['zip', 'from a zip']]) {
    console.log(label);
    const { r, cal, vader } = await run(kind);
    check('both fonts came in', r && r.summary && r.summary.imported.length === 2 && !r.summary.failed.length, JSON.stringify(r && r.summary && r.summary.failed));
    check('the renamed font is Cal_Kestis', !!cal);
    check('and remembers its folder was Carl', cal && JSON.stringify(cal.formerNames) === '["Carl"]', JSON.stringify(cal && cal.formerNames));
    check('a font kept under its folder name has no former names', vader && !vader.formerNames, JSON.stringify(vader && vader.formerNames));
  }
  console.log(failures ? `\n${failures} FAILED` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
