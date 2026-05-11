import { contextBridge, ipcRenderer } from 'electron';

export interface DirEntry {
  name: string;
  path: string;
  size: number;
  mtime: number;
  ctime: number;
  isDirectory: boolean;
  isImage: boolean;
  isVideo: boolean;
  ext: string;
}

export interface FileStats {
  size: number;
  mtime: number;
  ctime: number;
}

export interface ElectronAPI {
  // Dialogs
  openFolderDialog(options?: { title?: string }): Promise<string | null>;
  openFolderForIngest(): Promise<string | null>;
  openFolderForDest(title?: string): Promise<string | null>;

  // File system
  readDir(dirPath: string): Promise<DirEntry[]>;
  readSubDirs(dirPath: string): Promise<DirEntry[]>;
  getStats(filePath: string): Promise<FileStats>;
  exists(filePath: string): Promise<boolean>;
  readFileBase64(filePath: string): Promise<string>;
  readFileChunk(filePath: string, bytes: number): Promise<string>;
  readTextFile(filePath: string): Promise<string | null>;
  createDir(dirPath: string): Promise<void>;
  copyFile(src: string, dest: string): Promise<void>;
  deleteFile(filePath: string): Promise<void>;
  moveToTrash(filePath: string): Promise<boolean>;
  rename(oldPath: string, newPath: string): Promise<void>;
  writeFile(filePath: string, data: string): Promise<void>;
  ejectVolume(folderPath: string): Promise<boolean>;

  // Copy progress listener
  onCopyProgress(cb: (data: { src: string; dest: string; pct: number }) => void): () => void;

  // Menu events from main process
  onMenu(channel: string, cb: (...args: any[]) => void): () => void;

  // App
  getVersion(): Promise<string>;
  getPlatform(): Promise<string>;
  getUserDataPath(): Promise<string>;
  notify(title: string, body: string): void;
  openExternal(url: string): void;
  showItemInFolder(filePath: string): void;
  toggleDarkMode(dark: boolean): Promise<void>;

  // localfile:// protocol helper — converts absolute path to localfile URL
  toLocalFileUrl(filePath: string): string;
}

const api: ElectronAPI = {
  // Dialogs
  openFolderDialog: (options) => ipcRenderer.invoke('dialog:openFolder', options),
  openFolderForIngest: () => ipcRenderer.invoke('dialog:openFolderForIngest'),
  openFolderForDest: (title) => ipcRenderer.invoke('dialog:openFolderForDest', title),

  // FS
  readDir: (p) => ipcRenderer.invoke('fs:readDir', p),
  readSubDirs: (p) => ipcRenderer.invoke('fs:readSubDirs', p),
  getStats: (p) => ipcRenderer.invoke('fs:getStats', p),
  exists: (p) => ipcRenderer.invoke('fs:exists', p),
  readFileBase64: (p) => ipcRenderer.invoke('fs:readFileBase64', p),
  readFileChunk: (p, b) => ipcRenderer.invoke('fs:readFileChunk', p, b),
  readTextFile: (p) => ipcRenderer.invoke('fs:readTextFile', p),
  createDir: (p) => ipcRenderer.invoke('fs:createDir', p),
  copyFile: (s, d) => ipcRenderer.invoke('fs:copyFile', s, d),
  deleteFile: (p) => ipcRenderer.invoke('fs:deleteFile', p),
  moveToTrash: (p) => ipcRenderer.invoke('fs:moveToTrash', p),
  rename: (o, n) => ipcRenderer.invoke('fs:rename', o, n),
  writeFile: (p, d) => ipcRenderer.invoke('fs:writeFile', p, d),
  ejectVolume: (p) => ipcRenderer.invoke('fs:ejectVolume', p),

  onCopyProgress: (cb) => {
    const handler = (_e: any, data: any) => cb(data);
    ipcRenderer.on('fs:copyProgress', handler);
    return () => ipcRenderer.removeListener('fs:copyProgress', handler);
  },

  onMenu: (channel, cb) => {
    const handler = (_e: any, ...args: any[]) => cb(...args);
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
  },

  // App
  getVersion: () => ipcRenderer.invoke('app:getVersion'),
  getPlatform: () => ipcRenderer.invoke('app:getPlatform'),
  getUserDataPath: () => ipcRenderer.invoke('app:getUserDataPath'),
  notify: (t, b) => ipcRenderer.send('app:notification', t, b),
  openExternal: (url) => ipcRenderer.send('app:openExternal', url),
  showItemInFolder: (p) => ipcRenderer.send('app:showItemInFolder', p),
  toggleDarkMode: (dark) => ipcRenderer.invoke('app:toggleDarkMode', dark),

  toLocalFileUrl: (filePath) => {
    const normalized = filePath.replace(/\\/g, '/');
    return `localfile://${encodeURIComponent(normalized)}`;
  },
};

contextBridge.exposeInMainWorld('electron', api);

// Declare global type for renderer
declare global {
  interface Window {
    electron: ElectronAPI;
  }
}
