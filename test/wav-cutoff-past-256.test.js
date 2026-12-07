// A cut-off WAV is caught when metadata chunks put its data chunk past byte 256. [B-710]
const fs = require('fs'), os = require('os'), path = require('path');
const { checkWavBuffer, checkWavHealth, checkWavHealthAsync, WAV_HEAD } = require('../sdCardDetect');

let passes = 0, failures = 0;
const ok = (name, cond, extra) => {
  if (cond) { passes++; console.log('PASS ', name); }
  else { failures++; console.log('FAIL ', name, extra === undefined ? '' : `\n      ${extra}`); }
};

// RIFF/WAVE, fmt, a metadata chunk of `meta` bytes, then data of `dataLen` bytes.
function wav(meta, dataLen) {
  const fmt = Buffer.alloc(8 + 16);
  fmt.write('fmt ', 0, 'ascii'); fmt.writeUInt32LE(16, 4);
  fmt.writeUInt16LE(1, 8); fmt.writeUInt16LE(1, 10); fmt.writeUInt32LE(44100, 12);
  fmt.writeUInt32LE(88200, 16); fmt.writeUInt16LE(2, 20); fmt.writeUInt16LE(16, 22);
  const list = Buffer.alloc(8 + meta);
  list.write('LIST', 0, 'ascii'); list.writeUInt32LE(meta, 4);
  const data = Buffer.alloc(8 + dataLen, 1);
  data.write('data', 0, 'ascii'); data.writeUInt32LE(dataLen, 4);
  const body = Buffer.concat([Buffer.from('WAVE', 'ascii'), fmt, list, data]);
  const head = Buffer.alloc(8);
  head.write('RIFF', 0, 'ascii'); head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

const whole = wav(680, 220500);                 // data chunk at byte 728, as in the Greyscale fonts
const dataAt = whole.indexOf('data');
ok('fixture: the data chunk sits past byte 256', dataAt > 256, dataAt);
const cut = whole.subarray(0, 110618);           // the QA12 clsh99 cut

ok('a whole file is not marked', !checkWavBuffer(whole.subarray(0, WAV_HEAD), whole.length).corrupt);
ok('the cut file is marked cut off (head read)', /cut off/.test(checkWavBuffer(cut.subarray(0, WAV_HEAD), cut.length).reason || ''));
ok('the cut file is marked cut off (whole buffer, as bulk import passes it)', /cut off/.test(checkWavBuffer(cut, cut.length).reason || ''));
ok('a 256-byte head is not enough to judge, and does not false-positive', !checkWavBuffer(cut.subarray(0, 256), cut.length).corrupt);

const metaCut = wav(9000, 1000).subarray(0, 5000); // cut inside the metadata, before data
ok('a file cut inside its metadata, before its data, is marked cut off', /cut off/.test(checkWavBuffer(metaCut.subarray(0, WAV_HEAD), metaCut.length).reason || ''));
const noData = (() => { const b = wav(100, 0); return b.subarray(0, b.indexOf('data')); })();
ok('a complete file with no data chunk is not marked', !checkWavBuffer(noData, noData.length).corrupt);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b710-'));
const fWhole = path.join(dir, 'clsh1.wav'), fCut = path.join(dir, 'clsh99.wav');
fs.writeFileSync(fWhole, whole); fs.writeFileSync(fCut, cut);
ok('checkWavHealth (from disk): whole file fine', !checkWavHealth(fWhole, whole.length).corrupt);
ok('checkWavHealth (from disk): cut file marked', checkWavHealth(fCut, cut.length).corrupt);
(async () => {
  ok('checkWavHealthAsync: whole file fine', !(await checkWavHealthAsync(fWhole, whole.length)).corrupt);
  ok('checkWavHealthAsync: cut file marked', (await checkWavHealthAsync(fCut, cut.length)).corrupt);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
})();
