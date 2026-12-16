// Nothing changes in the library until the review is confirmed. [B-824, rule 6 of the import design]
//
// Two writes this guards: a piece of a bundle the library holds going into that bundle's source, and an
// export's customized common folders coming back on arrival. Each must wait for the review, or a cancel
// leaves the library changed. A join is planned (the review shows it) and applied at Add to Library, and a
// customized common folder is a row like a customized font.
//
// Real importSource / addToSource / commitStagedJoin over real files; the renderer half by its wiring.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const S = require('../soundFontSources');
const C = require('../soundFontCommon');
const curation = require('../soundFontCuration');

let failures = 0;
function check(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); return; }
  failures++;
  console.log(`  FAIL ${label}${detail ? ` - ${detail}` : ''}`);
}
function wav(tag) {
  const data = Buffer.from(String(tag).padEnd(64, '.'));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
function write(root, files) {
  for (const [rel, body] of Object.entries(files)) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body);
  }
}
function tree(dir) {
  const out = [];
  const walk = (d, rel) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(path.join(d, e.name), r); else out.push(r);
    }
  };
  walk(dir, '');
  return out.sort();
}

(async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-b824-staged-'));
  const ud = path.join(root, 'userData');

  console.log('a staged join writes nothing until it is applied');
  {
    const held = path.join(root, 'Bundle');
    write(held, { 'Style_1/hum.wav': wav('S1-HUM'), 'Style_1/swing1.wav': wav('S1-SWING') });
    const a = await S.importSource({ userData: ud, sourcePath: held, originalName: 'Bundle', metadata: {} });
    check('the held source is stored', a && a.ok && !a.isDuplicate);
    // A font built from it, as in a real library: a source with none is swept as an orphan.
    const e1 = await require('../soundFontEntries').createEntry({ userData: ud, sourceUuid: a.uuid, candidate: { path: 'Style_1', name: 'Style_1' }, name: 'Style_1' });
    check('a font is built from it', e1 && e1.ok, e1 && e1.error);
    const heldTree = path.join(S.sourcesRoot(ud), a.uuid, 'source');
    const before = tree(heldTree);
    const metaBefore = fs.readFileSync(path.join(S.sourcesRoot(ud), a.uuid, 'meta.json'), 'utf8');

    // The piece, stored on its own as a single import does, carrying an export sidecar for good measure.
    const piece = path.join(root, 'Style_2');
    write(piece, { 'hum.wav': wav('S2-HUM'), 'swing1.wav': wav('S2-SWING') });
    const b = await S.importSource({ userData: ud, sourcePath: piece, originalName: 'Style_2', metadata: {} });
    check('the piece is stored on its own', b && b.ok && !b.isDuplicate && b.uuid !== a.uuid);

    const as = S.planJoinName(ud, a.uuid, 'Style_2');
    check('the plan names the folder it would go in as', as === 'Style_2', as);
    check('planning wrote nothing into the held source', JSON.stringify(tree(heldTree)) === JSON.stringify(before)
      && fs.readFileSync(path.join(S.sourcesRoot(ud), a.uuid, 'meta.json'), 'utf8') === metaBefore);
    // A taken name is planned as _2, the same as the join itself would do.
    check('a taken folder name plans as _2', S.planJoinName(ud, a.uuid, 'Style_1') === 'Style_1_2');

    // Cancel: only the piece's own copy goes; the held source is exactly as it was.
    // (The renderer discards stagedJoin.fromUuid; that is S.deleteSource on the piece.)

    const r = await S.commitStagedJoin({ userData: ud, uuid: a.uuid, fromUuid: b.uuid, as, name: 'Style_2' });
    check('applied: the join succeeds', r && r.ok, r && r.error);
    const after = tree(heldTree);
    check('applied: the piece is in the held source under the planned name',
      after.includes('Style_2/hum.wav') && after.includes('Style_2/swing1.wav'), JSON.stringify(after));
    check('applied: what the held source had is untouched', before.every((f) => after.includes(f)));
    check('applied: the piece\'s own source is gone', !fs.existsSync(path.join(S.sourcesRoot(ud), b.uuid)));
    const m = JSON.parse(fs.readFileSync(path.join(S.sourcesRoot(ud), a.uuid, 'meta.json'), 'utf8'));
    check('applied: the join is recorded on the source', Array.isArray(m.joinedPieces)
      && m.joinedPieces.some((p) => p.as === 'Style_2' && p.name === 'Style_2'), JSON.stringify(m.joinedPieces));
    check('applied: the source is still found by what arrived first', !!m.originArchiveHash);
  }

  console.log('an export\'s customized common folder waits as a row');
  {
    const ud2 = path.join(root, 'userData2');
    const vp = path.join(root, 'Voicepack');
    write(vp, { 'common/boot.wav': wav('BOOT'), 'common/font.wav': wav('FONT'), 'common/mnum/1.wav': wav('ONE') });
    const v = await S.importSource({ userData: ud2, sourcePath: vp, originalName: 'Voicepack', metadata: {} });
    check('the voicepack source is stored', v && v.ok);
    await S.ensureSourceManifest(ud2, v.uuid);
    const made = C.createCommonFromFolder(ud2, { folderPath: path.join(S.sourcesRoot(ud2), v.uuid, 'source', 'common'),
      name: 'My_Voice', sourceUuid: v.uuid, sourceSubPath: 'common' });
    check('a common folder is built from it', made && made.ok, JSON.stringify(made));
    // Customize it: one sound replaced.
    const cf = path.join(C.commonRoot(ud2), made.uuid, 'files');
    fs.rmSync(path.join(cf, 'boot.wav'));
    // A different length too, so the folder's own freshness check sees the edit, as an app edit would.
    fs.writeFileSync(path.join(cf, 'boot.wav'), wav('MY-OWN-BOOT-SOUND'.padEnd(120, '!')));
    const payload = curation.buildForSource(ud2, v.uuid, 'test', { customizedKind: 'common' });
    check('the export carries the customized common folder', payload && payload.customized
      && payload.customized.some((c) => c.kind === 'common'), JSON.stringify(payload && payload.customized && payload.customized.map((c) => c.kind)));
    const exp = path.join(root, 'export', 'Voicepack');
    write(exp, { 'common/boot.wav': wav('BOOT'), 'common/font.wav': wav('FONT'), 'common/mnum/1.wav': wav('ONE') });
    curation.writeIntoTree(exp, payload);

    // A fresh library: the export comes in as a new source, and the common folder is a row, not restored.
    const ud3 = path.join(root, 'userData3');
    const n = await S.importSource({ userData: ud3, sourcePath: exp, originalName: 'Voicepack', metadata: {}, deferCustomized: true });
    check('the export is stored as a new source', n && n.ok && !n.isDuplicate);
    const pend = (n && n.customizedPending) || [];
    check('the customized common folder is pending, as a common row', pend.some((p) => p.kind === 'common' && p.name === 'My_Voice'),
      JSON.stringify(pend));
    check('nothing came back on arrival', C.listCommons(ud3).length === 0, `${C.listCommons(ud3).length} common folders`);
    check('its payload is kept for the commit', n && n.curationTmp && fs.existsSync(n.curationTmp));
    try { fs.rmSync(n.curationTmp, { recursive: true, force: true }); } catch {}
  }

  console.log('receipts follow the merge');
  {
    const A = require('../soundFontAttachments');
    const ud4 = path.join(root, 'userData4');
    const p1 = path.join(root, 'R1'); write(p1, { 'F/hum.wav': wav('R1-HUM') });
    const p2 = path.join(root, 'R2'); write(p2, { 'F/hum.wav': wav('R2-HUM') });
    const s1 = await S.importSource({ userData: ud4, sourcePath: p1, originalName: 'R1', metadata: {} });
    await require('../soundFontEntries').createEntry({ userData: ud4, sourceUuid: s1.uuid, candidate: { path: 'F', name: 'F' }, name: 'F' });
    const s2 = await S.importSource({ userData: ud4, sourcePath: p2, originalName: 'R2', metadata: {} });
    const rc = path.join(root, 'receipt.pdf'); fs.writeFileSync(rc, '%PDF-1.4 receipt');
    const added = A.addAttachmentToSources(ud4, { filePath: rc, label: '', uuids: [s2.uuid] });
    check('a receipt on this import\'s own copy', added && added.ok, JSON.stringify(added));
    const r = S.carryReceipts({ userData: ud4, fromUuid: s2.uuid, toUuid: s1.uuid });
    const m1 = S.readSourceMeta(path.join(S.sourcesRoot(ud4), s1.uuid));
    check('carried to the source it merged into', r.ok && r.linked === 1 && Array.isArray(m1.attachments) && m1.attachments.length === 1, JSON.stringify({ r, a: m1.attachments }));
    S.deleteSource(ud4, s2.uuid);
    const m1b = S.readSourceMeta(path.join(S.sourcesRoot(ud4), s1.uuid));
    check('and it survives the import\'s copy going', m1b && Array.isArray(m1b.attachments) && m1b.attachments.length === 1
      && A.sourcesForAttachment(ud4, m1b.attachments[0]).some(x => (x.uuid || x) === s1.uuid), JSON.stringify(m1b && m1b.attachments));
  }

  console.log('source details on a merge');
  {
    const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
    check('a receipt saved while downloading goes on this import\'s copy while it is staged',
      /const _proofTo = \(_sfImport\.stagedJoin && _sfImport\.stagedJoin\.fromUuid\) \|\| _sfImport\.uuid;/.test(html));
    check('yours wins, a blank is filled, a difference is a choice', /if \(blank\(yours\)\) fields\.push\(\{ key, label, kind: 'fill', incoming: inc \}\);/.test(html)
      && /else if \(only !== 'fill' && String\(yours\)\.trim\(\) !== String\(inc\)\.trim\(\)\) fields\.push\(\{ key, label, kind: 'choose'/.test(html));
    check('the date and the paid default only fill: they come from the file, not a person', /\['purchaseDate', 'Acquired', 'fill'\], \['purchased', 'Free content', 'fill'\]/.test(html));
    check('a choice starts on yours', /name="sfm-\$\{esc\(x\.key\)\}" value="yours" checked/.test(html));
    check('the choices are applied to the source it merged into, after the merge, with receipts on a review',
      /if \(sj\.kind === 'review'\) \{ try \{ await window\.electronAPI\.carryReceipts\(\{ fromUuid: sj\.fromUuid, toUuid: sj\.uuid \}\)/.test(html)
      && /await window\.electronAPI\.updateSourceMeta\(\{ uuid: sj\.uuid, updates: _detailUpdates \}\)/.test(html));
  }

  console.log('a joining piece holding all of a folder of yours, and more, takes its place');
  {
    const E2 = require('../soundFontEntries');
    const font8 = (dir, tag) => { const o = {}; for (let i = 1; i <= 8; i++) o[`${dir}/swing${i}.wav`] = wav(`${tag}-SW${i}`); for (const n of ['font', 'out', 'in', 'clsh', 'blst', 'boot', 'hum']) o[`${dir}/${n}.wav`] = wav(`${tag}-${n}`); return o; };
    const ud5 = path.join(root, 'userData5');
    const libP = path.join(root, 'LibRS'); write(libP, { ...font8('Red_Single', 'RED-SI'), ...font8('Blue/Single', 'BLUE-SI') });
    const held = await S.importSource({ userData: ud5, sourcePath: libP, originalName: 'Survivor II', metadata: {} });
    await E2.createEntry({ userData: ud5, sourceUuid: held.uuid, candidate: { path: 'Red_Single', name: 'Red_Single' }, name: 'Red_Single' });
    await E2.createEntry({ userData: ud5, sourceUuid: held.uuid, candidate: { path: 'Blue/Single', name: 'Blue_Single' }, name: 'Blue_Single' });
    await S.ensureSourceManifest(ud5, held.uuid);
    const pieceP = path.join(root, 'RedZip'); write(pieceP, { ...font8('Red/Single', 'RED-SI'), ...font8('Red/Crossguard', 'RED-CG') });
    const piece = await S.importSource({ userData: ud5, sourcePath: pieceP, originalName: 'Red.zip', metadata: {} });
    await S.ensureSourceManifest(ud5, piece.uuid);
    const reps = await S.joinReplaces(ud5, held.uuid, piece.uuid);
    check('the plan names the folder it replaces, not the one it only shares a maker with', JSON.stringify(reps) === '["Red_Single"]', JSON.stringify(reps));
    const as = S.planJoinName(ud5, held.uuid, 'Red.zip', piece.uuid, reps);
    check('it goes in under its own top folder, Red', as === 'Red' && S.pieceTopFolder(ud5, piece.uuid) === 'Red', as);
    const res = await S.commitStagedJoin({ userData: ud5, uuid: held.uuid, fromUuid: piece.uuid, as, name: 'Red.zip', replaces: reps });
    const src = path.join(S.sourcesRoot(ud5), held.uuid, 'source');
    const red = E2.findEntryByName(ud5, 'Red_Single');
    check('Red_Single/ is gone, Red/ is there with its structure, Blue untouched',
      res.ok && !fs.existsSync(path.join(src, 'Red_Single')) && fs.existsSync(path.join(src, 'Red', 'Single', 'hum.wav')) && fs.existsSync(path.join(src, 'Red', 'Crossguard', 'hum.wav'))
      && fs.existsSync(path.join(src, 'Blue', 'Single', 'hum.wav')) && !fs.readdirSync(src).some(n => n.startsWith('.jmt-replacing')), JSON.stringify({ res, dirs: fs.readdirSync(src) }));
    check('your font moved to its place in the piece, unchanged; the other font did not move',
      red.meta.candidatePath === 'Red/Single' && red.meta.sourceUuid === held.uuid && E2.findEntryByName(ud5, 'Blue_Single').meta.candidatePath === 'Blue/Single', JSON.stringify(red.meta.candidatePath));
    check('the piece\'s own copy is gone', !S.listSources(ud5).some(x => x.uuid === piece.uuid));
  }

  console.log('a folder with a file the piece lacks, kept elsewhere in your source, is still replaced; the font turns customized');
  {
    const E2 = require('../soundFontEntries');
    const font8 = (dir, tag) => { const o = {}; for (let i = 1; i <= 8; i++) o[`${dir}/swing${i}.wav`] = wav(`${tag}-SW${i}`); for (const n of ['font', 'out', 'in', 'clsh', 'blst', 'boot', 'hum']) o[`${dir}/${n}.wav`] = wav(`${tag}-${n}`); return o; };
    const ud6 = path.join(root, 'userData6');
    const libP = path.join(root, 'LibRT'); write(libP, { ...font8('Red_Single', 'RED-SI'), 'Red_Single/tracks/theme.wav': wav('THEME'), '_Extras/Music/theme.wav': wav('THEME') });
    const held = await S.importSource({ userData: ud6, sourcePath: libP, originalName: 'Survivor II', metadata: {} });
    await E2.createEntry({ userData: ud6, sourceUuid: held.uuid, candidate: { path: 'Red_Single', name: 'Red_Single' }, name: 'Red_Single' });
    await S.ensureSourceManifest(ud6, held.uuid);
    const pieceP = path.join(root, 'RedZip2'); write(pieceP, { ...font8('Red/Single', 'RED-SI'), ...font8('Red/Crossguard', 'RED-CG') });
    const piece = await S.importSource({ userData: ud6, sourcePath: pieceP, originalName: 'Red.zip', metadata: {} });
    await S.ensureSourceManifest(ud6, piece.uuid);
    const reps = await S.joinReplaces(ud6, held.uuid, piece.uuid);
    check('the track it lacks is in _Extras, so Red_Single is still replaced', JSON.stringify(reps) === '["Red_Single"]', JSON.stringify(reps));
    const res = await S.commitStagedJoin({ userData: ud6, uuid: held.uuid, fromUuid: piece.uuid, as: S.planJoinName(ud6, held.uuid, 'Red.zip', piece.uuid, reps), name: 'Red.zip', replaces: reps });
    const red = E2.findEntryByName(ud6, 'Red_Single');
    const cust = E2.getEntryCustomization(ud6, 'Red_Single');
    check('Red_Single moved to Red/Single and keeps its track, so it is customized now',
      res.ok && red.meta.candidatePath === 'Red/Single' && fs.existsSync(path.join(E2.entriesRoot(ud6), 'Red_Single', 'tracks', 'theme.wav')) && cust && cust.customized,
      JSON.stringify({ res: res.replacedFolders, p: red.meta.candidatePath, cust }));
    // A track the font uses and the library holds nowhere else: the folder is still replaced, the track goes to the pool.
    const ud8 = path.join(root, 'userData8');
    const libR = path.join(root, 'LibRV'); write(libR, { ...font8('Red_Single', 'RED-SI'), 'Red_Single/tracks/mine.wav': wav('MINE-ONLY') });
    const held3 = await S.importSource({ userData: ud8, sourcePath: libR, originalName: 'Survivor II', metadata: {} });
    await E2.createEntry({ userData: ud8, sourceUuid: held3.uuid, candidate: { path: 'Red_Single', name: 'Red_Single' }, name: 'Red_Single' });
    await S.ensureSourceManifest(ud8, held3.uuid);
    const piece3 = await S.importSource({ userData: ud8, sourcePath: pieceP, originalName: 'Red.zip', metadata: {} });
    await S.ensureSourceManifest(ud8, piece3.uuid);
    const reps3 = await S.joinReplaces(ud8, held3.uuid, piece3.uuid);
    const res3 = await S.commitStagedJoin({ userData: ud8, uuid: held3.uuid, fromUuid: piece3.uuid, as: S.planJoinName(ud8, held3.uuid, 'Red.zip', piece3.uuid, reps3), name: 'Red.zip', replaces: reps3 });
    const poolDir = path.join(ud8, 'soundFonts', 'pool');
    const trackInFont = path.join(E2.entriesRoot(ud8), 'Red_Single', 'tracks', 'mine.wav');
    check('a sound only your font has: the folder is replaced, the sound goes to the pool and the font links to it',
      JSON.stringify(reps3) === '["Red_Single"]' && res3.ok && res3.pooled === 1 && res3.keptOwn === 1 && fs.existsSync(path.join(poolDir, 'mine.wav'))
      && fs.statSync(trackInFont).ino === fs.statSync(path.join(poolDir, 'mine.wav')).ino && E2.getEntryCustomization(ud8, 'Red_Single').customized,
      JSON.stringify({ reps3, pooled: res3.pooled, pool: fs.existsSync(poolDir) ? fs.readdirSync(poolDir) : null }));
    // Control: a file of the folder no font uses and the library holds nowhere else keeps the folder.
    const ud7 = path.join(root, 'userData7');
    // The font is Red_Pack/Single; Red_Pack/notes_only.wav sits beside it in the folder, in no font.
    const libQ = path.join(root, 'LibRU'); write(libQ, { ...font8('Red_Pack/Single', 'RED-SI'), 'Red_Pack/notes_only.wav': wav('ONLY-HERE') });
    const held2 = await S.importSource({ userData: ud7, sourcePath: libQ, originalName: 'Survivor II', metadata: {} });
    await E2.createEntry({ userData: ud7, sourceUuid: held2.uuid, candidate: { path: 'Red_Pack/Single', name: 'Red_Single' }, name: 'Red_Single' });
    await S.ensureSourceManifest(ud7, held2.uuid);
    const piece2 = await S.importSource({ userData: ud7, sourcePath: pieceP, originalName: 'Red.zip', metadata: {} });
    await S.ensureSourceManifest(ud7, piece2.uuid);
    const reps2 = await S.joinReplaces(ud7, held2.uuid, piece2.uuid);
    check('control: a file of the folder in no font and nowhere else in the library keeps the folder', JSON.stringify(reps2) === '[]', JSON.stringify(reps2));
  }

  console.log('the renderer applies a join only at Add to Library');
  {
    const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
    const confirm = html.slice(html.indexOf('const _sfConfirmImport = async () => {'), html.indexOf('const _sfConfirmImport = async () => {') + 12000);
    const calls = (html.match(/electronAPI\.commitJoin\(/g) || []).length;
    // The other caller is the no-font dialog, whose Add is the confirmation: only after a source is picked. [B-824, step 7]
    const loose = html.slice(html.indexOf('title: "These sounds aren\'t a sound font"'), html.indexOf('title: "These sounds aren\'t a sound font"') + 1500);
    check('commitJoin is called at Add to Library, and by the no-font dialog only once a source is picked, nowhere else',
      calls === 2 && confirm.includes('electronAPI.commitJoin(') && loose.length > 0
      && /if \(!_to\) \{ _sfCloseImport\(\); return; \}[\s\S]*electronAPI\.commitJoin\(/.test(loose), String(calls));
    check('no join is written before the review (the old door is gone)', !/electronAPI\.addToSourceFromImport\(/.test(html));
    check('a join the decision calls for is planned and staged', /_plan = await window\.electronAPI\.planJoin\(\{ uuid: _dec\.target, pieceName: _piece, fromUuid: _sfImport\.uuid \}\)/.test(html)
      && /await _sfStageJoin\(\{ uuid: _dec\.target, as: _plan\.as/.test(html));
    
    check('a cancel removes only the staged piece', /: \(_sfImport && _sfImport\.stagedJoin && _sfImport\.stagedJoin\.fromUuid\) \|\| null;/.test(html));
    check('a customized common folder renders as its own kind of row', /data-ckind="common"/.test(html));
  }

  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
