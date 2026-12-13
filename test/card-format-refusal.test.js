// The board reads FAT12, FAT16 and FAT32 cards only (dosfs_core.c, cores 3.6 and 4.6), so SD Export
// refuses any other format and says only the advice that applies to the card in front of it. [B-762]
'use strict';
const { unreadableByBoard, formatAdvice } = require('../cardPresence.js');

let failures = 0;
const ok = (name, cond, extra) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  <- ${extra}`}`); if (!cond) failures++; };
const G = 1024 ** 3;

ok('FAT32 is readable', !unreadableByBoard('FAT32'));
ok('FAT16 is readable', !unreadableByBoard('FAT16'));
ok('plain FAT is readable', !unreadableByBoard('FAT'));
ok('exFAT is not', unreadableByBoard('exFAT'));
ok('NTFS is not', unreadableByBoard('NTFS'));
ok('a Mac format is not', unreadableByBoard('APFS') && unreadableByBoard('HFS+'));
ok('an unknown format is not judged', !unreadableByBoard(null) && !unreadableByBoard(''));

const small = formatAdvice('exFAT', 'win32', 29.1 * G);
ok('it names the format', small.startsWith("The board can't read an exFAT card. Reformat it as FAT32 first."), small);
ok('a card up to 32 GB on Windows gets no tool advice', !/formatting tool/.test(small), small);
ok('a larger card on Windows does', /FAT32 only up to 32 GB, so this card needs a FAT32 formatting tool/.test(formatAdvice('exFAT', 'win32', 59.5 * G)));
ok('an unknown size gets no tool advice', !/formatting tool/.test(formatAdvice('exFAT', 'win32', null)));
ok('a Mac names Disk Utility, nothing about Windows', /Disk Utility/.test(formatAdvice('NTFS', 'darwin', 59.5 * G)) && !/Windows/.test(formatAdvice('NTFS', 'darwin', 59.5 * G)));
ok('Linux gets the plain sentence', formatAdvice('exFAT', 'linux', 59.5 * G) === "The board can't read an exFAT card. Reformat it as FAT32 first.");

process.exit(failures ? 1 : 0);
