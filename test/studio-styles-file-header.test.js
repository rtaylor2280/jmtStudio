// Opening a config brings in the styles file beside it when it is one of Studio's own: the SD
// Export's "Styles used by" file, or a whole Style Library export. [B-761]
// Runs the real pattern lifted out of renderer/index.html, against the real headers Studio writes.
'use strict';

const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
const m = html.match(/^const _STUDIO_STYLES_FILE_RE\s*=\s*(\/.+\/[a-z]*);$/m);
if (!m) { console.error('_STUDIO_STYLES_FILE_RE not found'); process.exit(1); }
const re = new Function(`return ${m[1]};`)();

let failed = 0;
const ok = (label, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}`); if (!cond) failed++; };
const rule = '// ============================================================';

ok('the SD Export styles file', re.test(`${rule}\n// Styles used by my_config.h (ezra_bridger.h)  ·  JMT Studio (jmtfoundry.com)\n// @jmt:created     2026-12-04\n${rule}\n`));
ok('a whole Style Library export', re.test(`${rule}\n// Style Library  ·  JMT Studio (jmtfoundry.com)\n// @jmt:created     2026-11-04\n// @jmt:updated     2026-12-04\n${rule}\n`));
ok('control: a creator\'s style file is not one of Studio\'s', !re.test('/* copyright Fett263 Simple (Primary Blade) OS7 Style\n'));
ok('control: a hand-written styles file is not one of Studio\'s', !re.test('// my styles\nusing Fire = StyleFire<Red,Yellow>;\n'));
ok('control: a library header from someone else is not Studio\'s', !re.test('// Style Library by SomeoneElse\n'));

console.log(failed ? `\n${failed} failure(s)` : '\nall passed');
process.exit(failed ? 1 : 0);
