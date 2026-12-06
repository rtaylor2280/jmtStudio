'use strict';
// A half-typed quote stays inside its own preset, and a name's escapes read back as written. [B-713]

const { parsePresets } = require('../renderer/presetParser.js');

let failed = 0;
const ok = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  console.log(`${a === b ? 'PASS' : 'FAIL'}  ${name}${a === b ? '' : `  <- ${a}`}`);
  if (a !== b) failed++;
};

const config = (font2, name1 = 'Ezra Bridger') => `#ifdef CONFIG_PRESETS
Preset presets[] = {
  { "Ezra;common", "tracks/a.wav",
    StylePtr<Black>(),
    "${name1}" },
  { ${font2}, "tracks/b.wav",
    StylePtr<Red>(),
    "Cowboy" },
  { "Third;common", "tracks/c.wav",
    StylePtr<Blue>(),
    "Third" },
};
#endif
`;
const names = (text) => parsePresets(text).arrays.map(a => a.presets.map(p => p.displayName));

ok('closed quotes read every preset', names(config('"Blind_Cowboy;common"')), [['Ezra Bridger', 'Cowboy', 'Third']]);
ok('no quotes keeps the others', names(config('Blind_Cowboy;common')), [['Ezra Bridger', 'Cowboy', 'Third']]);
ok('an opening quote only keeps every preset', names(config('"Blind_Cowboy;common')), [['Ezra Bridger', 'Cowboy', 'Third']]);
ok('a closing quote only keeps every preset', names(config('Blind_Cowboy;common"')), [['Ezra Bridger', 'Cowboy', 'Third']]);

const esc = parsePresets(config('"Blind_Cowboy;common"', 'Ezra\\nBridger')).arrays[0].presets;
ok('a \\n in a name reads back as written', esc[0].displayName, 'Ezra\\nBridger');
ok('the presets after it still read', esc.map(p => p.displayName).slice(1), ['Cowboy', 'Third']);
ok('an escaped quote stays inside its name', parsePresets(config('"Blind_Cowboy;common"', 'Say \\"hi\\"')).arrays[0].presets[0].displayName, 'Say \\"hi\\"');

process.exit(failed ? 1 : 0);
