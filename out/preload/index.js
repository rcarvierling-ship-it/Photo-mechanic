let electron = require("electron");
//#region electron/preload/index.ts
electron.contextBridge.exposeInMainWorld("electron", {
	openFolderDialog: (options) => electron.ipcRenderer.invoke("dialog:openFolder", options),
	openFolderForIngest: () => electron.ipcRenderer.invoke("dialog:openFolderForIngest"),
	openFolderForDest: (title) => electron.ipcRenderer.invoke("dialog:openFolderForDest", title),
	readDir: (p) => electron.ipcRenderer.invoke("fs:readDir", p),
	readSubDirs: (p) => electron.ipcRenderer.invoke("fs:readSubDirs", p),
	getStats: (p) => electron.ipcRenderer.invoke("fs:getStats", p),
	exists: (p) => electron.ipcRenderer.invoke("fs:exists", p),
	readFileBase64: (p) => electron.ipcRenderer.invoke("fs:readFileBase64", p),
	createDir: (p) => electron.ipcRenderer.invoke("fs:createDir", p),
	copyFile: (s, d) => electron.ipcRenderer.invoke("fs:copyFile", s, d),
	deleteFile: (p) => electron.ipcRenderer.invoke("fs:deleteFile", p),
	moveToTrash: (p) => electron.ipcRenderer.invoke("fs:moveToTrash", p),
	rename: (o, n) => electron.ipcRenderer.invoke("fs:rename", o, n),
	writeFile: (p, d) => electron.ipcRenderer.invoke("fs:writeFile", p, d),
	onCopyProgress: (cb) => {
		const handler = (_e, data) => cb(data);
		electron.ipcRenderer.on("fs:copyProgress", handler);
		return () => electron.ipcRenderer.removeListener("fs:copyProgress", handler);
	},
	onMenu: (channel, cb) => {
		const handler = (_e, ...args) => cb(...args);
		electron.ipcRenderer.on(channel, handler);
		return () => electron.ipcRenderer.removeListener(channel, handler);
	},
	getVersion: () => electron.ipcRenderer.invoke("app:getVersion"),
	getPlatform: () => electron.ipcRenderer.invoke("app:getPlatform"),
	getUserDataPath: () => electron.ipcRenderer.invoke("app:getUserDataPath"),
	notify: (t, b) => electron.ipcRenderer.send("app:notification", t, b),
	openExternal: (url) => electron.ipcRenderer.send("app:openExternal", url),
	showItemInFolder: (p) => electron.ipcRenderer.send("app:showItemInFolder", p),
	toggleDarkMode: (dark) => electron.ipcRenderer.invoke("app:toggleDarkMode", dark),
	toLocalFileUrl: (filePath) => {
		const normalized = filePath.replace(/\\/g, "/");
		return `localfile://${encodeURIComponent(normalized)}`;
	}
});
//#endregion
