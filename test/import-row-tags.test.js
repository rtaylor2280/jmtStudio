// [B-039] Import reviews show each font's tags on its row in the app's tag bar (chips, an Add tag
// box), filled from the catalog, and the font is saved with what the row shows, beside the source's tags.
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');

let failures = 0;
const check = (name, ok) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  <-'}`); if (!ok) failures++; };

// --- The shared tag bar, run for real against stand-in elements.
const barAt = html.indexOf('function _sfTagBar(');
const barEnd = barAt === -1 ? -1 : html.indexOf('\n      window._sfTagBar = _sfTagBar;', barAt);
const barSrc = barAt === -1 || barEnd === -1 ? '' : html.slice(barAt, barEnd);
check('the shared tag bar is there', barSrc.length > 300);
if (barSrc) {
  let changes = 0;
  const el = () => { const ls = {}; return { value: '', innerHTML: '', ls, addEventListener: (t, fn) => { ls[t] = fn; } }; };
  const chips = el(); const input = el();
  const _sfEscape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const window = { _sfCanonicalTag: (raw) => { const t = String(raw || '').trim(); return t.toLowerCase() === 'prequels' ? 'Prequels' : (t || null); } };
  const make = new Function('_sfEscape', 'window', `${barSrc}; return _sfTagBar;`)(_sfEscape, window);
  const bar = make(chips, input, ['Cal Kestis'], () => { changes++; });
  const key = (k) => input.ls.keydown({ key: k, preventDefault: () => {} });
  const clickX = (i) => chips.ls.click({ target: { closest: () => ({ dataset: { tagI: String(i) } }) } });

  check('starts with the catalog tags as chips', bar.count() === 1 && /sf-tag-chip">Cal Kestis<button[^>]*sf-tag-chip-remove/.test(chips.innerHTML));
  input.value = 'prequels'; key('Enter');
  check('Enter adds the typed tag in the library\'s spelling and clears the box', bar.tags().join('|') === 'Cal Kestis|Prequels' && input.value === '');
  input.value = 'CAL KESTIS'; key('Enter');
  check('a tag already there is not added twice', bar.count() === 2);
  clickX(0);
  check('a chip\'s x removes it', bar.tags().join('|') === 'Prequels');
  input.value = 'Green';
  check('text still typed in the box is saved with the chips', bar.tags().join('|') === 'Prequels|Green' && bar.count() === 1);
  bar.set(['A', 'B']);
  check('the catalog can fill it later', bar.tags().join('|') === 'A|B|Green' && changes > 3);
}

// --- The single import's row.
const rowAt = html.indexOf('<div class="cand-demo-row cand-tags-row"');
const row = rowAt === -1 ? '' : html.slice(rowAt, rowAt + 900);
check('a single import font row has a Tags line', /<span class="cand-demo-label">Tags<\/span>/.test(row));
check('filled from the catalog for that font', /catalogue\?\.byPath[\s\S]{0,120}\[c\.path \|\| ''\][\s\S]{0,80}\.tags/.test(row));
check('the bundle\'s own source tag is left off the row', /cands\.length > 1 && String\(t\)\.toLowerCase\(\) === String\(_sfImportEls\.bundleNameInput/.test(row));
check('the app\'s tag bar: chips and an Add tag box on the library\'s suggestions', /<div class="sf-tags-chips cand-tags-chips"><\/div>/.test(row) && /class="sf-tag-add-input cand-tags-input" list="sf-all-tags-datalist" placeholder="Add tag…"/.test(row) && !/Separated by commas/.test(row));

const wireAt = html.indexOf('function _sfWireDemoLink(');
const wire = wireAt === -1 ? '' : html.slice(wireAt, wireAt + 8000);
check('the row uses the shared tag bar', /row\._candTagBar = _sfTagBar\(tagsChips, tagsInput, initial\);/.test(wire));
check('the link button opens Demo only', !/tagsRow\.style\.display/.test(wire) && /const other = opts\.hasOther && opts\.hasOther\(\);/.test(wire));
check('Add to Library reads the row into the pick', /const _tagBar = row\._candTagBar;[\s\S]{0,400}\.\.\.\(_tagBar \? \{ tags: _tagBar\.tags\(\) \} : \{\}\)/.test(html));
check('the font is saved with the row\'s tags beside the source\'s, the catalog only when there is no row',
  /tags: \[\.\.\.tags, \.\.\.\(\(Array\.isArray\(pick\.tags\) \? pick\.tags : \(\(\(\(_sfImport\?\.vendor\?\.catalogue\?\.byPath/.test(html));

check('a single import font row has Details holding its Tags and its text files, closed at first',
  /<div class="cand-details-line"><button type="button" class="cand-details-toggle">Details<\/button><\/div>\s*<div class="cand-details" style="display:none">/.test(html)
  && /<div class="cand-details" style="display:none">\s*<div class="g-docs cand-docs"><\/div>\s*<div class="cand-demo-row cand-tags-row" data-tags=/.test(html));
check('the folder and the sound count share the line under the name',
  /<div class="cand-path-line"><span class="cand-path">\$\{_sfEscape\(c\.path \|\| '\(source root\)'\)\}<\/span><span class="cand-count">\$\{_sfEscape\(wavLine\)\}<\/span><\/div>/.test(html));
check('Details lists the font\'s text files from its folder, as the bulk card does',
  /candidateFolder\(\{ uuid: _sfImport\.uuid, path: cand\.path \|\| '' \}\);\s*if \(cf && cf\.ok\) listing = await window\.electronAPI\.listSdDir\(cf\.folderPath\);/.test(html)
  && /chip\.className = 'g-doc';[\s\S]{0,400}window\._sdShowDoc\(f\.name/.test(html));

check('Details opens by itself when the font comes in with tags, and stays closed otherwise',
  /if \(!\['', '\[\]'\]\.includes\(row\.querySelector\('\.cand-tags-row'\)\?\.dataset\.tags \|\| ''\)\) row\.querySelector\('\.cand-details-toggle'\)\?\.click\(\);/.test(html));

// --- The single review's Tag all fonts bar, for an import of more than one font.
check('the single review has a Tag all fonts bar on the library\'s suggestions',
  /id="sf-review-bundle-tags-field" style="display:none">\s*<label[^>]*>Tag all fonts<\/label>[\s\S]{0,200}<input type="text" id="sf-review-bundle-tags" class="sf-tag-add-input" list="sf-all-tags-datalist"/.test(html));
check('it shows only when the import has more than one font, and starts empty each time',
  /_btInput\.value = '';\s*_sfImportBundleTagBar\.set\(\[\]\);\s*_btField\.style\.display = cands\.length >= 2 \? '' : 'none';/.test(html));
check('every font of a bundle gets its tags',
  /if \(isBundle && _sfImportBundleTagBar\) \{\s*for \(const t of _sfImportBundleTagBar\.tags\(\)\) if \(!tags\.some/.test(html));

check('the catalog\'s product name fills Source Name, after a JMT export\'s own name', /_sfImportEls\.bundleNameInput\.value = _curBundle \|\| \(_sfImport\?\.vendor\?\.catalogue\?\.packageName \|\| ''\) \|\| bundleName \|\| sourceFallback;/.test(html)
  && /row\.srcNameInput\.value = e\.catalogPackage \|\| e\.catalogueName;/.test(html));

check('every font in the review plays from the stored copy, inner zips unpacked',
  /const res = run\.uuid\s*\? await window\.electronAPI\.candidatePreviews\(\{ storedUuid: run\.uuid, candidatePaths: rows\.map\(pathOf\) \}\)/.test(html)
  && /window\._sfPlayChip\('inplace', playRoot, file, label\)/.test(html));

// --- The bulk review's per-font Tags.
check('a bulk font row\'s Tags is the same tag bar, not a comma field',
  /<span>Tags<\/span><div class="sf-tags-edit"><div class="sf-tags-chips g-tags-chips"><\/div><input type="text" class="sf-tag-add-input g-tags" list="sf-all-tags-datalist" placeholder="Add tag…"/.test(html)
  && !/class="g-tags" maxlength="300" placeholder="Separated by commas"/.test(html));
check('bulk rows mount the shared tag bar', /tagsBar: window\._sfTagBar\(row\.querySelector\('\.g-tags-chips'\), row\.querySelector\('\.g-tags'\), \[\]\),/.test(html));
check('bulk rows take the catalog\'s tags when the row has none', /e\.catalogueTags\.length && !row\.tagsBar\.count\(\)\) row\.tagsBar\.set\(e\.catalogueTags\);/.test(html));
check('bulk import saves what the row shows', /guidedTags: r\.tagsBar\.tags\(\),/.test(html) && !/guidedTags: r\.tagsInput\.value\.split/.test(html));

// --- A bundle in bulk: one dark card, then a font card per font with its Demo and, under Details, its Tags.
const bulk = fs.readFileSync(path.join(__dirname, '..', 'soundFontBulkImport.js'), 'utf8');
check('a bundle\'s fonts take their catalog tags into the review',
  /best\.font && Array\.isArray\(best\.font\.tags\)\) f\.tags = best\.font\.tags\.slice\(\);/.test(bulk)
  && /bundleFonts = _fonts\.map\(f => \(\{ path: f\.path, name: f\.name, demo: f\.demo \|\| '', tags: f\.tags \|\| \[\],/.test(bulk)
  && /if \(Array\.isArray\(id\.font\.tags\)\) f\.tags = id\.font\.tags\.slice\(\);/.test(bulk));
check('each bundle font is a font card with a Demo, and Tags on the shared tag bar under its Details',
  /<div class="g-font-card" data-j="\$\{j\}">/.test(html)
  && /class="cand-demo-input g-bundle-font-demo-input" data-j="\$\{j\}"/.test(html)
  && /<div class="g-details[^"]*"[^>]*>`\s*\+\s*`<div class="g-fld"><span>Tags<\/span><div class="sf-tags-edit"><div class="sf-tags-chips g-bundle-font-tags-chips"/.test(html)
  && /tagsBar: window\._sfTagBar\(card\.querySelector\('\.g-bundle-font-tags-chips'\)/.test(html));
check('a font card\'s Details opens on its own, and opens by itself when the font came with tags',
  /const dt = card\.querySelector\('\.g-details-toggle'\), dd = card\.querySelector\('\.g-details'\);/.test(html)
  && /class="g-details\$\{\(f\.tags \|\| \[\]\)\.length \? ' open' : ''\}"/.test(html));
check('the review sends each font\'s tags and the import gives each font its own',
  /guidedCandTags: r\.bundleUi \? Object\.fromEntries\(r\.bundleUi\.items\.filter\(x => x\.tagsBar\)\.map\(x => \[x\.path, x\.tagsBar\.tags\(\)\]\)\)/.test(html)
  && /if \(_candTags && Array\.isArray\(_candTags\[cand\.path \|\| ''\]\)\) \{\s*for \(const t of _candTags\[cand\.path \|\| ''\]\) if \(t && !tags\.includes\(t\)\) tags\.push\(t\);/.test(bulk));

check('bulk rows play and count from the unpacked copy, its fonts found there',
  /_stagedRoot = r\.prepared && storedSourceTree\(userData, r\.prepared\.uuid\);\s*const found = _stagedRoot \? await soundFontCandidates\.detectCandidates\(soundFontSources\.openSourceAtPath\(_stagedRoot\)\) : null;/.test(bulk)
  && /if \(refs\.font \|\| refs\.hum\) \{ e\.fontWav = ref\(refs\.font\); e\.humWav = ref\(refs\.hum\); \}/.test(bulk));

console.log(failures ? `\n${failures} failing` : '\nall passed');
process.exit(failures ? 1 : 0);
