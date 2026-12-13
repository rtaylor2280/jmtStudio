// The version line in a Fett263 comment block ("OS7.15 v3.44p") is not a style tag. It stays in
// the comment block and in storage (at the end of the tags line, where it was always kept), but it is
// never shown or filtered as a tag. [B-786]
//
// Runs the real _isFettVersionTag, _parseStyleMeta and _buildStyleBlock out of renderer/index.html.
'use strict';
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');

let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}
const lift = (startMarker) => {
  const a = html.indexOf(startMarker);
  if (a < 0) return '';
  let depth = 0, i = html.indexOf('{', a);
  for (; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}' && --depth === 0) break;
  }
  return html.slice(a, i + 1);
};
const src = [
  lift('function _isFettVersionTag('),
  lift('function _parseStyleMeta('),
  lift('function _buildStyleBlock('),
].join('\n');
check('located', src.includes('_isFettVersionTag') && src.includes('_parseStyleMeta') && src.includes('_buildStyleBlock'));
const api = new Function(`${src}\nreturn { _isFettVersionTag, _parseStyleMeta, _buildStyleBlock };`)();

console.log('1. what counts as a Fett263 version line');
for (const t of ['OS7.15 v3.44p', 'OS7.14 v4.0', 'OS6.7 v4.021', 'OS7.15 v4.332', 'OS7.14 v4.102']) {
  check(`"${t}" is a version, not a tag`, api._isFettVersionTag(t));
}
for (const t of ['Primary Saber', 'OS Saber', 'Greyscale Fonts', 'OS7', 'Cal Kestis', 'v3.44p']) {
  check(`"${t}" stays a tag`, !api._isFettVersionTag(t));
}

console.log('2. reading a saved style');
const gap = '// source: Fett263 Ahsoka (Primary Blade) OS7 Style\n// tags: Primary Saber, OS7.15 v3.44p, Blue\n';
const meta = api._parseStyleMeta('', gap);
check('the version is not among its tags', JSON.stringify(meta.userTags) === JSON.stringify(['Primary Saber', 'Blue']), JSON.stringify(meta.userTags));
check('the version is kept as the style\'s version', meta.osVersion === 'OS7.15 v3.44p', meta.osVersion);

console.log('3. writing it back keeps it in storage');
const block = api._buildStyleBlock('Ahsoka', 'Blue', meta.userSource || 'Fett263', meta.userTags, '', '', '', meta.osVersion);
check('the tags line still carries the version at its end', /\/\/ tags: Primary Saber, Blue, OS7\.15 v3\.44p\n/.test(block), block);
const again = api._parseStyleMeta('', block.split('\n').filter((l) => l.startsWith('//')).join('\n'));
check('...and reading that back gives the same tags and version',
  JSON.stringify(again.userTags) === JSON.stringify(['Primary Saber', 'Blue']) && again.osVersion === 'OS7.15 v3.44p',
  JSON.stringify(again));
const plain = api._buildStyleBlock('X', 'Red', '', ['A'], '', '', '');
check('a style with no version writes no version', /\/\/ tags: A\n/.test(plain), plain);

console.log('4. the doors');
check('the details view seeds no version tag', /_detailTags = meta\.userTags !== null \? \[\.\.\.meta\.userTags\] : \[\];/.test(html));
check('Add Style keeps the version out of the Tags field and stores it with the style',
  /_addStyleOsVersion = parsed\.osVersion \|\| '';/.test(html)
  && /_buildStyleBlock\(name, expr, source, tags, url, notes, creator, _addStyleOsVersion(, template)?\)/.test(html)
  && !/tags\.push\(parsed\.osVersion\)/.test(html));
check('bulk add stores the version, not as a tag',
  /p\.notes \|\| '', '', p\.osVersion \|\| ''\);/.test(html) && !/p\.osVersion \|\| ''\]\.map/.test(html));
check('the details Save writes the version back', /const _os = \(_detailEntry && _detailEntry\.meta && _detailEntry\.meta\.osVersion\) \|\| '';/.test(html));

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
