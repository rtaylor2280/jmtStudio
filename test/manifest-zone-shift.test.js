// A card read under another time zone moves every FAT stamp by a whole zone offset; the manifest
// still recognizes those files instead of re-reading the card. [B-717]
const { entryValid } = require('../sfSyncManifest');

let passes = 0, failures = 0;
const ok = (name, cond) => { if (cond) { passes++; console.log('PASS ', name); } else { failures++; console.log('FAIL ', name); } };

const H = 3600 * 1000, M = 60 * 1000;
const t = Date.parse('2026-11-20T23:24:50Z');
const rec = [1234567, t, 'abc123'];

ok('same time: valid', entryValid(rec, 1234567, t));
ok('within the 2 s FAT tolerance: valid', entryValid(rec, 1234567, t + 2000));
ok('the measured case, exactly -7 h (25,200,000 ms): valid', entryValid(rec, 1234567, t - 25200000));
ok('+1 h, a daylight saving change: valid', entryValid(rec, 1234567, t + H));
ok('-5 h 45 min (a quarter-hour zone): valid', entryValid(rec, 1234567, t - (5 * H + 45 * M)));
ok('a zone shift plus 2 s of FAT rounding: valid', entryValid(rec, 1234567, t - 7 * H + 2000));
ok('14 h, the largest zone offset: valid', entryValid(rec, 1234567, t + 14 * H));
ok('off by 7 min, not a zone step: re-read', !entryValid(rec, 1234567, t + 7 * M));
ok('off by 1 h 3 s, past the tolerance: re-read', !entryValid(rec, 1234567, t + H + 3000));
ok('off by 15 h, past any zone: re-read', !entryValid(rec, 1234567, t + 15 * H));
ok('a whole-hour shift with a different size: re-read', !entryValid(rec, 1234568, t - 7 * H));
ok('a record with no hash still never validates', !entryValid([1234567, t, ''], 1234567, t - 7 * H));

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
