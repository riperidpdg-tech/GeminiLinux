const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('geminiDeskDesktop', {
  isElectron: true,
  platform: process.platform,
});
