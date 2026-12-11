/**
 * A Style Library template is written with its brackets, a value with no default is left as SET_
 * for the pre-flight to ask for, and the two compile errors say what to do.  [B-747]
 *
 * The two logs are real compiles of a config against a real Style Library: a template written
 * bare (StylePtr<ChargingButtonStyle>()) and a plain style given brackets (BatteryBladeStyle<>).
 *
 * Run: node test/template-style-brackets.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'renderer', 'index.html'), 'utf8');
const preflight = require(path.join(ROOT, 'renderer', 'preflight.js'));
require(path.join(ROOT, 'renderer', 'preflight-checks.js'));

let failures = 0;
function ok(name, cond, extra) {
  if (cond) console.log('PASS ', name);
  else { failures++; console.log('FAIL ', name, extra === undefined ? '' : `\n      ${extra}`); }
}

// A top-level function out of index.html, by name.
function fn(name) {
  const s = html.indexOf(`\nfunction ${name}(`);
  if (s < 0) return '';
  let i = html.indexOf('{', s), d = 0;
  for (; i < html.length; i++) {
    if (html[i] === '{') d++;
    else if (html[i] === '}' && --d === 0) break;
  }
  return html.slice(s + 1, i + 1);
}

const LIB = `
template<int MIN_RPM = 10, int MAX_RPM = 50, int WIDTH = 12000>
using ChargingButtonStyle = Mix<ChargeFullPropF,Black,Green>;

using BatteryBladeStyle = Layers<Black>;

template<int SPEED, int WIDTH = 100>
using NeedsSpeed = Stripes<WIDTH,SPEED,Red,Blue>;

template<int A, int B>
using NeedsTwo = Stripes<A,B,Red,Blue>;

template<class INNER>
using Wrap = Layers<INNER,Black>;
`;

const names = ['_jmtStyleSlotExpr', '_libraryStyleUse', '_getHelperTemplateParams', '_styleIndex',
  '_styleIndexed', '_templateParamsBefore', '_wrapperInnerIndex'];
const missing = names.filter(n => !fn(n));
ok('the functions are found', !missing.length, missing.join(', '));
const env = new Function('LIB', `let _stylesEditorInstance = null; let _silentStylesText = LIB; let _styleIdx = null; let _stylesEditorFilled = true;
  ${names.map(fn).join('\n')}
  return { use: _libraryStyleUse, slot: _jmtStyleSlotExpr };`)(LIB);

ok('a template whose values all have defaults is written Name<>',
  env.use('ChargingButtonStyle') === 'ChargingButtonStyle<>', env.use('ChargingButtonStyle'));
ok('a plain style is its bare name', env.use('BatteryBladeStyle') === 'BatteryBladeStyle', env.use('BatteryBladeStyle'));
ok('a value with no default is SET_ and its name, defaults after it left off',
  env.use('NeedsSpeed') === 'NeedsSpeed<SET_SPEED>', env.use('NeedsSpeed'));
ok('two values with no default are both SET_', env.use('NeedsTwo') === 'NeedsTwo<SET_A, SET_B>', env.use('NeedsTwo'));
ok('a wrapper keeps its bare name (its inner fills from blade 1)', env.use('Wrap') === 'Wrap', env.use('Wrap'));
ok('a name not in the library is left as it is', env.use('Rainbow') === 'Rainbow');
ok('the slot writer uses it', env.slot('ChargingButtonStyle') === 'StylePtr<ChargingButtonStyle<>>()', env.slot('ChargingButtonStyle'));
ok('an expression already written passes through', env.slot('StylePtr<Red>()') === 'StylePtr<Red>()');

// The pre-flight check for SET_ left in a config.
const cfg = (s1, s2) => `
#define NUM_BLADES 2
Preset presets[] = {
  { "Skoll", "tracks/t.wav",
    StylePtr<${s1}>(),
    StylePtr<${s2}>(),
    "Skoll" },
  { "Hati", "tracks/t.wav",
    StylePtr<${s1}>(),
    StylePtr<Black>(),
    "Hati" },
};
BladeConfig blades[] = {{ 0, WS281XBladePtr<100, bladePin>(), WS281XBladePtr<10, blade2Pin>(), CONFIGARRAY(presets) }};
`;
const run = async (text) => preflight.run(preflight.buildContext({ text }));
const setFindings = (res) => res.findings.filter(f => f.checkId === 'template-values-to-set');

(async () => {
  {
    const text = cfg('NeedsTwo<SET_A, SET_B>', 'NeedsSpeed<SET_SPEED>');
    const f = setFindings(await run(text));
    ok('one finding per style', f.length === 2, JSON.stringify(f.map(x => x.title)));
    const two = f.find(x => /^NeedsTwo /.test(x.title));
    ok('it names the values to set', two && two.title === 'NeedsTwo needs values for A and B.', two && two.title);
    ok('it is a block', two && two.severity === 'block');
    ok('it names both presets', two && two.items.join('|') === 'Skoll|Hati', two && two.items.join('|'));
    ok('a box per value', two && two.fixes.length === 2 && two.fixes.every(x => x.input && x.input.placeholder),
      two && JSON.stringify(two.fixes.map(x => x.label)));
    const ctx = preflight.buildContext({ text });
    const edits = two.fixes[0].plan(ctx, ' 12 ');
    ok('setting A fills it in every preset, trimmed', edits.length === 2 && edits.every(e => e.text === '12'), JSON.stringify(edits));
    const lines = text.split('\n');
    ok('each edit covers exactly SET_A',
      edits.every(e => lines[e.startLine - 1].slice(e.startCol, e.endCol) === 'SET_A'),
      JSON.stringify(edits.map(e => lines[e.startLine - 1].slice(e.startCol, e.endCol))));
    ok('an empty value changes nothing', two.fixes[0].plan(ctx, '   ').length === 0);
  }
  {
    const f = setFindings(await run(cfg('ChargingButtonStyle<>', 'BatteryBladeStyle')));
    ok('nothing to set, no finding', f.length === 0, JSON.stringify(f.map(x => x.title)));
  }

  // The compile errors, against the real logs.
  const data = require('./plain-error-data').useOrSkip('template style brackets');
  const matrix = require(path.join(ROOT, 'compileErrorMatrix'));
  matrix.setSignatures(data.signatures);
  const log = (n) => fs.readFileSync(path.join(__dirname, 'error-fixtures', 'b747', `${n}.log`), 'utf8');
  const bare = matrix.resolve(log('template-without-brackets'), '', null, null);
  ok('a template written bare: says to add <>', bare && bare.title === 'ChargingButtonStyle needs <> after its name', bare && bare.title);
  ok('and not "the wrong kind of value"', bare && !/wrong kind of value/.test(bare.title));
  const plain = matrix.resolve(log('not-a-template'), '', null, null);
  ok('a plain style given <>: says to remove it', plain && plain.title === 'BatteryBladeStyle takes no <>', plain && plain.title);
  const other = matrix.resolve(
    "my_config.h:12:5: error: 'Foo' {aka 'Layers<Black>'} has no member named 'run'", '', null, null);
  ok('another error about a style is not called "takes no <>"', !other || other.title !== 'Foo takes no <>', other && other.title);

  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})();
