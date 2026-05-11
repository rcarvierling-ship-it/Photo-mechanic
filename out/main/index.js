//#region \0rolldown/runtime.js
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
		key = keys[i];
		if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
			get: ((k) => from[k]).bind(null, key),
			enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
		});
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));
//#endregion
let electron = require("electron");
let path = require("path");
let _electron_toolkit_utils = require("@electron-toolkit/utils");
let fs_promises = require("fs/promises");
fs_promises = __toESM(fs_promises);
let fs = require("fs");
//#region electron/main/index.ts
var SUPPORTED_IMAGE_EXTS = new Set([
	".jpg",
	".jpeg",
	".png",
	".gif",
	".webp",
	".bmp",
	".tiff",
	".tif",
	".heic",
	".heif",
	".avif",
	".cr2",
	".cr3",
	".nef",
	".arw",
	".orf",
	".rw2",
	".dng",
	".raf",
	".raw",
	".pef",
	".srw",
	".x3f"
]);
var SUPPORTED_VIDEO_EXTS = new Set([
	".mp4",
	".mov",
	".avi",
	".mkv",
	".mts",
	".m2ts"
]);
var mainWindow = null;
function createWindow() {
	mainWindow = new electron.BrowserWindow({
		width: 1440,
		height: 900,
		minWidth: 900,
		minHeight: 600,
		show: false,
		titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
		trafficLightPosition: {
			x: 14,
			y: 14
		},
		backgroundColor: "#1a1a1a",
		icon: (0, path.join)(__dirname, "../../resources/icon.png"),
		webPreferences: {
			preload: (0, path.join)(__dirname, "../preload/index.js"),
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: false
		}
	});
	mainWindow.on("ready-to-show", () => {
		mainWindow?.show();
	});
	mainWindow.webContents.setWindowOpenHandler((details) => {
		electron.shell.openExternal(details.url);
		return { action: "deny" };
	});
	if (_electron_toolkit_utils.is.dev && process.env["ELECTRON_RENDERER_URL"]) {
		mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
		mainWindow.webContents.openDevTools({ mode: "detach" });
	} else mainWindow.loadFile((0, path.join)(__dirname, "../renderer/index.html"));
	mainWindow.on("closed", () => {
		mainWindow = null;
	});
}
electron.app.whenReady().then(() => {
	electron.protocol.handle("localfile", (request) => {
		const url = request.url.slice(12);
		const filePath = decodeURIComponent(url);
		return electron.net.fetch(`file://${filePath}`);
	});
	electron.nativeTheme.themeSource = "dark";
	createWindow();
	buildMenu();
	electron.app.on("activate", () => {
		if (electron.BrowserWindow.getAllWindows().length === 0) createWindow();
	});
});
electron.app.on("window-all-closed", () => {
	if (process.platform !== "darwin") electron.app.quit();
});
if (!electron.app.requestSingleInstanceLock()) electron.app.quit();
else electron.app.on("second-instance", () => {
	if (mainWindow) {
		if (mainWindow.isMinimized()) mainWindow.restore();
		mainWindow.focus();
	}
});
electron.ipcMain.handle("dialog:openFolder", async (_e, options) => {
	if (!mainWindow) return null;
	const result = await electron.dialog.showOpenDialog(mainWindow, {
		title: options?.title || "Open Photo Folder",
		properties: ["openDirectory"],
		buttonLabel: "Open"
	});
	return result.canceled ? null : result.filePaths[0];
});
electron.ipcMain.handle("dialog:openFolderForIngest", async () => {
	if (!mainWindow) return null;
	const result = await electron.dialog.showOpenDialog(mainWindow, {
		title: "Select Source (Memory Card / Camera Folder)",
		properties: ["openDirectory"],
		buttonLabel: "Select Source"
	});
	return result.canceled ? null : result.filePaths[0];
});
electron.ipcMain.handle("dialog:openFolderForDest", async (_e, title) => {
	if (!mainWindow) return null;
	const result = await electron.dialog.showOpenDialog(mainWindow, {
		title: title || "Select Destination Folder",
		properties: ["openDirectory", "createDirectory"],
		buttonLabel: "Select Destination"
	});
	return result.canceled ? null : result.filePaths[0];
});
electron.ipcMain.handle("fs:readDir", async (_e, dirPath) => {
	try {
		const entries = await fs_promises.readdir(dirPath, { withFileTypes: true });
		const results = [];
		await Promise.all(entries.map(async (entry) => {
			try {
				const fullPath = (0, path.join)(dirPath, entry.name);
				const ext = (0, path.extname)(entry.name).toLowerCase();
				const stat = await fs_promises.stat(fullPath);
				results.push({
					name: entry.name,
					path: fullPath,
					size: stat.size,
					mtime: stat.mtime.getTime(),
					ctime: stat.ctime.getTime(),
					isDirectory: entry.isDirectory(),
					isImage: SUPPORTED_IMAGE_EXTS.has(ext),
					isVideo: SUPPORTED_VIDEO_EXTS.has(ext),
					ext
				});
			} catch {}
		}));
		results.sort((a, b) => a.name.localeCompare(b.name));
		return results;
	} catch (err) {
		throw new Error(`Cannot read directory: ${err.message}`);
	}
});
electron.ipcMain.handle("fs:readSubDirs", async (_e, dirPath) => {
	try {
		const entries = await fs_promises.readdir(dirPath, { withFileTypes: true });
		const dirs = [];
		for (const entry of entries) if (entry.isDirectory()) {
			const fullPath = (0, path.join)(dirPath, entry.name);
			const stat = await fs_promises.stat(fullPath);
			dirs.push({
				name: entry.name,
				path: fullPath,
				size: 0,
				mtime: stat.mtime.getTime(),
				ctime: stat.ctime.getTime(),
				isDirectory: true,
				isImage: false,
				isVideo: false,
				ext: ""
			});
		}
		return dirs;
	} catch {
		return [];
	}
});
electron.ipcMain.handle("fs:getStats", async (_e, filePath) => {
	try {
		const stat = await fs_promises.stat(filePath);
		return {
			size: stat.size,
			mtime: stat.mtime.getTime(),
			ctime: stat.ctime.getTime()
		};
	} catch (err) {
		throw new Error(err.message);
	}
});
electron.ipcMain.handle("fs:exists", async (_e, filePath) => {
	return (0, fs.existsSync)(filePath);
});
electron.ipcMain.handle("fs:readFileBase64", async (_e, filePath) => {
	const buf = await fs_promises.readFile(filePath);
	const ext = (0, path.extname)(filePath).toLowerCase().replace(".", "");
	return `data:${ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "png" ? "image/png" : ext === "gif" ? "image/gif" : ext === "webp" ? "image/webp" : "application/octet-stream"};base64,${buf.toString("base64")}`;
});
electron.ipcMain.handle("fs:createDir", async (_e, dirPath) => {
	await fs_promises.mkdir(dirPath, { recursive: true });
});
electron.ipcMain.handle("fs:copyFile", async (event, src, dest) => {
	const destDir = (0, path.dirname)(dest);
	await fs_promises.mkdir(destDir, { recursive: true });
	const totalBytes = (await fs_promises.stat(src)).size;
	if (totalBytes < 50 * 1024 * 1024) {
		await fs_promises.copyFile(src, dest);
		event.sender.send("fs:copyProgress", {
			src,
			dest,
			pct: 100
		});
		return;
	}
	return new Promise((resolve, reject) => {
		const readable = (0, fs.createReadStream)(src, { highWaterMark: 1024 * 1024 });
		let copied = 0;
		const chunks = [];
		readable.on("data", (chunk) => {
			chunks.push(chunk);
			copied += chunk.length;
			const pct = Math.round(copied / totalBytes * 100);
			event.sender.send("fs:copyProgress", {
				src,
				dest,
				pct
			});
		});
		readable.on("end", async () => {
			try {
				await fs_promises.writeFile(dest, Buffer.concat(chunks));
				resolve();
			} catch (err) {
				reject(err);
			}
		});
		readable.on("error", reject);
	});
});
electron.ipcMain.handle("fs:deleteFile", async (_e, filePath) => {
	await fs_promises.unlink(filePath);
});
electron.ipcMain.handle("fs:moveToTrash", async (_e, filePath) => {
	return electron.shell.trashItem(filePath);
});
electron.ipcMain.handle("fs:rename", async (_e, oldPath, newPath) => {
	const destDir = (0, path.dirname)(newPath);
	await fs_promises.mkdir(destDir, { recursive: true });
	await fs_promises.rename(oldPath, newPath);
});
electron.ipcMain.handle("fs:writeFile", async (_e, filePath, data) => {
	const dir = (0, path.dirname)(filePath);
	await fs_promises.mkdir(dir, { recursive: true });
	await fs_promises.writeFile(filePath, data, "utf-8");
});
electron.ipcMain.handle("app:getVersion", () => electron.app.getVersion());
electron.ipcMain.handle("app:getPlatform", () => process.platform);
electron.ipcMain.handle("app:getUserDataPath", () => electron.app.getPath("userData"));
electron.ipcMain.on("app:notification", (_e, title, body) => {
	if (electron.Notification.isSupported()) new electron.Notification({
		title,
		body
	}).show();
});
electron.ipcMain.on("app:openExternal", (_e, url) => {
	electron.shell.openExternal(url);
});
electron.ipcMain.on("app:showItemInFolder", (_e, filePath) => {
	electron.shell.showItemInFolder(filePath);
});
electron.ipcMain.handle("app:toggleDarkMode", (_e, dark) => {
	electron.nativeTheme.themeSource = dark ? "dark" : "light";
});
function send(channel, ...args) {
	mainWindow?.webContents.send(channel, ...args);
}
function buildMenu() {
	const isMac = process.platform === "darwin";
	const template = [
		...isMac ? [{
			label: electron.app.name,
			submenu: [
				{ role: "about" },
				{ type: "separator" },
				{ role: "services" },
				{ type: "separator" },
				{ role: "hide" },
				{ role: "hideOthers" },
				{ role: "unhide" },
				{ type: "separator" },
				{ role: "quit" }
			]
		}] : [],
		{
			label: "File",
			submenu: [
				{
					label: "Open Folder…",
					accelerator: isMac ? "Cmd+O" : "Ctrl+O",
					click: () => send("menu:openFolder")
				},
				{
					label: "Ingest Photos…",
					accelerator: isMac ? "Cmd+I" : "Ctrl+I",
					click: () => send("menu:ingest")
				},
				{ type: "separator" },
				{
					label: "Save Metadata",
					accelerator: isMac ? "Cmd+S" : "Ctrl+S",
					click: () => send("menu:saveMetadata")
				},
				{ type: "separator" },
				...isMac ? [] : [{
					role: "quit",
					accelerator: "Ctrl+Q"
				}]
			]
		},
		{
			label: "Edit",
			submenu: [
				{ role: "undo" },
				{ role: "redo" },
				{ type: "separator" },
				{ role: "cut" },
				{ role: "copy" },
				{ role: "paste" },
				{ type: "separator" },
				{
					label: "Select All",
					accelerator: isMac ? "Cmd+A" : "Ctrl+A",
					click: () => send("menu:selectAll")
				},
				{
					label: "Deselect All",
					accelerator: isMac ? "Cmd+Shift+A" : "Ctrl+Shift+A",
					click: () => send("menu:deselectAll")
				},
				{ type: "separator" },
				{
					label: "Copy Metadata",
					click: () => send("menu:copyMetadata")
				},
				{
					label: "Paste Metadata",
					click: () => send("menu:pasteMetadata")
				},
				{ type: "separator" },
				{
					label: "Rate",
					submenu: [
						{
							label: "Remove Rating (0)",
							accelerator: "0",
							click: () => send("menu:rate", 0)
						},
						{
							label: "1 Star",
							accelerator: "1",
							click: () => send("menu:rate", 1)
						},
						{
							label: "2 Stars",
							accelerator: "2",
							click: () => send("menu:rate", 2)
						},
						{
							label: "3 Stars",
							accelerator: "3",
							click: () => send("menu:rate", 3)
						},
						{
							label: "4 Stars",
							accelerator: "4",
							click: () => send("menu:rate", 4)
						},
						{
							label: "5 Stars",
							accelerator: "5",
							click: () => send("menu:rate", 5)
						}
					]
				},
				{
					label: "Label",
					submenu: [
						{
							label: "Red",
							accelerator: "6",
							click: () => send("menu:label", "red")
						},
						{
							label: "Yellow",
							accelerator: "7",
							click: () => send("menu:label", "yellow")
						},
						{
							label: "Green",
							accelerator: "8",
							click: () => send("menu:label", "green")
						},
						{
							label: "Blue",
							accelerator: "9",
							click: () => send("menu:label", "blue")
						},
						{
							label: "No Label",
							click: () => send("menu:label", "none")
						}
					]
				},
				{
					label: "Flag",
					submenu: [
						{
							label: "Flag as Pick",
							accelerator: "P",
							click: () => send("menu:flag", "pick")
						},
						{
							label: "Flag as Reject",
							accelerator: "X",
							click: () => send("menu:flag", "reject")
						},
						{
							label: "Unflag",
							accelerator: "U",
							click: () => send("menu:flag", "none")
						}
					]
				}
			]
		},
		{
			label: "View",
			submenu: [
				{
					label: "Grid View",
					click: () => send("menu:viewMode", "grid")
				},
				{
					label: "List View",
					click: () => send("menu:viewMode", "list")
				},
				{
					label: "Filmstrip View",
					click: () => send("menu:viewMode", "filmstrip")
				},
				{ type: "separator" },
				{
					label: "Photo Viewer",
					accelerator: "Return",
					click: () => send("menu:openViewer")
				},
				{
					label: "Slideshow",
					accelerator: isMac ? "Cmd+Shift+D" : "Ctrl+Shift+D",
					click: () => send("menu:slideshow")
				},
				{ type: "separator" },
				{
					label: "Sidebar",
					accelerator: "\\",
					click: () => send("menu:toggleSidebar")
				},
				{
					label: "Metadata Panel",
					accelerator: "Tab",
					click: () => send("menu:toggleMetadata")
				},
				{
					label: "EXIF Panel",
					accelerator: isMac ? "Cmd+Shift+I" : "Ctrl+Shift+I",
					click: () => send("menu:toggleExif")
				},
				{ type: "separator" },
				{
					label: "Larger Thumbnails",
					accelerator: "=",
					click: () => send("menu:thumbSize", "larger")
				},
				{
					label: "Smaller Thumbnails",
					accelerator: "-",
					click: () => send("menu:thumbSize", "smaller")
				},
				{ type: "separator" },
				{
					label: "Dark Mode",
					accelerator: isMac ? "Cmd+T" : "Ctrl+T",
					type: "checkbox",
					checked: true,
					click: (item) => send("menu:darkMode", item.checked)
				},
				{ type: "separator" },
				{ role: "togglefullscreen" },
				..._electron_toolkit_utils.is.dev ? [{ role: "toggleDevTools" }] : []
			]
		},
		{
			label: "Metadata",
			submenu: [
				{
					label: "Stationery Pad…",
					accelerator: isMac ? "Cmd+M" : "Ctrl+M",
					click: () => send("menu:stationery")
				},
				{
					label: "Edit IPTC/XMP",
					accelerator: isMac ? "Cmd+E" : "Ctrl+E",
					click: () => send("menu:editMetadata")
				},
				{ type: "separator" },
				{
					label: "Apply Stationery to Selection",
					click: () => send("menu:applyStationery")
				}
			]
		},
		...isMac ? [{
			label: "Window",
			submenu: [
				{ role: "minimize" },
				{ role: "zoom" },
				{ type: "separator" },
				{ role: "front" }
			]
		}] : [],
		{
			label: "Help",
			submenu: [
				{
					label: "Keyboard Shortcuts",
					accelerator: "?",
					click: () => send("menu:shortcuts")
				},
				{
					label: "Code Replacements",
					accelerator: isMac ? "Cmd+K" : "Ctrl+K",
					click: () => send("menu:codeRef")
				},
				{ type: "separator" },
				{
					label: "Load Demo Gallery",
					click: () => send("menu:demo")
				},
				{ type: "separator" },
				{
					label: "About Photo Mechanic Plus",
					click: () => {
						electron.dialog.showMessageBox(mainWindow, {
							type: "info",
							title: "About Photo Mechanic Plus",
							message: "Photo Mechanic Plus",
							detail: `Version ${electron.app.getVersion()}\n\nProfessional photo management and ingest application.\n\nBuilt with Electron, React, and TypeScript.`
						});
					}
				}
			]
		}
	];
	const menu = electron.Menu.buildFromTemplate(template);
	electron.Menu.setApplicationMenu(menu);
}
//#endregion
