// The flash overflow count is measured against the board's limit, and the size check that takes
// over below the linker's region says the same thing. [B-739]
const assert = require('assert');
const ce = require('../compileErrors.js');

const V3 = { boardName: 'Proffieboard V3', maxFlash: 507904, linkerFlash: 524288 };
const V2 = { boardName: 'Proffieboard V2', maxFlash: 262144, linkerFlash: 262144 };
const ld = n => `ld.exe: region \`FLASH' overflowed by ${n} bytes`;
const sketch = used => `Sketch uses ${used} bytes (103%) of program storage space. Maximum is 507904 bytes.\n`
  + 'text section exceeds available space in board\nError during build: text section exceeds available space in board';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok   ' + m); };

ok(ce.extractCompileError(ld(1500), V3).startsWith('Config overflow: 17,884 bytes over.'),
  'a V3 overflow adds the 16 KB the linker region holds beyond the board');
ok(ce.extractCompileError(ld(1500), V3).includes('Your config needs 525,788 bytes. Proffieboard V3 holds 507,904.'),
  'and the size it needs is the linker region plus the overflow');
ok(ce.extractCompileError(ld(1500), V2).startsWith('Config overflow: 1,500 bytes over.'),
  'a V2, whose limits agree, is unchanged');
ok(ce.extractCompileError(ld(1500), { boardName: 'X', maxFlash: 507904 }).startsWith('Config overflow: 1,500 bytes over.'),
  'with no linker size read, the count is the linker\'s own');
ok(ce.extractCompileError(sketch(523256), V3).startsWith('Config overflow: 15,352 bytes over.'),
  'linked but over the board: the same message, counted from the sizes printed');
ok(ce.extractCompileError(sketch(523256), V3).includes('Proffieboard V3 holds 507,904.'),
  'naming the board');
ok(ce.extractCompileError(ld(0), V3).startsWith('Config overflow: 16,384 bytes over.')
  && ce.extractCompileError(sketch(524288), V3).startsWith('Config overflow: 16,384 bytes over.'),
  'at the linker region the two messages give the same count');

console.log(`\n${n} passed`);
