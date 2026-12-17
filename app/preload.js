const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('nativeStore', {
  load: () => ipcRenderer.sendSync('store:load'),
  save: (d) => ipcRenderer.send('store:save', d),
  path: () => ipcRenderer.sendSync('store:path')
});
