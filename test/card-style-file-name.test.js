// A style added from a file on a card is named from the font folder it sits in, or at the card's
// root from its own copyright title. [B-761]
// Runs the real function lifted out of renderer/index.html.
'use strict';

const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
const i = html.indexOf('function _cardStyleFileName(');
if (i < 0) { console.error('_cardStyleFileName not found'); process.exit(1); }
let d = 0, k = html.indexOf(') {', i) + 2;
for (; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}' && --d === 0) break; }
const name = new Function(`${html.slice(i, k + 1)}; return _cardStyleFileName;`)();

let failed = 0;
const ok = (label, cond, got) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${cond ? '' : '  <- ' + got}`); if (!cond) failed++; };
const simple = '/* copyright Fett263 Simple (Primary Blade) OS7 Style\nhttps://www.fett263.com/...\n*/';
const lava = '/* copyright Fett263 LavaLamp (Primary Blade) OS7 Style\n*/';

let r = name('E:\\Absorbed\\bladestyle.txt', 'E:\\', simple);
ok('inside a font folder: the folder name', r === 'Absorbed', r);
r = name('E:\\Absorbed\\extras\\bladestyle.txt', 'E:\\', simple);
ok('deeper: the folder it sits in', r === 'extras', r);
r = name('E:\\bladestyle.txt', 'E:\\', simple);
ok('at the root: the copyright title', r === 'Simple', r);
r = name('E:\\bladestyle.txt', 'E:', lava);
ok('root given without a trailing slash', r === 'LavaLamp', r);
r = name('/Volumes/CARD/bladestyle.txt', '/Volumes/CARD/', simple);
ok('a Mac card root', r === 'Simple', r);
r = name('E:\\bladestyle.txt', 'E:\\', '/* no credit here */');
ok('no copyright line: empty, the user types one', r === '', r);
r = name('E:\\bladestyle.txt', 'E:\\', 'copyright Fett263 Rainbow Blade\nnext line');
ok('a title with no bracket or OS tag stops at the line end', r === 'Rainbow Blade', r);

console.log(failed ? `\n${failed} failure(s)` : '\nall passed');
process.exit(failed ? 1 : 0);
