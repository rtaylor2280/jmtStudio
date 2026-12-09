// Copied text that reads as a style is caught while a style builder is open; other copies are not. [B-756]
'use strict';

const fs = require('fs');
const path = require('path');
const { looksLikeStyle } = require('../styleClip.js');

let failed = 0;
const ok = (name, cond, why) => {
  if (!cond) failed++;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}` + (cond || !why ? '' : `\n       ${why}`));
};

for (const [what, text] of [
  ['a bare expression', 'Layers<Red,ResponsiveClashL<White>,InOutTrL<TrWipe<300>,TrWipeIn<500>>>'],
  ['the editor laid out over lines', 'Layers<\n  Red,\n  ResponsiveClashL<White>,\n  InOutTrL<TrWipe<300>,TrWipeIn<500>>>'],
  ['with a credit on top', '/* copyright Fett263 Rotoscope (Primary Blade) OS7 Style\nhttps://fett263library.com/early-access/#Rotoscope */\nLayers<Red,InOutTrL<TrWipe<300>,TrWipeIn<500>>>'],
  ['a StylePtr with arguments', 'StylePtr<Layers<Red,InOutTrL<TrWipe<300>,TrWipeIn<500>>>>("65535,0,0"),'],
  ['a using line', 'using MyRed = Layers<Red,InOutTrL<TrWipe<300>,TrWipeIn<500>>>;'],
  ['a templated using line', 'template<int SPEED = 100>\nusing Spin = Layers<Stripes<SPEED,100,Red,Blue>>;'],
  ['a Fett263 lockup with SaberBase names and negatives', 'LockupTrL<AlphaL<White,Int<-4000>>,TrWipeIn<200>,TrWipe<200>,SaberBase::LOCKUP_DRAG,Int<1>>'],
]) ok(`caught: ${what}`, looksLikeStyle(text));

for (const [what, text] of [
  ['a word', 'Red'],
  ['a sentence', 'This style uses Layers and looks great'],
  ['a link', 'https://fredrik.hubbe.net/lightsaber/style_editor_beta.html?S=Layers%3CRed%3E'],
  ['unbalanced brackets', 'Layers<Red,InOutTrL<TrWipe<300>'],
  ['C++ that is not a style', 'int main() { return 0; }'],
  ['an empty clipboard', ''],
  ['text before the style', 'here: Layers<Red>'],
  ['a comparison', 'a < b > c'],
]) ok(`not caught: ${what}`, !looksLikeStyle(text));

const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
const strip = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'link-picks.html'), 'utf8');
ok('only copies made after the browser opened count', /let lastClip = '';\s*try \{ lastClip = clipboard\.readText\(\) \|\| ''; \} catch \{\}/.test(main));
ok('the bar says when it was copied and offers Cancel', /value: `Copied at \$\{caught\.at\}`/.test(main) && /undoText: 'Cancel'/.test(main));
ok('the bar button reads Cancel when asked', /b\.textContent = undoText \|\| 'Undo'/.test(strip));
ok('a newer copy closes the bar and opens a fresh one', /if \(had\) \{ hideStrip\(\); clearTimeout\(swap\); swap = setTimeout\(showStrip, 180\); \}/.test(main));
ok('Cancel drops the caught style', /linkpicks:undo', \(\) => \{ caught = null; hideStrip\(\); \}/.test(main));
ok('closing hands back the caught style, or nothing', /send\('styleBuilder:closed', \{ text: caught \? caught\.text : null, name: caught \? caught\.name : '' \}\)/.test(main));
ok('a handed-back style opens Add Style pasted', /if \(!text\) return;\s*_openAddStyleModal\(\);\s*_runPasteAndParse\(text, name\);/.test(html));
ok('Paste & Parse still reads the clipboard when clicked', /btn-add-style-paste'\)\.addEventListener\('click', \(\) => _runPasteAndParse\(\)\)/.test(html));
ok('Get Styles sits beside Add Style', /id="btn-get-styles"[^\n]*\n\s*<button id="btn-add-style"/.test(html));

ok('Get Styles offers three style sites, each with both ways to open', (() => {
  const m = html.match(/<div class="get-styles-sites">([\s\S]*?)\n    <\/div>\n  <\/div>\n<\/div>/);
  if (!m) return false;
  const sites = [...m[1].matchAll(/data-site="(\w+)"/g)].map(x => x[1]);
  return sites.join() === 'prof,nosloppy,fett263'
    && (m[1].match(/data-open="app"/g) || []).length === 3
    && (m[1].match(/data-open="external"/g) || []).length === 3;
})());
ok('each site has its own link', /prof:\s+\{ url: 'https:\/\/fredrik\.hubbe\.net\/lightsaber\/style_editor_beta\.html'/.test(html)
   && /nosloppy: \{ url: 'https:\/\/nosloppy\.github\.io\/ProffieOS-StyleEditor-1\/'/.test(html)
   && /fett263:\s+\{ url: 'https:\/\/www\.fett263\.com\/fett263-proffieOS7-style-library\.html'/.test(html));
ok('Get Styles is blue like Add Style', /id="btn-get-styles" class="btn-blue"/.test(html));
ok('the bar offers Add Style beside Cancel, and it closes the window', /act: \{ text: 'Add Style'/.test(main)
   && /linkpicks:act', \(\) => \{ try \{ if \(!bw\.isDestroyed\(\)\) bw\.close\(\); \} catch \{\} \}\)/.test(main));
ok('on that bar Cancel is the secondary button and the action the primary one', /b\.className = act \? 'undo secondary' : 'undo';/.test(strip)
   && /a\.addEventListener\('click', \(\) => window\.linkPicks\.act\(key\)\);/.test(strip));

// A Fett263 style copied without its using line gets the name the library page builds.
const fnStart = html.indexOf('function _fettStyleName(parsed) {');
let depth = 0, fnEnd = -1;
for (let i = html.indexOf('{', fnStart); i < html.length; i++) {
  if (html[i] === '{') depth++;
  else if (html[i] === '}' && --depth === 0) { fnEnd = i + 1; break; }
}
const fnSrc = fnStart >= 0 && fnEnd > fnStart ? html.slice(fnStart, fnEnd) : '';
ok('the Fett263 name builder was found', fnSrc.length > 200, `length ${fnSrc.length}`);
const _fettStyleName = fnSrc ? new Function(fnSrc + '; return _fettStyleName;')() : () => '';
ok('Fett263 single style: blade, base style, base color', _fettStyleName({ source: 'Fett263 Acolyte (Primary Blade) OS7 Style',
  notes: 'Single Style\nBase Style: Master Sol\nBase Color: BaseColorArg (0)' }) === 'MainMasterSolBaseColor');
ok('a secondary blade is Side, and a fixed color adds nothing', _fettStyleName({ source: 'Fett263 Rotoscope (Quillion / Secondary Blade) OS7 Style',
  notes: 'Base Style: Rotoscope - Original\nBase Color: Fixed Color' }) === 'SideRotoscopeOriginal');
ok('no Base Style line falls back to the library name', _fettStyleName({ source: 'Fett263 Ahsoka (Primary Blade) OS7 Style', notes: 'Style Option:\n0: Ahsoka' }) === 'MainAhsoka');
ok('not a Fett263 style: no name', _fettStyleName({ source: 'BVM Sabers', notes: 'Base Style: Master Sol' }) === '');
ok('a style with its own name keeps it; the page name comes next, then the comment', html.includes("if (!parsed.name) parsed.name = (/^\\w+$/.test(givenName || '') ? givenName : '') || _fettStyleName(parsed);"));
ok('on Fett263\'s site the page\'s name is read at the copy', /fett263\\\.com\$\/i\.test\(new URL\(bw\.webContents\.getURL\(\)\)\.hostname\)/.test(main)
   && /getElementById\('usingNameF'\)/.test(main)
   && /name: caught \? caught\.name : ''/.test(main));

// On Fett263's library a floating button of ours scrolls to the Get Style Code button; it never presses it.
const pillHtml = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'scroll-pill.html'), 'utf8');
const pillSeg = main.slice(main.indexOf("const GET_CODE = 'a[onclick*=\"copyAgreement\"]';"), main.indexOf('const pillTimer = setInterval'));
ok('the scroll button code was found', pillSeg.length > 500, `length ${pillSeg.length}`);
ok('the scroll button reads Get Style Code and asks main to scroll', /&#8595; Get Style Code/.test(pillHtml) && /window\.linkPicks\.act\('scroll'\)/.test(pillHtml));
ok('pressing it scrolls his button into view and never presses it', /a\.scrollIntoView\(\{ block: 'center', behavior: 'smooth' \}\)/.test(pillSeg) && !/\.click\(\)/.test(pillSeg));
ok('it shows only on his site, only while his button is shown and out of view',
   main.includes("if (!fett) { pillWanted = false; hidePill(); return; }")
   && pillSeg.includes("getComputedStyle(a).visibility !== 'visible') return 'none'")
   && main.includes("pillWanted = seen === 'off';"));
ok('it sits above the bar when the bar is up, and goes with the window', /const above = strip && !strip\.isDestroyed\(\) && strip\.isVisible\(\)/.test(pillSeg)
   && /clearInterval\(pillTimer\);/.test(main) && /pill\.destroy\(\)/.test(main));

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall style clip tests passed');
