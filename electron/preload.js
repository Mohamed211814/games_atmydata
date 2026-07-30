const { contextBridge, shell } = require('electron');

// Expose safe, selected APIs to the Next.js renderer process
contextBridge.exposeInMainWorld('electron', {
  platform: process.platform,
  openExternal: (url) => shell.openExternal(url),
});
