// Every call from the renderer to the main process goes through preload's invoke(), which reports
// its start and end, so a click that leaves Studio waiting gets the wait (B-779). A call made with
// ipcRenderer.invoke directly would skip that.
const fs = require('fs');
const path = require('path');
const pre = fs.readFileSync(path.join(__dirname, '..', 'preload.js'), 'utf8');
let fails = 0;
const ok = (name, cond) => { console.log((cond ? 'PASS  ' : 'FAIL  ') + name); if (!cond) fails++; };
const direct = pre.match(/ipcRenderer\.invoke\(/g) || [];
ok('ipcRenderer.invoke appears once, inside the gateway', direct.length === 1
  && /function invoke\(channel, \.\.\.args\)[\s\S]{0,200}ipcRenderer\.invoke\(channel, \.\.\.args\)/.test(pre));
ok('the gateway reports start and end', /phase: 'start'/.test(pre) && /phase: 'end'/.test(pre));
ok('the renderer can watch it', /onIpcActivity:/.test(pre));
const calls = (pre.match(/\binvoke\('[^']+'/g) || []).length;
ok('the bridge still carries its calls (' + calls + ')', calls > 300);
if (fails) { console.log(fails + ' FAILURE(S)'); process.exit(1); }
