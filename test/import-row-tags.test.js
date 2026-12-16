// [B-039] A single import's review shows each font's tags on its row, filled from the catalog, and the
// font is saved with what the row says, beside the source's tags.
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');

let failures = 0;
const check = (name, ok) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  <-'}`); if (!ok) failures++; };

const rowAt = html.indexOf('<div class="cand-demo-row cand-tags-row"');
const row = rowAt === -1 ? '' : html.slice(rowAt, rowAt + 900);
check('a font row has a Tags line', row.length > 0 && /<span class="cand-demo-label">Tags<\/span>/.test(row));
check('filled from the catalog for that font', /catalogue\?\.byPath[\s\S]{0,120}\[c\.path \|\| ''\][\s\S]{0,80}\.tags/.test(row));
check('the bundle\'s own source tag is left off the row', /cands\.length > 1 && String\(t\)\.toLowerCase\(\) === String\(_sfImportEls\.bundleNameInput/.test(row));
check('a comma field, without a suggestion list that would replace it', /class="cand-demo-input cand-tags-input" maxlength="300" placeholder="Separated by commas"/.test(row) && !/cand-tags-input" list=/.test(html));

const wireAt = html.indexOf('function _sfWireDemoLink(');
const wire = wireAt === -1 ? '' : html.slice(wireAt, wireAt + 5000);
check('the Tags line opens and closes with the Demo line', wire.length > 0 && /if \(tagsRow\) tagsRow\.style\.display = opening \? '' : 'none';/.test(wire));
check('Escape closes it too', /demoRow\.style\.display = 'none'; if \(tagsRow\) tagsRow\.style\.display = 'none';/.test(wire));
check('the link button lights when the row has tags', /\|\| !!\(tagsInput && tagsInput\.value\.trim\(\)\)/.test(wire));

check('Add to Library reads the row into the pick',
  /const _tagsIn = row\.querySelector\('\.cand-tags-input'\);[\s\S]{0,300}\.\.\.\(_tagsIn \? \{ tags: _tagsIn\.value\.split\(','\)\.map\(\(t\) => t\.trim\(\)\)\.filter\(Boolean\) \} : \{\}\)/.test(html));
check('the font is saved with the row\'s tags beside the source\'s, the catalog only when there is no row',
  /tags: \[\.\.\.tags, \.\.\.\(\(Array\.isArray\(pick\.tags\) \? pick\.tags : \(\(\(\(_sfImport\?\.vendor\?\.catalogue\?\.byPath/.test(html));

console.log(failures ? `\n${failures} failing` : '\nall passed');
process.exit(failures ? 1 : 0);
