const { contextBridge, ipcRenderer } = require('electron');

/**
 * Expose a safe, restricted API to the renderer process.
 * Never expose the full ipcRenderer — only specific channels.
 */
contextBridge.exposeInMainWorld('electronAPI', {
  // Send events to main process
  studentJoin: (data) => ipcRenderer.send('student:join', data),
  getStudentId: () => ipcRenderer.invoke('get:studentId'),

  // Listen for events from main process
  onFocusChange: (callback) => {
    ipcRenderer.on('window:blur',  () => callback('blur'));
    ipcRenderer.on('window:focus', () => callback('focus'));
  },

  // Remove listeners
  removeAllListeners: () => {
    ipcRenderer.removeAllListeners('window:blur');
    ipcRenderer.removeAllListeners('window:focus');
  },
});
