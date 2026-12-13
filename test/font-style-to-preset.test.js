// A style added from a font that's in the open config goes onto that preset's blade 1. [B-743]
//
// Runs the real _sfPutNewStyleOnPresets out of renderer/index.html against a parsed config:
//   · blade 1 Black (the placeholder) is filled with no question;
//   · blade 1 holding another style is asked about, and replaced only on Replace;
//   · blade 1 already holding the style, and presets on other fonts, are left alone;
//   · no known font (a bundle: a source holding several fonts), or the Style Library not linked: nothing
//     changes. A source of one font is one font, with its customized copies and its versions.
'use strict';

const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
const presetParser = require('../renderer/presetParser.js');

let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}

const a = html.indexOf('const _sfPresetsUsingFonts = ');
const b = html.indexOf("_sfDocViewerEls.stylePick?.addEventListener('change'", a);
const src = a >= 0 && b > a ? html.slice(a, b) : '';
check('located', !!src && src.includes('const _sfPutNewStyleOnPresets = '));

const CONFIG = `#include "my_styles.h"
Preset presets[] = {
  { "EXE;common", "",
    StylePtr<Black>(),
    "EXE" },

  { "EXE", "",
    StylePtr<OldStyle>(),
    "EXE Two" },

  { "EXE", "",
    StylePtr<NewStyle>(),
    "EXE Three" },

  { "Other", "",
    StylePtr<Black>(),
    "Other" },
};
BladeConfig blades[] = { { 0, WS281XBladePtr<144, bladePin, Color8::GRB, PowerPINS<bladePowerPin2, bladePowerPin3> >(), CONFIGARRAY(presets) } };
`;

// The question has two buttons, so it answers true (Replace) or false (Keep the current style). [BUG-007]
const run = async ({ ctx, answer, linked = true, lib = ['NewStyle', 'OldStyle'] }) => {
  let text = CONFIG;
  const asked = [];
  const editor = { getValue: () => text };
  const atomicEdit = (_ed, _src, edits) => {
    const lines = text.split('\n');
    const off = (l, c) => lines.slice(0, l - 1).reduce((n, s) => n + s.length + 1, 0) + c - 1;
    edits.map(e => ({ s: off(e.range.startLineNumber, e.range.startColumn), e: off(e.range.endLineNumber, e.range.endColumn), t: e.text }))
      .sort((x, y) => y.s - x.s)
      .forEach(e => { text = text.slice(0, e.s) + e.t + text.slice(e.e); });
  };
  const f = new Function('editor', 'presetParser', '_stylesLinked', 'window', 'promptConfirm', '_sfEscape',
    '_jmtStyleSlotExpr', '_jmtIsPlaceholderStyleExpr',
    `${src}\nreturn _sfPutNewStyleOnPresets;`);
  const put = f(editor, presetParser, linked,
    { _getLibraryStyles: () => lib, _atomicEdit: atomicEdit },
    async (o) => { asked.push(o); return answer; },
    (s) => String(s),
    (n) => `StylePtr<${n}>()`,
    (e) => String(e || '').trim() === 'Black');
  await put(ctx, 'NewStyle');
  return { text, asked };
};
const slot = (text, name) => {
  const p = presetParser.parsePresets(text).arrays[0].presets.find(x => x.displayName === name);
  return p && p.styles[0] && p.styles[0].expr;
};

(async () => {
  const one = { fonts: ['EXE'], knownFont: true };

  let r = await run({ ctx: one, answer: true });
  check('placeholder blade 1 is filled', slot(r.text, 'EXE') === 'NewStyle', slot(r.text, 'EXE'));
  check('another style is asked about once', r.asked.length === 1 && /EXE Two/.test(r.asked[0].messageHtml), JSON.stringify(r.asked.map(x => x.messageHtml)));
  check('the question does not list the placeholder or the same style', r.asked[0] && !/EXE Three|>EXE</.test(r.asked[0].messageHtml));
  check('Replace swaps it', slot(r.text, 'EXE Two') === 'NewStyle', slot(r.text, 'EXE Two'));
  check('the same style is left as it is', slot(r.text, 'EXE Three') === 'NewStyle');
  check('a preset on another font is left alone', slot(r.text, 'Other') === 'Black');

  r = await run({ ctx: one, answer: false });
  check('Keep the current style keeps it', slot(r.text, 'EXE Two') === 'OldStyle', slot(r.text, 'EXE Two'));
  check('the placeholder is filled even so', slot(r.text, 'EXE') === 'NewStyle');

  r = await run({ ctx: { fonts: ['EXE', 'Other'], knownFont: false }, answer: true });
  check('a source holding several fonts changes nothing', r.text === CONFIG && !r.asked.length);

  r = await run({ ctx: one, answer: true, linked: false });
  check('Style Library not linked: nothing changes', r.text === CONFIG && !r.asked.length);

  r = await run({ ctx: one, answer: true, lib: ['OldStyle'] });
  check('a style not in the library: nothing changes', r.text === CONFIG && !r.asked.length);

  check('wired after the Last used style question',
    /await _sfOfferPairFonts\(ctx\.fonts, name\);\s*await _sfPutNewStyleOnPresets\(ctx, name\);/.test(html));
  check('a font\'s own folder is a known font', /fonts: \[e\.name\], fontName: e\.name, knownFont: true/.test(html));
  // One font in the source, however many fonts were made from it; several fonts is a bundle.
  const known = (html.match(/knownFont: (new Set\(fonts\.filter\([^\n]*?\)\.size === 1),/) || [])[1];
  check('the source rule is located', !!known);
  const isKnown = (metas) => !!known && new Function('fonts', `return ${known};`)(metas.map(meta => ({ meta })));
  check('a source of one font is a known font', isKnown([{ candidatePath: 'EXE' }]));
  check('one font and customized copies made from it is a known font',
    isKnown([{ candidatePath: 'EXE' }, { candidatePath: 'EXE' }, { candidatePath: 'EXE' }]));
  check('one font and its older-version folders from the import is a known font',
    isKnown([{ candidatePath: 'EXE_V2', preferredInVersionGroup: true }, { candidatePath: 'EXE_V1', alternateVersion: true }]));
  check('a folder added as a version keeps the font\'s candidatePath', /path: anchorMeta\.candidatePath \|\| ''/.test(html));
  check('several fonts is a bundle', !isKnown([{ candidatePath: 'EXE' }, { candidatePath: 'Kyber' }]));
  check('several fonts sharing one version (Father_V2: ANH, ESB, R1) is a bundle',
    !isKnown(['ANH', 'ESB', 'R1'].map(n => ({ candidatePath: `Father_V2/${n}`, preferredInVersionGroup: true }))));

  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})();
