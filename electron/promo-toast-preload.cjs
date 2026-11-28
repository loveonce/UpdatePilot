const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('promoBridge', {
  claimOffer: () => ipcRenderer.send('update-pilot:promo-claim'),
  close: () => ipcRenderer.send('update-pilot:promo-close'),
  maybeLater: () => ipcRenderer.send('update-pilot:promo-suppress', 7),
  suppress: (days) => ipcRenderer.send('update-pilot:promo-suppress', days),
})
