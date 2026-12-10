// American spelling in the app's own source. [B-774]
//
// Three checks:
//   1. Prose (comments, on-screen strings, HTML text) has no British spelling at all. Comments ship
//      inside app.asar, so they count as much as on-screen text.
//   2. No NEW code name, CSS class or id uses a British spelling. The ones already there are listed
//      by name below; a name not on the list fails.
//   3. No NEW file name uses a British spelling. Same shape: the existing ones are listed.
//
// What is deliberately left British, by the classifier in british-spelling.js:
//   - Greyscale, the font vendor (Greyscale Fonts).
//   - File names, and keys or values that are stored or cross to the data repo ('font-catalogue',
//     'jmt-catalogue-key', the 'greyscale' vendor id, 'licence' as a file name found on cards).
//   - Code names, which are frozen below rather than renamed.
'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { ROOT, label, sourceFiles, scan } = require('./british-spelling');

let failures = 0;
function ok(name, cond, detail) {
  if (cond) { console.log(`  ok   ${name}`); return; }
  failures++;
  console.log(`  FAIL ${name}`);
  if (detail) console.log(`       ${detail}`);
}

// British stems as they appear inside code names (case-insensitive, so it sees fooCatalogueBar).
const STEM = /(catalogu|behaviour|grey|labell(?=ed|ing)|normalis|recognis|summaris|organis|initialis|serialis|optimis|finalis|customis|realis(?!t)|apologis|sanitis|authoris|materialis|analys(?!is)|paralys|emphasis(?=e|ing)|travell|modell|honour|favour|colour|licenc|centre|judgement|artefact|defence|manoeuv)/i;
const VENDOR = /^greyscalefonts/i;

// The code names already in the app. Never add to this list: name new code American.
// Remove a name once it is gone, so the list keeps its grip.
const KNOWN_NAMES = new Set([
  'CATALOGUE_DATASET', 'CatalogueRail', 'FontCatalogue', 'GREY', 'Greyscale', '_catalogueName',
  '_checkCatalogue', '_grey', '_identifyByCatalogue', '_withCatalogue', 'catalogue', 'catalogueDemo',
  'catalogueFiles', 'catalogueFree', 'catalogueName', 'catalogueProblem', 'catalogueRail',
  'catalogueStore', 'catalogueTags', 'ensureCatalogue', 'fontCatalogue', 'fromCatalogue', 'greyscale',
  'isGrey', 'summarised', 'unlabelled', 'unrecognised',
]);

// The file names already in the repo. Same rule.
const KNOWN_FILES = new Set([
  'build/fetch-catalogue.js', 'catalogueLock.js', 'catalogueRail.js', 'fontCatalogue.js',
  'test/build-fetch-catalogue.test.js', 'test/catalogue-lock.test.js', 'test/catalogue-rail.test.js',
  'test/colour-scale-visible.test.js', 'test/error-fixtures/captured/misspelled_colour.txt',
  'test/facet-dropdown-behaviour.test.js',
  'test/font-catalogue.test.js', 'test/slot-primary-colour.test.js',
]);

function proseHits(file, src) {
  return scan(file, src).hits.filter(h => !h.why);
}

function codeNames(file, src) {
  const labels = label(file, src);
  const found = new Set();
  const re = /[A-Za-z_$][\w$-]*/g;
  let m;
  while ((m = re.exec(src))) {
    const kind = labels[m.index];
    if (kind !== 'code' && kind !== 'attr-key') continue;
    // A hyphen joins a CSS class or id; in script it is a minus sign.
    const tok = (file.endsWith('.css') || kind === 'attr-key') ? m[0] : m[0].split('-')[0];
    if (STEM.test(tok) && !VENDOR.test(tok)) found.add(tok);
  }
  return found;
}

const self = path.relative(ROOT, __filename).replace(/\\/g, '/');
const prose = [];
const names = new Map();
for (const f of sourceFiles()) {
  if (f === self || f === 'test/british-spelling.js') continue;   // these two list the words
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const h of proseHits(f, src)) prose.push(`${f}:${h.line} ${h.word} -> ${h.american}  (${h.kind})`);
  for (const n of codeNames(f, src)) if (!names.has(n)) names.set(n, f);
}
// The shipped notices written for JMT Studio are all prose. (The license texts beside them are
// other people's and are not checked.)
for (const f of ['LICENSE.txt', 'resources/licenses/THIRD-PARTY-NOTICES.txt']) {
  const abs = path.join(ROOT, f);
  if (!fs.existsSync(abs)) continue;
  const src = fs.readFileSync(abs, 'utf8');
  for (const h of proseHits(f, src)) prose.push(`${f}:${h.line} ${h.word} -> ${h.american}  (notice)`);
}

ok(`no British spelling in comments or on-screen text (${prose.length} found)`, prose.length === 0,
   'run node local/spelling-sweep.js --write, or change these by hand:\n       ' + prose.slice(0, 40).join('\n       '));

const newNames = [...names].filter(([n]) => !KNOWN_NAMES.has(n));
ok(`no new British code names (${newNames.length} new)`, newNames.length === 0,
   'name these American:\n       ' + newNames.map(([n, f]) => `${n}  (${f})`).join('\n       '));
const gone = [...KNOWN_NAMES].filter(n => !names.has(n));
if (gone.length) console.log(`  note  no longer in the code, take off KNOWN_NAMES: ${gone.join(', ')}`);

let tracked = [];
try { tracked = execSync('git ls-files', { cwd: ROOT, maxBuffer: 1 << 28 }).toString().split(/\r?\n/).filter(Boolean); } catch {}
const newFiles = tracked.filter(f => !/^(local|node_modules)\//.test(f) && STEM.test(path.basename(f))
  && !VENDOR.test(path.basename(f)) && !KNOWN_FILES.has(f));
ok(`no new British file names (${newFiles.length} new)`, newFiles.length === 0, newFiles.join('\n       '));

// Controls: each half must catch what it claims and pass what it should.
{
  const js = (src) => proseHits('x.js', src);
  ok('control: a British word in an on-screen string is found', js("showToast('Font catalogue updated');").length === 1);
  ok('control: one in a template literal is found', js('const s = `${n} files greyed out`;').length === 1);
  ok('control: one in a comment is found', js('// the old behaviour').length === 1);
  ok('control: one in HTML text is found', proseHits('x.html', '<p>Normalised names</p>').length === 1);
  ok('control: a camelCase code name is not prose', js('const catalogueRail = 1;').length === 0);
  ok('control: a stored key is left alone', js("const K = 'font-catalogue';").length === 0);
  ok('control: a stored value is left alone', js("if (t === 'licence') x();").length === 0);
  ok('control: the vendor Greyscale is left alone', js("// Greyscale Fonts ships a readme").length === 0);
  ok('control: a file name is left alone', js("// see fetch-catalogue.js").length === 0);
  ok('control: an American word is not found', js("showToast('Font catalog updated, behavior saved');").length === 0);
  ok('control: a new British code name is found', codeNames('x.js', 'const greyButton = 1;').has('greyButton'));
  ok('control: a new British CSS class is found', codeNames('x.html', '<div class="sf-catalogue-row"></div>').has('sf-catalogue-row'));
  ok('control: an American code name is not found', codeNames('x.js', 'const labelLine = isGray;').size === 0);
}

console.log(`\namerican-spelling-ratchet: ${failures ? `${failures} FAILED` : 'all checks passed'}`);
process.exit(failures ? 1 : 0);
