// Style Library Append adds only what is new. [B-675]
//
// A style already in the library under the same name with the same code is left out, header and
// all. Same name with different code comes in numbered (Beta_2) instead of as a second Beta, which
// blocked Save until it was fixed by hand. [B-761] Runs the real parser and the real merge out of
// renderer/index.html.
//
// Run: node test/style-append-new-only.test.js
'use strict';

const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');

let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}
const fn = (name) => {
  const i = html.indexOf(`function ${name}(`);
  if (i < 0) return '';
  let d = 0;
  // The body's brace, not a destructured parameter's.
  for (let k = html.indexOf(') {', i) + 2; k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); }
  }
  return '';
};
const helpers = ['_findUsingExprEnd', '_parseStyleEntries', '_templateParamsBefore', '_wrapperInnerIndex', '_parseStyleMeta', '_compactStyleCode',
  '_splitTemplatePrefix', '_stripStyleLibraryStructure', '_styleLeadStart', '_styleTemplateLine', '_jmtNumberedName', '_renameStyleIdents', '_styleCodeKey', '_segInfo', '_segmentParams', '_withSegmentBodies', '_expandSegmentRefs', '_mapSegmentRefs', '_segmentBodyWith', '_splitArgsRaw',
  '_mergeIncomingStyles', '_mergeStylesSummary'];
const missing = helpers.filter((n) => !fn(n));
check('helpers located', !missing.length, missing.join(', '));
const consts = ['_SL_JMT_HEADER_RE', '_SL_CHARGING_GUARD', '_SL_PIXEL_RELAY_GUARD', '_STYLE_CREDIT_LINE_RE', '_stripComments']
  .map((n) => (html.match(new RegExp(`^const ${n} .*$`, 'm')) || [''])[0]).join('\n');

const api = new Function(`${consts}\n${helpers.map(fn).join('\n')}
  return { merge: _mergeIncomingStyles, summary: _mergeStylesSummary, strip: _stripStyleLibraryStructure };`)();

const LIB = `/*--- Alpha ---*/
using Alpha = StylePtr<Red>();

/*--- Beta ---*/
using Beta = StylePtr<Blue>();
`;
const FILE = `// A shared pack
/*--- Alpha ---*/
using Alpha = StylePtr<Red>();

/*--- Beta ---*/
using Beta = StylePtr<Green>();

/*--- Gamma ---*/
using Gamma = StylePtr<White>();
`;
const r = api.merge(LIB, FILE);
check('an identical style (same name, same code) is skipped', r.skipped === 1 && !r.added.includes('Alpha'), JSON.stringify(r.added));
check('...with its header, so nothing of it is appended', !/Alpha/.test(r.text), r.text);
check('same name, different code comes in numbered', /using Beta_2 = StylePtr<Green>\(\);/.test(r.text), r.text);
check('...and never as a second Beta', !/using Beta =/.test(r.text), r.text);
check('a new style comes in with its header', /\/\*--- Gamma ---\*\/\s*using Gamma/.test(r.text));
check('the summary says what happened',
  api.summary(r) === 'Added 2 styles to your Style Library, skipped 1 already there. Beta came in as Beta_2, since your library has a different Beta',
  api.summary(r));
const ws = api.merge(LIB.replace('StylePtr<Red>()', 'StylePtr< Red >( )'), FILE);
check('whitespace alone does not make a style new', !ws.added.includes('Alpha') && ws.skipped === 1, JSON.stringify(ws.added));
const all = api.merge(LIB, LIB);
check('a file of nothing new adds nothing', all.added.length === 0 && all.skipped === 2 && all.text === '');

// Nothing new leaves the library untouched: the write is skipped when there is no text to add.
const a = html.indexOf("document.getElementById('btn-styles-append').addEventListener");
const H = html.slice(a, a + 1600);
check('Append merges through the shared merge', /_mergeIncomingStyles\(_stylesEditorInstance\.getValue\(\), result\.content\)/.test(H));
check('nothing new leaves the library untouched', /async function _addMergedStyles\(text[^)]*\) \{\s*if \(!text\) return;/.test(html));
check('Append ends with the styles summary, eject riding it, and raises no toast',
  /_showStylesMergeSummary\(m, \{ ejectSource: result\.sourcePath/.test(H) && !/_sfOfferEjectInToast|showToast/.test(H));

// The incoming file's own library header never comes in, and a save strips EVERY header copy.
// Found 2026-11-14: every style matched, but the appended file's banner sat at the end of the library.
check('the merge strips the incoming file\'s library structure before anything else',
  /const incoming = _stripStyleLibraryStructure\(incomingRaw\);/.test(fn('_mergeIncomingStyles')));
{
  const banner = (d) => `// ============================================================\n// Style Library  ·  JMT Studio (jmtfoundry.com)\n// @jmt:created     2026-11-04\n// @jmt:updated     ${d}\n// ============================================================\n`;
  const lib = banner('2026-11-14') + '\nusing Alpha = StylePtr<Red>();\n\n' + banner('2026-11-09');
  const out = api.strip(lib);
  check('a save strips every copy of the header, not just the first', !/Style Library  ·/.test(out) && /using Alpha/.test(out), out);
  const r2 = api.merge(LIB, banner('2026-11-14') + FILE);
  check('an appended library\'s banner does not come in', !/Style Library  ·/.test(r2.text), r2.text);
}

console.log(failures ? `\nstyle-append-new-only: ${failures} FAILED` : '\nstyle-append-new-only: all passing');
process.exit(failures ? 1 : 0);
