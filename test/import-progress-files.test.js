// Matching against the library reports files, not bytes. Every screen that shows that step shows its count and,
// where it has a bar, moves it: the single import, bulk (each item and common folders), and a merge into your
// source. Before, the single import held its bar where copying left it and showed only a file name. [B-824]
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..');
const S = require(path.join(ROOT, 'soundFontSources'));
let failures = 0;
function check(label, ok, detail) { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`); if (!ok) failures++; }
function wav(p) { const d = Buffer.from(p); const h = Buffer.alloc(44); h.write('RIFF', 0, 'ascii'); h.writeUInt32LE(36 + d.length, 4); h.write('WAVE', 8, 'ascii'); h.write('fmt ', 12, 'ascii'); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36, 'ascii'); h.writeUInt32LE(d.length, 40); return Buffer.concat([h, d]); }

(async () => {
  console.log('the step reports a file total');
  {
    const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-prog-ud-'));
    const a = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-prog-a-'));
    for (let i = 0; i < 60; i++) fs.writeFileSync(path.join(a, `s${i}.wav`), wav(`A-${i}`));
    const first = await S.importSource({ userData: ud, sourcePath: a, originalName: 'A', metadata: {} });
    // A font on it: a source with none is swept as an orphan when the next import starts.
    await require(path.join(ROOT, 'soundFontEntries')).createEntry({ userData: ud, sourceUuid: first.uuid, candidate: { path: '', name: 'A' }, name: 'A' });
    await S.ensureSourceManifest(ud, first.uuid);   // a library with its file list, as any real one has
    const b = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-prog-b-'));
    for (let i = 0; i < 60; i++) fs.writeFileSync(path.join(b, `s${i}.wav`), wav(i < 10 ? `A-${i}` : `B-${i}`));   // 10 shared, 50 new
    const seen = [];
    await S.importSource({ userData: ud, sourcePath: b, originalName: 'B', metadata: {}, forceNewSource: true, onProgress: (p) => { if (p && p.stage === 'deduping') seen.push(p); } });
    check('matching against the library sends file N of a total, with a percent', seen.length > 0 && seen.every(p => typeof p.totalFiles === 'number' && p.totalFiles > 0 && typeof p.fileCount === 'number' && typeof p.percent === 'number'),
      JSON.stringify(seen.slice(0, 2)));
  }
  console.log('every screen showing it uses that total');
  {
    const html = fs.readFileSync(path.join(ROOT, 'renderer', 'index.html'), 'utf8');
    check('single import: a file total moves the bar and shows N / M files (P%)',
      /\|\| \(typeof data\.totalFiles === 'number' && data\.totalFiles > 0\)\);/.test(html)
      && /detail = `\$\{data\.fileCount\.toLocaleString\(\)\} \/ \$\{data\.totalFiles\.toLocaleString\(\)\} files \(/.test(html));
    check('bulk, each item: N / M files (P%)', /metricStr = `\$\{data\.sub\.fileCount\.toLocaleString\(\)\} \/ \$\{data\.sub\.totalFiles\.toLocaleString\(\)\} files \(/.test(html));
    check('bulk, common folders: N / M files', /\? ` · \$\{data\.sub\.fileCount\.toLocaleString\(\)\} \/ \$\{data\.sub\.totalFiles\.toLocaleString\(\)\} files`/.test(html));
    check('a merge into your source: the bar moves and says N / M files', /d\.stage === 'deduping' && d\.totalFiles\) \{[\s\S]{0,300}createBar\.style\.width = `\$\{pct\}%`;[\s\S]{0,200}files \(\$\{pct\}%\)`/.test(html));
  }
  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
