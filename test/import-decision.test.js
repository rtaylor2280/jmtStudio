// The import decision, one branch at a time, over real sources and real fonts. [B-824, step 2]
//
// Every import answers the same questions whatever door it came through. This drives decideImport with
// sources and fonts built the way the app builds them (importSource, createEntry) and checks the branch:
// new, review, replace (one source or several), join (a close version), own (unrelated material), the pick
// between two sources, and a tie that asks.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const S = require('../soundFontSources');
const E = require('../soundFontEntries');
const P = require('../importPlan');

let failures = 0;
function check(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); return; }
  failures++;
  console.log(`  FAIL ${label}${detail ? ` - ${detail}` : ''}`);
}
function wav(tag) {
  const data = Buffer.from(String(tag).padEnd(256, '.'));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
// A Proffie-shaped font: every sound carries the font's tag, so two fonts share nothing.
const SOUNDS = ['hum', 'font', 'in', 'out', 'clsh1', 'clsh2', 'clsh3', 'swng1', 'swng2', 'swng3', 'blst1', 'blst2', 'boot', 'force'];
function font(tag, change = null) {
  const out = {};
  for (const s of SOUNDS) out[`${s}.wav`] = wav(`${tag}-${s}${change && change[s] ? change[s] : ''}`);
  return out;
}
function write(root, files) {
  for (const [rel, body] of Object.entries(files)) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body);
  }
}
function pack(fonts, extra = {}) {
  const out = {};
  for (const [name, files] of Object.entries(fonts)) for (const [f, b] of Object.entries(files)) out[`${name}/${f}`] = b;
  return Object.assign(out, extra);
}
let n = 0;
async function store(ud, root, files, label) {
  const dir = path.join(root, `${label}-${++n}`, label);
  write(dir, files);
  const r = await S.importSource({ userData: ud, sourcePath: dir, originalName: label, metadata: {} });
  if (!r || !r.ok) throw new Error(`store ${label}: ${r && r.error}`);
  await S.ensureSourceManifest(ud, r.uuid);
  return r.uuid;
}
async function own(ud, uuid, candPath, name) {
  const r = await E.createEntry({ userData: ud, sourceUuid: uuid, candidate: { path: candPath, name }, name });
  if (!r || !r.ok) throw new Error(`entry ${name}: ${r && r.error}`);
}
async function decide(ud, uuid, catalog = null) {
  const meta = S.readSourceMeta(path.join(S.sourcesRoot(ud), uuid)) || {};
  const candidates = (meta.candidates || []).map((c) => ({ name: c.name, path: c.path || '' }));
  return P.decideImport({ userData: ud, uuid, candidates, catalog });
}

(async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-b824-decide-'));
  const A = font('ALPHA'), B = font('BRAVO'), C = font('CHARLIE'), Z = font('ZULU');

  console.log('nothing like it: a new source');
  {
    const ud = path.join(root, 'u1');
    const h = await store(ud, root, pack({ Alpha: A }), 'Held');
    await own(ud, h, 'Alpha', 'Alpha');
    const x = await store(ud, root, pack({ Zulu: Z }), 'Other');
    const d = await decide(ud, x);
    check('new', d.ok && d.q1 === false && d.action === 'new', JSON.stringify(d));
  }

  console.log('a font you have, alone: nothing to store, review on your source');
  {
    const ud = path.join(root, 'u2');
    const h = await store(ud, root, pack({ Alpha: A, Bravo: B }), 'Bundle');
    await own(ud, h, 'Alpha', 'Alpha');
    const x = await store(ud, root, pack({ Alpha: A }), 'Piece');
    const d = await decide(ud, x);
    check('review, on the held source', d.action === 'review' && d.target === h, JSON.stringify(d));
  }

  console.log('the full download of a source you hold part of: it becomes the source');
  {
    const ud = path.join(root, 'u3');
    const h = await store(ud, root, pack({ Alpha: A, Bravo: B }), 'Stripped');
    await own(ud, h, 'Alpha', 'Alpha');
    const x = await store(ud, root, pack({ Alpha: A, Bravo: B, Charlie: C }, { 'Extras/readme.txt': 'extras' }), 'Full');
    const d = await decide(ud, x);
    check('replace, one target', d.action === 'replace' && d.target === h && d.targets.length === 1, JSON.stringify(d));
  }

  console.log('card copies of one bundle, then the bundle: it becomes the source for all of them');
  {
    const ud = path.join(root, 'u4');
    const c1 = await store(ud, root, pack({ Alpha: A }), 'CardA');
    await own(ud, c1, 'Alpha', 'Alpha');
    const c2 = await store(ud, root, pack({ Bravo: B }), 'CardB');
    await own(ud, c2, 'Bravo', 'Bravo');
    const x = await store(ud, root, pack({ Alpha: A, Bravo: B, Charlie: C }), 'Bundle');
    const d = await decide(ud, x);
    check('replace, both card sources', d.action === 'replace' && d.targets && d.targets.length === 2
      && d.targets.includes(c1) && d.targets.includes(c2), JSON.stringify(d));
  }

  console.log('a close version of your font: it joins your source');
  {
    const ud = path.join(root, 'u5');
    const h = await store(ud, root, pack({ Alpha: A, Bravo: B }), 'Bundle');
    await own(ud, h, 'Alpha', 'Alpha');
    const x = await store(ud, root, pack({ Alpha_V2: font('ALPHA', { hum: '-v2', swng1: '-v2' }) }), 'Update');
    const d = await decide(ud, x);
    check('join, explained by a close version', d.action === 'join' && d.target === h && d.explainedBy === 'close', JSON.stringify(d));
    // The catalog placing it in your bundle as well changes nothing: a close version explains its own files,
    // so it comes in as a version and nothing goes into the source.
    const dc = await decide(ud, x, { uuid: h, name: 'Bundle' });
    check('a close version wins over the catalog\'s placement', dc.action === 'join' && dc.explainedBy === 'close', JSON.stringify(dc));
    // On a real font the matcher can call a two-sounds-changed copy have_it while not every file is yours (Father_ANH
    // with two of 107 changed, 12-15). Owned is fullyOwned, never the verdict word: this is a close version.
    const y = await store(ud, root, pack({ Alpha_V3: font('ALPHA', { hum: '-v3' }) }), 'Tweak');
    const dy = await P.decideImport({ userData: ud, uuid: y, candidates: [{ name: 'Alpha_V3', path: 'Alpha_V3' }], catalog: { uuid: h },
      matches: [{ path: 'Alpha_V3', verdict: 'have_it', fullyOwned: false, matchName: 'Alpha' }] });
    check('have_it but not every file yours: a close version, not owned', dy.action === 'join' && dy.explainedBy === 'close',
      JSON.stringify({ d: dy.action, by: dy.explainedBy }));
  }

  console.log('one of your fonts beside unrelated ones: its own source');
  {
    const ud = path.join(root, 'u6');
    const h = await store(ud, root, pack({ Alpha: A, Bravo: B }), 'Bundle');
    await own(ud, h, 'Alpha', 'Alpha');
    const x = await store(ud, root, pack({ Alpha: A, Zulu: Z }), 'Compilation');
    const d = await decide(ud, x);
    check('own', d.action === 'own' && d.target === h && d.unexplainedAudio > 0, JSON.stringify(d));
  }

  console.log('the catalog places it in your bundle: unrelated files are explained');
  {
    const ud = path.join(root, 'u7');
    const h = await store(ud, root, pack({ Alpha: A }), 'Bundle');
    await own(ud, h, 'Alpha', 'Alpha');
    const x = await store(ud, root, pack({ Charlie: C }), 'Piece');
    const d = await decide(ud, x, { uuid: h, name: 'Bundle' });
    check('join, explained by the catalog', d.action === 'join' && d.target === h && d.explainedBy === 'catalog', JSON.stringify(d));
  }

  console.log('two of your sources, neither contained: the one with more matching files');
  {
    const ud = path.join(root, 'u8');
    const s1 = await store(ud, root, pack({ Alpha: A, Bravo: B }), 'One');
    await own(ud, s1, 'Alpha', 'Alpha'); await own(ud, s1, 'Bravo', 'Bravo');
    const s2 = await store(ud, root, pack({ Charlie: C, Zulu: Z }), 'Two');
    await own(ud, s2, 'Charlie', 'Charlie');
    const x = await store(ud, root, pack({ Alpha: A, Bravo: B, Charlie: C }), 'Mix');
    const d = await decide(ud, x);
    check('picks the source with more matching files', d.target === s1 && d.action !== 'ask', JSON.stringify(d));
    const dc = await decide(ud, x, { uuid: s2, name: 'Two' });
    check('the catalog\'s bundle wins the pick', dc.target === s2, JSON.stringify(dc));
  }

  console.log('two of your sources, an even split: it asks');
  {
    const ud = path.join(root, 'u9');
    const s1 = await store(ud, root, pack({ Alpha: A, Zulu: Z }), 'One');
    await own(ud, s1, 'Alpha', 'Alpha');
    const s2 = await store(ud, root, pack({ Bravo: B, Charlie: C }), 'Two');
    await own(ud, s2, 'Bravo', 'Bravo');
    const x = await store(ud, root, pack({ Alpha: A, Bravo: B }), 'Mix');
    const d = await decide(ud, x);
    check('ask', d.action === 'ask' && d.targets.length === 2, JSON.stringify(d));
  }

  console.log('replace: the bundle becomes the source for both card copies, and the fonts follow it');
  {
    const ud = path.join(root, 'u10');
    const c1 = await store(ud, root, pack({ Alpha: A }), 'CardA');
    await own(ud, c1, 'Alpha', 'Alpha');
    const c2 = await store(ud, root, pack({ Bravo: B }), 'CardB');
    await own(ud, c2, 'Bravo', 'Bravo');
    // Your details on the card sources, and a picture you gave a font.
    S.updateSourceMeta(ud, c1, { vendor: 'Kyberphonic', userNotes: 'from my saber card' });
    const alphaDir = path.join(E.entriesRoot(ud), 'Alpha');
    fs.writeFileSync(path.join(alphaDir, 'my-picture.png'), 'PNG');
    const before = fs.readdirSync(alphaDir).sort();
    const x = await store(ud, root, pack({ Alpha: A, Bravo: B, Charlie: C }), 'Bundle');
    const d = await decide(ud, x);
    // The decision carries the plan the review shows; planning moves nothing.
    const planned = d.plan && d.plan.moved && d.plan.moved.fonts.map((f) => `${f.name}>${f.to}`).sort().join(',');
    check('the plan says where each font will point', planned === 'Alpha>Alpha,Bravo>Bravo', planned);
    check('planning moved nothing', E.findEntryByName(ud, 'Alpha').meta.sourceUuid === c1 && fs.existsSync(path.join(S.sourcesRoot(ud), c1)));
    const r = S.replaceWithSource({ userData: ud, uuid: x, targets: d.targets });
    check('applied', r && r.ok, JSON.stringify(r));
    const ma = E.findEntryByName(ud, 'Alpha').meta, mb = E.findEntryByName(ud, 'Bravo').meta;
    check('both fonts now point at the bundle, at their own folders', ma.sourceUuid === x && ma.candidatePath === 'Alpha'
      && mb.sourceUuid === x && mb.candidatePath === 'Bravo', JSON.stringify([ma.sourceUuid, ma.candidatePath, mb.candidatePath]));
    check('a font\'s own files are untouched', JSON.stringify(fs.readdirSync(alphaDir).sort()) === JSON.stringify(before));
    check('both card sources are gone', !fs.existsSync(path.join(S.sourcesRoot(ud), c1)) && !fs.existsSync(path.join(S.sourcesRoot(ud), c2)));
    const nm = S.readSourceMeta(path.join(S.sourcesRoot(ud), x));
    check('your details carried over to the bundle', nm.vendor === 'Kyberphonic' && nm.userNotes === 'from my saber card', JSON.stringify({ v: nm.vendor, n: nm.userNotes }));
  }

  console.log('replace: a font you had alone takes the bundle\'s name tag, and keeps its own tags');
  {
    const ud = path.join(root, 'u10b');
    const one = await store(ud, root, pack({ Alpha: A }), 'Alpha');
    await own(ud, one, 'Alpha', 'Alpha');
    const am = E.findEntryByName(ud, 'Alpha');
    const amp = path.join(E.entriesRoot(ud), 'Alpha', 'meta.json');
    fs.writeFileSync(amp, JSON.stringify({ ...JSON.parse(fs.readFileSync(amp, 'utf8')), tags: ['Alpha', 'Hero'] }, null, 2));
    const x = await store(ud, root, pack({ Alpha: A, Bravo: B }), 'The_Bundle');
    S.updateSourceMeta(ud, x, { bundleName: 'The_Bundle' });
    const r = S.replaceWithSource({ userData: ud, uuid: x, targets: [one] });
    const tags = E.findEntryByName(ud, 'Alpha').meta.tags;
    check('the moved font has the bundle\'s tag and its own', r && r.ok && JSON.stringify(tags) === JSON.stringify(['The_Bundle', 'Alpha', 'Hero']), JSON.stringify({ ok: r && r.ok, tags }));
    check('the source is named for the download', S.readSourceMeta(path.join(S.sourcesRoot(ud), x)).bundleName === 'The_Bundle');
  }

  console.log('replace: a font from an older bundle trades that bundle\'s tag for the new one');
  {
    const ud = path.join(root, 'u10c');
    const old = await store(ud, root, pack({ Alpha: A, Bravo: B }), 'Old_Pack');
    S.updateSourceMeta(ud, old, { bundleName: 'Old_Pack' });
    await own(ud, old, 'Alpha', 'Alpha');
    const amp = path.join(E.entriesRoot(ud), 'Alpha', 'meta.json');
    fs.writeFileSync(amp, JSON.stringify({ ...JSON.parse(fs.readFileSync(amp, 'utf8')), tags: ['Old_Pack', 'Hero'] }, null, 2));
    const x = await store(ud, root, pack({ Alpha: A, Bravo: B, Charlie: C }), 'New_Pack');
    S.updateSourceMeta(ud, x, { bundleName: 'New_Pack' });
    const r = S.replaceWithSource({ userData: ud, uuid: x, targets: [old] });
    const tags = E.findEntryByName(ud, 'Alpha').meta.tags;
    check('the old bundle\'s tag is gone, the new one is there', r && r.ok && JSON.stringify(tags) === JSON.stringify(['New_Pack', 'Hero']), JSON.stringify({ ok: r && r.ok, tags }));
  }

  console.log('replace: a common folder re-points too');
  {
    const ud = path.join(root, 'u11');
    const C = require('../soundFontCommon');
    const vp = { 'common/boot.wav': wav('VP-BOOT'), 'common/font.wav': wav('VP-FONT'), 'common/mnum/1.wav': wav('VP-ONE') };
    const h = await store(ud, root, vp, 'Voicepack');
    const made = C.createCommonFromFolder(ud, { folderPath: path.join(S.sourcesRoot(ud), h, 'source', 'common'), name: 'My_Voice', sourceUuid: h, sourceSubPath: 'common' });
    const fuller = Object.assign({}, ...Object.entries(vp).map(([k, v]) => ({ [`Pack/${k}`]: v })), { 'Pack/readme.txt': 'vendor readme' });
    const x = await store(ud, root, fuller, 'Full');
    const r = S.replaceWithSource({ userData: ud, uuid: x, targets: [h] });
    const cm = C.getCommon(ud, made.uuid).meta;
    check('the common folder points at the fuller copy, at its new place', r && r.ok && cm.sourceUuid === x && cm.sourceSubPath === 'Pack/common',
      JSON.stringify({ r, sub: cm.sourceSubPath }));
  }

  console.log('a close version the catalog names as another font: a new source, not yours [B-822]');
  {
    const FC = require('../fontCatalogue');
    const fh = require('../soundFontFileHash');
    const ud = path.join(root, 'u12');
    // Alpha sold alone; a bundle whose AlphaPrime shares most of Alpha's sounds and is its own product.
    const h = await store(ud, root, pack({ Alpha: A }), 'Single');
    await own(ud, h, 'Alpha', 'Alpha');
    const x = await store(ud, root, pack({ AlphaPrime: font('ALPHA', { clsh1: '-v2', swng1: '-v2' }), Bravo: B }), 'Bundle');
    const recs = (u, dir) => fh.readFileHashManifest(fh.fileHashManifestPath(ud, 'sources', u)).records
      .filter((r) => r.relPath.startsWith(`${dir}/`)).map((r) => [r.relPath, r.fileHash.slice(0, 16)]);
    const catalog = (fonts) => ({ creators: [{ id: 'maker', name: 'Maker', website: '', fonts }] });
    const asFont = (name, sounds) => ({ id: `maker--${name.toLowerCase()}`, name, demo: '', store: '', sounds });
    try {
      FC.setData(null);
      const plain = await decide(ud, x);
      check('without the catalog: the close version makes it yours', plain.action !== 'new', JSON.stringify(plain));
      FC.setData(catalog([asFont('Alpha', recs(h, 'Alpha')), asFont('AlphaPrime', recs(x, 'AlphaPrime'))]));
      const named = await decide(ud, x);
      check('the catalog names them apart: a new source', named.action === 'new', JSON.stringify(named));
      const meta = S.readSourceMeta(path.join(S.sourcesRoot(ud), x)) || {};
      const rows = await P.matchCandidates(ud, x, (meta.candidates || []).map((c) => ({ name: c.name, path: c.path || '' })));
      check('and its row is not called a version of yours', !rows.some((r) => r.path === 'AlphaPrime'), JSON.stringify(rows));
      FC.setData(catalog([asFont('Alpha', recs(h, 'Alpha'))]));
      const same = await decide(ud, x);
      check('the catalog knows only one of them: still yours', same.action !== 'new', JSON.stringify(same));
    } finally {
      FC.useFile(path.join(__dirname, '..', 'fontCatalogueData.json'));
    }
  }

  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
