// A card's copy of a font the library already has can replace that font instead of landing beside it
// as Name_2, when the library font has nothing of its own; and a version already beside its font can
// be made the font. Real pipeline: a real source with its manifest, real fonts. [B-728]
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const S = require(path.join(ROOT, 'soundFontSources'));
const E = require(path.join(ROOT, 'soundFontEntries'));
const B = require(path.join(ROOT, 'soundFontBulkImport'));
let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}
function wav(payload) {
  const data = Buffer.from(payload);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0, 'ascii'); head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVE', 8, 'ascii'); head.write('fmt ', 12, 'ascii');
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(44100, 24); head.writeUInt32LE(88200, 28);
  head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34);
  head.write('data', 36, 'ascii'); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}
const tmp = (t) => fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-b728-' + t + '-'));
const dirs = [];

// A library with one font, Ahsoka, from a real source whose manifest exists.
async function library() {
  const picked = tmp('picked'); dirs.push(picked);
  fs.mkdirSync(path.join(picked, 'Ahsoka'), { recursive: true });
  fs.writeFileSync(path.join(picked, 'Ahsoka', 'hum.wav'), wav('HUM-VENDOR'));
  fs.writeFileSync(path.join(picked, 'Ahsoka', 'swing1.wav'), wav('SWING-VENDOR'));
  const userData = tmp('ud'); dirs.push(userData);
  const imp = await S.importSource({ userData, sourcePath: picked, originalName: 'Bundle', metadata: {} });
  await E.createEntry({ userData, sourceUuid: imp.uuid, candidate: { path: 'Ahsoka' }, name: 'Ahsoka',
    metadata: { tags: ['Vendor'], author: 'Someone', userNotes: 'mine' } });
  await S.ensureSourceManifest(userData, imp.uuid);
  return { userData, uuid: imp.uuid };
}
// The card's copy: the same sounds plus a quote the library does not have.
function cardCopy(name) {
  const card = tmp('card'); dirs.push(card);
  const cf = path.join(card, name);
  fs.mkdirSync(path.join(cf, 'quote'), { recursive: true });
  fs.writeFileSync(path.join(cf, 'hum.wav'), wav('HUM-VENDOR'));
  fs.writeFileSync(path.join(cf, 'swing1.wav'), wav('SWING-VENDOR'));
  fs.writeFileSync(path.join(cf, 'quote', 'q1.wav'), wav('A-NEW-QUOTE'));
  return cf;
}
const fontDir = (ud, n) => path.join(E.entriesRoot(ud), n);

(async () => {
  console.log('1. a card copy replaces a font with nothing of its own');
  {
    const { userData, uuid } = await library();
    const c = E.getEntryCustomization(userData, 'Ahsoka');
    check('setup: the library font reads as not customized', c.known && !c.customized, JSON.stringify(c));
    const cf = cardCopy('Ahsoka_Card');
    const r = await B._importBesideMatch({ userData, src: { absPath: cf, guidedName: 'Ahsoka', _match: { matchName: 'Ahsoka', verdict: 'have_it' } } });
    check('it replaces the font it matched', r && r.ok && r.replaced === 'Ahsoka' && r.name === 'Ahsoka', JSON.stringify(r));
    check('no Ahsoka_2 is made', !fs.existsSync(fontDir(userData, 'Ahsoka_2')));
    check('the font has the card\'s files', fs.existsSync(path.join(fontDir(userData, 'Ahsoka'), 'quote', 'q1.wav')));
    const m = E.findEntryByName(userData, 'Ahsoka').meta;
    check('and keeps its details and place in its source',
      m.author === 'Someone' && m.userNotes === 'mine' && m.sourceUuid === uuid && m.candidatePath === 'Ahsoka', JSON.stringify(m));
    check('the card\'s folder name is another name for the font', (m.formerNames || []).includes('Ahsoka_Card'), JSON.stringify(m.formerNames));
    check('no new source', S.listSources(userData).length === 1);
  }

  console.log('2. "Add as version" in the review keeps the old way');
  {
    const { userData } = await library();
    const cf = cardCopy('Ahsoka_Card');
    const r = await B._importBesideMatch({ userData, src: { absPath: cf, guidedName: 'Ahsoka', _replaceMatch: false,
      _match: { matchName: 'Ahsoka', verdict: 'version' } } });
    check('it comes in beside as Ahsoka_2', r && r.ok && r.name === 'Ahsoka_2' && r.besideOf === 'Ahsoka' && !r.replaced, JSON.stringify(r));
    check('the font itself is untouched', !fs.existsSync(path.join(fontDir(userData, 'Ahsoka'), 'quote')));
  }

  console.log('3. a customized font is never replaced');
  {
    const { userData } = await library();
    fs.writeFileSync(path.join(fontDir(userData, 'Ahsoka'), 'clash1.wav'), wav('MY-OWN-CLASH'));
    E.markEntryContentDirty?.(userData, 'Ahsoka');
    const c = E.getEntryCustomization(userData, 'Ahsoka');
    check('setup: the font reads as customized', c.known && c.customized, JSON.stringify(c));
    const cf = cardCopy('Ahsoka_Card');
    const r = await B._importBesideMatch({ userData, src: { absPath: cf, guidedName: 'Ahsoka', _match: { matchName: 'Ahsoka', verdict: 'have_it' } } });
    check('the card copy comes in beside it instead', r && r.ok && r.name === 'Ahsoka_2' && !r.replaced, JSON.stringify(r));
    check('the customized font keeps its own file', fs.existsSync(path.join(fontDir(userData, 'Ahsoka'), 'clash1.wav')));
  }

  console.log('4. Replace the font with a version of it');
  {
    const { userData } = await library();
    const cf = cardCopy('Ahsoka_Card');
    await B._importBesideMatch({ userData, src: { absPath: cf, guidedName: 'Ahsoka', _replaceMatch: false, _match: { matchName: 'Ahsoka', verdict: 'have_it' } } });
    check('setup: Ahsoka_2 is beside Ahsoka', fs.existsSync(fontDir(userData, 'Ahsoka_2')));
    const r = await E.makeVersionTheFont({ userData, versionName: 'Ahsoka_2', fontName: 'Ahsoka' });
    check('the version becomes the font', r && r.ok && r.name === 'Ahsoka' && r.removed === 'Ahsoka_2' && !r.versionLeft, JSON.stringify(r));
    check('the font has the version\'s files', fs.existsSync(path.join(fontDir(userData, 'Ahsoka'), 'quote', 'q1.wav')));
    check('the version is gone', !fs.existsSync(fontDir(userData, 'Ahsoka_2')));
    const fn = E.findEntryByName(userData, 'Ahsoka').meta.formerNames || [];
    check('its name and the card name it held are names of the font now', fn.includes('Ahsoka_2') && fn.includes('Ahsoka_Card'), JSON.stringify(fn));
    check('the font keeps its details', E.findEntryByName(userData, 'Ahsoka').meta.userNotes === 'mine');

    const other = await library();
    const r2 = await E.makeVersionTheFont({ userData: other.userData, versionName: 'Nope', fontName: 'Ahsoka' });
    check('a font that is not there is refused', r2 && !r2.ok);
    check('the same name twice is refused', !(await E.makeVersionTheFont({ userData, versionName: 'Ahsoka', fontName: 'Ahsoka' })).ok);
  }
  {
    const { userData } = await library();
    const cf = cardCopy('Ahsoka_Card');
    await B._importBesideMatch({ userData, src: { absPath: cf, guidedName: 'Ahsoka', _replaceMatch: false, _match: { matchName: 'Ahsoka', verdict: 'have_it' } } });
    fs.writeFileSync(path.join(fontDir(userData, 'Ahsoka'), 'clash1.wav'), wav('MY-OWN-CLASH'));
    E.markEntryContentDirty?.(userData, 'Ahsoka');
    const r = await E.makeVersionTheFont({ userData, versionName: 'Ahsoka_2', fontName: 'Ahsoka' });
    check('a customized font is not replaced by a version', r && !r.ok && r.customized && fs.existsSync(path.join(fontDir(userData, 'Ahsoka'), 'clash1.wav'))
      && fs.existsSync(fontDir(userData, 'Ahsoka_2')), JSON.stringify(r));
  }

  console.log('5. wiring');
  const h = fs.readFileSync(path.join(ROOT, 'renderer', 'index.html'), 'utf8');
  check('the review row offers Replace / Add as version, Replace first for a card folder (Add as version for a zip), only for a font that is not customized',
    /if \(!c \|\| !c\.known \|\| c\.customized \|\| row\.replaceSel\) return;/.test(h)
    && /\[\['replace', `Replace \$\{_for\}`\], \['version', 'Add as version'\]\]/.test(h) && /sel\.value = \/\\\.zip\$\/i\.test\(src\.absPath\) \? 'version' : 'replace';/.test(h));
  check('the row\'s choice goes to the import', /_replaceMatch: r\.replaceSel \? r\.replaceSel\.value === 'replace' : undefined,/.test(h));
  check('the summary counts replaced fonts', /fonts replaced by the card's copies/.test(h));
  check('the font menu offers Replace X with this', /mkItem\(`Replace \$\{_font\.name\} with this…`, '', \(\) => \{ _sfMakeVersionTheFont\(name, _font\.name\); \}\);/.test(h));
  check('the open source is taken before any dialog and its list drawn again after the last one',
    /const uuidBefore = _sfSourceOriginalUuid;[\s\S]{0,400}await _sfRenderSourceEntries\(uuidBefore\);/.test(h)
    && /hideCancel: true,\s*\}\);\s*\/\/ The open source's list, drawn again after the last dialog[^\n]*\n\s*await backToSource\(\);/.test(h)
    && /if \(!go\) \{ await backToSource\(\); return; \}/.test(h));
  const pre = fs.readFileSync(path.join(ROOT, 'preload.js'), 'utf8');
  const main = fs.readFileSync(path.join(ROOT, 'main.js'), 'utf8');
  check('preload and main carry it', /makeVersionTheFont: .*'entries:makeVersionTheFont'/.test(pre) && /ipcMain\.handle\('entries:makeVersionTheFont'/.test(main));

  for (const d of dirs) { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} }
  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})();
