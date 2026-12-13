// Sizes are shown the way this computer's own file manager shows them: macOS in powers of 1000
// (Finder), Windows and Linux in powers of 1024 (Explorer), under the same KB/MB/GB names, from
// one definition every size display uses. [B-706]
'use strict';
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}

const { sizeUnits } = require('../renderer/size-format.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
const vp = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'versionsPanel.js'), 'utf8');

console.log('1. the units');
const mac = sizeUnits('darwin'), win = sizeUnits('win32'), lin = sizeUnits('linux');
check('macOS: 1000, as Finder', mac.K === 1000 && mac.M === 1e6 && mac.G === 1e9);
check('Windows and Linux: 1024, as Explorer', win.K === 1024 && win.G === 1024 ** 3 && lin.G === 1024 ** 3);

console.log('2. a size as each shows it');
const fmtSrc = (() => { const i = html.indexOf('function fmtBytes('); let d = 0;
  for (let k = html.indexOf('{', i); k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}' && !--d) return html.slice(i, k + 1); } })();
const fmtOn = (units) => new Function('SIZE', `${fmtSrc}\nreturn fmtBytes;`)(units);
// The footer from the Mac pass: 3.55 GB in Finder, which 1024-based division showed as 3.30.
const bytes = 3.55e9;
check('Mac shows what Finder shows', fmtOn(mac)(bytes) === '3.55 GB', fmtOn(mac)(bytes));
check('Windows shows what Explorer shows', fmtOn(win)(bytes) === '3.31 GB', fmtOn(win)(bytes));

console.log('3. every size display uses the one definition');
check('loaded first in the page', html.indexOf('<script src="./size-format.js"></script>') > 0
  && html.indexOf('<script src="./size-format.js"></script>') < html.indexOf('<script src="./effect-keywords.js"></script>'));
// A line that divides by 1024 (or 1048576) and shows KB, MB or GB is a size display doing its own math.
const own = (src) => src.split('\n').filter((l) => /\b(1024|1048576)\b/.test(l) && /\b(KB|MB|GB)['`]/.test(l));
check('no size display in the page divides by 1024 itself', own(html).length === 0, own(html).join(' | '));
check('nor in the OS Versions panel', own(vp).length === 0 && /SIZE\.M/.test(vp), own(vp).join(' | '));

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
