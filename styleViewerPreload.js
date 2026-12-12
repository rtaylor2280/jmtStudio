// The Proffie Style Viewer window's bridge to the app: asking for the next (1) or previous (-1)
// preset, when it was opened from a preset, and taking the next preset's style and font in place
// (onSwap), with no reload. Nothing else crosses. [B-787]
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('jmtStudio', {
  step: (dir) => ipcRenderer.send('styleViewer:step', dir === -1 ? -1 : 1),
  // The help sheet's extra section, for the viewer opened from JMT Studio.
  help: {
    title: 'In JMT Studio',
    lines: [
      'Sounds play from the sound font on this computer that the preset or font names.',
      'Opened from a preset, with the blade off: [N] or [>] for the next preset and [P] or [<] for the one before. The font plays its font sound, and the preset list in Studio follows.',
      '[T] plays the preset\'s track when it is in the font\'s folder, else the font\'s first track.',
      '[Esc] or a click back on Studio closes the viewer. While [Shift]+[S] holds the mouse for a swing, [Esc] gives the mouse back first.',
    ],
  },
  // The sheet opening and closing, so Escape closes the sheet before the window.
  helpOpen: (open) => ipcRenderer.send('styleViewer:helpOpen', !!open),
  onCloseHelp: (cb) => { ipcRenderer.on('styleViewer:closeHelp', () => cb()); },
  // The page holding the mouse for a swing, so Escape gives the mouse back before closing. [B-797]
  mouseHeld: (held) => ipcRenderer.send('styleViewer:mouseHeld', !!held),
  onReleaseMouse: (cb) => { ipcRenderer.on('styleViewer:releaseMouse', () => cb()); },
  // The window's X: the page retracts a lit blade, then says to close. [B-791]
  onRetract: (cb) => {
    ipcRenderer.on('styleViewer:retract', () => cb());
    ipcRenderer.send('styleViewer:canRetract');
  },
  closeNow: () => ipcRenderer.send('styleViewer:closeNow'),
  // The page says it can take a swap; the app then sends steps here rather than reloading it.
  onSwap: (cb) => {
    ipcRenderer.on('styleViewer:swap', (_e, d) => cb(d));
    ipcRenderer.send('styleViewer:canSwap');
  },
});
