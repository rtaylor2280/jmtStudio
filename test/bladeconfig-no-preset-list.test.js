// A BladeConfig row with no CONFIGARRAY is stopped before the compile, by line, with the fix
// offered when the config has one preset list. [B-731]
const path = require('path');
const ROOT = path.join(__dirname, '..');
const preflight = require(path.join(ROOT, 'renderer', 'preflight.js'));
require(path.join(ROOT, 'renderer', 'preflight-checks.js'));

let failures = 0, passes = 0;
const ok = (name, cond, extra) => {
  if (cond) { passes++; console.log('PASS ', name); }
  else { failures++; console.log('FAIL ', name, extra === undefined ? '' : `\n      ${extra}`); }
};

const cfg = (rows, lists = ['presets']) => [
  '#ifdef CONFIG_TOP', '#define NUM_BLADES 2', '#endif', '#ifdef CONFIG_PRESETS',
  ...lists.map(n => `Preset ${n}[] = {\n  { "Font", "tracks/a.wav", StylePtr<Rainbow>(), StylePtr<Rainbow>(), "a" },\n};`),
  'BladeConfig blades[] = {', ...rows, '};', '#endif',
].join('\n');
const MISSING = '  { 0, WS281XBladePtr<144, bladePin, Color8::GRB, PowerPINS<bladePowerPin2, bladePowerPin3> >(), SimpleBladePtr<CreeXPE2WhiteTemplate<550>, NoLED, NoLED, NoLED, bladePowerPin1, -1, -1, -1>() },';
const GOOD    = '  { 0, WS281XBladePtr<144, bladePin, Color8::GRB, PowerPINS<bladePowerPin2, bladePowerPin3> >(), SimpleBladePtr<CreeXPE2WhiteTemplate<550>, NoLED, NoLED, NoLED, bladePowerPin1, -1, -1, -1>(), CONFIGARRAY(presets) },';

const apply = (text, edits) => {
  const lines = text.split('\n');
  for (const e of [...edits].sort((a, b) => b.startLine - a.startLine || b.startCol - a.startCol)) {
    const l = lines[e.startLine - 1];
    lines[e.startLine - 1] = l.slice(0, e.startCol) + e.text + l.slice(e.endCol);
  }
  return lines.join('\n');
};

(async () => {
  const res = await preflight.run(preflight.buildContext({ text: cfg([MISSING]) }));
  const hit = JSON.stringify(res).includes('has no CONFIGARRAY');
  ok('a row with no CONFIGARRAY is reported', hit, JSON.stringify(res).slice(0, 400));
  ok('a valid row is not', !JSON.stringify(await preflight.run(preflight.buildContext({ text: cfg([GOOD]) }))).includes('no CONFIGARRAY'));
  const two = JSON.stringify(await preflight.run(preflight.buildContext({ text: cfg([MISSING, GOOD]) })));
  ok('it names the line', /on line \d+ has no CONFIGARRAY/.test(two), two.slice(0, 300));
  const twoLists = JSON.stringify(await preflight.run(preflight.buildContext({ text: cfg([MISSING], ['jedi', 'sith']) })));
  ok('two preset lists: reported, with no fix offered', twoLists.includes('no CONFIGARRAY') && !twoLists.includes('Add CONFIGARRAY('));
  ok('one preset list: the fix names it', JSON.stringify(res).includes('Add CONFIGARRAY(presets)'));

  // Run the fix's plan and check the row now reads like the valid one.
  const ctx = preflight.buildContext({ text: cfg([MISSING]) });
  let planned = null;
  const walk = o => { if (!o || typeof o !== 'object') return; if (o.fix && typeof o.fix.plan === 'function' && /CONFIGARRAY/.test(o.fix.label)) planned = o.fix; Object.values(o).forEach(walk); };
  walk(res);
  ok('the finding carries a runnable fix', !!planned);
  if (planned) {
    const fixed = apply(ctx.text, planned.plan(ctx));
    ok('the fix adds CONFIGARRAY(presets) after the last blade', fixed.includes('-1, -1, -1>(), CONFIGARRAY(presets) },'), fixed.split('\n').find(l => /SimpleBladePtr/.test(l)));
    ok('and the fixed config passes', !JSON.stringify(await preflight.run(preflight.buildContext({ text: fixed }))).includes('no CONFIGARRAY'));
  }
  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
})();
