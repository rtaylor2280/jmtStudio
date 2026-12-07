// A receipt goes with its source, including through a restore.
//
// Found 2026-10-20 on a wiped library: a proof of purchase from 10-08 was still in the store with
// no source linking it. Deleting a source releases its receipts, but a merge carries every
// attachment in the archive, linked or not, and a Replace restores the store as it was - so a
// receipt that lost its source once rode every backup after. The rule: a deleted source's receipt
// is deleted, whatever path it took.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const A = require('../soundFontAttachments.js');
const B = require('../soundFontBackup.js');
const C = require('../soundFontCommon.js');

let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}
const dirs = [];
const tmp = (n) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), `jmt-rcpt-${n}-`)); dirs.push(d); return d; };
const put = (dir, name, text) => { const p = path.join(dir, name); fs.writeFileSync(p, text); return p; };
const store = (ud) => {
  try { return fs.readdirSync(path.join(ud, 'soundFonts', 'attachments')); } catch { return []; }
};

// One voicepack whose source holds a receipt, and one receipt no source holds.
async function library() {
  const ud = tmp('ud');
  const src = tmp('src');
  fs.mkdirSync(path.join(src, 'Pack', 'common'), { recursive: true });
  // A valid minimal WAV (fmt + data): fill bytes after "WAVE" read as a chunk claiming far more
  // than the file holds, which the corruption check rightly calls cut off [B-710].
  const w = Buffer.alloc(600, 1); w.write('RIFF', 0); w.writeUInt32LE(592, 4); w.write('WAVE', 8);
  w.write('fmt ', 12); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22);
  w.writeUInt32LE(44100, 24); w.writeUInt32LE(88200, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34);
  w.write('data', 36); w.writeUInt32LE(556, 40);
  fs.writeFileSync(path.join(src, 'Pack', 'common', 'mmain.wav'), w);
  const r = await C.importCommonFromFolder(ud, path.join(src, 'Pack'), 'Pack');
  const files = tmp('files');
  const kept = await A.addAttachmentToSourcesStreaming(ud, { filePath: put(files, 'kept.pdf', '%PDF kept'), uuids: [r.sourceUuid] });
  const loose = await A.addAttachmentToSourcesStreaming(ud, { filePath: put(files, 'loose.pdf', '%PDF loose'), uuids: [] });
  return { ud, sourceUuid: r.sourceUuid, kept: kept.id, loose: loose.id };
}

(async () => {
  console.log("a library's first receipt");
  {
    const ud = tmp('first');
    fs.mkdirSync(path.join(ud, 'soundFonts', 'sources', 's1'), { recursive: true });
    fs.writeFileSync(path.join(ud, 'soundFonts', 'sources', 's1', 'meta.json'), '{}');
    check('precondition: the library has no attachments folder', !fs.existsSync(path.join(ud, 'soundFonts', 'attachments')));
    const r = await A.addAttachmentToSourcesStreaming(ud, { filePath: put(tmp('f'), 'first.pdf', '%PDF first'), uuids: ['s1'] });
    check('THE FIRST RECEIPT IS STORED', r && r.ok && store(ud).includes(r.id), JSON.stringify(r));
    check('and linked to its source', A.listAttachments(ud, 's1').length === 1);
  }

  console.log('the startup sweep');
  {
    const { ud, kept, loose } = await library();
    check('precondition: both receipts are in the store', store(ud).includes(kept) && store(ud).includes(loose));
    const r = A.pruneUnlinkedAttachments(ud);
    check('THE ONE NO SOURCE HOLDS GOES', !store(ud).includes(loose), JSON.stringify(store(ud)));
    check('the held one stays', store(ud).includes(kept));
    check('and it says what it removed', r.removed.length === 1 && r.removed[0] === loose, JSON.stringify(r));
  }

  console.log('a source\'s own picture is held too');
  {
    const { ud, sourceUuid } = await library();
    const png = put(tmp('pic'), 'pic.png', '\x89PNG picture');
    const pic = await A.setSourcePicture(ud, sourceUuid, png);
    A.pruneUnlinkedAttachments(ud);
    check('the picture survives the sweep', store(ud).includes(pic.id));
  }

  console.log('through a backup');
  {
    const { ud, kept, loose } = await library();
    const zip = path.join(tmp('zip'), 'b.zip');
    await B.exportBackup({ userData: ud, destPath: zip, appVersion: 'test' });

    const ud2 = tmp('replace');
    const rs = await B.applyReplace({ userData: ud2, zipPath: zip });
    check('REPLACE DOES NOT BRING BACK A RECEIPT NO SOURCE HOLDS', !store(ud2).includes(loose), JSON.stringify(store(ud2)));
    check('it brings back the held one', store(ud2).includes(kept));
    check('and counts only that one', rs.counts && rs.counts.attachments === 1, JSON.stringify(rs.counts));

    const ud3 = tmp('merge');
    const mr = await B.applyMerge({ userData: ud3, zipPath: zip, plan: { library: {}, common: {}, sources: {} } });
    check('A MERGE THAT TAKES NO SOURCE BRINGS NO RECEIPT', store(ud3).length === 0, JSON.stringify(store(ud3)));
    check('and says it added none', mr.counts && mr.counts.attachments && mr.counts.attachments.added === 0, JSON.stringify(mr.counts && mr.counts.attachments));
  }

  for (const d of dirs) { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} }
  console.log(failures ? `\n${failures} FAILED` : '\nall passing');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error('THREW', e); process.exit(1); });
