// Bulk import asks each item what a single import asks. A zip is matched against the library from the
// copy analyze staged (it has no meta yet); a ticked zip of a font you have comes in beside it, a copy or
// a version, never as a second source; a download that holds all of a source you have, and more, takes
// that source's place, your fonts re-pointed and its new fonts made. A new font is its own source. [B-824]
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..');
const S = require(path.join(ROOT, 'soundFontSources'));
const E = require(path.join(ROOT, 'soundFontEntries'));
const B = require(path.join(ROOT, 'soundFontBulkImport'));
const archiver = require('archiver');
let failures = 0;
function check(label, ok, detail) { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`); if (!ok) failures++; }
function wav(p) { const d = Buffer.from(p); const h = Buffer.alloc(44); h.write('RIFF', 0, 'ascii'); h.writeUInt32LE(36 + d.length, 4); h.write('WAVE', 8, 'ascii'); h.write('fmt ', 12, 'ascii'); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36, 'ascii'); h.writeUInt32LE(d.length, 40); return Buffer.concat([h, d]); }
function font(dir, tag, changed = 0) {
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 1; i <= 12; i++) fs.writeFileSync(path.join(dir, `swing${i}.wav`), wav(`${tag}-SW${i}` + (i <= changed ? '-X' : '')));
  for (const n of ['font', 'out', 'in', 'clsh', 'blst', 'boot', 'hum']) fs.writeFileSync(path.join(dir, n + '.wav'), wav(tag + '-' + n));
  fs.writeFileSync(path.join(dir, 'config.ini'), 'humStart=1\n');
}
function zip(dir, out) { return new Promise((res, rej) => { const o = fs.createWriteStream(out); const a = archiver('zip'); o.on('close', res); a.on('error', rej); a.pipe(o); a.directory(dir, false); a.finalize(); }); }

async function scenario(build) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-bulk-engine-'));
  const ud = path.join(base, 'ud');
  const lib = path.join(base, 'lib'); font(path.join(lib, 'Father'), 'FATHER');
  const held = await S.importSource({ userData: ud, sourcePath: lib, originalName: 'Father_Src', metadata: { vendor: 'Kyberphonic' } });
  await E.createEntry({ userData: ud, sourceUuid: held.uuid, candidate: { path: 'Father', name: 'Father' }, name: 'Father' });
  await S.ensureSourceManifest(ud, held.uuid);
  const root = path.join(base, 'bulk'); fs.mkdirSync(root);
  const tmp = path.join(base, 'tmp');
  await build(root, tmp);
  const plan = B.scanForBulkImport({ rootDir: root }).plan;
  const an = await B.analyzeBulkImport({ plan, userData: ud });
  const staged = [];
  // What the review hands the run, as the renderer stamps it.
  for (const r of an.results) {
    const x = plan.sources[r.idx];
    if (r.isDuplicate) { x._duplicate = true; x._staged = r.staged && r.staged.uuid; } else if (r.prepared) { x._prepared = r.prepared; staged.push(r.prepared.uuid); }
    if (r.match) x._match = r.match;
    if (r.owned) x._owned = true;
    if (r.replaces) x._replaces = r.replaces.map(y => y.uuid);
  }
  const manifests = staged.filter(u => fs.existsSync(require(path.join(ROOT, 'soundFontFileHash')).fileHashManifestPath(ud, 'sources', u)));
  const run = await B.runBulkImport({ plan: { sources: plan.sources }, userData: ud });
  const fonts = E.listEntries(ud).map(e => ({ name: e.name, held: e.meta.sourceUuid === held.uuid, src: e.meta.sourceUuid }));
  const sources = S.listSources(ud);
  const stagedLeft = staged.filter(u => fs.existsSync(path.join(S.sourcesRoot(ud), u, '.preparing')));
  return { an, run, fonts, sources, held, stagedLeft, manifests };
}

(async () => {
  console.log('a zip of a font you have');
  {
    const x = await scenario(async (root, t) => { font(path.join(t, 'Father'), 'FATHER'); await zip(t, path.join(root, 'Same.zip')); });
    const r = x.an.results[0];
    check('analyze knows it (matched from the staged copy, not only by archive bytes)', r.owned && r.match && r.match.verdict === 'have_it', JSON.stringify(r.match));
    check('reading the staged copy writes no manifest for it', x.manifests.length === 0, JSON.stringify(x.manifests));
    check('ticked, it is a copy beside Father on Father\'s source', x.fonts.length === 2 && x.fonts.every(f => f.held) && x.run.summary.imported[0].besideOf === 'Father', JSON.stringify(x.fonts));
    check('no second source, and the staged copy is gone', x.sources.length === 1 && x.stagedLeft.length === 0, JSON.stringify({ n: x.sources.length, left: x.stagedLeft }));
  }
  console.log('a zip that is a close version');
  {
    const x = await scenario(async (root, t) => { font(path.join(t, 'Father'), 'FATHER', 2); await zip(t, path.join(root, 'Close.zip')); });
    check('analyze calls it a version, ticked', x.an.results[0].match && x.an.results[0].match.verdict === 'version' && !x.an.results[0].owned);
    check('it comes in as a version beside Father; a download does not replace Father\'s files unless the review says so',
      x.fonts.length === 2 && x.fonts.every(f => f.held) && x.run.summary.imported[0].besideOf === 'Father' && !x.run.summary.imported[0].replaced, JSON.stringify(x.run.summary.imported));
    check('no second source', x.sources.length === 1 && x.stagedLeft.length === 0);
  }
  console.log('a fuller copy of a source you have');
  {
    const x = await scenario(async (root, t) => { font(path.join(t, 'Father'), 'FATHER'); font(path.join(t, 'Vader'), 'VADER'); await zip(t, path.join(root, 'Full.zip')); });
    const r = x.an.results[0];
    check('analyze says it replaces your source, by name', r.replaces && r.replaces.length === 1 && r.replaces[0].uuid === x.held.uuid && r.replaces[0].name === 'Father_Src', JSON.stringify(r.replaces));
    const imp = x.run.summary.imported[0];
    check('Father is re-pointed, not made again; Vader is made', x.fonts.length === 2 && x.fonts.every(f => f.src === imp.sourceUuid && !f.held)
      && imp.entries.map(e => e.name).join() === 'Vader' && imp.replacedSources.fonts.join() === 'Father', JSON.stringify({ f: x.fonts, imp }));
    check('the fonts moved onto it are not counted as older versions skipped', !imp.versionsSkipped, String(imp.versionsSkipped));
    check('one source: the old one is gone, your creator kept', x.sources.length === 1 && x.sources[0].uuid === imp.sourceUuid
      && ((x.sources[0].meta || x.sources[0]).vendor === 'Kyberphonic') && imp.replacedSources.removed.includes(x.held.uuid), JSON.stringify(x.sources));
  }
  console.log('a fuller copy holding only fonts you have');
  {
    const x = await scenario(async (root, t) => { font(path.join(t, 'Father'), 'FATHER'); fs.writeFileSync(path.join(t, 'Read Me.txt'), 'thanks'); await zip(t, path.join(root, 'Plus.zip')); });
    const imp = x.run.summary.imported[0];
    check('it still takes the source\'s place; its source is not dropped for having no new font',
      x.an.results[0].replaces && imp && imp.replacedSources && x.sources.length === 1 && x.fonts.length === 1 && x.fonts[0].src === imp.sourceUuid,
      JSON.stringify({ imp, f: x.fonts, failed: x.run.summary.failed }));
  }
  console.log('the counts add up when a zip you have sits inside a fuller download in the same run');
  {
    const x = await scenario(async (root, t) => {
      const one = path.join(t, 'one'), two = path.join(t, 'two');
      font(path.join(one, 'Father'), 'FATHER'); await zip(one, path.join(root, 'Copy.zip'));
      font(path.join(two, 'Father'), 'FATHER'); font(path.join(two, 'Vader'), 'VADER'); await zip(two, path.join(root, 'Full.zip'));
    });
    const st = x.an.stats;
    check('one new (the fuller one), one same font in this import, none counted twice',
      st.new === 1 && st.sameInBatch === 1 && st.owned === 0 && st.new + st.owned + st.sameInBatch + st.corrupt === st.total, JSON.stringify(st));
  }
  console.log('a new font');
  {
    const x = await scenario(async (root) => { font(path.join(root, 'Newbie'), 'NEWBIE'); });
    check('is a source of its own', x.sources.length === 2 && x.fonts.some(f => f.name === 'Newbie' && !f.held) && !x.an.results[0].replaces);
  }

  console.log('replace outranks the catalog');
  {
    const bulk = fs.readFileSync(path.join(ROOT, 'soundFontBulkImport.js'), 'utf8');
    const mj = bulk.slice(bulk.indexOf('async function _markJoins'), bulk.indexOf('async function _groupBundles'));
    const gb = bulk.slice(bulk.indexOf('async function _groupBundles'), bulk.indexOf('async function _groupBundles') + 3000);
    check('a download that replaces a source is not joined to it as a bundle piece', mj.length > 0 && /!r\.replaces && r\.catalogBundle/.test(mj));
    check('nor grouped into a new bundle', gb.length > 0 && /r\.joinSource \|\| r\.replaces \|\|/.test(gb));
    check('the replace decision is made before the catalog joins', bulk.indexOf('A FULLER COPY OF A SOURCE YOU HAVE REPLACES IT') > 0
      && bulk.indexOf('A FULLER COPY OF A SOURCE YOU HAVE REPLACES IT') < bulk.indexOf('await _markJoins({ userData, sources, results })'));
  }
  console.log('the review');
  {
    const html = fs.readFileSync(path.join(ROOT, 'renderer', 'index.html'), 'utf8');
    check('the review sentence says what happens to a font you have, only when the run holds one', html.includes('New fonts become sources of their own; a font you already have comes in beside it.') && html.includes('_guidedSources.some(x => x._match || x._duplicate || x._owned || x._joinSource'));
    check('a row that replaces a source carries it to the run and says so',
      html.includes("if (r.replaces) { s._replaces = r.replaces.map(x => x.uuid); s._replacesNames = r.replaces.map(x => x.name); }")
      && /Merges with your source \$\{[\s\S]{0,120}your fonts move onto it and keep any sounds of their own\./.test(html));
    check('a zip gets the Replace / Add as version pick, Add as version first', /sel\.value = \/\\\.zip\$\/i\.test\(src\.absPath\) \? 'version' : 'replace';/.test(html)
      && !/src\.absPath && !\/\\\.zip\$\/i\.test\(src\.absPath\)\) \{/.test(html));
    check('the summary counts a replaced source', /merged with your source \(\$\{moved\} of your font/.test(html));
  }
  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
