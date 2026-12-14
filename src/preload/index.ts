import { contextBridge, ipcRenderer } from 'electron';
import type { OrbitApi } from './api';

const api: OrbitApi = {
  detect: () => ipcRenderer.invoke('detect'),
  calibrations: () => ipcRenderer.invoke('calibration:get'),
  saveCalibration: (id, patch) => ipcRenderer.invoke('calibration:save', id, patch),
  getMap: () => ipcRenderer.invoke('map:get'),
  saveMap: (m) => ipcRenderer.invoke('map:save', m),
  testAction: (id) => ipcRenderer.invoke('action:test', id),
  padButtons: () => ipcRenderer.invoke('sevenpanel:buttons'),
  onInput: (cb) => {
    const fn = (_e: unknown, ev: Parameters<typeof cb>[0]) => cb(ev);
    ipcRenderer.on('input', fn);
    return () => { ipcRenderer.removeListener('input', fn); };
  },
};
contextBridge.exposeInMainWorld('orbit', api);
