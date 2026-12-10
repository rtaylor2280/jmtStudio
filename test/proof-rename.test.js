// A proof of purchase can be renamed after it is added, and Add proof of purchase keeps the
// ticked sources in sight. [B-730]
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const A = require('../soundFontAttachments.js');

let failed = 0;
const ok = (name, cond, why) => {
  if (!cond) failed++;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}` + (cond || !why ? '' : `\n       ${why}`));
};

const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-proof-rename-'));
try {
  const mkSource = (uuid) => {
    const d = path.join(ud, 'soundFonts', 'sources', uuid);
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'meta.json'), JSON.stringify({ uuid, attachments: [] }));
  };
  mkSource('s1'); mkSource('s2');
  const receipt = path.join(ud, 'Order LUQP-859061 Receipt.pdf');
  fs.writeFileSync(receipt, '%PDF-1.4 test receipt');
  const add = A.addAttachmentToSources(ud, { filePath: receipt, label: '', uuids: ['s1', 's2'] });
  ok('precondition: the receipt is added to two sources', add.ok && A.sourcesForAttachment(ud, add.id).length === 2);
  const filePathBefore = A.attachmentFilePath(ud, add.id);

  const r = A.setAttachmentLabel(ud, add.id, '  The Rematch receipt  ');
  ok('rename returns the trimmed name', r.ok && r.label === 'The Rematch receipt', JSON.stringify(r));
  const onS1 = A.listAttachments(ud, 's1')[0], onS2 = A.listAttachments(ud, 's2')[0];
  ok('both sources show the new name', onS1.label === 'The Rematch receipt' && onS2.label === 'The Rematch receipt');
  ok('the stored file and its name are unchanged', A.attachmentFilePath(ud, add.id) === filePathBefore && onS1.name === 'Order LUQP-859061 Receipt.pdf');
  ok('still linked to both sources', A.sourcesForAttachment(ud, add.id).length === 2);

  const cleared = A.setAttachmentLabel(ud, add.id, '');
  ok('an empty name goes back to the file name', cleared.ok && A.listAttachments(ud, 's1')[0].label === '');

  ok('a name is capped at 80 characters', A.setAttachmentLabel(ud, add.id, 'x'.repeat(200)).label.length === 80);
  ok('an unknown id is refused', A.setAttachmentLabel(ud, 'nope', 'x').ok === false);
  ok('a path in the id is refused', A.setAttachmentLabel(ud, '../sources/s1', 'x').ok === false);
} finally {
  fs.rmSync(ud, { recursive: true, force: true });
}

const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
const preload = fs.readFileSync(path.join(__dirname, '..', 'preload.js'), 'utf8');
ok('the viewer name has the house pencil and check mark', /class="detail-pencil" id="sf-doc-viewer-rename-btn"/.test(html)
   && /class="detail-confirm" id="sf-doc-viewer-rename-ok"/.test(html));
ok('clicking the name edits it', /_sfDocViewerEls\.name\?\.addEventListener\('click', _sfDocViewerStartRename\)/.test(html));
ok('there is no separate Rename button in the action row', !/>Rename<\/button>/.test(html.slice(html.indexOf('id="modal-sf-doc-viewer"'), html.indexOf('id="modal-sf-pop-link"'))));
ok('the rename is wired through main and preload', /'attachments:setLabel'/.test(main) && /setAttachmentLabel:.*'attachments:setLabel'/.test(preload));
ok('the pencil shows only for a proof of purchase', /const can = !!_sfDocViewerPop;/.test(html) && /renameBtn\.style\.display = can && !editing/.test(html));
ok('ticked sources are pinned whatever the search', /const picked = _sfPopAddSources\.filter\(isPicked\)/.test(html)
   && /const rest = _sfPopAddSources\.filter\(s => !isPicked\(s\) &&/.test(html));

// The display name always ends in the file's extension; the edit field never shows it.
const helper = html.match(/const _sfPopDisplayName = \(a\) => \{[\s\S]*?\n {6}\};/);
ok('the display-name helper exists', !!helper);
if (helper) {
  const disp = new Function(`${helper[0]}; return _sfPopDisplayName;`)();
  ok('no display name shows the file name', disp({ name: 'Order 123.pdf', label: '' }) === 'Order 123.pdf');
  ok('a display name gets the extension', disp({ name: 'Order 123.pdf', label: 'BVM receipt' }) === 'BVM receipt.pdf');
  ok('an extension already typed is not doubled', disp({ name: 'Order 123.pdf', label: 'BVM receipt.PDF' }) === 'BVM receipt.PDF');
}
ok('every place a proof is named uses the helper', (html.match(/a\.label \|\| a\.name/g) || []).length === 0);

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall proof rename tests passed');
