// A font's Last used style follows the preset that was EDITED, wherever it sits in the file. A font
// with nothing saved yet is filled from the last preset in file order when a config is opened. A pass
// with no edit (opening, saving, reordering) changes no font that already has a style. [B-782]
//
// Runs the real _sfWriteBackLastUsedStyles out of renderer/index.html, with the real preset parser.
'use strict';
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
const presetParser = require('../renderer/presetParser.js');

let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}

const a = html.indexOf('function _sfSlotColorString(slot) {');
const b = html.indexOf('async function doSave() {', a);
const src = a >= 0 && b > a ? html.slice(a, b) : '';
check('located', src.includes('let _sfLastUsedPrev = null;') && src.includes('async function _sfWriteBackLastUsedStyles() {'));

const preset = (font, style, colors, name) =>
  `  { "${font};common", "",\n    StylePtr<${style}>(${colors === null ? '' : `"${colors}"`}),\n    "${name}" },\n`;
const cfg = (rows) => `Preset presets[] = {\n${rows.join('\n')}};\n`;

// One app session: entries persist across passes, and so does the function's own memory.
const session = () => {
  const meta = {
    OB: { linkedStyleLibraryEntry: '', linkedStyleColors: '' },
    MAUL: { linkedStyleLibraryEntry: 'Prequel', linkedStyleColors: '0,65535,0' },
  };
  const state = { text: '', file: 'a.h', lib: ['Prequel', 'Other'] };
  const entries = () => Object.keys(meta).map((name) => ({ name, meta: { ...meta[name] } }));
  const window = {
    _sfEntriesCache: entries(),
    getEditorContent: () => state.text,
    _getLibraryStyles: () => state.lib,
    electronAPI: {
      updateEntryMeta: async ({ currentName, updates }) => { Object.assign(meta[currentName], updates); return { ok: true }; },
      listEntries: async () => ({ ok: true, entries: entries() }),
    },
  };
  const f = new Function('window', 'presetParser', '_sfFontDir', 'getFile',
    `let currentFilePath; const _sync = () => { currentFilePath = getFile(); };\n${src}\n`
    + 'return async () => { _sync(); await _sfWriteBackLastUsedStyles(); };');
  const run = f(window, presetParser, (s) => String(s || '').split(';')[0], () => state.file);
  return { meta, state, pass: async (text) => { if (text !== undefined) state.text = text; await run(); } };
};
const saved = (s, font) => `${s.meta[font].linkedStyleLibraryEntry}|${s.meta[font].linkedStyleColors}`;

(async () => {
  console.log('1. opening a config');
  const s = session();
  const open = cfg([
    preset('OB', 'Prequel', '0,0,65535', 'Luke'),
    preset('MAUL', 'Prequel', '65535,0,0', 'Maul'),
    preset('OB', 'Prequel', '40000,0,65535', 'Obi-Wan'),
  ]);
  await s.pass(open);
  check('a font with nothing saved takes the last preset in file order', saved(s, 'OB') === 'Prequel|40000,0,65535', saved(s, 'OB'));
  check('a font that already has a style is not changed by opening', saved(s, 'MAUL') === 'Prequel|0,65535,0', saved(s, 'MAUL'));

  console.log('2. editing');
  const edited = open.replace('"0,0,65535"', '"40000,0,65535 ~ ~ 65535,46260,0"');
  await s.pass(edited);
  check('editing the EARLIER preset of a font sets it, though a later preset uses the font',
    saved(s, 'OB') === 'Prequel|40000,0,65535 ~ ~ 65535,46260,0', saved(s, 'OB'));
  const maulEdit = edited.replace('"65535,0,0"', '"65535,20000,0"');
  await s.pass(maulEdit);
  check('editing a font that already had a style sets it', saved(s, 'MAUL') === 'Prequel|65535,20000,0', saved(s, 'MAUL'));
  check('...and leaves the other font as edited', saved(s, 'OB') === 'Prequel|40000,0,65535 ~ ~ 65535,46260,0');
  const toDefault = maulEdit.replace('StylePtr<Prequel>("65535,20000,0")', 'StylePtr<Prequel>()');
  await s.pass(toDefault);
  check('editing to the default () saves the style with no string', saved(s, 'MAUL') === 'Prequel|', saved(s, 'MAUL'));

  console.log('3. passes with no edit');
  await s.pass();
  check('a save (same text again) changes nothing', saved(s, 'OB') === 'Prequel|40000,0,65535 ~ ~ 65535,46260,0' && saved(s, 'MAUL') === 'Prequel|');
  const rows = toDefault.split('\n  {').length;
  const reordered = cfg([
    preset('OB', 'Prequel', '40000,0,65535', 'Obi-Wan'),
    preset('MAUL', 'Prequel', null, 'Maul'),
    preset('OB', 'Prequel', '40000,0,65535 ~ ~ 65535,46260,0', 'Luke'),
  ]);
  await s.pass(reordered);
  check('reordering presets changes nothing', saved(s, 'OB') === 'Prequel|40000,0,65535 ~ ~ 65535,46260,0', `${rows} ${saved(s, 'OB')}`);

  console.log('4. another config opened');
  s.state.file = 'b.h';
  await s.pass(cfg([preset('OB', 'Other', '1,2,3', 'X'), preset('MAUL', 'Other', null, 'Y')]));
  check('a different config does not override fonts that have a style', saved(s, 'OB') === 'Prequel|40000,0,65535 ~ ~ 65535,46260,0' && saved(s, 'MAUL') === 'Prequel|');
  await s.pass(cfg([preset('OB', 'Other', '9,9,9', 'X'), preset('MAUL', 'Other', null, 'Y')]));
  check('...and an edit in it does', saved(s, 'OB') === 'Other|9,9,9', saved(s, 'OB'));

  console.log('5. the Style Library still loading');
  const t = session();
  t.state.lib = [];
  const helper = `Preset presets[] = {\n  { "OB;common", "",\n    Prequel(),\n    "Luke" },\n};\n`;
  await t.pass(helper);
  t.state.lib = ['Prequel'];
  t.meta.OB.linkedStyleLibraryEntry = 'Other'; t.meta.OB.linkedStyleColors = '';
  await t.pass(helper);
  check('styles appearing once the library loads are not taken as edits', saved(t, 'OB') === 'Other|', saved(t, 'OB'));

  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})();
