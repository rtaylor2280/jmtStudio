/**
 * A comma where ; belongs in a font list is caught, not given ;common.  [B-712]
 *
 * Run: node test/font-list-comma.test.js
 */
const path = require('path');

const ROOT = path.join(__dirname, '..');
const preflight = require(path.join(ROOT, 'renderer', 'preflight.js'));
require(path.join(ROOT, 'renderer', 'preflight-checks.js'));

let failures = 0;
function ok(name, cond, extra) {
  if (cond) console.log('PASS ', name);
  else { failures++; console.log('FAIL ', name, extra === undefined ? '' : `\n      ${extra}`); }
}

const mk = (...fonts) => `
#define NUM_BLADES 1
Preset presets[] = {
${fonts.map((f, i) => `  { "${f}", "tracks/t.wav",\n    StylePtr<Black>(),\n    "P${i + 1}" },`).join('\n')}
};
BladeConfig blades[] = {{ 0, WS281XBladePtr<100, bladePin>(), CONFIGARRAY(presets) }};
`;
const run = async (text) => preflight.run(preflight.buildContext({ text }));
const comma = (res) => res.findings.filter(f => f.checkId === 'font-list-comma');

(async () => {
  {
    const res = await run(mk('Ezra;common', 'Blind_Cowboy,common'));
    const f = comma(res);
    ok('a comma between folders is one finding', f.length === 1, JSON.stringify(f.map(x => x.title)));
    ok('it names the preset', /^Preset P2 separates its folders with a comma\.$/.test(f[0]?.title || ''), f[0]?.title);
    ok('it is a warning, not a block', f[0]?.severity === 'warn');
    ok('it shows the change', (f[0]?.items || [])[0] === 'Blind_Cowboy,common → Blind_Cowboy;common', (f[0]?.items || [])[0]);
    const edits = f[0]?.fix?.plan() || [];
    ok('the fix swaps the comma for ;', edits.length === 1 && edits[0].text === '"Blind_Cowboy;common"', JSON.stringify(edits));
    ok('the fix replaces the whole quoted font field', edits[0] && edits[0].startLine === edits[0].endLine && edits[0].endCol > edits[0].startCol);
  }
  {
    const f = comma(await run(mk('Ezra;common', 'Blind_Cowboy;common')));
    ok('semicolons alone raise nothing', f.length === 0);
  }
  {
    const f = comma(await run(mk('A,common', 'B;common,extra')));
    ok('two presets are counted in one finding', f.length === 1 && /^2 presets separate/.test(f[0].title), f[0]?.title);
    ok('every comma becomes ;', f[0].fix.plan().map(e => e.text).join(' ') === '"A;common" "B;common;extra"');
  }
  {
    // With no OS version selected, voicepack-declared reports "unsure" whenever it finds a
    // preset with no shared folder. A comma preset must not count as one.
    const res = await run(mk('Blind_Cowboy,common'));
    ok('the voicepack check leaves a comma font list alone',
       !res.unsure.some(u => u.id === 'voicepack-declared') && !res.findings.some(f => f.checkId === 'voicepack-declared'),
       JSON.stringify(res.unsure));
    const control = await run(mk('Blind_Cowboy'));
    ok('control: a font with no shared folder still reaches the voicepack check',
       control.unsure.some(u => u.id === 'voicepack-declared') || control.findings.some(f => f.checkId === 'voicepack-declared'),
       JSON.stringify(control.unsure));
  }
  process.exit(failures ? 1 : 0);
})();
