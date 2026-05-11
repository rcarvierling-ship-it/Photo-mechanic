import {
  app, BrowserWindow, ipcMain, dialog, Menu, shell,
  nativeTheme, protocol, net, Notification, session,
} from 'electron';
import { join } from 'path';
import { is } from '@electron-toolkit/utils';
import * as fs from 'fs/promises';
import { existsSync, createReadStream, createWriteStream, statSync } from 'fs';
import { extname, basename, dirname } from 'path';

// Must run before app.whenReady() — marks localfile:// as a standard secure
// scheme so Chromium doesn't taint canvases that draw images from it.
protocol.registerSchemesAsPrivileged([
  { scheme: 'localfile', privileges: { secure: true, standard: true, supportFetchAPI: true, corsEnabled: true } },
]);

const SUPPORTED_IMAGE_EXTS = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.tiff', '.tif',
  '.heic', '.heif', '.avif', '.cr2', '.cr3', '.nef', '.arw', '.orf',
  '.rw2', '.dng', '.raf', '.raw', '.pef', '.srw', '.x3f',
]);

const SUPPORTED_VIDEO_EXTS = new Set([
  '.mp4', '.mov', '.avi', '.mkv', '.mts', '.m2ts',
]);

// ─── Window ──────────────────────────────────────────────────────────────────

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    show: false,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 14, y: 14 },
    backgroundColor: '#1a1a1a',
    icon: join(__dirname, '../../resources/icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: 'deny' };
  });

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => { mainWindow = null; });
}

// ─── Protocol: serve local image files ───────────────────────────────────────

app.whenReady().then(() => {
  // Register localfile:// protocol so renderer can display images without data URLs
  protocol.handle('localfile', (request) => {
    const url = request.url.slice('localfile://'.length);
    const filePath = decodeURIComponent(url);
    return net.fetch(`file://${filePath}`);
  });

  nativeTheme.themeSource = 'dark';
  createWindow();
  buildMenu();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Single instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// ─── IPC: File System ─────────────────────────────────────────────────────────

ipcMain.handle('dialog:openFolder', async (_e, options?: { title?: string }) => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: options?.title || 'Open Photo Folder',
    properties: ['openDirectory'],
    buttonLabel: 'Open',
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('dialog:openFolderForIngest', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Source (Memory Card / Camera Folder)',
    properties: ['openDirectory'],
    buttonLabel: 'Select Source',
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('dialog:openFolderForDest', async (_e, title?: string) => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: title || 'Select Destination Folder',
    properties: ['openDirectory', 'createDirectory'],
    buttonLabel: 'Select Destination',
  });
  return result.canceled ? null : result.filePaths[0];
});

interface DirEntry {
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

ipcMain.handle('fs:readDir', async (_e, dirPath: string): Promise<DirEntry[]> => {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    const results: DirEntry[] = [];
    await Promise.all(
      entries.map(async (entry) => {
        try {
          const fullPath = join(dirPath, entry.name);
          const ext = extname(entry.name).toLowerCase();
          const stat = await fs.stat(fullPath);
          results.push({
            name: entry.name,
            path: fullPath,
            size: stat.size,
            mtime: stat.mtime.getTime(),
            ctime: stat.ctime.getTime(),
            isDirectory: entry.isDirectory(),
            isImage: SUPPORTED_IMAGE_EXTS.has(ext),
            isVideo: SUPPORTED_VIDEO_EXTS.has(ext),
            ext,
          });
        } catch {}
      }),
    );
    results.sort((a, b) => a.name.localeCompare(b.name));
    return results;
  } catch (err: any) {
    throw new Error(`Cannot read directory: ${err.message}`);
  }
});

ipcMain.handle('fs:readSubDirs', async (_e, dirPath: string): Promise<DirEntry[]> => {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    const dirs: DirEntry[] = [];
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const fullPath = join(dirPath, entry.name);
        const stat = await fs.stat(fullPath);
        dirs.push({
          name: entry.name,
          path: fullPath,
          size: 0,
          mtime: stat.mtime.getTime(),
          ctime: stat.ctime.getTime(),
          isDirectory: true,
          isImage: false,
          isVideo: false,
          ext: '',
        });
      }
    }
    return dirs;
  } catch {
    return [];
  }
});

ipcMain.handle('fs:getStats', async (_e, filePath: string) => {
  try {
    const stat = await fs.stat(filePath);
    return { size: stat.size, mtime: stat.mtime.getTime(), ctime: stat.ctime.getTime() };
  } catch (err: any) {
    throw new Error(err.message);
  }
});

ipcMain.handle('fs:exists', async (_e, filePath: string): Promise<boolean> => {
  return existsSync(filePath);
});

ipcMain.handle('fs:readFileBase64', async (_e, filePath: string): Promise<string> => {
  const buf = await fs.readFile(filePath);
  const ext = extname(filePath).toLowerCase().replace('.', '');
  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg'
    : ext === 'png' ? 'image/png'
    : ext === 'gif' ? 'image/gif'
    : ext === 'webp' ? 'image/webp'
    : 'application/octet-stream';
  return `data:${mime};base64,${buf.toString('base64')}`;
});

ipcMain.handle('fs:createDir', async (_e, dirPath: string): Promise<void> => {
  await fs.mkdir(dirPath, { recursive: true });
});

ipcMain.handle('fs:copyFile', async (event, src: string, dest: string): Promise<void> => {
  const destDir = dirname(dest);
  await fs.mkdir(destDir, { recursive: true });

  const srcStat = await fs.stat(src);
  const totalBytes = srcStat.size;

  if (totalBytes < 50 * 1024 * 1024) {
    await fs.copyFile(src, dest);
    event.sender.send('fs:copyProgress', { src, dest, pct: 100 });
    return;
  }

  // Large files: true streaming (no in-memory buffering)
  return new Promise((resolve, reject) => {
    const readable = createReadStream(src, { highWaterMark: 1024 * 1024 });
    const writable = createWriteStream(dest);
    let copied = 0;

    readable.on('data', (chunk: Buffer) => {
      copied += chunk.length;
      event.sender.send('fs:copyProgress', { src, dest, pct: Math.round((copied / totalBytes) * 100) });
    });

    readable.pipe(writable);

    writable.on('finish', resolve);
    writable.on('error', (err) => {
      fs.unlink(dest).catch(() => {});
      reject(err);
    });
    readable.on('error', (err) => {
      writable.destroy();
      fs.unlink(dest).catch(() => {});
      reject(err);
    });
  });
});

ipcMain.handle('fs:readFileChunk', async (_e, filePath: string, bytes: number): Promise<string> => {
  const fd = await fs.open(filePath, 'r');
  try {
    const buf = Buffer.alloc(bytes);
    const { bytesRead } = await fd.read(buf, 0, bytes, 0);
    const ext = extname(filePath).toLowerCase().replace('.', '');
    const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg'
      : ext === 'png' ? 'image/png'
      : 'application/octet-stream';
    return `data:${mime};base64,${buf.slice(0, bytesRead).toString('base64')}`;
  } finally {
    await fd.close();
  }
});

ipcMain.handle('fs:readTextFile', async (_e, filePath: string): Promise<string | null> => {
  try {
    return await fs.readFile(filePath, 'utf-8');
  } catch {
    return null;
  }
});

ipcMain.handle('fs:ejectVolume', async (_e, folderPath: string): Promise<boolean> => {
  try {
    const { exec } = await import('child_process');
    if (process.platform === 'darwin') {
      const parts = folderPath.replace(/\\/g, '/').split('/');
      const volumePath = parts[1] === 'Volumes' ? `/Volumes/${parts[2]}` : null;
      if (!volumePath) return false;
      return new Promise((resolve) => {
        exec(`diskutil eject "${volumePath}"`, (err) => resolve(!err));
      });
    } else if (process.platform === 'win32') {
      const driveLetter = folderPath.match(/^([A-Za-z]:)/)?.[1];
      if (!driveLetter) return false;
      return new Promise((resolve) => {
        exec(
          `powershell -Command "(New-Object -comObject Shell.Application).Namespace(17).ParseName('${driveLetter}').InvokeVerb('Eject')"`,
          (err) => resolve(!err),
        );
      });
    }
    return false;
  } catch {
    return false;
  }
});

ipcMain.handle('fs:deleteFile', async (_e, filePath: string): Promise<void> => {
  await fs.unlink(filePath);
});

ipcMain.handle('fs:moveToTrash', async (_e, filePath: string): Promise<boolean> => {
  return shell.trashItem(filePath);
});

ipcMain.handle('fs:rename', async (_e, oldPath: string, newPath: string): Promise<void> => {
  const destDir = dirname(newPath);
  await fs.mkdir(destDir, { recursive: true });
  await fs.rename(oldPath, newPath);
});

ipcMain.handle('fs:writeFile', async (_e, filePath: string, data: string): Promise<void> => {
  const dir = dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(filePath, data, 'utf-8');
});

// ─── IPC: App ─────────────────────────────────────────────────────────────────

ipcMain.handle('app:getVersion', () => app.getVersion());
ipcMain.handle('app:getPlatform', () => process.platform);
ipcMain.handle('app:getUserDataPath', () => app.getPath('userData'));

ipcMain.on('app:notification', (_e, title: string, body: string) => {
  if (Notification.isSupported()) {
    new Notification({ title, body }).show();
  }
});

ipcMain.on('app:openExternal', (_e, url: string) => {
  shell.openExternal(url);
});

ipcMain.on('app:showItemInFolder', (_e, filePath: string) => {
  shell.showItemInFolder(filePath);
});

ipcMain.handle('app:toggleDarkMode', (_e, dark: boolean) => {
  nativeTheme.themeSource = dark ? 'dark' : 'light';
});

// ─── Menu ─────────────────────────────────────────────────────────────────────

function send(channel: string, ...args: any[]) {
  mainWindow?.webContents.send(channel, ...args);
}

function buildMenu() {
  const isMac = process.platform === 'darwin';

  const template: Electron.MenuItemConstructorOptions[] = [
    ...(isMac ? [{
      label: app.name,
      submenu: [
        { role: 'about' as const },
        { type: 'separator' as const },
        { role: 'services' as const },
        { type: 'separator' as const },
        { role: 'hide' as const },
        { role: 'hideOthers' as const },
        { role: 'unhide' as const },
        { type: 'separator' as const },
        { role: 'quit' as const },
      ] as Electron.MenuItemConstructorOptions[],
    }] : []),

    {
      label: 'File',
      submenu: [
        {
          label: 'Open Folder…',
          accelerator: isMac ? 'Cmd+O' : 'Ctrl+O',
          click: () => send('menu:openFolder'),
        },
        {
          label: 'Ingest Photos…',
          accelerator: isMac ? 'Cmd+I' : 'Ctrl+I',
          click: () => send('menu:ingest'),
        },
        { type: 'separator' },
        {
          label: 'Save Metadata',
          accelerator: isMac ? 'Cmd+S' : 'Ctrl+S',
          click: () => send('menu:saveMetadata'),
        },
        { type: 'separator' },
        ...(isMac ? [] : [
          { role: 'quit' as const, accelerator: 'Ctrl+Q' },
        ]),
      ] as Electron.MenuItemConstructorOptions[],
    },

    {
      label: 'Edit',
      submenu: [
        { role: 'undo' as const },
        { role: 'redo' as const },
        { type: 'separator' },
        { role: 'cut' as const },
        { role: 'copy' as const },
        { role: 'paste' as const },
        { type: 'separator' },
        {
          label: 'Select All',
          accelerator: isMac ? 'Cmd+A' : 'Ctrl+A',
          click: () => send('menu:selectAll'),
        },
        {
          label: 'Deselect All',
          accelerator: isMac ? 'Cmd+Shift+A' : 'Ctrl+Shift+A',
          click: () => send('menu:deselectAll'),
        },
        { type: 'separator' },
        {
          label: 'Copy Metadata',
          click: () => send('menu:copyMetadata'),
        },
        {
          label: 'Paste Metadata',
          click: () => send('menu:pasteMetadata'),
        },
        { type: 'separator' },
        {
          label: 'Rate',
          submenu: [
            { label: 'Remove Rating (0)', accelerator: '0', click: () => send('menu:rate', 0) },
            { label: '1 Star',            accelerator: '1', click: () => send('menu:rate', 1) },
            { label: '2 Stars',           accelerator: '2', click: () => send('menu:rate', 2) },
            { label: '3 Stars',           accelerator: '3', click: () => send('menu:rate', 3) },
            { label: '4 Stars',           accelerator: '4', click: () => send('menu:rate', 4) },
            { label: '5 Stars',           accelerator: '5', click: () => send('menu:rate', 5) },
          ],
        },
        {
          label: 'Label',
          submenu: [
            { label: 'Red',    accelerator: '6', click: () => send('menu:label', 'red') },
            { label: 'Yellow', accelerator: '7', click: () => send('menu:label', 'yellow') },
            { label: 'Green',  accelerator: '8', click: () => send('menu:label', 'green') },
            { label: 'Blue',   accelerator: '9', click: () => send('menu:label', 'blue') },
            { label: 'No Label', click: () => send('menu:label', 'none') },
          ],
        },
        {
          label: 'Flag',
          submenu: [
            { label: 'Flag as Pick',   accelerator: 'P', click: () => send('menu:flag', 'pick') },
            { label: 'Flag as Reject', accelerator: 'X', click: () => send('menu:flag', 'reject') },
            { label: 'Unflag',         accelerator: 'U', click: () => send('menu:flag', 'none') },
          ],
        },
      ] as Electron.MenuItemConstructorOptions[],
    },

    {
      label: 'View',
      submenu: [
        { label: 'Grid View',      click: () => send('menu:viewMode', 'grid') },
        { label: 'List View',      click: () => send('menu:viewMode', 'list') },
        { label: 'Filmstrip View', click: () => send('menu:viewMode', 'filmstrip') },
        { type: 'separator' },
        {
          label: 'Photo Viewer',
          accelerator: 'Return',
          click: () => send('menu:openViewer'),
        },
        {
          label: 'Slideshow',
          accelerator: isMac ? 'Cmd+Shift+D' : 'Ctrl+Shift+D',
          click: () => send('menu:slideshow'),
        },
        { type: 'separator' },
        {
          label: 'Sidebar',
          accelerator: '\\',
          click: () => send('menu:toggleSidebar'),
        },
        {
          label: 'Metadata Panel',
          accelerator: 'Tab',
          click: () => send('menu:toggleMetadata'),
        },
        {
          label: 'EXIF Panel',
          accelerator: isMac ? 'Cmd+Shift+I' : 'Ctrl+Shift+I',
          click: () => send('menu:toggleExif'),
        },
        { type: 'separator' },
        {
          label: 'Larger Thumbnails',
          accelerator: '=',
          click: () => send('menu:thumbSize', 'larger'),
        },
        {
          label: 'Smaller Thumbnails',
          accelerator: '-',
          click: () => send('menu:thumbSize', 'smaller'),
        },
        { type: 'separator' },
        {
          label: 'Dark Mode',
          accelerator: isMac ? 'Cmd+T' : 'Ctrl+T',
          type: 'checkbox',
          checked: true,
          click: (item) => send('menu:darkMode', item.checked),
        },
        { type: 'separator' },
        { role: 'togglefullscreen' as const },
        ...(is.dev ? [{ role: 'toggleDevTools' as const }] : []),
      ] as Electron.MenuItemConstructorOptions[],
    },

    {
      label: 'Metadata',
      submenu: [
        {
          label: 'Stationery Pad…',
          accelerator: isMac ? 'Cmd+M' : 'Ctrl+M',
          click: () => send('menu:stationery'),
        },
        {
          label: 'Edit IPTC/XMP',
          accelerator: isMac ? 'Cmd+E' : 'Ctrl+E',
          click: () => send('menu:editMetadata'),
        },
        { type: 'separator' },
        {
          label: 'Apply Stationery to Selection',
          click: () => send('menu:applyStationery'),
        },
      ] as Electron.MenuItemConstructorOptions[],
    },

    ...(isMac ? [{
      label: 'Window',
      submenu: [
        { role: 'minimize' as const },
        { role: 'zoom' as const },
        { type: 'separator' as const },
        { role: 'front' as const },
      ] as Electron.MenuItemConstructorOptions[],
    }] : []),

    {
      label: 'Help',
      submenu: [
        {
          label: 'Keyboard Shortcuts',
          accelerator: '?',
          click: () => send('menu:shortcuts'),
        },
        {
          label: 'Code Replacements',
          accelerator: isMac ? 'Cmd+K' : 'Ctrl+K',
          click: () => send('menu:codeRef'),
        },
        { type: 'separator' },
        {
          label: 'Load Demo Gallery',
          click: () => send('menu:demo'),
        },
        { type: 'separator' },
        {
          label: 'About Photo Mechanic Plus',
          click: () => {
            dialog.showMessageBox(mainWindow!, {
              type: 'info',
              title: 'About Photo Mechanic Plus',
              message: 'Photo Mechanic Plus',
              detail: `Version ${app.getVersion()}\n\nProfessional photo management and ingest application.\n\nBuilt with Electron, React, and TypeScript.`,
            });
          },
        },
      ] as Electron.MenuItemConstructorOptions[],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}
