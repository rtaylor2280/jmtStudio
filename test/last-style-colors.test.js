// A font's Last used style keeps the colors it was used in. [B-738]
//
// The same style can be used on several fonts in different colors. The color lives in
// the StylePtr's quoted argument string, so a config save records that string beside the style name,
// and picking the font writes it back into the quotes.
//
// Runs the renderer's own _sfSlotColorString over presets parsed by the real preset parser, then checks
// the wiring at each door: write-back, auto-populate, the font window, pairing, and the main-side copies.
'use strict';

const fs   = require('fs');
const path = require('path');
const vm   = require('vm');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'renderer', 'index.html'), 'utf8');
function extract(fnName) {
  const start = HTML.indexOf(`function ${fnName}(`);
  if (start < 0) throw new Error(`${fnName} not found in index.html`);
  let depth = 0, i = HTML.indexOf('{', start);
  for (; i < HTML.length; i++) {
    if (HTML[i] === '{') depth++;
    else if (HTML[i] === '}') { depth--; if (depth === 0) break; }
  }
  return HTML.slice(start, i + 1);
}

const presetParser = require('../renderer/presetParser.js');
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(extract('_sfSlotColorString'), sandbox);
const colorOf = (presetText) => {
  const cfg = `#ifdef CONFIG_PRESETS\nPreset presets[] = {\n${presetText}\n};\nBladeConfig blades[] = {\n { 0, WS281XBladePtr<144, bladePin, Color8::GRB, PowerPINS<bladePowerPin2, bladePowerPin3> >(), CONFIGARRAY(presets) },\n};\n#endif\n`;
  const p = presetParser.parsePresets(cfg);
  const slot = p.arrays[0].presets[0].styles[0];
  return sandbox._sfSlotColorString(slot);
};

let failures = 0;
function check(label, ok, detail) {
  if (ok) console.log(`  ok   ${label}`);
  else { failures++; console.log(`  FAIL ${label}${detail !== undefined ? `  <- ${detail}` : ''}`); }
}

console.log('1. the color string a slot carries');
{
  const c = colorOf('{ "Kyber", "tracks/a.wav", StylePtr<MyStyle>("65535,0,0 ~ 0,0,65535"), "kyber" },');
  check('a plain quoted string is recorded as written', c === '65535,0,0 ~ 0,0,65535', c);
  const none = colorOf('{ "Kyber", "tracks/a.wav", StylePtr<MyStyle>(), "kyber" },');
  check('empty parens record no colors', none === '', none);
  const other = colorOf('{ "Kyber", "tracks/a.wav", StyleNormalPtr<CYAN, WHITE, 300, 800>(), "kyber" },');
  check('another wrapper records no colors', other === '', other);
}

console.log('2. the doors');
check('config save records the colors beside the name',
  /uses\.push\(\{ font, name: styleName, colors: _sfSlotColorString\(slot0\) \}\);/.test(HTML)
  && /updates: \{ linkedStyleLibraryEntry: u\.value, linkedStyleColors: u\.colors \}/.test(HTML)
  && /if \(current === desired\.name && curColors === desired\.colors\) continue;/.test(HTML));
check('picking the font writes the colors back into the quotes',
  /const savedColors = \(entry\.meta && entry\.meta\.linkedStyleColors \|\| ''\)/.test(HTML)
  && /expr = `\$\{expr\.slice\(0, -2\)\}\("\$\{savedColors\}"\)`;/.test(HTML));
check('a font window Save writes colors only when the style changed there',
  /\? \{ linkedStyleColors: '' \} : \{\}\),   \/\/ \[B-738\]/.test(HTML));
// [B-783] The font window's Last used style is read-only: no color dots, no pencil or picker.
check('the font window shows no color dots for it', !/sf-last-style-colors/.test(HTML));
check('...and no pencil or picker to change it',
  !/btn-sf-last-style-edit|sf-detail-last-style-combo|sf-detail-last-style-input/.test(HTML));
check('its name tests the style with this font [B-785], and its menu is Open, Test, Remove',
  /disp\.classList\.toggle\('sf-last-style-link', inLib\);/.test(HTML)
  && /lastStyleDisplay\?\.addEventListener\('click', \(\) => \{\s*const name = _sfLastStyleInLib\(\);\s*if \(name\) _testStyle\(name, \{ font: \(_sfDetailEdit && _sfDetailEdit\.name\) \|\| '' \}\);/.test(HTML)
  && /mkItem\('Open', '', _sfOpenLastStyle\);\s*menu\.appendChild\(_testStyleMenuItem\(name, close, \(\) => \(_sfDetailEdit && _sfDetailEdit\.name\) \|\| ''\)\);/.test(HTML)
  && /mkItem\('Remove', 'danger', \(\) => _sfCommitLastStyle\(''\)\);/.test(HTML));
check('(none) is dim italic, as (empty) is',
  /\.sf-last-style-none \{ color: var\(--c-text-dim\); font-style: italic; \}/.test(HTML)
  && /disp\.classList\.toggle\('sf-last-style-none', !stored\);/.test(HTML));
check('the font details come back however the style window closes',
  /if \(!_sfLastStyleStashed \|\| sd\.classList\.contains\('active'\)\) return;[\s\S]{0,160}modal-sf-entry-detail'\)\?\.classList\.add\('active'\)/.test(HTML));

console.log('3. carried wherever the link is carried');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
check('new entry and copy', (read('soundFontEntries.js').match(/linkedStyleColors:/g) || []).length === 2);
check('bulk import, both paths', (read('soundFontBulkImport.js').match(/linkedStyleColors:/g) || []).length === 2);
check('curation sidecar', /'linkedStyleLibraryEntry', 'linkedStyleColors'/.test(read('soundFontCuration.js')));
check('backup compare', /key: 'linkedStyleColors'/.test(read('soundFontBackup.js')));

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
