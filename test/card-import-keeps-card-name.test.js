// A font brought in from a card under another name (renamed in the review) keeps the card's folder
// name as a former name, so opening the card's config offers the new name. Only a card import:
// a folder or a download renamed the same way records nothing.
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
const tmp = (t) => fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-cardname-' + t + '-'));
const metaOf = (ud, n) => JSON.parse(fs.readFileSync(path.join(E.entriesRoot(ud), n, 'meta.json'), 'utf8'));

async function run(fromSdCard) {
  const ud = tmp('ud'), card = tmp('card');
  font(path.join(card, 'Carl'), 'CARL' + fromSdCard);
  font(path.join(card, 'Vader'), 'VADER' + fromSdCard);
  const plan = B.scanForBulkImport({ rootDir: card }).plan;
  if (fromSdCard) plan.fromSdCard = true;
  for (const s of plan.sources) if (path.basename(s.absPath) === 'Carl') s.guidedName = 'Cal_Kestis';
  const r = await B.runBulkImport({ plan, userData: ud });
  return { ud, card, r };
}

(async () => {
  console.log('from a card');
  {
    const { ud, card, r } = await run(true);
    check('both fonts came in', r && r.summary && r.summary.imported.length === 2 && !r.summary.failed.length, JSON.stringify(r && r.summary && r.summary.failed));
    let cal = null, vader = null;
    try { cal = metaOf(ud, 'Cal_Kestis'); } catch {}
    try { vader = metaOf(ud, 'Vader'); } catch {}
    check('the renamed font is Cal_Kestis', !!cal);
    check('and remembers the card named it Carl', cal && JSON.stringify(cal.formerNames) === '["Carl"]', JSON.stringify(cal && cal.formerNames));
    check('a font kept under its card name has no former names', vader && !vader.formerNames, JSON.stringify(vader && vader.formerNames));
    for (const d of [ud, card]) try { fs.rmSync(d, { recursive: true, force: true }); } catch {}
  }
  console.log('from a folder, not a card');
  {
    const { ud, card } = await run(false);
    let cal = null;
    try { cal = metaOf(ud, 'Cal_Kestis'); } catch {}
    check('the renamed font records nothing', cal && !cal.formerNames, JSON.stringify(cal && cal.formerNames));
    for (const d of [ud, card]) try { fs.rmSync(d, { recursive: true, force: true }); } catch {}
  }
  console.log(failures ? `\n${failures} FAILED` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
