// A named style whose name is all capitals (StylePtr<EXE>()) is a named style, not an inline color, so
// its Last used follows edits. ProffieOS's own all-caps colors (StylePtr<CYAN>()) stay inline. [B-782]
'use strict';

const path = require('path');
const parserPath = process.env.PRESET_PARSER || path.join(__dirname, '..', 'renderer', 'presetParser.js');
const { parsePresets } = require(parserPath);

let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}

const cfg = [
  '#ifdef CONFIG_PRESETS',
  'Preset presets[] = {',
  '  { "f1", "t", StylePtr<EXE>(), "a" },',
  '  { "f2", "t", StylePtr<MY_STYLE_2>(), "b" },',
  '  { "f3", "t", StylePtr<CYAN>(), "c" },',
  '  { "f4", "t", StylePtr<WHITE>(), "d" },',
  '};',
  'BladeConfig blades[] = { { 0, WS281XBladePtr<144, bladePin, Color8::GRB, PowerPINS<bladePowerPin2> >(), CONFIGARRAY(presets) } };',
  '#endif',
  '',
].join('\n');

const presets = parsePresets(cfg).arrays[0].presets;
const cls = presets.map(p => p.styles[0] && p.styles[0].styleClass);
check('parsed four presets', presets.length === 4, String(presets.length));
check('EXE is a named style', cls[0] === 'helper', cls[0]);
check('MY_STYLE_2 is a named style', cls[1] === 'helper', cls[1]);
check('CYAN stays inline', cls[2] === 'inline', cls[2]);
check('WHITE stays inline', cls[3] === 'inline', cls[3]);

if (failures) { console.log(`\n${failures} failed`); process.exit(1); }
console.log('\nall passed');
