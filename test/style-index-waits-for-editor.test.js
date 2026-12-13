// The Style Library is read from the file's copy until the Style Library editor has been filled:
// it is created empty and its text read in a moment later, and a read in that gap found no
// library, so a blade tile's color dropped out at startup and came back. [B-789]
'use strict';
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}

const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
const start = html.indexOf('let _styleIdx = null;');
const end = html.indexOf('/** `compute(text, usingIdx)`', start);
const src = html.slice(start, end);
check('the lookup was found', start > 0 && end > start && /function _styleIndex\(\)/.test(src), src.length);

function run(editorText, filled) {
  const model = { id: 1, getVersionId: () => 1, getValue: () => editorText };
  const editor = { getModel: () => model, getValue: () => editorText };
  return new Function('_stylesEditorInstance', '_silentStylesText', 'filledNow',
    `${src.replace('let _stylesEditorFilled = false;', 'let _stylesEditorFilled = filledNow;')}\nreturn _styleIndex();`)(
    editor, 'using MainVader = StylePtr<Red>;', filled);
}

console.log('1. which copy of the library is read');
check('editor built but not filled yet: the file\'s copy', run('', false).at.has('MainVader'));
check('editor filled: the editor', !run('using Other = Blue;', true).at.has('MainVader') && run('using Other = Blue;', true).at.has('Other'));
check('the editor\'s two loads mark it filled',
  (html.match(/_stylesEditorInstance\.setValue\(content\);\s*(?:\r?\n\s*_stylesEditorInstance\.setScrollPosition\(\{ scrollTop: 0 \}\);\s*)?\r?\n\s*_stylesEditorFilled = true;/g) || []).length === 2);

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
