// Is there a card SD Export can write to? [B-664]
//
// SD EXPORT IS FOR A CARD, and its button is disabled until one is present. That makes this
// question one the app asks often - at startup, on every drive change, on focus - so it has
// to be cheap and it must never hang.
//
// WHY THIS IS NOT sdCardDetect.scan(). The full scan reads Win32_LogicalDisk through CIM and
// then assesses every card, and it was measured 2026-11-11 at 7.5-10 s with a board whose card
// had dropped mid-write, twice returning [] (its 10 s timeout) while a card sat in the reader.
// Fine for the SD card read, which is a deliberate act; useless for a button's enabled state.
// DriveInfo answers "which removable drives have media" from the volume itself: measured
// 1-38 ms in-process with that same stuck drive attached. The cost here is the PowerShell
// start (~1 s), paid only when something changed.
//
// UNKNOWN IS NOT "NO CARDS" ([B-028]). A check that fails or times out returns null, and the
// caller keeps the last answer rather than disabling the button on a guess.
'use strict';
const os = require('os');

// [B-681] The PowerShell DriveInfo query lives in winDisks.listReadyRemovable, with every other
// Windows card shell-out.
function _windowsCards() {
  return require('./winDisks').listReadyRemovable();
}

async function _otherCards() {
  try {
    const vols = await require('./sdCardDetect').enumerateRemovableVolumes();
    // Same rule as scan(): an empty reader slot is not a card.
    return (vols || []).filter(v => v && v.hasMedia !== false && v.mountPath)
      .map(v => ({ mountPath: v.mountPath, label: v.label || '', fileSystem: v.fileSystem || null, sizeBytes: v.sizeBytes || null }));
  } catch { return null; }
}

// A Proffieboard on a serial port. Used only to say WHY the button is disabled: a board whose
// card is not shared is not a drive, so "No SD card found" would read as wrong to someone
// looking at their plugged-in board.
async function _boardConnected() {
  try {
    const { SerialPort } = require('serialport');
    const ports = await SerialPort.list();
    return ports.some(p => String(p.vendorId || '').toLowerCase() === '1209');
  } catch { return null; }
}

// { cards: [{mountPath, label, fileSystem, sizeBytes}] | null, boardConnected: bool | null }
// THE BOARD READS FAT ONLY. Its card code (dosfs_core.c, cores 3.6 and 4.6) accepts a first partition
// of type FAT12, FAT16 or FAT32 and nothing else, so exFAT, NTFS, APFS, HFS+ and ext4 cards show the
// saber nothing. A file system Studio could not read is not judged. [B-762]
function unreadableByBoard(fileSystem) {
  const fsName = String(fileSystem || '').trim();
  return !!fsName && !/^FAT(12|16|32)?$/i.test(fsName);
}
// One sentence per fact, each only where it applies.
function formatAdvice(fileSystem, platform, sizeBytes) {
  const parts = [`The board can't read an ${String(fileSystem).trim()} card. Reformat it as FAT32 first.`];
  if (platform === 'win32' && sizeBytes > 32 * 1024 ** 3) {
    parts.push("Windows' own format offers FAT32 only up to 32 GB, so this card needs a FAT32 formatting tool.");
  }
  if (platform === 'darwin') parts.push("Disk Utility's MS-DOS (FAT) formats it as FAT32.");
  return parts.join(' ');
}
async function check() {
  const [cards, boardConnected] = await Promise.all([
    os.platform() === 'win32' ? _windowsCards() : _otherCards(),
    _boardConnected(),
  ]);
  for (const c of cards || []) {
    if (unreadableByBoard(c.fileSystem)) c.formatAdvice = formatAdvice(c.fileSystem, os.platform(), c.sizeBytes);
  }
  return { cards, boardConnected };
}

module.exports = { check, unreadableByBoard, formatAdvice };
