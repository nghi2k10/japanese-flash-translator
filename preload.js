const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  onShowPopup: (callback) => {
    ipcRenderer.on('show-popup', (_event, data) => callback(data));
  },
  onUpdateTranslation: (callback) => {
    ipcRenderer.on('update-translation', (_event, data) => callback(data));
  },
  hidePopup: () => ipcRenderer.send('hide-popup'),
  resizePopup: (height) => ipcRenderer.send('resize-popup', height),
});