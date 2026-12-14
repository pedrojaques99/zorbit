import { contextBridge, ipcRenderer } from 'electron';
import type { OrbitOverlayApi } from './api';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const on = (ch: string) => (cb: (v: any) => void) => {
  const fn = (_e: unknown, v: unknown) => cb(v);
  ipcRenderer.on(ch, fn);
  return () => { ipcRenderer.removeListener(ch, fn); };
};
const api: OrbitOverlayApi = {
  onOpen: on('orbit:open'), onAim: on('orbit:aim'), onResult: on('orbit:result'),
  run: (id) => ipcRenderer.invoke('orbit:run', id),
  close: () => ipcRenderer.send('orbit:close'),
};
contextBridge.exposeInMainWorld('orbitOverlay', api);
