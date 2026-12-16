// A near match of a font you have comes in as a version of it. [BUG-030, B-824 step 4]
//
// It is a row, not a dialog after the review: on the
// review of your source, a close version this import brought is a ticked row that adds it as a version of the
// font it matches; on a new download, a ticked close version is added the same way. Either way it lives on the
// matched font's source, at that font's place, with its own files read from this import's copy.
'use strict';
const fs = require('fs');
const path = require('path');
const HTML = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
let fails = 0;
const check = (name, ok) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}`); if (!ok) fails++; };

const run = HTML.slice(HTML.indexOf('const _preMatch = await _sfMatchCandidatesOnce();'), HTML.indexOf('const _pickProof'));
check('asked after the owned-copy check, never after Re-import as a new source', /if \(!forceNewSource\) \{/.test(run));
check('a close version of your font: the review of your source, with version rows',
  /_act === 'join' && _dec\.explainedBy === 'close'/.test(run) && /await _sfStageOnHeld\(\{ uuid: _dec\.target, covers: _dec\.covers,\s*versions:/.test(run));
check('the dialog after the review is gone', !/_sfShowVersionOffer\(/.test(HTML) && !/_sfVersionOfferFor\(/.test(HTML));

check('a version row says which font it is a version of', /data-kind="version" data-versionof="\$\{_sfEscape\(v\.matchName\)\}"/.test(HTML)
  && /A close version of \$\{_sfEscape\(v\.matchName\)\}\. It is added as a version of that font\./.test(HTML));
check('on a new download, a ticked close version is added as a version of it', /else \{ p\.versionOf = x\.matchName; p\.fromUuid = _sfImport\.uuid; \}/.test(HTML));
check('on a new download, a ticked font you own is a copy from the source you hold', /if \(x\.fullyOwned\) p\.copyOf = x\.matchName;/.test(HTML));
check('a version lives on the matched font\'s source, at its place, with its own files',
  /_entrySrc = _am\.sourceUuid;/.test(HTML) && /path: _am\.candidatePath \|\| ''/.test(HTML)
  && /window\.electronAPI\.candidateFolder\(\{ uuid: pick\.fromUuid \|\| _sfImport\.uuid/.test(HTML) && /folderSource: _folderSrc/.test(HTML));
check('this import\'s copy is removed only after the fonts that read from it are built',
  /_discardAfter = sj\.fromUuid/.test(HTML) && /if \(_discardAfter\) \{ try \{ await _sfDiscardSource\(_discardAfter/.test(HTML));

check('main reports identical only for the same files', /identical: _owned && !_elsewhere/.test(fs.readFileSync(path.join(__dirname, '..', 'importPlan.js'), 'utf8')));
check('an owned-elsewhere copy is not "already in your library"', /x\.identical \|\| matchRes\.results\.length > 1/.test(HTML));

if (fails) { console.log(`\n${fails} failing`); process.exit(1); }
console.log('\nall passing');
