// A build for one Proffieboard chip is never flashed onto the other unless the user chose to [B-029].
//
// The board in bootloader mode is identified by the flash size its ROM bootloader reports: 256 KB on
// the L433 (V1, V2), 512 KB on the L452 (V3). The listings below are dfu-util's own output from a
// V2.2 (2051387F4E30) and a V3 (206F32914630), both in bootloader mode at once. The guard's
// functions are lifted from toolchain.js (it cannot be required here: it pulls in electron) and run
// against the real parser in boardForensics.js.
//
// Run: node test/board-mismatch-guard.test.js
'use strict';

const fs = require('fs');
const path = require('path');
const realBf = require('../boardForensics');

let failed = 0;
const ok = (name, cond, why) => {
  if (!cond) failed++;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}` + (cond || !why ? '' : `\n       ${why}`));
};

const LISTING = [
  'Found DFU: [0483:df11] ver=2200, devnum=65, cfg=1, intf=0, path="1-1.4.4", alt=3, name="@Device Feature/0xFFFF0000/01*004 e", serial="2051387F4E30"',
  'Found DFU: [0483:df11] ver=2200, devnum=65, cfg=1, intf=0, path="1-1.4.4", alt=1, name="@Option Bytes  /0x1FFF7800/01*040 e", serial="2051387F4E30"',
  'Found DFU: [0483:df11] ver=2200, devnum=65, cfg=1, intf=0, path="1-1.4.4", alt=0, name="@Internal Flash  /0x08000000/0128*0002Kg", serial="2051387F4E30"',
  'Found DFU: [0483:df11] ver=2200, devnum=26, cfg=1, intf=0, path="1-1.4.3", alt=3, name="@Device Feature/0xFFFF0000/01*004 e", serial="206F32914630"',
  'Found DFU: [0483:df11] ver=2200, devnum=26, cfg=1, intf=0, path="1-1.4.3", alt=1, name="@Option Bytes  /0x1FFF7800/01*040 e", serial="206F32914630"',
  'Found DFU: [0483:df11] ver=2200, devnum=26, cfg=1, intf=0, path="1-1.4.3", alt=0, name="@Internal Flash  /0x08000000/0256*0002Kg", serial="206F32914630"',
].join('\n');
const V2 = '2051387F4E30', V3 = '206F32914630';
const FQBN_V3 = 'proffieboard:stm32l4:ProffieboardV3-L452RE';
const FQBN_V2 = 'proffieboard:stm32l4:ProffieboardV2-L433CC';
const FQBN_V1 = 'proffieboard:stm32l4:Proffieboard-L433CC';

// ── lift the real functions out of toolchain.js ─────────────────────────────
const T = fs.readFileSync(path.join(__dirname, '..', 'toolchain.js'), 'utf8').replace(/\r\n/g, '\n');
const lift = (start) => {
  const i = T.indexOf(start);
  if (i < 0) throw new Error('not found in toolchain.js: ' + start);
  const end = T.indexOf('\n}\n', i);
  return T.slice(i, end + 2);
};
const src = [
  lift('function chipForFqbn('),
  T.slice(T.indexOf('const _CHIP_BOARD'), T.indexOf('\n', T.indexOf('const _CHIP_BOARD')) + 1),
  lift('function _boardNameForFqbn('),
  lift('async function bootloaderChip('),
  lift('async function _boardMismatchStop('),
].join('\n');

// The guard reads the listing and, on a normal flash, lets the board back out of the bootloader.
const make = (listing, leaves) => {
  const bf = { ...realBf, dfuList: async () => listing, leaveBootloader: async (sn) => { leaves.push(sn); return { ok: true }; } };
  const req = (m) => { if (m === './boardForensics') return bf; throw new Error('unexpected require ' + m); };
  // eslint-disable-next-line no-new-func
  return new Function('require', src + '\nreturn { chipForFqbn, bootloaderChip, _boardMismatchStop };')(req);
};

(async () => {
  const leaves = [];
  const g = make(LISTING, leaves);
  const log = [];
  const onLog = (l) => log.push(l);

  console.log('chip for a build');
  ok('a V3 build is the L452', g.chipForFqbn(FQBN_V3) === 'L452');
  ok('a V2 build is the L433', g.chipForFqbn(FQBN_V2) === 'L433');
  ok('a V1 build is the L433', g.chipForFqbn(FQBN_V1) === 'L433');
  ok('an unknown board is unknown', g.chipForFqbn('something:else') === null);

  console.log('chip of the board in bootloader mode, from the listings');
  ok('the V2.2 reads as the L433 (256 KB)', (await g.bootloaderChip(V2)) === 'L433');
  ok('the V3 reads as the L452 (512 KB)', (await g.bootloaderChip(V3)) === 'L452');
  ok('a serial not in the listing reads as unknown', (await g.bootloaderChip('ABCDEF123456')) === null);

  console.log('the guard');
  let r = await g._boardMismatchStop({ fqbn: FQBN_V2, leaveOnMismatch: true }, V3, onLog);
  ok('a V2 build onto the V3 stops', r && r.ok === false && r.boardMismatch
    && r.boardMismatch.built === 'Proffieboard V2' && r.boardMismatch.found === 'Proffieboard V3' && r.boardMismatch.serial === V3, JSON.stringify(r));
  ok('and lets the board back out of the bootloader', leaves.includes(V3));
  ok('and says nothing was flashed', /^Nothing was flashed\./.test(r.error), r && r.error);

  leaves.length = 0;
  r = await g._boardMismatchStop({ fqbn: FQBN_V3, leaveOnMismatch: false }, V2, onLog);
  ok('a V3 build onto the V2.2 stops', r && r.boardMismatch && r.boardMismatch.built === 'Proffieboard V3'
    && r.boardMismatch.found === 'Proffieboard V2 (or V1)', JSON.stringify(r));
  ok('from Bootloader Mode it stays in the bootloader', leaves.length === 0);

  ok('a V3 build onto the V3 goes on', (await g._boardMismatchStop({ fqbn: FQBN_V3 }, V3, onLog)) === null);
  ok('a V2 build onto the V2.2 goes on', (await g._boardMismatchStop({ fqbn: FQBN_V2 }, V2, onLog)) === null);
  ok('a V1 build onto the V2.2 goes on (same chip)', (await g._boardMismatchStop({ fqbn: FQBN_V1 }, V2, onLog)) === null);
  ok('no serial goes on', (await g._boardMismatchStop({ fqbn: FQBN_V2 }, null, onLog)) === null);
  ok('a board not in the listing goes on', (await g._boardMismatchStop({ fqbn: FQBN_V2 }, 'ABCDEF123456', onLog)) === null);
  ok('no build board goes on', (await g._boardMismatchStop({ fqbn: null }, V3, onLog)) === null);

  const blind = make('dfu-util: No DFU capable USB device available', []);
  ok('an unreadable listing goes on', (await blind._boardMismatchStop({ fqbn: FQBN_V2 }, V3, onLog)) === null);
  const throwing = new Function('require', src + '\nreturn { _boardMismatchStop };')(
    (m) => ({ ...realBf, dfuList: async () => { throw new Error('dfu-util missing'); } }));
  ok('a listing that throws goes on', (await throwing._boardMismatchStop({ fqbn: FQBN_V2 }, V3, onLog)) === null);

  console.log('wiring');
  ok('runDfuFlash checks before it writes',
    /async function runDfuFlash\(dfuPath, toolsDir, onLog, expectedSN, guard = null\) \{\n  const stop = await _boardMismatchStop\(guard, expectedSN, onLog\);\n  if \(stop\) return stop;/.test(T));
  ok('every runDfuFlash call passes the guard', (T.match(/runDfuFlash\([^)]*\)/g) || [])
    .filter(c => !/^runDfuFlash\(dfuPath, toolsDir, onLog, expectedSN, guard = null\)$/.test(c))
    .every(c => /, guard\)$/.test(c)), (T.match(/runDfuFlash\([^)]*\)/g) || []).join(' | '));

  console.log(failed ? `\n${failed} FAILED` : '\nall passed');
  process.exit(failed ? 1 : 0);
})();
