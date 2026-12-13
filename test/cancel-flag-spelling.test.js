// Cancel is spelled with one L, everywhere: `canceled`, `canceling`. [2026-10-07; one L since B-490]
//
// WHY THE SPELLING IS A CORRECTNESS PROBLEM AND NOT TIDINESS. A result object carrying one
// spelling of the cancel flag, read with the other, is `undefined`, which is falsy, which reads as
// "not canceled" - so the door reports SUCCESS after the user pressed Cancel. A cancel returns
// ok:true with the flag set, deliberately, so the user's own click is not a red error; three export
// doors once reported a finished export after a cancel through exactly that route. A spelling split
// is a second, independent route to the same bug, and it fails open and silent.
//
// WHY ONE L. The app is American, and American English writes canceled and canceling. Electron's
// own dialog result is spelled `canceled` too, so our flag and theirs are the same word.
//
// THE CHECK ASSERTS THE RIGHT SPELLING RATHER THAN MERELY THAT TWO SIDES AGREE, and it covers
// every tracked .js and .html file of the app: the flag in code and every on-screen message.
// `cancellation` is the American spelling as well and is not counted.
'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

let failed = 0;
const ok = (name, cond, why) => {
  if (!cond) failed++;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}` + (cond || !why ? '' : `\n       ${why}`));
};

const root = path.join(__dirname, '..');

// Comments are stripped first: a `//` line naming a spelling is prose about the code, not a site.
const strip = (src) => src.replace(/^\s*\/\/.*$/gm, '');

const TWO_L = /cancell(ed|ing)/gi;
const count = (src) => (strip(src).match(TWO_L) || []).length;

// THE CONTROL, AND IT RUNS BEFORE ANYTHING IS REPORTED. A scanner that returns zero looks
// exactly like a codebase that is clean.
{
  ok('CONTROL: a two-L flag write is counted', count('return { ok: true, cancel' + 'led: true };') === 1);
  ok('CONTROL: a two-L flag read is counted', count('if (r.cancel' + 'led) return;') === 1);
  ok('CONTROL: a two-L on-screen message is counted', count("toast('Export cancel" + "led');") === 1);
  ok('CONTROL: a two-L -ing form is counted', count("label.textContent = 'Cancel" + "ling...';") === 1);
  ok('CONTROL: a commented-out occurrence is NOT counted', count('// cancel' + 'led: true in a comment') === 0);
  ok('CONTROL: one L is NOT counted', count("return { ok: false, canceled: true, error: 'Import canceled.' };") === 0);
  ok('CONTROL: cancellation is NOT counted', count("'Cancellation requested'") === 0);
}

// Every tracked .js and .html file of the app: not the tests, the scratch tooling, or Monaco.
const files = execSync('git ls-files "*.js" "*.html"', { cwd: root }).toString().split('\n')
  .filter(Boolean).filter(f => !/^(test|local|renderer\/vs|scripts)\//.test(f));
ok('the scan reached the app', files.includes('main.js') && files.includes('renderer/index.html')
   && files.includes('soundFontSharedTracks.js'), `${files.length} files`);

const bad = [];
for (const rel of files) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) continue;
  const n = count(fs.readFileSync(abs, 'utf8'));
  if (n) bad.push(`${rel}: ${n}`);
}
ok(`no two-L cancel spelling in ${files.length} app files`, bad.length === 0,
   `${bad.join(', ')}. Cancel is spelled with one L: canceled, canceling. A result carrying `
   + `one spelling read as the other is undefined, so the door reports success after a cancel.`);

console.log(failed ? `\n${failed} failure(s)` : '\nall passed');
process.exit(failed ? 1 : 0);
