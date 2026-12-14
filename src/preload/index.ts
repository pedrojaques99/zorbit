import { contextBridge, ipcRenderer } from 'electron';
import type { OrbitApi } from './api';

const api: OrbitApi = {
  detect: () => ipcRenderer.invoke('detect'),
  calibrations: () => ipcRenderer.invoke('calibration:get'),
  listen: (on) => ipcRenderer.invoke('calibration:listen', on),
  saveCalibration: (id, parts) => ipcRenderer.invoke('calibration:save', id, parts),
  onInput: (cb) => {
    const fn = (_e: unknown, ev: Parameters<typeof cb>[0]) => cb(ev);
    ipcRenderer.on('input', fn);
    return () => { ipcRenderer.removeListener('input', fn); };
  },
};
contextBridge.exposeInMainWorld('orbit', api);
