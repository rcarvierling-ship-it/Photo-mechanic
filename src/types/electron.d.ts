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
  openFolderDialog(options?: { title?: string }): Promise<string | null>;
  openFolderForIngest(): Promise<string | null>;
  openFolderForDest(title?: string): Promise<string | null>;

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

  onCopyProgress(cb: (data: { src: string; dest: string; pct: number }) => void): () => void;
  onMenu(channel: string, cb: (...args: any[]) => void): () => void;

  getVersion(): Promise<string>;
  getPlatform(): Promise<string>;
  getUserDataPath(): Promise<string>;
  notify(title: string, body: string): void;
  openExternal(url: string): void;
  showItemInFolder(filePath: string): void;
  toggleDarkMode(dark: boolean): Promise<void>;

  toLocalFileUrl(filePath: string): string;
}

declare global {
  interface Window {
    electron: ElectronAPI;
  }
}
