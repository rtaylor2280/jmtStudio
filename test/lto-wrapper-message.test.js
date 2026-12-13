// A link that could not start lto-wrapper (seen on a first compile after a fresh install) gets its own
// message, not the raw log. An ordinary lto-wrapper failure does not. [B-800]
'use strict';

require('./plain-error-data').useOrSkip('lto-wrapper message');
const { resolve } = require('../compileErrorMatrix');

let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}

const LD = 'c:/users/katie/appdata/local/jmt/4.6.0-jmt/14-2-rel1-xpack/bin/../lib/gcc/arm-none-eabi/14.2.1/../../../../arm-none-eabi/bin/ld.exe';
const firstRun = `${LD}: error: could not run lto-wrapper\ncollect2.exe: error: ld returned 1 exit status\nexit status 1`;
const r = resolve(firstRun, '', '', []);
check('the first-run link failure gets its message', r && r.id === 'lto-wrapper-could-not-run', r && r.id);
check('it says to compile again', r && /Compile again/.test(r.fix), r && r.fix);

const ordinary = `lto-wrapper.exe: fatal error: make returned 2 exit status\n${LD}: error: lto-wrapper failed\ncollect2.exe: error: ld returned 1 exit status`;
const o = resolve(ordinary, '', '', []);
check('an ordinary lto-wrapper failure does not', !o || o.id !== 'lto-wrapper-could-not-run', o && o.id);

if (failures) { console.log(`\n${failures} failed`); process.exit(1); }
console.log('\nall passed');
