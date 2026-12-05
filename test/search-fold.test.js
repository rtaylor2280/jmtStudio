'use strict';
// Runs the page's own search helpers, lifted out of renderer/index.html.

const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
const start = html.indexOf('function _searchFold(text)');
const end = html.indexOf('function _applyStylesSearch()');
if (start < 0 || end < start) { console.error('search helpers not found'); process.exit(1); }
const slice = html.slice(start, end);
if (!/function _searchHit/.test(slice)) { console.error('slice is missing _searchHit'); process.exit(1); }
const { _searchBlob, _searchHit } = new Function(`${slice}; return { _searchBlob, _searchHit };`)();

let failed = 0;
const ok = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`); if (!cond) failed++; };
const q = text => text.toLowerCase();

const halo = _searchBlob(['Halo_Blade_Style-1', 'JayDalorian']);
ok('a hyphen finds an underscore name', _searchHit(_searchBlob(['Quantum_Style_1']), q('style-1')));
ok('an underscore finds a hyphen name', _searchHit(halo, q('style_1')));
ok('a space finds both', _searchHit(halo, q('style 1')) && _searchHit(_searchBlob(['Binary_Light']), q('binary light')));
ok('no separator finds both', _searchHit(_searchBlob(['He-Man']), q('heman')) && _searchHit(_searchBlob(['Obi-Wan Kenobi']), q('obi wan')));
ok('plain text still matches', _searchHit(halo, q('halo')));
ok('an empty query matches', _searchHit(halo, ''));
ok('a miss is a miss', !_searchHit(halo, q('quantum')));
ok('a match cannot run across two fields', !_searchHit(_searchBlob(['Fire', 'Kyberphonic']), q('fire kyber')));
ok('punctuation only matches as typed', _searchHit(_searchBlob(['Style-1']), '-') && !_searchHit(_searchBlob(['Style 1']), '-'));
ok('missing fields are skipped', _searchHit(_searchBlob(['Fire', undefined, '', 'Greyscale']), q('grey')));

// Quotes are an exact match. [B-763]
const lib = ['ChargingButtonStyle_2', 'Windu', 'Blue2Red'].map(n => _searchBlob([n, 'Layers<Blue,Int<2000>>']));
ok('control: unquoted _2 folds to 2 and matches all three', lib.every(b => _searchHit(b, q('_2'))));
ok('quoted "_2" matches only the name holding _2', lib.map(b => _searchHit(b, q('"_2"'))).join() === 'true,false,false');
ok('curly quotes work too', _searchHit(lib[0], q('“_2”')) && !_searchHit(lib[1], q('“_2”')));
ok('quoted match ignores case', _searchHit(lib[0], q('"BUTTONSTYLE_2"')));
ok('quoted text is not folded', !_searchHit(_searchBlob(['Binary_Light']), q('"binary light"')));
const usage = _searchBlob(['QuantumStyle3', 'StylePtr<QuantumStyle3>("0,51400,51400")']);
ok('a lone opening quote filters nothing (12-04: it matched every style holding a quote)', _searchHit(lib[1], q('"')) && _searchHit(usage, q('"')));
ok('two quotes and nothing between filter nothing', _searchHit(lib[1], q('""')));
ok('an unclosed quote is ignored: the rest searches as usual', _searchHit(lib[1], q('"_2')) === _searchHit(lib[1], q('_2'))
  && _searchHit(lib[0], q('"_2')));
const reyFlex = _searchBlob(['Rey-Flex', 'Kyberphonic']), greyscale = _searchBlob(['Ghost', 'Greyscale Fonts']), benRey = _searchBlob(['Ben and Rey']);
ok('control: "rey" alone finds Greyscale too', _searchHit(greyscale, q('"rey"')));
ok('" rey" finds a name that starts with Rey', _searchHit(reyFlex, q('" rey"')));
ok('" rey" finds Rey after a space', _searchHit(benRey, q('" rey"')));
ok('" rey" does not find Greyscale', !_searchHit(greyscale, q('" rey"')));
ok('"flex " finds a name that ends there', _searchHit(reyFlex, q('"flex "')));
ok('a padded match still cannot run across two fields', !_searchHit(_searchBlob(['Fire', 'Kyber']), q('"fire kyber"')));
ok('closing it makes it exact', _searchHit(lib[0], q('"_2"')) && !_searchHit(lib[1], q('"_2"')));
ok('control: unquoted _2 still folds and matches Windu', _searchHit(lib[1], q('_2')));

console.log(failed ? `\n${failed} failure(s)` : '\nall search tests passed');
process.exit(failed ? 1 : 0);
