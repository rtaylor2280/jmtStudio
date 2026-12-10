// A wrapper (a template whose class parameter has no default: it takes a whole style inside it) is not a
// style on its own, and nothing else that needs arguments is either. Studio's "Add to preset as
// StylePtr<Name>()" line on such an entry is corrected when the library is loaded or saved. [B-768]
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
  for (let k = html.indexOf('{', i); k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); }
  }
  return '';
};
const constLine = (name) => (html.match(new RegExp(`^const ${name} *= .*$`, 'm')) || [''])[0];
const consts = ['_SL_JMT_DEPENDENT_SYMBOLS', '_SL_CHARGING_SYMBOL_RE', '_SL_PIXEL_RELAY_SYMBOLS', '_SL_PIXEL_RELAY_SYMBOL_RE'];
const names = ['_isFettVersionTag', '_classifyStyleEntries', '_parseStyleEntries', '_templateParamsBefore', '_wrapperInnerIndex', '_parseStyleMeta',
  '_findUsingExprEnd', '_sortHelpersFirst', '_dedupeAndCheckTemplates', '_buildSegments'];
const missing = [...consts.filter((c) => !constLine(c)), ...names.filter((n) => !fn(n))];
check('located', !missing.length, missing.join(', '));
const env = new Function(`${consts.map(constLine).join('\n')}
  ${names.map(fn).join('\n')}
  return { classify: (t) => _classifyStyleEntries(_parseStyleEntries(t)), sort: _sortHelpersFirst };`)();

const add = (n) => `/*\nAdd to preset as StylePtr<${n}>()\n--------------------------------------------------------------------------*/`;
// Shaped like the entries in a real library: two wrappers with Studio's line, one without, a timing
// helper used by a layer, that layer (needs numbers, carries the line, used by a wrapper), a segment
// whose class parameter has a default, and an ordinary style with its line.
const lib = [
  '/*--- VolumePercentBlade ---*/', '// @jmt:segment', 'template<class baseCOLOR = White>', 'using VolumePercentBlade = AlphaL<baseCOLOR,Int<0>>;', '',
  '/*--- BootNormTime ---*/', 'template<int START_MS, int DURATION_MS>', 'using BootNormTime = Percentage<Int<START_MS>,DURATION_MS>;', '',
  '/*--- BootAccelSpin ---*/', 'template<', '  int START_MS,', '  int DURATION_MS,', '  int ARC_WIDTH = 8000', '>',
  'using BootAccelSpin = TransitionEffectL<TrConcat<TrDelay<START_MS>,AlphaL<White,BootNormTime<START_MS,DURATION_MS>>,TrInstant>,EFFECT_BOOT>;',
  add('BootAccelSpin'), '',
  '/*--- PlainStyle ---*/', '// source: JMT Sabers', 'using PlainStyle = Layers<Red,AudioFlickerL<White>>;', add('PlainStyle'), '',
  '/*--- LukeArrowsWrapper ---*/', '// tags: Wrapper', 'template<class INNER, int startPixel = 0>',
  'using LukeArrowsWrapper = Mix<Ifon<Int<32768>,Int<0>>,Black,INNER>;', add('LukeArrowsWrapper'), '',
  '/*--- PlasmaChamberWrapper ---*/', 'template<class INNER>', 'using PlasmaChamberWrapper = Layers<Black,AlphaL<INNER,Int<32768>>,VolumePercentBlade<Rgb<0,0,255>>>;', add('PlasmaChamberWrapper'), '',
  '/*--- CrystalChamberAccelWrapper ---*/', 'template<class INNER,int START_DELAY = 2000>',
  'using CrystalChamberAccelWrapper = Layers<INNER,BootAccelSpin<START_DELAY,1000>>;', '',
].join('\n');

const byName = (t) => Object.fromEntries(env.classify(t).map((e) => [e.name, e]));
{
  const e = byName(lib);
  check('the three INNER templates are wrappers', ['LukeArrowsWrapper', 'PlasmaChamberWrapper', 'CrystalChamberAccelWrapper'].every((n) => e[n].isWrapper && e[n].isHelper));
  check('a wrapper is not a style even with the Add to preset line', e.LukeArrowsWrapper.isHelper === true);
  check('a template that needs numbers is a helper, not a wrapper', e.BootAccelSpin.isHelper && !e.BootAccelSpin.isWrapper && e.BootNormTime.isHelper && !e.BootNormTime.isWrapper);
  check('a class parameter with a default is not a wrapper', !e.VolumePercentBlade.isWrapper && e.VolumePercentBlade.isSegment);
  check('an ordinary style stays a style', !e.PlainStyle.isHelper && !e.PlainStyle.isWrapper);
  check('a segment lists the wrapper that uses it', e.VolumePercentBlade.usedBy.includes('PlasmaChamberWrapper'), JSON.stringify(e.VolumePercentBlade.usedBy));
  check('a helper lists the wrapper that uses it', e.BootAccelSpin.usedBy.includes('CrystalChamberAccelWrapper'), JSON.stringify(e.BootAccelSpin.usedBy));
}

const r = env.sort(lib);
{
  const t = r.content;
  check('a wrapper\'s line names its inner style',
    t.includes('Add to preset as StylePtr<LukeArrowsWrapper<YourStyle>>()') && t.includes('Add to preset as StylePtr<PlasmaChamberWrapper<YourStyle>>()'));
  check('no wrong line is left', !/StylePtr<(LukeArrowsWrapper|PlasmaChamberWrapper|BootAccelSpin)>\(\)/.test(t));
  check('a helper loses the line', !t.includes('StylePtr<BootAccelSpin'));
  check('an ordinary style keeps its line', t.includes('Add to preset as StylePtr<PlainStyle>()'));
  check('the code of every entry is unchanged',
    ['using BootAccelSpin = TransitionEffectL<', 'using PlasmaChamberWrapper = Layers<Black,', 'using LukeArrowsWrapper = Mix<'].every((s) => t.includes(s)));
  check('the fix is reported by name', r.fixes.some((f) => f === 'corrected the "Add to preset" note for BootAccelSpin, LukeArrowsWrapper, and PlasmaChamberWrapper'), JSON.stringify(r.fixes));
  check('the same entries are read back', env.classify(t).length === env.classify(lib).length);
  const again = env.sort(t);
  check('a second load changes nothing', again.content === t && !again.fixes.some((f) => f.startsWith('corrected')), JSON.stringify(again.fixes));
}

// CONTROL: the same library classified with the parameter reader blinded behaves as before B-768, so
// the checks above are measuring the new rule and not the fixture.
{
  const blind = new Function(`${consts.map(constLine).join('\n')}
    ${names.filter((n) => n !== '_templateParamsBefore').map(fn).join('\n')}
    function _templateParamsBefore() { return []; }
    return (t) => _classifyStyleEntries(_parseStyleEntries(t));`)();
  const e = Object.fromEntries(blind(lib).map((x) => [x.name, x]));
  check('control: without the rule the wrappers were styles', !e.LukeArrowsWrapper.isHelper && !e.PlasmaChamberWrapper.isHelper && !e.BootAccelSpin.isHelper);
}

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
