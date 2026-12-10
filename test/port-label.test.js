// A port is shown by a short name: on a Mac a Proffieboard is "Proffieboard" and the first 8 of its
// serial, other Mac ports and Linux ports show the device name without /dev/, Windows shows the COM
// name. Every port list and every sentence naming a port uses the one name; the path still opens it.
// [B-655]
'use strict';
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(label, ok, detail) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : '  <- ' + (detail || '')}`);
  if (!ok) failures++;
}

const src = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'buildPanel.js'), 'utf8');
function fn(name) {
  const i = src.indexOf(`function ${name}(`);
  if (i < 0) throw new Error(`${name} not found`);
  let d = 0;
  for (let k = src.indexOf('{', i); k < src.length; k++) {
    if (src[k] === '{') d++; else if (src[k] === '}' && !--d) return src.slice(i, k + 1);
  }
}
const body = [fn('portLabel'), fn('boardOnPort'), fn('portOption')].join('\n');
check('the helpers were found', body.length > 300, body.length);

function load(platform, cachedPorts) {
  const window = { electronAPI: { platform } };
  const document = { createElement: () => ({}) };
  return new Function('window', 'document', 'cachedPorts',
    `${body}\nreturn { portLabel, boardOnPort, portOption };`)(window, document, cachedPorts);
}

const macBoard = { path: '/dev/cu.usbmodem2078386C50311', serialNumber: '2078386C5031', isProffieboard: true };
const macOther = { path: '/dev/cu.Bluetooth-Incoming-Port', serialNumber: '', isProffieboard: false };

console.log('1. on a Mac');
const mac = load('darwin', [macBoard, macOther]);
check('a Proffieboard: "Proffieboard" and the first 8 of its serial',
  mac.portLabel(macBoard) === 'Proffieboard 2078386C', mac.portLabel(macBoard));
check('the same from its path alone', mac.portLabel(macBoard.path) === 'Proffieboard 2078386C', mac.portLabel(macBoard.path));
check('another port: its device name', mac.portLabel(macOther) === 'cu.Bluetooth-Incoming-Port', mac.portLabel(macOther));
check('the status line does not say "on Proffieboard"', mac.boardOnPort(macBoard) === 'Proffieboard 2078386C', mac.boardOnPort(macBoard));
const opt = mac.portOption(macBoard);
check('an option holds the path, shows the name, and has the path as its tip',
  opt.value === macBoard.path && opt.textContent === 'Proffieboard 2078386C' && opt.title === macBoard.path);

console.log('2. on Linux and Windows');
const lin = load('linux', [{ path: '/dev/ttyACM0', serialNumber: '2078386C5031', isProffieboard: true }]);
check('Linux: the device name', lin.portLabel('/dev/ttyACM0') === 'ttyACM0', lin.portLabel('/dev/ttyACM0'));
check('Linux: Proffieboard on ttyACM0', lin.boardOnPort('/dev/ttyACM0') === 'Proffieboard on ttyACM0');
const win = load('win32', [{ path: 'COM6', serialNumber: '206F32914630', isProffieboard: true }]);
check('Windows: unchanged', win.portLabel('COM6') === 'COM6' && win.boardOnPort('COM6') === 'Proffieboard on COM6');

console.log('3. nothing shows a raw path');
const raw = src.split('\n').filter((l) =>
  /textContent\s*=\s*(p|port)\.path|\$\{(selectedPort|adopted\.path|port\.path|newPort\.path)\}|Proffieboard on \$\{(?!label\})/.test(l));
check('no list or sentence shows the path itself', raw.length === 0, raw.map((l) => l.trim()).join(' | '));

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
