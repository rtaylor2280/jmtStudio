// Test style sends the style's credit to the Style Editor, on top as one comment. [B-714]
'use strict';

const fs = require('fs');
const path = require('path');

let failed = 0;
const ok = (name, cond, why) => {
  if (!cond) failed++;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}` + (cond || !why ? '' : `\n       ${why}`));
};

const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
const grab = (re) => { const m = html.match(re); return m ? m[0] : ''; };

const copyrightSrc = grab(/function _fileCopyrightLines\(text\) \{[\s\S]*?\n\}/);
const creditSrc = grab(/function _styleCreditLines\(code, usedEntries, extraNames = \[\]\) \{[\s\S]*?\n\}/);
ok('the credit helper exists', !!creditSrc && !!copyrightSrc);

const credit = new Function('_parseStyleEntries', '_stylesEditorInstance', '_silentStylesText',
  `${copyrightSrc}\n${creditSrc}\nreturn _styleCreditLines;`);
const library = [
  { name: 'Roto', headerComment: '/*--- Roto ---\ncopyright Fett263 Rotoscope (Primary Blade) OS7 Style\nhttps://fett263library.com/early-access/#Rotoscope\n*/', meta: { source: 'Fett263 Rotoscope (Primary Blade) OS7 Style', url: 'https://fett263library.com/early-access/#Rotoscope' } },
  { name: 'Quantum', headerComment: '', meta: { userCreator: 'JayDalorian' } },
  { name: 'Flag', headerComment: '', meta: { source: 'JMT Sabers - Waving Flag (USA)', url: 'https://jmtfoundry.com/' } },
  { name: 'PowerSave25', headerComment: '', meta: {} },
];
const fn = credit(() => library, null, '');

const roto = fn('StylePtr<Roto>()', [library[0], library[3]]);
ok('a Fett263 style sends its copyright line and link',
   JSON.stringify(roto) === JSON.stringify(['copyright Fett263 Rotoscope (Primary Blade) OS7 Style', 'https://fett263library.com/early-access/#Rotoscope']),
   JSON.stringify(roto));
ok('a helper with no credit adds nothing', fn('', [library[3]]).length === 0);
ok('a creator is sent', JSON.stringify(fn('', [library[1]])) === JSON.stringify(['creator: JayDalorian']));
ok('a source and its link are sent', JSON.stringify(fn('', [library[2]])) === JSON.stringify(['source: JMT Sabers - Waving Flag (USA)', 'https://jmtfoundry.com/']));
ok('the same credit twice is sent once', fn('', [library[0], library[0]]).length === 2);
ok('copyright lines in the code itself are sent', fn('/* copyright Quill Harrow 2026 */ Layers<Red>', [])[0] === 'copyright Quill Harrow 2026');
ok('the style window names its own style', fn('Layers<Red>', [], ['Quantum'])[0] === 'creator: JayDalorian');

ok('Test style puts the credit on top as one comment',
   /const credit = _styleCreditLines\(style, r\.used, opts\.creditFrom \? \[opts\.creditFrom\] : \[\]\);/.test(html)
   && /if \(credit\.length\) forEditor = `\/\* \$\{credit\.map\(l => l\.replace\(\/\\\*\\\/\/g, '\* \/'\)\)\.join\('\\n'\)\} \*\/\\n\$\{forEditor\}`;/.test(html));
ok('comments inside the style still come out', /let forEditor = _foldConstArgs\(_applyStyleArgs\(r\.expr, r\.args\)\.replace\(\/\\\/\\\*\[\\s\\S\]\*\?\\\*\\\/\/g, ' '\)/.test(html));
ok('the independent style lists the library styles written in', /used: used\.map\(n => libEntries\.get\(n\)\)\.filter\(Boolean\)/.test(html));
ok('the style window passes its own name for the credit', /_testStyleInEditor\(prefix && _detailName \? _detailName : body, \{ creditFrom: _detailName \}\)/.test(html));

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall style editor credit tests passed');
