// The font catalog carries packages: each a vendor download, with the files it ships beyond its fonts' sounds.
// A file that ships in exactly one package names that package, in the plain catalog and the locked one alike, and
// only to someone holding the file. The released app (v1.8.1) still accepts and reads a locked catalog that has
// them. An import whose files name a package one of your sources holds belongs to that source. [B-824, step 8]
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const L = require(path.join(ROOT, 'catalogueLock'));
const R = require(path.join(ROOT, 'catalogueRail'));
const FC = require(path.join(ROOT, 'fontCatalogue'));
let failures = 0;
function check(label, ok, detail) { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`); if (!ok) failures++; }
const h16 = (s) => require('crypto').createHash('sha256').update(s).digest('hex');
const sh = (s) => h16(s).slice(0, 16);

function catalog(extra = {}) {
  const font = (id, name, tag) => ({ id, name, demo: '', store: 'https://example.com/' + id, sounds: Array.from({ length: 8 }, (_, i) => [`${name}/s${i}.wav`, sh(`${tag}-${i}`)]) });
  return { schema: 1, version: 5, updated: '2026-12-15', creators: [
    { id: 'kyber', name: 'Kyber', website: '', fonts: [font('kyber--father', 'Father', 'F'), font('kyber--vader', 'Vader', 'V')],
      packages: [{ id: 'kyber--father--2026-12-15', name: 'Father', recorded: '2026-12-15', fonts: ['kyber--father'],
        files: [['Father/_Extras/breath.wav', sh('BREATH')], ['Father/_Extras/march.wav', sh('MARCH')], ['Father/smoothsw.ini', sh('SMOOTH')], ['Father/s0.wav', sh('F-0')]] },
      { id: 'kyber--vader--2026-12-15', name: 'Vader', recorded: '2026-12-15', fonts: ['kyber--vader'],
        files: [['Vader/smoothsw.ini', sh('SMOOTH')], ['Vader/extras/choke.wav', sh('CHOKE')]] }], ...extra },
  ] };
}

(async () => {
  console.log('which files name a package');
  {
    const data = R.catalogueFiles(catalog()).data;
    const pk = L.packageFiles(data);
    check('a file in only one package names it', pk.get(sh('BREATH')) && pk.get(sh('BREATH')).name === 'Father' && pk.get(sh('CHOKE')).name === 'Vader');
    check('a file in two packages names neither (a stock smoothsw.ini)', !pk.has(sh('SMOOTH')));
    check('a font\'s own sound names no package', !pk.has(sh('F-0')));
    check('the plain catalog checks out', R.catalogueProblem(data) === null, R.catalogueProblem(data));
    const bad = R.catalogueFiles(catalog()).data; bad.creators[0].packages[0].fonts = ['someone--else'];
    check('a package naming a font not of its maker is refused', /package fonts/.test(R.catalogueProblem(bad) || ''), R.catalogueProblem(bad));
  }

  console.log('locked as plain');
  const data = R.catalogueFiles(catalog()).data;
  const locked = JSON.parse(JSON.stringify(L.lock(data, FC.LOCK_THRESHOLDS)));
  {
    check('the locked file checks out', R.lockedProblem(locked) === null, R.lockedProblem(locked));
    const lc = new FC.FontCatalogue(locked), pc = new FC.FontCatalogue(data);
    const want = [...pc.packagesOf([sh('BREATH'), sh('MARCH')]).values()];
    const got = [...lc.packagesOf([sh('BREATH'), sh('MARCH')]).values()];
    check('locked names the same package as plain, counting the files', JSON.stringify(got) === JSON.stringify(want) && got.length === 1 && got[0].name === 'Father' && got[0].maker === 'Kyber' && got[0].count === 2, JSON.stringify({ got, want }));
    check('nothing for a file it does not hold', lc.packagesOf([sh('NOPE')]).size === 0);
    check('the one product these files name is the source name, locked and plain',
      lc.packageNameOf([sh('BREATH'), sh('F-0')]) === 'Father' && pc.packageNameOf([sh('BREATH'), sh('F-0')]) === 'Father');
    check('no product name when the files name none (a font\'s own sounds only)', lc.packageNameOf([sh('F-0'), sh('F-1')]) === null);
    check('no product name when they name two', lc.packageNameOf([sh('BREATH'), sh('CHOKE')]) === null);
    check('no package path or name sits in the locked file in the clear', !JSON.stringify(locked).includes('_Extras') && !JSON.stringify(locked).includes('"Father"'));
    const broken = JSON.parse(JSON.stringify(locked)); broken.packages = { 'not a key!': 'x' };
    check('a bad package box is refused', R.lockedProblem(broken) === 'package box');
  }

  console.log('the released app reads it');
  {
    const tag = 'v1.8.1';
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-181-'));
    for (const f of ['catalogueRail.js', 'catalogueLock.js', 'fontCatalogue.js']) fs.writeFileSync(path.join(dir, f), cp.execSync(`git show ${tag}:${f}`, { cwd: ROOT }));
    // The released files themselves; their one outside helper is today's, which the catalog does not reach into.
    fs.writeFileSync(path.join(dir, 'soundFontCompare.js'), `module.exports = require(${JSON.stringify(path.join(ROOT, 'soundFontCompare.js'))});\n`);
    let oldRail, oldFC;
    try { oldRail = require(path.join(dir, 'catalogueRail.js')); oldFC = require(path.join(dir, 'fontCatalogue.js')); } catch (e) { check('v1.8.1 files load', false, e.message); }
    if (oldRail && oldFC) {
      check('v1.8.1 accepts a locked catalog carrying packages', oldRail.lockedProblem(locked) === null, oldRail.lockedProblem(locked));
      const id = new oldFC.FontCatalogue(locked).identify(data.creators[0].fonts[0].sounds.map(s => s[1]));
      check('and still names a font from it', id && id.tier === 'fill' && id.font.name === 'Father', JSON.stringify(id));
    }
  }

  console.log('an import holding a package file of a source you have');
  {
    const S = require(path.join(ROOT, 'soundFontSources'));
    const IP = require(path.join(ROOT, 'importPlan'));
    const wav = (p) => { const d = Buffer.from(p); const h = Buffer.alloc(44); h.write('RIFF', 0, 'ascii'); h.writeUInt32LE(36 + d.length, 4); h.write('WAVE', 8, 'ascii'); h.write('fmt ', 12, 'ascii'); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36, 'ascii'); h.writeUInt32LE(d.length, 40); return Buffer.concat([h, d]); };
    const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-pkg-ud-'));
    const lib = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-pkg-lib-'));
    fs.mkdirSync(path.join(lib, 'Father', '_Extras'), { recursive: true });
    fs.writeFileSync(path.join(lib, 'Father', 'hum.wav'), wav('LIB-HUM'));
    fs.writeFileSync(path.join(lib, 'Father', '_Extras', 'breath.wav'), wav('PKG-BREATH'));
    const held = await S.importSource({ userData: ud, sourcePath: lib, originalName: 'Father', metadata: {} });
    await require(path.join(ROOT, 'soundFontEntries')).createEntry({ userData: ud, sourceUuid: held.uuid, candidate: { path: 'Father', name: 'Father' }, name: 'Father' });
    await S.ensureSourceManifest(ud, held.uuid);
    // The catalog's Father package ships breath.wav; the import is an extras pack carrying it and a new sound.
    const full = (b) => require('crypto').createHash('sha256').update(b).digest('hex');
    const breath = full(wav('PKG-BREATH')).slice(0, 16);
    const cat = catalog(); cat.creators[0].packages[0].files.push(['Father/_Extras/breath.wav', breath]);
    FC.setData(JSON.parse(JSON.stringify(L.lock(R.catalogueFiles(cat).data, FC.LOCK_THRESHOLDS))));
    const pack = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-pkg-in-'));
    fs.mkdirSync(path.join(pack, 'Extras'), { recursive: true });
    fs.writeFileSync(path.join(pack, 'Extras', 'breath.wav'), wav('PKG-BREATH'));
    fs.writeFileSync(path.join(pack, 'Extras', 'gasp.wav'), wav('NEW-GASP'));
    const arr = await S.importSource({ userData: ud, sourcePath: pack, originalName: 'Father_Extras', metadata: {} });
    const d = await IP.decideImport({ userData: ud, uuid: arr.uuid, candidates: [] });
    check('Q1 says yes by the package, and it joins your source', d.q1 && d.reasons.includes('package') && d.action === 'join' && d.target === held.uuid && d.explainedBy === 'catalog', JSON.stringify(d));
    const ls = await IP.looseSounds({ userData: ud, uuid: arr.uuid });
    check('the no-font dialog preselects that source', ls.catalog && ls.catalog.uuid === held.uuid && ls.catalog.package === 'Father', JSON.stringify(ls.catalog));
    // Control: the same import against a catalog without that package file is a new source.
    FC.setData(JSON.parse(JSON.stringify(L.lock(R.catalogueFiles(catalog()).data, FC.LOCK_THRESHOLDS))));
    const d2 = await IP.decideImport({ userData: ud, uuid: arr.uuid, candidates: [] });
    check('control: without the package file it is new', d2.action === 'new' && !d2.reasons.includes('package'), JSON.stringify(d2));
  }
  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
