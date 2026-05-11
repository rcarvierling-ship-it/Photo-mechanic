import { useEffect } from 'react';
import MainLayout from './components/Layout/MainLayout';
import { useKeyboard } from './hooks/useKeyboard';
import { useAppStore } from './store/useAppStore';
import { useFileSystem } from './hooks/useFileSystem';

const isElectron = typeof window !== 'undefined' && typeof window.electron !== 'undefined';

function App() {
  useKeyboard();
  const store = useAppStore();
  const { openFolder, loadDemoPhotos } = useFileSystem();

  // Apply dark mode class
  useEffect(() => {
    if (store.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    if (isElectron) {
      window.electron.toggleDarkMode(store.darkMode);
    }
  }, [store.darkMode]);

  // Custom event bridge for Ctrl+O
  useEffect(() => {
    const handler = () => openFolder();
    document.addEventListener('pm:openFolder', handler);
    return () => document.removeEventListener('pm:openFolder', handler);
  }, [openFolder]);

  // Native menu event bridge
  useEffect(() => {
    if (!isElectron) return;

    const cleanups: Array<() => void> = [];

    cleanups.push(window.electron.onMenu('menu:openFolder', openFolder));
    cleanups.push(window.electron.onMenu('menu:ingest', () => store.setIngestOpen(true)));
    cleanups.push(window.electron.onMenu('menu:saveMetadata', () => {
      document.dispatchEvent(new CustomEvent('pm:saveMetadata'));
    }));
    cleanups.push(window.electron.onMenu('menu:selectAll',   () => store.selectAll()));
    cleanups.push(window.electron.onMenu('menu:deselectAll', () => store.deselectAll()));
    cleanups.push(window.electron.onMenu('menu:viewMode',    (mode: string) => store.setViewOptions({ mode: mode as any })));
    cleanups.push(window.electron.onMenu('menu:openViewer',  () => {
      if (store.activePhotoId) store.setViewMode('viewer');
    }));
    cleanups.push(window.electron.onMenu('menu:slideshow', () => store.setViewMode('slideshow')));
    cleanups.push(window.electron.onMenu('menu:toggleSidebar',  () => store.toggleSidebar()));
    cleanups.push(window.electron.onMenu('menu:toggleMetadata', () => store.toggleMetadataPanel()));
    cleanups.push(window.electron.onMenu('menu:toggleExif',     () => store.toggleEXIFPanel()));
    cleanups.push(window.electron.onMenu('menu:thumbSize', (dir: string) => {
      const cur = store.viewOptions.thumbnailSize;
      store.setViewOptions({ thumbnailSize: dir === 'larger' ? Math.min(360, cur + 20) : Math.max(80, cur - 20) });
    }));
    cleanups.push(window.electron.onMenu('menu:darkMode', (dark: boolean) => {
      if (dark !== store.darkMode) store.toggleDarkMode();
    }));
    cleanups.push(window.electron.onMenu('menu:stationery',    () => store.setStationeryOpen(true)));
    cleanups.push(window.electron.onMenu('menu:editMetadata',  () => { if (!store.showMetadataPanel) store.toggleMetadataPanel(); }));
    cleanups.push(window.electron.onMenu('menu:applyStationery', () => {
      if (store.activeStationeryId) {
        const targets = store.selectedIds.size > 0 ? Array.from(store.selectedIds) : store.activePhotoId ? [store.activePhotoId] : [];
        if (targets.length > 0) store.applyStationery(targets, store.activeStationeryId);
      }
    }));
    cleanups.push(window.electron.onMenu('menu:shortcuts', () => store.setShortcutsOpen(true)));
    cleanups.push(window.electron.onMenu('menu:codeRef',   () => store.setCodeRefOpen(true)));
    cleanups.push(window.electron.onMenu('menu:demo',      loadDemoPhotos));
    cleanups.push(window.electron.onMenu('menu:rate', (r: number) => {
      const targets = store.selectedIds.size > 0 ? Array.from(store.selectedIds) : store.activePhotoId ? [store.activePhotoId] : [];
      if (targets.length > 0) store.applyRating(targets, r as any);
    }));
    cleanups.push(window.electron.onMenu('menu:label', (l: string) => {
      const targets = store.selectedIds.size > 0 ? Array.from(store.selectedIds) : store.activePhotoId ? [store.activePhotoId] : [];
      if (targets.length > 0) store.applyLabel(targets, l as any);
    }));
    cleanups.push(window.electron.onMenu('menu:flag', (f: string) => {
      const targets = store.selectedIds.size > 0 ? Array.from(store.selectedIds) : store.activePhotoId ? [store.activePhotoId] : [];
      if (targets.length > 0) store.applyFlag(targets, f as any);
    }));

    return () => cleanups.forEach((fn) => fn());
  }, [store, openFolder, loadDemoPhotos]);

  return <MainLayout />;
}

export default App;
