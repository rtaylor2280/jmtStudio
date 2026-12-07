// A source zip export writes <name>.partial and renames it only when complete; a cancel leaves
// neither file. [B-419]
const fs = require('fs'), os = require('os'), path = require('path');
const { zipFolderToFile } = require('../soundFontSources');

let passes = 0, failures = 0;
const ok = (name, cond, extra) => {
  if (cond) { passes++; console.log('PASS ', name); }
  else { failures++; console.log('FAIL ', name, extra === undefined ? '' : `\n      ${extra}`); }
};

(async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'b419-'));
  const src = path.join(root, 'Font');
  fs.mkdirSync(src);
  // Real WAVs: a file that is not valid audio is stripped as corrupt and never reaches the zip.
  const wav = (len, seed) => {
    const fmt = Buffer.alloc(24); fmt.write('fmt '); fmt.writeUInt32LE(16, 4); fmt.writeUInt16LE(1, 8); fmt.writeUInt16LE(1, 10);
    fmt.writeUInt32LE(44100, 12); fmt.writeUInt32LE(88200, 16); fmt.writeUInt16LE(2, 20); fmt.writeUInt16LE(16, 22);
    const d = Buffer.alloc(8 + len); d.write('data'); d.writeUInt32LE(len, 4);
    for (let i = 8; i < d.length; i++) d[i] = (i * 31 + seed) & 255;
    const b = Buffer.concat([Buffer.from('WAVE'), fmt, d]); const h = Buffer.alloc(8); h.write('RIFF'); h.writeUInt32LE(b.length, 4);
    return Buffer.concat([h, b]);
  };
  for (let i = 0; i < 6; i++) fs.writeFileSync(path.join(src, `f${i}.wav`), wav(2 * 1024 * 1024, i));
  const dest = path.join(root, 'out.zip');

  let seenMid = null;
  // Looked at once bytes are moving: the first progress call comes before the stream has opened.
  const r = await zipFolderToFile(src, dest, (p) => {
    if (seenMid === null && p.bytesProcessed > 0) seenMid = { real: fs.existsSync(dest), partial: fs.existsSync(dest + '.partial') };
  });
  ok('while it writes, the real name does not exist', seenMid && seenMid.real === false, JSON.stringify(seenMid));
  ok('while it writes, the .partial does', seenMid && seenMid.partial === true, JSON.stringify(seenMid));
  ok('when it finishes, the zip has its real name', fs.existsSync(dest) && fs.statSync(dest).size > 0);
  ok('and no .partial is left', !fs.existsSync(dest + '.partial'));
  ok('the result still reports the archive', r && r.fileCount === 6 && /^[0-9a-f]{64}$/.test(r.hash));

  const dest2 = path.join(root, 'cancelled.zip');
  let calls = 0, threw = null;
  try {
    await zipFolderToFile(src, dest2, () => {}, { shouldStop: () => ++calls > 3 });
  } catch (e) { threw = e; }
  ok('a cancelled export throws', !!threw);
  ok('and leaves no zip under the real name', !fs.existsSync(dest2));
  ok('and no .partial either', !fs.existsSync(dest2 + '.partial'));

  // An earlier finished export under the same name stays until the new one is complete.
  const before = fs.statSync(dest).size;
  let midOld = null;
  await zipFolderToFile(src, dest, () => { if (midOld === null) midOld = fs.existsSync(dest) && fs.statSync(dest).size === before; });
  ok('re-exporting over a finished zip keeps the old one whole until the new one replaces it', midOld === true);

  fs.rmSync(root, { recursive: true, force: true });
  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
})();
