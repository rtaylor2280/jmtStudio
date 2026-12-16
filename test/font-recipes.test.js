// Bundles a vendor ships collapsed (BK Survivor2), expanded once at import by a recipe from the catalog: each version
// becomes a folder of the source, the pieces it used are not offered as fonts, the base's other boards ride it, and
// the built versions are ordinary fonts, not Customized until changed. A source that does not hold everything a
// recipe uses is left as it came. [B-822]
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const R = require(path.join(ROOT, 'fontRecipes.js'));
const S = require(path.join(ROOT, 'soundFontSources.js'));
const E = require(path.join(ROOT, 'soundFontEntries.js'));
const lock = require(path.join(ROOT, 'catalogueLock.js'));
const { FontCatalogue } = require(path.join(ROOT, 'fontCatalogue.js'));

let failed = 0;
const check = (name, ok, detail = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  <- ${detail}`}`); if (!ok) failed++; };
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
// A real, tiny PCM wav whose samples carry the tag, so each test sound is distinct and passes import's screen.
const wav = (tag) => {
  const data = Buffer.from(String(tag).padEnd(64, '.'));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(22050, 24);
  h.writeUInt32LE(44100, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
};

// A small bundle in BK's shape: a Proffie default, a CFX default in CFX's names, and AltColor folders of swap files,
// the Proffie ones flat and named like the default's files, the CFX ones the same sounds under CFX names.
const SWAPS = ['font/font01.wav', 'hum/hum01.wav', 'in/in01.wav', 'out/out01.wav'];
const CFX = ['font.wav', 'hum.wav', 'poweron.wav', 'poweroff.wav'];
const COLORS = ['Blue', 'Red', 'Gold'];
const tone = (c, s) => (c === 'Blue' ? wav(`blue-${s}`) : wav(`${c}-${s}`));
function makeBundle(root, { dropRedFile = false, dropRedProffieOnly = false } = {}) {
  const put = (rel, buf) => { const p = path.join(root, ...rel.split('/')); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, buf); };
  for (const s of SWAPS) put(`Test_default - Proffie/${s}`, tone('Blue', s));
  for (let i = 1; i <= 4; i++) put(`Test_default - Proffie/swng/swng0${i}.wav`, wav(`swing-${i}`));
  for (let i = 1; i <= 3; i++) put(`Test_default - Proffie/clsh/clsh0${i}.wav`, wav(`clash-${i}`));
  SWAPS.forEach((s, k) => put(`Test_default - CFX/${CFX[k]}`, tone('Blue', s)));
  // A whole font, many times a piece's size, as BK's are (83 files against 8).
  for (let i = 1; i <= 12; i++) put(`Test_default - CFX/swing${i}.wav`, wav(`swing-${i}`));
  for (const c of COLORS) {
    SWAPS.forEach((s, k) => {
      if (dropRedFile && c === 'Red' && k === 1) return;
      if (!(dropRedProffieOnly && c === 'Red' && k === 1)) put(`AltColor/Proffie/${c}/${path.basename(s)}`, tone(c, s));
      put(`AltColor/CFX/${c}/${CFX[k]}`, tone(c, s));
    });
  }
}
const recipe = {
  id: 'test-recipe', version: 1, maker: 'Test Maker', bundle: 'Test',
  base: { marker: sha(tone('Blue', 'font/font01.wav')), markerPath: 'font/font01.wav',
    files: [...SWAPS.map((s) => sha(tone('Blue', s))), sha(wav('swing-1')), sha(wav('clash-1'))] },
  pieces: COLORS.map((c) => ({ name: c, marker: sha(tone(c, 'font/font01.wav')), files: SWAPS.map((s) => sha(tone(c, s))), ...(c === 'Blue' ? { build: false } : {}) })),
  ops: [{ op: 'replace' }],
  output: { folder: 'Test-{piece}' },
  fold: true,
};

(async () => {
  console.log('the catalog carries recipes sealed, opened only by the marker sound');
  {
    const data = { version: 1, updated: 'x', creators: [{ name: 'Test Maker', website: '', fonts: [{ name: 'F', sounds: [['a', 'aa'.repeat(32)], ['b', 'bb'.repeat(32)], ['c', 'cc'.repeat(32)]] }], recipes: [recipe] }] };
    const open = new FontCatalogue(data);
    check('an open catalog finds it by the marker', open.recipesFor([recipe.base.marker]).length === 1);
    const locked = new FontCatalogue(lock.lock(data, { maker: 0.35, font: 0.55, floor: 3 }));
    const got = locked.recipesFor([recipe.base.marker]);
    check('a locked catalog opens it with the marker', got.length === 1 && got[0].id === 'test-recipe' && got[0].maker === 'Test Maker');
    check('and keeps it closed without', locked.recipesFor(['00'.repeat(32)]).length === 0);
  }

  console.log('planning reads the records only');
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'recipe-plan-'));
    makeBundle(dir);
    const fh = require(path.join(ROOT, 'soundFontFileHash.js'));
    const recs = await fh.collectFileRecordsAsync(dir);
    const plan = R.planRecipe(recs, recipe);
    check('it finds the base by its marker file', plan && plan.baseDir === 'Test_default - Proffie', plan && plan.baseDir);
    check('it builds every color but the base', plan && plan.versions.map((v) => v.name).join(',') === 'Red,Gold');
    check('a piece shipped for two boards claims both folders', plan && plan.pieceDirs.filter((d) => /Red/.test(d)).length === 2, JSON.stringify(plan && plan.pieceDirs));
    const red = plan.versions.find((v) => v.name === 'Red');
    check('the version takes the piece files with the base font\'s names', red.files.find((f) => f.rel === 'hum/hum01.wav').from === 'AltColor/Proffie/Red/hum01.wav');
    check('and the base\'s other files', red.files.some((f) => f.rel === 'swng/swng01.wav' && f.from === 'Test_default - Proffie/swng/swng01.wav'));
    check('a whole font holding the sounds is not a piece', !plan.pieceDirs.includes('Test_default - CFX'));
    fs.rmSync(dir, { recursive: true, force: true });
  }

  console.log('the other ops');
  {
    const files = [{ rel: 'hum/hum01.wav', from: 'b/hum/hum01.wav' }, { rel: 'font/font01.wav', from: 'b/font/font01.wav' }];
    const piece = [{ name: 'extra.wav', from: 'p/extra.wav' }];
    check('add puts piece files in', R.applyOp(files, piece, { op: 'add', into: 'blst' }).some((f) => f.rel === 'blst/extra.wav'));
    check('rename moves a file', R.applyOp(files, piece, { op: 'rename', from: 'hum/hum01.wav', to: 'hum/hum.wav' }).some((f) => f.rel === 'hum/hum.wav'));
    check('remove leaves one out', R.applyOp(files, piece, { op: 'remove', path: 'font/font01.wav' }).length === 1);
  }

  console.log('expanding a source');
  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'recipe-src-'));
  const pack = path.join(src, 'Test_Bundle_v1');
  makeBundle(pack);
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'recipe-ud-'));
  const imp = await S.importSource({ userData: ud, sourcePath: pack, originalName: 'Test_Bundle_v1', metadata: {} });
  check('the bundle imports', imp && imp.ok, imp && imp.error);
  const ex = await R.expandSource(ud, imp.uuid, { recipes: [recipe] });
  check('it builds a folder per version', ex.expanded.length === 1 && ex.expanded[0].folders.length === 2, JSON.stringify(ex));
  const again = await R.expandSource(ud, imp.uuid, { recipes: [recipe] });
  check('a second run changes nothing', again.expanded.length === 0);
  const tree = path.join(S.sourcesRoot(ud), imp.uuid, 'source');
  const redDir = ex.expanded[0].folders.find((f) => /Test-Red/.test(f));
  const redHum = path.join(tree, ...`${redDir}/hum/hum01.wav`.split('/'));
  check('the version folder holds the piece\'s file', fs.existsSync(redHum) && fs.readFileSync(redHum).equals(tone('Red', 'hum/hum01.wav')));
  check('and shares the base\'s files by link', fs.statSync(path.join(tree, ...`${redDir}/swng/swng01.wav`.split('/'))).nlink > 1);
  const cands = (await S.getCachedCandidates(ud, imp.uuid)).candidates;
  const names = cands.map((c) => c.path).join(' | ');
  check('the fonts are the base and the versions', cands.length === 3, names);
  check('no piece folder is offered as a font', !cands.some((c) => /AltColor/.test(c.path)), names);
  const base = cands.find((c) => /default - Proffie/.test(c.path));
  check('the base\'s other board rides it', base && (base.otherFlavors || []).some((f) => /CFX/.test(f)), JSON.stringify(base && base.otherFlavors));
  check('a built version is marked as the recipe\'s', cands.some((c) => c.recipeBuilt && /Test-Red/.test(c.path)));

  console.log('a built version is an ordinary font');
  const red = cands.find((c) => /Test-Red/.test(c.path));
  const r = await E.createEntry({ userData: ud, sourceUuid: imp.uuid, candidate: red, name: 'Test-Red', metadata: {} });
  check('it is created from its folder', r.ok, r.error);
  E.getEntryContentHash(ud, 'Test-Red');
  check('not Customized', E.getEntryCustomization(ud, 'Test-Red').customized === false, JSON.stringify(E.getEntryCustomization(ud, 'Test-Red')));
  const lib = E.entriesRoot(ud);
  fs.appendFileSync(path.join(lib, 'Test-Red', 'clsh', 'clsh01.wav'), Buffer.from([9]));
  const mp = path.join(lib, 'Test-Red', 'meta.json'); const m = JSON.parse(fs.readFileSync(mp, 'utf8')); m.contentHashDirty = true; fs.writeFileSync(mp, JSON.stringify(m));
  E.getEntryContentHash(ud, 'Test-Red');
  check('Customized once changed', E.getEntryCustomization(ud, 'Test-Red').customized === true);

  console.log('a source missing part of what a recipe uses');
  const src2 = fs.mkdtempSync(path.join(os.tmpdir(), 'recipe-src2-'));
  const pack2 = path.join(src2, 'Test_Bundle_v1');
  makeBundle(pack2, { dropRedFile: true });
  const ud2 = fs.mkdtempSync(path.join(os.tmpdir(), 'recipe-ud2-'));
  const imp2 = await S.importSource({ userData: ud2, sourcePath: pack2, originalName: 'Test_Bundle_v1', metadata: {} });
  const ex2 = await R.expandSource(ud2, imp2.uuid, { recipes: [recipe] });
  check('only the complete versions are built', ex2.expanded.length === 1 && ex2.expanded[0].folders.length === 1 && /Gold/.test(ex2.expanded[0].folders[0]), JSON.stringify(ex2));

  check('and the near miss is reported', ex2.nearMiss && ex2.nearMiss.length === 1 && ex2.nearMiss[0].built === 1 && ex2.nearMiss[0].of === 2, JSON.stringify(ex2.nearMiss));

  console.log('a piece missing only from its own folder is not built from another board\'s copy');
  const src3 = fs.mkdtempSync(path.join(os.tmpdir(), 'recipe-src3-'));
  const pack3 = path.join(src3, 'Test_Bundle_v1');
  makeBundle(pack3, { dropRedProffieOnly: true });
  const ud3 = fs.mkdtempSync(path.join(os.tmpdir(), 'recipe-ud3-'));
  const imp3 = await S.importSource({ userData: ud3, sourcePath: pack3, originalName: 'Test_Bundle_v1', metadata: {} });
  const ex3 = await R.expandSource(ud3, imp3.uuid, { recipes: [recipe] });
  check('Red is not built from the CFX copy', ex3.expanded.length === 1 && !ex3.expanded[0].folders.some((f) => /Red/.test(f)), JSON.stringify(ex3.expanded));
  check('and the near miss says so', ex3.nearMiss.length === 1, JSON.stringify(ex3.nearMiss));

  console.log('the base font exported on its own is a plain font, not a near miss');
  const src4 = fs.mkdtempSync(path.join(os.tmpdir(), 'recipe-src4-'));
  makeBundle(src4);
  const alone = path.join(src4, 'Test_default - Proffie');
  const ud4 = fs.mkdtempSync(path.join(os.tmpdir(), 'recipe-ud4-'));
  const imp4 = await S.importSource({ userData: ud4, sourcePath: alone, originalName: 'Test_default - Proffie', metadata: {} });
  const ex4 = await R.expandSource(ud4, imp4.uuid, { recipes: [recipe] });
  check('nothing is built', ex4.expanded.length === 0, JSON.stringify(ex4.expanded));
  check('and no near miss is reported', !(ex4.nearMiss && ex4.nearMiss.length), JSON.stringify(ex4.nearMiss));

  for (const d of [src, ud, src2, ud2, src3, ud3, src4, ud4]) { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} }
  console.log(failed ? `\n${failed} FAILURE(S)` : '\nall font recipe tests passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
