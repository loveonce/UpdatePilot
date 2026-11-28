const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('toastBridge', {
  viewMore: (tab) => ipcRenderer.send('update-pilot:toast-view-more', tab),
  close: () => ipcRenderer.send('update-pilot:toast-close'),
})
