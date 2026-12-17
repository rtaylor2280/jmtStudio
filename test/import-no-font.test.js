// A download with no sound font in it. No sound files at all: nothing to import, said up front. Sounds that are
// all in a source of yours: already in your library. Anything new: it joins one of your sources (a source cannot
// stand without a font), picked in a dialog on a single import and in the row's pick on a bulk one. [B-824, step 7]
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..');
const S = require(path.join(ROOT, 'soundFontSources'));
const E = require(path.join(ROOT, 'soundFontEntries'));
const B = require(path.join(ROOT, 'soundFontBulkImport'));
const IP = require(path.join(ROOT, 'importPlan'));
let failures = 0;
function check(label, ok, detail) { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`); if (!ok) failures++; }
function wav(p) { const d = Buffer.from(p); const h = Buffer.alloc(44); h.write('RIFF', 0, 'ascii'); h.writeUInt32LE(36 + d.length, 4); h.write('WAVE', 8, 'ascii'); h.write('fmt ', 12, 'ascii'); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36, 'ascii'); h.writeUInt32LE(d.length, 40); return Buffer.concat([h, d]); }
function font(dir, tag) {
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 1; i <= 8; i++) fs.writeFileSync(path.join(dir, `swing${i}.wav`), wav(`${tag}-SW${i}`));
  for (const n of ['font', 'out', 'in', 'clsh', 'blst', 'boot', 'hum']) fs.writeFileSync(path.join(dir, n + '.wav'), wav(tag + '-' + n));
  fs.writeFileSync(path.join(dir, 'config.ini'), 'humStart=1\n');
}
function extras(dir, tag, names) { fs.mkdirSync(dir, { recursive: true }); for (const n of names) fs.writeFileSync(path.join(dir, n + '.wav'), wav(`${tag}-${n}`)); }
const tmp = (t) => fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-nofont-' + t + '-'));

(async () => {
  // Your library: Father, with its breathing extras.
  const ud = tmp('ud');
  const lib = tmp('lib');
  font(path.join(lib, 'Father'), 'FATHER');
  extras(path.join(lib, 'Extras', 'Breathing'), 'FATHER', ['slow', 'fast', 'dying']);
  const held = await S.importSource({ userData: ud, sourcePath: lib, originalName: 'Father_Src', metadata: {} });
  await E.createEntry({ userData: ud, sourceUuid: held.uuid, candidate: { path: 'Father', name: 'Father' }, name: 'Father' });
  await S.ensureSourceManifest(ud, held.uuid);
  const imp = async (build) => { const d = tmp('in'); build(d); return S.importSource({ userData: ud, sourcePath: d, originalName: path.basename(d), metadata: {} }); };

  console.log('the single import\'s question');
  {
    const a = await imp((d) => fs.writeFileSync(path.join(d, 'readme.txt'), 'thanks'));
    const r = await IP.looseSounds({ userData: ud, uuid: a.uuid });
    check('no sound files: none counted', r.ok && r.audio === 0, JSON.stringify(r));
    const b = await imp((d) => extras(path.join(d, 'Breathing'), 'FATHER', ['slow', 'fast', 'dying']));
    const rb = await IP.looseSounds({ userData: ud, uuid: b.uuid });
    check('sounds all in a source of yours: that source, holding all of them', rb.audio === 3 && rb.allIn && rb.allIn.uuid === held.uuid, JSON.stringify(rb));
    const c = await imp((d) => extras(path.join(d, 'Music'), 'NEW', ['theme', 'cantina']));
    const rc = await IP.looseSounds({ userData: ud, uuid: c.uuid });
    check('new sounds: none of your sources hold them', rc.audio === 2 && !rc.allIn && !rc.held.length, JSON.stringify(rc));
    const dd = await imp((d) => { extras(path.join(d, 'Breathing'), 'FATHER', ['slow']); extras(path.join(d, 'Music'), 'NEW', ['theme']); });
    const rd = await IP.looseSounds({ userData: ud, uuid: dd.uuid });
    check('some yours, some new: your source first, not all in it', rd.audio === 2 && !rd.allIn && rd.held[0] && rd.held[0].uuid === held.uuid && rd.held[0].count === 1, JSON.stringify(rd));
    for (const x of [a, b, c, dd]) try { S.deleteSource(ud, x.uuid); } catch {}
  }

  console.log('bulk: an extras pack on its own');
  {
    const root = tmp('bulk'), pack = tmp('pack');
    extras(path.join(pack, 'Breathing'), 'FATHER', ['slow', 'fast', 'dying']);
    extras(path.join(pack, 'Breathing'), 'NEW', ['gasp']);
    await new Promise((res, rej) => { const o = fs.createWriteStream(path.join(root, 'Father_Extras.zip')); const z = require('archiver')('zip'); o.on('close', res); z.on('error', rej); z.pipe(o); z.directory(pack, false); z.finalize(); });
    const plan = B.scanForBulkImport({ rootDir: root }).plan;
    const an = await B.analyzeBulkImport({ plan, userData: ud });
    const r = an.results[0];
    check('analyze names the source of yours holding most of its sounds', r && r.looseHeld && r.looseHeld.first && r.looseHeld.first.uuid === held.uuid && !r.looseHeld.allIn,
      JSON.stringify(r && { looseHeld: r.looseHeld, enrich: r.enrich && r.enrich.fontCount }));
    const before = S.listSources(ud).length;
    const src = { ...plan.sources[r.idx], _prepared: r.prepared, _looseJoin: true, _joinSource: { uuid: held.uuid, name: 'Father_Src' } };
    const run = await B.runBulkImport({ plan: { sources: [src] }, userData: ud });
    const done = run.summary.imported[0];
    check('picked, it goes into that source and is reported as added there, not failed',
      done && done.joinedLoose === 'Father_Src' && !run.summary.failed.length, JSON.stringify(run.summary));
    const tree = path.join(S.sourcesRoot(ud), held.uuid, 'source');
    const hasGasp = (function walk(d) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); if (fs.statSync(p).isDirectory() ? walk(p) : n === 'gasp.wav') return true; } return false; })(tree);
    check('its new sound is in your source; no source was added', hasGasp && S.listSources(ud).length === before, String(S.listSources(ud).length));
    check('Father is untouched', E.listEntriesBySourceUuid(ud, held.uuid).map(e => e.name).join() === 'Father');
  }

  console.log('wiring');
  {
    const html = fs.readFileSync(path.join(ROOT, 'renderer', 'index.html'), 'utf8');
    check('no sound files: Nothing to import, before the form', /title: 'Nothing to import', message: `No sound files were found in \$\{_what\}\.`/.test(html));
    check('all yours: the one dialog, Show in library, no copy offered', /title: 'These sounds are already in your library'/.test(html) && /openText: 'Show in library', copyText: null/.test(html)
      && /_sfDupEls\.reimportBtn\.hidden = copyText === null;/.test(html));
    check('something new: pick one of your sources, preselecting the catalog\'s (package or bundle), else the one holding most of them',
      /title: "These sounds aren't a sound font"/.test(html) && /const _pre = \(_ls\.catalog && _ls\.catalog\.uuid\) \|\| \(_ls\.held\[0\] && _ls\.held\[0\]\.uuid\) \|\| '';/.test(html)
      && /window\.electronAPI\.commitJoin\(\{ uuid: _to, fromUuid: _sfImport\.uuid/.test(html));
    check('placed by the catalog (a package or bundle of a source of yours): it stays a join, merged like a missing piece',
      /_noFonts && _dec && _dec\.ok && _dec\.action === 'review' \? 'new'/.test(html) && !/const _joinTo = /.test(html));
    check('a download with no font and nothing new to your source is never opened as a review; the endings take it',
      /const _noFonts = !\(_sfImport\.candidates \|\| \[\]\)\.length;/.test(html));
    check('bulk: your library in the extras pick, sent to the run as a join, counted in the summary',
      /grp\.label = 'Your library';/.test(html) && /_looseJoins\.push\(\{ \.\.\.r\.src, _looseJoin: true, _joinSource:/.test(html)
      && /sources\.push\(\.\.\._looseJoins\);/.test(html) && /added to \$\{escapeHtml\(imp\.joinedLoose\)\}/.test(html));
  }
  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
