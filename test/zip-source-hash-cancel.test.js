// Cancel reaches the read that fingerprints a zip source. [BUG-016, 1.8.1]
//
// A zip picked for import is read end to end before anything else happens. That read did not
// check for Cancel, so on a 15.8 GB backup zip from a USB drive, Cancel waited about two minutes
// for the read to finish. This runs the real import on a real zip with Cancel already pressed:
// it must stop during the read, and the copy that follows must never start.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const sfs = require(process.env.SFS_UNDER_TEST || '../soundFontSources');

let failed = 0;
const ok = (name, cond, why) => {
  if (!cond) failed++;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}` + (cond || !why ? '' : `\n       ${why}`));
};

// Random bytes, so the zip does not compress below the many read chunks the cancel must land in.
function blob(n) { return require('crypto').randomBytes(n); }
function wav(dataBytes, seed) {
  const d = blob(dataBytes);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(d.length, 40);
  return Buffer.concat([h, d]);
}

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-zhash-'));
const srcDir = path.join(root, 'Font');
const userData = path.join(root, 'ud');
fs.mkdirSync(srcDir, { recursive: true });
fs.mkdirSync(userData, { recursive: true });
fs.writeFileSync(path.join(srcDir, 'hum.wav'), wav(4 * 1024 * 1024, 7));
fs.writeFileSync(path.join(srcDir, 'clash1.wav'), wav(4 * 1024 * 1024, 9));

(async () => {
  console.log('zip-source-hash-cancel');
  const zip = path.join(root, 'Font.zip');
  await sfs.zipFolderToFile(srcDir, zip, null, {});
  ok('the fixture zip was written', fs.existsSync(zip) && fs.statSync(zip).size > 1024 * 1024,
     `size ${fs.existsSync(zip) ? fs.statSync(zip).size : 'missing'}`);

  const stages = [];
  let threw = null, res = null;
  try {
    res = await sfs.importSource({
      userData, sourcePath: zip, originalName: 'Font.zip', metadata: {}, prepareOnly: true,
      onProgress: (p) => { if (p && p.stage && stages[stages.length - 1] !== p.stage) stages.push(p.stage); },
      shouldStop: () => true,
    });
  } catch (e) { threw = e; }

  ok('the import ends as a cancel', !!(threw && threw.canceled === true),
     `got ${threw ? 'a throw without .canceled: ' + threw.message : 'a result: ' + JSON.stringify(res)}`);
  ok('it stopped during the read, before the copy', !stages.includes('copying'),
     `stages seen: ${stages.join(' > ')}`);

  try { fs.rmSync(root, { recursive: true, force: true }); } catch {}
  console.log(failed ? `\nzip-source-hash-cancel: ${failed} FAILED` : '\nzip-source-hash-cancel: all passing');
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  try { fs.rmSync(root, { recursive: true, force: true }); } catch {}
  console.error('zip-source-hash-cancel: threw', e);
  process.exit(1);
});
