// A piece of a bundle you already hold, arriving in a bulk run, is already in your library.
//
// The other direction (a piece first, the bundle after) was covered; this one was not. With the whole bundle held,
// importing its color zips one by one offered each as a piece to join the bundle, although every file of it was
// already there. [B-824]
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const B = require('../soundFontBulkImport.js');
const S = require('../soundFontSources.js');
const fh = require('../soundFontFileHash.js');
const FC = require('../fontCatalogue.js');

let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}
const dirs = [];
const tmp = (n) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), `jmt-bph-${n}-`)); dirs.push(d); return d; };
function wav(tag) {
  const data = Buffer.from(String(tag).padEnd(512, '.'));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
const SOUNDS = ['hum', 'font', 'in', 'out', 'clsh1', 'clsh2', 'swng1', 'swng2', 'blst1', 'boot'];
// A color zip as the vendor ships it: both fonts inside one archive, so it is one piece.
function zipOf(dir, out) {
  return new Promise((resolve, reject) => {
    const a = require('archiver')('zip', { zlib: { level: 1 } });
    const o = fs.createWriteStream(out);
    o.on('close', resolve); a.on('error', reject);
    a.pipe(o); a.directory(dir, path.basename(dir)); a.finalize();
  });
}
function font(dir, tag) {
  fs.mkdirSync(dir, { recursive: true });
  for (const s of SOUNDS) fs.writeFileSync(path.join(dir, `${s}.wav`), wav(`${tag}-${s}`));
}

(async () => {
  console.log('the whole bundle held, one of its pieces in a bulk run');
  const ud = tmp('ud');
  // The bundle as held: two fonts in one source.
  const held = path.join(tmp('held'), 'Pack');
  // Each color holds two fonts, as KSith's color zips do (Single and Crossguard), so no one font of yours matches it whole.
  const PARTS = ['Blue/Single', 'Blue/Crossguard', 'Green/Single', 'Green/Crossguard'];
  for (const p of PARTS) font(path.join(held, ...p.split('/')), p.toUpperCase());
  const imp = await S.importSource({ userData: ud, sourcePath: held, originalName: 'Pack', metadata: {} });
  check('precondition: the bundle is in the library', imp && imp.ok, JSON.stringify(imp));
  await S.ensureSourceManifest(ud, imp.uuid);
  // Its fonts, as the library holds them: a source no font uses is cleared as an orphan when a bulk run starts.
  const E = require('../soundFontEntries.js');
  for (const n of PARTS) {
    const e = await E.createEntry({ userData: ud, sourceUuid: imp.uuid, candidate: { path: n, name: n.replace('/', '_') }, name: n.replace('/', '_') });
    check(`precondition: ${n} is a font in the library`, e && e.ok, JSON.stringify(e));
  }
  // A catalog that names both fonts as one maker's bundle.
  const recs = fh.readFileHashManifest(fh.fileHashManifestPath(ud, 'sources', imp.uuid)).records;
  const sounds = (dir) => recs.filter((r) => r.relPath.startsWith(`${dir}/`)).map((r) => [r.relPath.slice(dir.length + 1), r.fileHash.slice(0, 16)]);
  FC.setData({ creators: [{ id: 'maker', name: 'Maker', website: '', fonts: PARTS.map((p) => (
    { id: `maker--${p.replace('/', '-').toLowerCase()}`, name: p.replace('/', '_'), demo: '', store: '', bundle: 'Pack', sounds: sounds(p) })) }] });
  try {
    // The bulk run: the Blue piece alone, as a color zip would hold it.
    const set = tmp('set');
    const stage = tmp('stage');
    for (const p of ['Blue/Single', 'Blue/Crossguard']) font(path.join(stage, ...p.split('/')), p.toUpperCase());
    await zipOf(path.join(stage, 'Blue'), path.join(set, 'Blue.zip'));
    const scan = await B.scanForBulkImport({ rootDir: set });
    check('precondition: the piece is found', scan.ok && scan.plan.sources.length === 1, JSON.stringify(scan.plan && scan.plan.sources.length));
    const an = await B.analyzeBulkImport({ plan: scan.plan, userData: ud }, {});
    const r = (an.results || [])[0] || {};
    check('the piece is already in your library', r.owned === true, JSON.stringify({ owned: r.owned, joinSource: r.joinSource, match: r.match && r.match.label }));
    check('and is not offered as a piece to join', !r.joinSource, JSON.stringify(r.joinSource));
    check('the row says where it is', !!(r.match && /Already in your library, in Pack/.test(r.match.label)), r.match && r.match.label);
    check('it counts as already in your library', an.stats && an.stats.owned === 1 && an.stats.new === 0, JSON.stringify(an.stats));

    // Control: a piece with a file the bundle does not have still joins.
    const set2 = tmp('set2');
    const stage2 = tmp('stage2');
    for (const p of ['Blue/Single', 'Blue/Crossguard']) font(path.join(stage2, ...p.split('/')), p.toUpperCase());
    fs.writeFileSync(path.join(stage2, 'Blue', 'Single', 'swng3.wav'), wav('BLUE-swng3-new'));
    await zipOf(path.join(stage2, 'Blue'), path.join(set2, 'Blue.zip'));
    const scan2 = await B.scanForBulkImport({ rootDir: set2 });
    const an2 = await B.analyzeBulkImport({ plan: scan2.plan, userData: ud }, {});
    const r2 = (an2.results || [])[0] || {};
    check('control: a piece with something new still joins the bundle', !r2.owned && !!r2.joinSource, JSON.stringify({ owned: r2.owned, joinSource: r2.joinSource }));
  } finally {
    FC.useFile(path.join(__dirname, '..', 'fontCatalogueData.json'));
  }

  for (const d of dirs) { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} }
  console.log(failures ? `\n${failures} FAILED` : '\nall passing');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error('THREW', e); process.exit(1); });
