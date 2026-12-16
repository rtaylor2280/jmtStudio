// An export of a source the library already holds brings back the customized copies it is missing. [B-824]
//
// Before: the duplicate check found the source, threw the export's customized payload away, and the only way to
// get a deleted customized font back was to import the export again as a second source. Now each customized copy
// is checked by content against what that source already has: present means duplicate, missing comes back onto
// the source already held (fonts as review rows on a single import, common folders on arrival).
//
// Runs the real importSource on a real export layout, folder and zip, so the duplicate exits themselves are what
// is under test, not a fixture handed to the helper.
'use strict';

const fs   = require('fs');
const os   = require('os');
const path = require('path');

const E = require('../soundFontEntries');
const S = require('../soundFontSources');
const curation = require('../soundFontCuration');

let failures = 0;
function check(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); return; }
  failures++;
  console.log(`  FAIL ${label}${detail ? ` - ${detail}` : ''}`);
}
function write(root, files) {
  for (const [rel, body] of Object.entries(files)) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body);
  }
}
// A minimal valid PCM wav whose data is `tag`, so import keeps it (damaged wavs are stripped).
function wav(tag) {
  const data = Buffer.from(String(tag).padEnd(64, '.'));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const d of fs.readdirSync(src, { withFileTypes: true })) {
    const a = path.join(src, d.name), b = path.join(dst, d.name);
    if (d.isDirectory()) copyDir(a, b); else fs.copyFileSync(a, b);
  }
}
function zipDir(srcDir, zipPath) {
  return new Promise((resolve, reject) => {
    const archiver = require('archiver');
    const out = fs.createWriteStream(zipPath);
    const z = archiver('zip');
    out.on('close', resolve); z.on('error', reject);
    z.pipe(out);
    // Every file by its relative path, dot-files included: the sidecar and payload must ride.
    const walk = (dir, rel) => {
      for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
        const r = rel ? `${rel}/${d.name}` : d.name;
        if (d.isDirectory()) walk(path.join(dir, d.name), r);
        else z.file(path.join(dir, d.name), { name: r });
      }
    };
    walk(srcDir, '');
    z.finalize();
  });
}
const sourceDirs = (ud) => fs.readdirSync(S.sourcesRoot(ud)).filter((n) => fs.existsSync(path.join(S.sourcesRoot(ud), n, 'meta.json')));

(async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-b824-exp-'));
  const ud = path.join(root, 'userData');
  const vendor = path.join(root, 'Vendor Bundle');
  write(vendor, {
    'Ahsoka/hum.wav': wav('VENDOR-HUM'), 'Ahsoka/swing1.wav': wav('VENDOR-SWING'), 'Obiwan/hum.wav': wav('OTHER-FONT'),
  });
  const imp = await S.importSource({ userData: ud, sourcePath: vendor, originalName: 'Vendor Bundle', metadata: {} });
  check('the vendor source is stored', imp && imp.ok && !imp.isDuplicate, JSON.stringify(imp && imp.error));
  const src = imp.uuid;
  await S.ensureSourceManifest(ud, src);
  for (const [cand, name] of [['Ahsoka', 'Ahsoka'], ['Obiwan', 'Obiwan']]) {
    const r = await E.createEntry({ userData: ud, sourceUuid: src, candidate: { path: cand, name: cand }, name });
    check(`entry ${name} created`, r && r.ok, r && r.error);
  }
  // Customize Ahsoka. Remove before rewriting: the entry's files are links into the source.
  const ad = path.join(E.entriesRoot(ud), 'Ahsoka');
  fs.rmSync(path.join(ad, 'hum.wav'));
  fs.writeFileSync(path.join(ad, 'hum.wav'), wav('MY-EDITED-HUM-BYTES-LONGER'));
  fs.writeFileSync(path.join(ad, 'extra.wav'), wav('MY-NEW-FILE'));
  try { E.recomputeEntryContentHash(ud, 'Ahsoka'); } catch {}

  // The export: the vendor tree plus our sidecar and payload, as an export folder carries them.
  const payload = curation.buildForSource(ud, src, 'test', {});
  check('the export carries one customized font', payload && payload.customized && payload.customized.length === 1);
  const exp = path.join(root, 'export', 'Vendor Bundle');
  copyDir(vendor, exp);
  const w = curation.writeIntoTree(exp, payload);
  check('the payload is written into the export', w && w.ok && w.customizedWritten === 1, JSON.stringify(w));
  const zipPath = path.join(root, 'export', 'Vendor Bundle.zip');
  await zipDir(exp, zipPath);

  const before = sourceDirs(ud).length;

  console.log('the customized copy is still in the library: a plain duplicate');
  for (const [label, p] of [['folder', exp], ['zip', zipPath]]) {
    const r = await S.importSource({ userData: ud, sourcePath: p, originalName: path.basename(p), metadata: {}, deferCustomized: true });
    check(`${label}: recognized as the source already held`, r && r.ok && r.isDuplicate && r.uuid === src, JSON.stringify(r && { ok: r.ok, isDuplicate: r.isDuplicate, uuid: r.uuid, error: r.error }));
    check(`${label}: nothing pending, it is a 100% duplicate`, r && !r.customizedPending && !r.curationTmp,
      JSON.stringify(r && r.customizedPending));
  }

  console.log('the customized copy was deleted: it comes back onto the source already held');
  await E.deleteEntry(ud, 'Ahsoka');
  check('Ahsoka is gone', !E.findEntryByName(ud, 'Ahsoka'));
  // Zip first: the folder pass commits the restore, after which the zip has nothing missing.
  for (const [label, p] of [['zip', zipPath], ['folder', exp]]) {
    const r = await S.importSource({ userData: ud, sourcePath: p, originalName: path.basename(p), metadata: {}, deferCustomized: true });
    check(`${label}: still the source already held`, r && r.ok && r.isDuplicate && r.uuid === src);
    const pend = (r && r.customizedPending) || [];
    check(`${label}: the deleted customized font is pending, by name`, pend.length === 1 && pend[0].name === 'Ahsoka',
      JSON.stringify(pend));
    check(`${label}: its payload is handed over, not dropped`, r && r.curationTmp && r.curationPayloadDir
      && fs.existsSync(path.join(r.curationPayloadDir, '.jmt-curation')));
    // The commit restores from THIS export's list, not the record the held source kept from its own import.
    const sc = r && r.curationTmp && path.join(r.curationTmp, 'sidecar.json');
    check(`${label}: the export's own sidecar rides with the payload`, sc && fs.existsSync(sc)
      && JSON.parse(fs.readFileSync(sc, 'utf8')).customized.length === payload.customized.length);
    if (label === 'folder') {
      // The review's commit: the restore lands on the source already held.
      const rr = await curation.restoreCustomizedEntries(ud, src, payload, r.curationPayloadDir, pend.map((x) => ({ index: x.index, name: x.name })));
      check('folder: restored under its own name', rr && rr.ok && rr.names && rr.names[0] === 'Ahsoka', JSON.stringify(rr));
      const m = JSON.parse(fs.readFileSync(path.join(E.entriesRoot(ud), 'Ahsoka', 'meta.json'), 'utf8'));
      check('folder: on the source already held', m.sourceUuid === src, m.sourceUuid);
      check('folder: with the EDITED bytes', fs.readFileSync(path.join(E.entriesRoot(ud), 'Ahsoka', 'hum.wav')).equals(wav('MY-EDITED-HUM-BYTES-LONGER')));
    }
    try { fs.rmSync(r.curationTmp, { recursive: true, force: true }); } catch {}
  }

  console.log('after the restore, the export is a 100% duplicate again');
  {
    const r = await S.importSource({ userData: ud, sourcePath: zipPath, originalName: 'Vendor Bundle.zip', metadata: {}, deferCustomized: true });
    check('zip: nothing pending', r && r.isDuplicate && !r.customizedPending, JSON.stringify(r && r.customizedPending));
  }
  const after = sourceDirs(ud).length;
  check('no second source was stored by any of it', after === before, `${before} -> ${after}`);

  // The helper on its own: present by content even under another name.
  console.log('matched by content, not by name');
  fs.renameSync(path.join(E.entriesRoot(ud), 'Ahsoka'), path.join(E.entriesRoot(ud), 'Ahsoka_renamed'));
  const pr = path.join(root, 'payload-check');
  copyDir(exp, pr);
  const miss = await curation.missingCustomized(ud, src, payload, pr);
  check('a renamed customized copy still counts as present', Array.isArray(miss) && miss.length === 0, JSON.stringify(miss));
  // On a fresh import the same check runs against the whole library: a customized copy you already have (here
  // under another name) starts unticked and names where it is.
  const pres = await curation.presentCustomized(ud, payload, pr);
  check('a customized copy already in the library is found anywhere, by content', pres.get(0) === 'Ahsoka_renamed', JSON.stringify([...pres]));
  {
    const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
    check('such a row starts unticked and says where it is', /<input type="checkbox" class="cand-check" \$\{pc\.present \? '' : 'checked'\}>/.test(html)
      && /Already in your library as \$\{_sfEscape\(pc\.present\)\}\. Tick it to add a copy\./.test(html));
    check('a font you have from the source under review is a copy row, not locked', /if \(isAlready && !isDuplicate\) \{/.test(html)
      && /nameVal = alreadyName;\s*rowCopyName = _suggestCopyName\(alreadyName\);/.test(html) && /Tick it to add a copy\.`;/.test(html)
      && /if \(check\.checked && name\.value === row\.dataset\.ownname\) name\.value = row\.dataset\.copyname;/.test(html));
  }
  // Two identical customized copies in the export (Father_ROTJ and Father_ROTJ_2): one in the library
  // answers for one of them, never both.
  {
    copyDir(path.join(pr, '.jmt-curation', 'customized', '0'), path.join(pr, '.jmt-curation', 'customized', '1'));
    const r0 = payload.customized[0];
    const twin = { ...payload, customized: [r0, { ...r0, dir: '.jmt-curation/customized/1', entryName: 'Ahsoka_2',
      curation: { ...(r0.curation || {}), name: 'Ahsoka_2' } }] };
    const m2 = await curation.missingCustomized(ud, src, twin, pr);
    check('identical copies: one held, one missing', Array.isArray(m2) && m2.length === 1, JSON.stringify(m2));
  }

  // The Father case: the source came in as a ZIP, and its export is a FOLDER. Their hashes differ, so the folder
  // route has to recognize it by the export's own record of the source, as the zip route always did.
  console.log('a folder export of a source that came in as a zip');
  {
    const ud2 = path.join(root, 'userData2');
    const vzip = path.join(root, 'Vendor Bundle.zip');
    await zipDir(vendor, vzip);
    const i2 = await S.importSource({ userData: ud2, sourcePath: vzip, originalName: 'Vendor Bundle.zip', metadata: {} });
    check('the zip source is stored', i2 && i2.ok && !i2.isDuplicate);
    // A font built from it, as in a real library: a source with none is swept as an orphan.
    const e2 = await E.createEntry({ userData: ud2, sourceUuid: i2.uuid, candidate: { path: 'Obiwan', name: 'Obiwan' }, name: 'Obiwan' });
    check('a font is built from it', e2 && e2.ok, e2 && e2.error);
    const p2 = curation.buildForSource(ud2, i2.uuid, 'test', {});
    const exp2 = path.join(root, 'export2', 'Vendor Bundle');
    copyDir(vendor, exp2);
    curation.writeIntoTree(exp2, p2);
    const r = await S.importSource({ userData: ud2, sourcePath: exp2, originalName: 'Vendor Bundle', metadata: {}, deferCustomized: true });
    check('the folder export is recognized as that source', r && r.ok && r.isDuplicate && r.uuid === i2.uuid,
      JSON.stringify(r && { isDuplicate: r.isDuplicate, uuid: r.uuid, want: i2.uuid }));
  }

  // A bundle join never takes an export's sidecar or payload in as content.
  console.log('joining a piece screens out an export\'s own files');
  {
    const j = await S.addToSource({ userData: ud, uuid: src, members: [exp] });
    check('the join succeeds', j && j.ok, j && j.error);
    const joined = path.join(S.sourcesRoot(ud), src, 'source', j.added[0].as);
    check('no sidecar in the joined piece', !fs.existsSync(path.join(joined, curation.SIDECAR_NAME)));
    check('no payload in the joined piece', !fs.existsSync(path.join(joined, curation.PAYLOAD_DIR)));
    check('the vendor files did join', fs.existsSync(path.join(joined, 'Ahsoka', 'hum.wav')));
    // The join changed the source's content, and what arrived first is still recognized.
    const again = await S.importSource({ userData: ud, sourcePath: zipPath, originalName: 'Vendor Bundle.zip', metadata: {}, deferCustomized: true });
    check('after a join, an export made before it still finds the source', again && again.isDuplicate && again.uuid === src,
      JSON.stringify(again && { isDuplicate: again.isDuplicate, uuid: again.uuid }));
    const vagain = await S.importSource({ userData: ud, sourcePath: vendor, originalName: 'Vendor Bundle', metadata: {} });
    check('and so does the original download', vagain && vagain.isDuplicate && vagain.uuid === src,
      JSON.stringify(vagain && { isDuplicate: vagain.isDuplicate, uuid: vagain.uuid }));
  }

  {
    // A review row carries the record's own index into the export's customized list, never its position
    // among the pending rows: with only Father_ROTJ_2 (record 2) pending, position 0 restored Father.
    const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
    check('a customized row carries the record index', /data-kind="customized" data-cidx="\$\{pc\.index\}"/.test(html)
      && !/data-cidx="\$\{ci\}"/.test(html));
  }
  {
    const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
    const h = main.slice(main.indexOf("ipcMain.handle('sources:restoreCustomized'"), main.indexOf("ipcMain.handle('sources:discardCustomized'"));
    check('the restore handler reads the sidecar in the temp dir before the source\'s record',
      h.length > 0 && h.indexOf("pathR.join(curationTmp, 'sidecar.json')") > 0
      && h.indexOf("pathR.join(curationTmp, 'sidecar.json')") < h.indexOf('meta && meta.curation'));
  }

  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
