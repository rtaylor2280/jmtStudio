// Styles coming into the library from a file: Append, and the styles file an SD Export puts
// beside a card's config. [B-761]
//
// Same name and code: left out. Same name, different code: comes in numbered and renamed
// throughout, including in styles that build on it. Same code under another name: left out
// when a config is being opened with it (the config switches to the library's name), kept under
// its own name by Append. The card file's own banner never reaches the library. A config follows
// the renames everywhere but inside strings, where font folder names live.
//
// Runs the real functions lifted out of renderer/index.html.
'use strict';

const fs   = require('fs');
const path = require('path');
const vm   = require('vm');

const HTML = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
function extractFn(fnName) {
  const start = HTML.indexOf(`function ${fnName}(`);
  if (start < 0) throw new Error(`${fnName} not found in index.html`);
  // The body's brace, not a destructured parameter's.
  let depth = 0, i = HTML.indexOf(') {', start) + 2;
  for (; i < HTML.length; i++) {
    if (HTML[i] === '{') depth++;
    else if (HTML[i] === '}') { depth--; if (depth === 0) break; }
  }
  return HTML.slice(start, i + 1);
}
function extractConst(name) {
  const m = HTML.match(new RegExp(`^const ${name}\\s*=[^\\n]*$`, 'm'));
  if (!m) throw new Error(`const ${name} not found in index.html`);
  return m[0];
}

let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}

const sandbox = { console };
vm.createContext(sandbox);
const src = [
  extractConst('_SL_JMT_HEADER_RE'),
  extractConst('_SL_CHARGING_GUARD'),
  extractConst('_SL_PIXEL_RELAY_GUARD'),
  extractConst('_STYLE_CREDIT_LINE_RE'),
  extractConst('_stripComments'),
  extractConst('_SL_JMT_DEPENDENT_SYMBOLS'),
  extractConst('_SL_CHARGING_SYMBOL_RE'),
  extractConst('_SL_PIXEL_RELAY_SYMBOLS'),
  extractConst('_SL_PIXEL_RELAY_SYMBOL_RE'),
  ...['_stripStyleLibraryStructure', '_parseStyleEntries', '_templateParamsBefore', '_wrapperInnerIndex', '_parseStyleMeta', '_findUsingExprEnd',
      '_compactStyleCode', '_splitTemplatePrefix', '_styleLeadStart', '_styleTemplateLine', '_jmtNumberedName', '_renameStyleIdents', '_styleCodeKey', '_segInfo', '_segmentParams', '_withSegmentBodies', '_expandSegmentRefs', '_mapSegmentRefs', '_segmentBodyWith', '_splitArgsRaw', '_mergeIncomingStyles',
      '_mergeStylesSummary', '_buildStyleBlock', '_sdEsc', '_mergeStylesSummaryHtml', '_stylesMergeChangedSomething', '_classifyStyleEntries'].map(extractFn),
].join('\n');
vm.runInContext(src + '\nthis.api = { html: _mergeStylesSummaryHtml, changed: _stylesMergeChangedSomething, _mergeIncomingStyles, _renameStyleIdents, _mergeStylesSummary, _buildStyleBlock, _parseStyleEntries };', sandbox);
const { _mergeIncomingStyles: merge, _renameStyleIdents: rename, _mergeStylesSummary: summary,
        _buildStyleBlock: block, _parseStyleEntries: parse } = sandbox.api;

const lib = block('Blue', 'Layers<Blue,InOutTrL<TrWipe<300>,TrWipeIn<500>>>', '', [])
          + block('Fire', 'StyleFire<Red,Yellow>', '', [])
          + block('Glow', 'Layers<Fire,AlphaL<White,Int<1000>>>', '', []);
const cardHeader = [
  '// ============================================================',
  '// Styles used by my_config.h (saber_a.h)  ·  JMT Studio (jmtfoundry.com)',
  '// @jmt:created     2026-12-02',
  '// ============================================================',
  '',
].join('\n');
const names = (text) => parse(text).map(e => e.name);

// The positive control: the fixture library parses into the three styles it was built from.
check('control: the fixture library parses to Blue, Fire, Glow',
  names(lib).join(',') === 'Blue,Fire,Glow', names(lib).join(','));

console.log('same name, same code');
{
  const m = merge(lib, cardHeader + block('Blue', 'Layers<Blue,  InOutTrL<TrWipe<300>, TrWipeIn<500>>>', '', []));
  check('nothing added', m.added.length === 0 && m.text === '', JSON.stringify(m.added));
  check('counted as already there', m.skipped === 1);
  check('summary says nothing was added', /^Nothing added/.test(summary(m)), summary(m));
}

console.log('same name, different code, and a style that builds on it');
{
  const incoming = cardHeader + block('Fire', 'StyleFire<Blue,Cyan>', '', [])
                              + block('Glow', 'Layers<Fire,AlphaL<White,Int<1000>>>', '', []);
  const m = merge(lib, incoming);
  check('Fire comes in as Fire_2', m.numbered.some(([a, b]) => a === 'Fire' && b === 'Fire_2'), JSON.stringify(m.numbered));
  check('Glow, built on the new Fire, is a different style now and comes in as Glow_2',
    m.numbered.some(([a, b]) => a === 'Glow' && b === 'Glow_2'), JSON.stringify(m.numbered));
  check('Glow_2 builds on Fire_2', /using Glow_2 = Layers<Fire_2,/.test(m.text), m.text);
  check('no second using Fire or Glow', !/using (Fire|Glow) =/.test(m.text));
  check('the card banner does not come in', !/Styles used by/.test(m.text));
  check('renames carry both', m.renames.get('Fire') === 'Fire_2' && m.renames.get('Glow') === 'Glow_2');
  const after = lib + m.text;
  const all = names(after);
  check('the library has no duplicate names after', new Set(all).size === all.length, all.join(','));
  check('summary names the rename', /Fire came in as Fire_2, since your library has a different Fire/.test(summary(m)), summary(m));
}

console.log('same code under another name');
{
  const incoming = block('Ocean', 'Layers<Blue,InOutTrL<TrWipe<300>,TrWipeIn<500>>>', '', []);
  const open = merge(lib, incoming, { switchToLibrary: true });
  check('opening a config: not added', open.added.length === 0);
  check('opening a config: Ocean switches to Blue', open.renames.get('Ocean') === 'Blue');
  const app = merge(lib, incoming);
  // The contents decide, never the name (2026-12-04): Append leaves it out too.
  check('Append: left out, reported as your Blue', app.added.length === 0
    && app.already.some(([a, b]) => a === 'Ocean' && b === 'Blue'), JSON.stringify([app.added, app.already]));
}

console.log('a numbered name already taken');
{
  const lib2 = lib + block('Fire_2', 'StyleFire<Green,Cyan>', '', []);
  const m = merge(lib2, block('Fire', 'StyleFire<Blue,Cyan>', '', []));
  check('Fire skips past the taken Fire_2 to Fire_3', m.renames.get('Fire') === 'Fire_3', JSON.stringify([...m.renames]));
}

console.log('the config follows the renames');
{
  const cfg = [
    '#include "my_styles.h"',
    'Preset presets[] = {',
    '  { "Fire;common", "tracks/fire.wav",',
    '    StylePtr<Fire>(), "fire" },',
    '  { "Glow", "", StylePtr<Glow>(), "glow" },',
    '};',
  ].join('\n');
  const out = rename(cfg, new Map([['Fire', 'Fire_2'], ['Glow', 'Glow_2']]));
  check('StylePtr<Fire> becomes StylePtr<Fire_2>', out.includes('StylePtr<Fire_2>()'));
  check('StylePtr<Glow> becomes StylePtr<Glow_2>', out.includes('StylePtr<Glow_2>()'));
  check('the font folder "Fire;common" is untouched', out.includes('"Fire;common"'));
  check('the font folder "Glow" and the name "glow" are untouched', out.includes('{ "Glow", ""') && out.includes('"glow"'));
  check('a longer identifier containing the name is untouched', rename('FireBlade', new Map([['Fire', 'X']])) === 'FireBlade');
  check('a chain renames in one pass, not twice',
    rename('A A_2', new Map([['A', 'A_2'], ['A_2', 'A_3']])) === 'A_2 A_3');
}

console.log('a config opened from a folder brings nothing in [B-766]');
{
  const H = HTML;
  const loadAt = H.indexOf('Styles beside a config come in only through the Proffie SD card read');
  check('the folder-open hook is gone, with its note in its place', loadAt > 0 && !/_bringInConfigStyles\(/.test(H));
  check('control: the card door still brings styles in', /_sdCardStylesFor\(file\.content, filePath\)/.test(H));
}

console.log('a style left out keeps the next style whole [B-746]');
{
  const libA = 'using A = StyleFire<Red,Yellow>;\n';
  const tmpl = 'template<int MAX_MS = 100>\nusing T = Layers<Blue,TransitionEffectL<TrWipe<MAX_MS>,EFFECT_CLASH>>;\n';
  // The control: the same template style with nothing left out ahead of it.
  const ctl = merge(libA, tmpl);
  check('control: a template style on its own keeps its template line', ctl.text.includes('template<int MAX_MS = 100>'), ctl.text);
  const m = merge(libA, 'using A = StyleFire<Red,Yellow>;\n' + tmpl);
  check('A, already there, is left out', m.skipped === 1 && !/using A\b/.test(m.text), m.text);
  check('T after it keeps its template line', m.text.includes('template<int MAX_MS = 100>\nusing T ='), m.text);

  const guarded = 'using A = StyleFire<Red,Yellow>;\n#ifdef MY_GUARD\nusing G = Layers<Green,AlphaL<White,Int<1000>>>;\n#endif\n';
  const g = merge(libA, guarded);
  check('G after it keeps its #ifdef and #endif', /#ifdef MY_GUARD\s*\nusing G =/.test(g.text) && g.text.includes('#endif'), g.text);

  const shared = '#ifdef MY_GUARD\nusing A = StyleFire<Red,Yellow>;\nusing B = StyleFire<Blue,Cyan>;\n#endif\n';
  const sh = merge(libA, shared);
  check('a guard around a left-out style and an added one stays balanced',
    (sh.text.match(/#ifdef MY_GUARD/g) || []).length === 1 && (sh.text.match(/#endif/g) || []).length === 1
      && sh.text.includes('using B =') && !/using A\b/.test(sh.text), sh.text);
}

console.log('the template line is part of a style [B-746]');
{
  const t = (ms) => `template<int MAX_MS = ${ms}>\nusing T = Layers<Blue,TransitionEffectL<TrWipe<MAX_MS>,EFFECT_CLASH>>;\n`;
  const same = merge(t(50), t(50));
  check('same template and code: left out', same.added.length === 0 && same.skipped === 1);
  const diff = merge(t(50), t(100));
  check('different default: comes in numbered', diff.added.join() === 'T_2' && diff.numbered.length === 1, JSON.stringify(diff.added));
  check('the numbered one keeps its own default', diff.text.includes('MAX_MS = 100') && diff.text.includes('using T_2 ='), diff.text);
  const plain = merge(t(50), 'using T = Layers<Blue,TransitionEffectL<TrWipe<MAX_MS>,EFFECT_CLASH>>;\n');
  check('with and without a template line: different', plain.added.length === 1, JSON.stringify(plain.added));
}

console.log('a numbered style keeps its credit lines');
{
  const head = (ms) => [
    '/*--------------------------------- Charger -------------------------',
    'source: JMT Sabers - Charger',
    'url: https://jmtfoundry.com/',
    'Ring that slows as Charger fills*/',
    '// creator: JMT Sabers - Charger',
    '// source: JMT Sabers - Charger',
    '// url: https://jmtfoundry.com/',
    `template<int MAX_MS = ${ms}>`,
    'using Charger = Layers<Blue,TransitionEffectL<TrWipe<MAX_MS>,EFFECT_CLASH>>;',
    '/*',
    'Add to preset as StylePtr<Charger>()',
    '--------------------------------------------------------------------------*/',
    ''].join('\n');
  const m = merge(head(100), head(50));
  check('comes in numbered', m.added.join() === 'Charger_2', JSON.stringify(m.added));
  check('header title renamed', m.text.includes(' Charger_2 ---'), m.text);
  check('using and Add-to-preset renamed', m.text.includes('using Charger_2 =') && m.text.includes('StylePtr<Charger_2>()'), m.text);
  check('description line renamed too', m.text.includes('slows as Charger_2 fills'), m.text);
  check('source: lines keep the published name',
    (m.text.match(/source: JMT Sabers - Charger$/gm) || []).length === 2 && !/source:.*Charger_2/.test(m.text), m.text);
  check('creator: line keeps the published name', /\/\/ creator: JMT Sabers - Charger$/m.test(m.text), m.text);
}

console.log('the contents decide: comments and whitespace do not count');
{
  const withComments = 'using Fire = StyleFire< /* warm */ Red,\n   Yellow>; // the flame\n';
  const m = merge(lib, withComments);
  check('same code with comments and new spacing is already there', m.added.length === 0 && m.skipped === 1, JSON.stringify(m.added));
  const renamed = merge(lib, 'using Flame = StyleFire<Red, /* note */ Yellow>;\n');
  check('same contents under a new name with a comment: left out as your Fire',
    renamed.added.length === 0 && renamed.already.some(([a, b]) => a === 'Flame' && b === 'Fire'), JSON.stringify([renamed.added, renamed.already]));
  const real = merge(lib, 'using Fire = StyleFire<Red,Orange>;\n');
  check('control: a real change in the code still comes in numbered', real.added.join() === 'Fire_2', JSON.stringify(real.added));
}

console.log('a style that calls a segment matches the same code written out');
{
  // 12-04: the library moved code into segments after the card was exported; the card's styles
  // have it written out. Same blade, so nothing comes in.
  const seg = '/*---- PowerSave25 ----\n*/\n// @jmt:segment\n// position: under\nusing PowerSave25 = EffectSequence<EFFECT_POWERSAVE,AlphaL<Black,Int<8192>>,AlphaL<Black,Int<0>>>;\n/*----*/\n\n';
  const libSeg = seg + block('Volt', 'Layers<Blue,PowerSave25>', '', []);
  const cardVolt = block('Volt', 'Layers<Blue,EffectSequence<EFFECT_POWERSAVE,AlphaL<Black,Int<8192>>,AlphaL<Black,Int<0>>>>', '', []);
  const m = merge(libSeg, cardVolt, { switchToLibrary: true });
  check('written-out code matches the style calling the segment: nothing added', m.added.length === 0 && m.renames.size === 0, JSON.stringify([m.added, [...m.renames]]));
  const noSeg = merge(block('Volt', 'Layers<Blue,PowerSave25>', '', []), cardVolt, { switchToLibrary: true });
  check('control: without the segment in the library they differ and it is numbered', noSeg.added.join() === 'Volt_2', JSON.stringify(noSeg.added));
  const diff = merge(libSeg, block('Volt', 'Layers<Blue,EffectSequence<EFFECT_POWERSAVE,AlphaL<Black,Int<9999>>,AlphaL<Black,Int<0>>>>', '', []), { switchToLibrary: true });
  check('control: a real change inside the segment code still comes in numbered', diff.added.join() === 'Volt_2', JSON.stringify(diff.added));
  const segItself = merge(libSeg, seg, { switchToLibrary: true });
  check('the segment itself coming in again is already there', segItself.added.length === 0, JSON.stringify(segItself.added));
}

console.log('the same file a second time adds nothing');
{
  // The card's Fire differs from the library's, so the first pass numbers it Fire_2. The second
  // pass meets Fire_2 already there and must not make a Fire_3 (12-04 dev test: _3 copies).
  const card = block('Fire', 'StyleFire<Green,Cyan>', '', []) + block('Wave', 'Layers<Cyan>', '', []);
  const first = merge(lib, card);
  check('control: first pass numbers Fire', first.added.includes('Fire_2'), JSON.stringify(first.added));
  const lib2 = lib + first.text;
  const again = merge(lib2, card);
  check('second pass adds nothing', again.added.length === 0 && again.text === '', JSON.stringify(again.added));
  check('second pass reports Fire as your Fire_2', again.already.some(([a, b]) => a === 'Fire' && b === 'Fire_2'), JSON.stringify(again.already));
  check('summary says it is already there under another name',
    sandbox.api.html(again, { from: 'my_styles.h' }).includes('One style is already in your Style Library under a different name:<br><strong>Fire</strong> is already there as <strong>Fire_2</strong>'), sandbox.api.html(again));
  const open = merge(lib2, card, { switchToLibrary: true });
  check('opening a config: second pass adds nothing and switches Fire to Fire_2',
    open.added.length === 0 && open.renames.get('Fire') === 'Fire_2', JSON.stringify([open.added, [...open.renames]]));
}

console.log('the completion summary');
{
  const html = sandbox.api.html, changed = sandbox.api.changed;
  // The 12-04 run: the card had a style deleted from the library, one changed there, and one untouched.
  const card = block('Fire', 'StyleFire<Green,Cyan>', '', []) + block('Wave', 'Layers<Cyan>', '', [])
             + block('Blue', 'Layers<Blue,InOutTrL<TrWipe<300>,TrWipeIn<500>>>', '', []);
  const first = merge(lib, card, { switchToLibrary: true });
  const h = html(first, { from: 'the card', config: true });
  check('first time: everything added, renamed ones included', h.startsWith('<strong>2 styles</strong> from the card were added to your Style Library.'), h);
  check('first time: the rename and that the config uses it',
    h.includes('1 of them has the same name as a different style in your Style Library, so it was added under a new name, and the config was updated to use it:<br><strong>Fire</strong> &rarr; <strong>Fire_2</strong>'), h);
  check('first time: nothing about what was already there', !/already in your Style Library/.test(h), h);
  check('never "your own"', !/your own/i.test(h), h);

  const second = merge(lib + first.text, card, { switchToLibrary: true });
  const h2 = html(second, { from: 'the card', config: true });
  check('second time: only the config change', h2 === 'The config was updated to use the names these styles have in your Style Library:<br><strong>Fire</strong> &rarr; <strong>Fire_2</strong>', h2);
  check('second time: still worth saying (the config changed)', changed(second));

  const nothing = merge(lib, lib, { switchToLibrary: true });
  check('nothing added, nothing renamed: a config door says nothing', !changed(nothing));
  const empty = merge('', card, { switchToLibrary: true });
  check('an empty library: everything is added, so it is said', changed(empty) && html(empty, { from: 'the card', config: true }).startsWith('<strong>3 styles</strong> from the card were added'), html(empty, { config: true }));

  const one = html(merge(lib, block('Wave', 'Layers<Cyan>', '', [])), { from: 'my_styles.h' });
  check('a single new style is named with where it came from', one === '<strong>Wave</strong> from my_styles.h was added to your Style Library.', one);
  const app = html(merge(lib, block('Fire', 'StyleFire<Green,Cyan>', '', [])), { from: 'my_styles.h' });
  check('Append (no config): no config sentence', !app.includes('config') && app.includes('It has the same name'), app);
  const appNone = html(merge(lib, lib), { from: 'my_styles.h' });
  check('Append with nothing new still ends with a sentence', appNone === 'Nothing new to add: all 3 styles from my_styles.h are already in your Style Library.', appNone);
  const made = { ...merge('', card, { switchToLibrary: true }), created: true };
  const hm = html(made, { from: 'the card', config: true });
  check('no library yet: says JMT Studio created it, with the count', hm === 'JMT Studio created your Style Library with <strong>3 styles</strong> from the card.', hm);
  check('control: the same merge without the flag reads as an ordinary add', html({ ...made, created: false }, { from: 'the card', config: true }).startsWith('<strong>3 styles</strong> from the card were added'));
  // Helpers and segments are parts of other styles, so only the styles that stand on their own are counted.
  // A helper and a segment carry no StylePtr line of their own; the styles that use them do.
  const parts = 'using BaseGlow = AudioFlicker<Blue,Cyan>;\n\n'
              + '// @jmt:segment\nusing DimTip = AlphaL<Black,Int<8000>>;\n\n'
              + block('Saber1', 'Layers<BaseGlow,DimTip>', '', [])
              + block('Saber2', 'Layers<BaseGlow,InOutTrL<TrWipe<300>,TrWipeIn<500>>>', '', []);
  const mp = { ...merge('', parts, { switchToLibrary: true }), created: true };
  check('control: all four came in', mp.added.length === 4, mp.added.join(','));
  const hp = html(mp, { from: 'the card', config: true });
  check('a helper and a segment are not counted as styles', hp === 'JMT Studio created your Style Library with <strong>2 styles</strong> from the card.', hp);
  check('names are escaped', html({ added: ['A<b>'], numbered: [], switched: [], skipped: 0, total: 1 }).includes('A&lt;b&gt;'));
}

if (failures) { console.log(`\n${failures} failed`); process.exit(1); }
console.log('\nall passed');
