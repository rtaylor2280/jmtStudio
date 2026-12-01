// The app browser nav bar's bridge to main: back, forward, reload, going to an address, and the
// page's address and history state back.
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('navBar', {
  back: () => ipcRenderer.send('navbar:back'),
  forward: () => ipcRenderer.send('navbar:forward'),
  reload: () => ipcRenderer.send('navbar:reload'),
  go: (text) => ipcRenderer.send('navbar:go', { text }),
  expand: (open) => ipcRenderer.send('navbar:expand', { open: !!open }),
  onState: (fn) => ipcRenderer.on('navbar:state', (_e, s) => fn(s)),
});
