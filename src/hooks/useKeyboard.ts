import { useEffect, useCallback } from 'react';
import { useAppStore } from '../store/useAppStore';
import type { Rating, ColorLabel } from '../types/photo';

interface ShortcutDef {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  meta?: boolean;
  description: string;
  group: string;
}

export const SHORTCUTS: ShortcutDef[] = [
  // Navigation
  { key: 'ArrowLeft',  description: 'Previous photo',         group: 'Navigation' },
  { key: 'ArrowRight', description: 'Next photo',             group: 'Navigation' },
  { key: 'ArrowUp',    description: 'Move up one row',        group: 'Navigation' },
  { key: 'ArrowDown',  description: 'Move down one row',      group: 'Navigation' },
  { key: 'Home',       description: 'Go to first photo',      group: 'Navigation' },
  { key: 'End',        description: 'Go to last photo',       group: 'Navigation' },
  // View modes
  { key: 'Enter',  description: 'Open in viewer',             group: 'View' },
  { key: 'Escape', description: 'Back to browser / deselect', group: 'View' },
  { key: 'F',      description: 'Toggle fullscreen viewer',   group: 'View' },
  { key: '`',      description: 'Toggle compare mode',        group: 'View' },
  { key: '=', ctrl: true, description: 'Zoom in',            group: 'View' },
  { key: '-', ctrl: true, description: 'Zoom out',           group: 'View' },
  { key: '+',      description: 'Larger thumbnails',          group: 'View' },
  { key: '-',      description: 'Smaller thumbnails',         group: 'View' },
  // Selection
  { key: 'A', ctrl: true, description: 'Select all',          group: 'Selection' },
  { key: 'A', ctrl: true, shift: true, description: 'Deselect all', group: 'Selection' },
  { key: ' ',      description: 'Toggle select focused photo', group: 'Selection' },
  // Rating
  { key: '0', description: 'Remove rating',                   group: 'Rating' },
  { key: '1', description: 'Rate 1 star',                     group: 'Rating' },
  { key: '2', description: 'Rate 2 stars',                    group: 'Rating' },
  { key: '3', description: 'Rate 3 stars',                    group: 'Rating' },
  { key: '4', description: 'Rate 4 stars',                    group: 'Rating' },
  { key: '5', description: 'Rate 5 stars',                    group: 'Rating' },
  // Labels
  { key: '6', description: 'Label: Red',                      group: 'Labels' },
  { key: '7', description: 'Label: Yellow',                   group: 'Labels' },
  { key: '8', description: 'Label: Green',                    group: 'Labels' },
  { key: '9', description: 'Label: Blue',                     group: 'Labels' },
  // Flags
  { key: 'P', description: 'Flag as Pick',                    group: 'Flags' },
  { key: 'X', description: 'Flag as Reject',                  group: 'Flags' },
  { key: 'U', description: 'Remove flag',                     group: 'Flags' },
  // File operations
  { key: 'I', ctrl: true, description: 'Open Ingest dialog',  group: 'File' },
  { key: 'E', ctrl: true, description: 'Edit metadata',       group: 'File' },
  { key: 'S', ctrl: true, description: 'Save metadata',       group: 'File' },
  { key: 'O', ctrl: true, description: 'Open folder',         group: 'File' },
  { key: 'Delete', description: 'Delete selected photos',      group: 'File' },
  // Metadata / stationery
  { key: 'M', ctrl: true, description: 'Apply stationery',    group: 'Metadata' },
  // Panels
  { key: 'Tab',     description: 'Toggle metadata panel',      group: 'Panels' },
  { key: '\\',      description: 'Toggle sidebar',             group: 'Panels' },
  { key: 'I', shift: true, description: 'Toggle EXIF panel',  group: 'Panels' },
  // Slideshow
  { key: 'D', shift: true, description: 'Start slideshow',    group: 'Slideshow' },
  { key: ' ', description: 'Pause/resume slideshow',           group: 'Slideshow' },
  // App
  { key: '?', shift: true, description: 'Show keyboard shortcuts', group: 'App' },
  { key: 'K', ctrl: true, description: 'Show code replacements',   group: 'App' },
  { key: 'T', ctrl: true, description: 'Toggle dark/light mode',   group: 'App' },
];

export function useKeyboard() {
  const store = useAppStore();

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const inInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;

      const ctrl  = e.ctrlKey || e.metaKey;
      const shift = e.shiftKey;
      const key   = e.key;

      // Global shortcuts that work everywhere
      if (ctrl && key === 'i') { e.preventDefault(); store.setIngestOpen(true); return; }
      if (ctrl && key === 't') { e.preventDefault(); store.toggleDarkMode(); return; }
      if (shift && key === '?') { e.preventDefault(); store.setShortcutsOpen(true); return; }
      if (ctrl && key === 'k') { e.preventDefault(); store.setCodeRefOpen(true); return; }

      if (inInput) return;

      const { viewMode, activePhotoId, selectedIds } = store;
      const filtered = store.getFilteredPhotos();
      const selectedArr = Array.from(selectedIds);

      // Navigation
      if (key === 'Escape') {
        if (viewMode !== 'browser') { store.setViewMode('browser'); return; }
        store.deselectAll();
        return;
      }

      if (key === 'Enter' && activePhotoId) {
        if (viewMode === 'browser') {
          store.setViewMode('viewer');
        }
        return;
      }

      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        if (viewMode === 'viewer' || viewMode === 'slideshow') {
          e.preventDefault();
          store.navigatePhoto(key === 'ArrowLeft' ? 'prev' : 'next');
          return;
        }
        e.preventDefault();
        const currentIdx = filtered.findIndex((p) => p.id === activePhotoId);
        if (currentIdx === -1 && filtered.length > 0) {
          store.setActivePhotoId(filtered[0].id);
          store.selectPhoto(filtered[0].id, shift);
          return;
        }
        const nextIdx = key === 'ArrowLeft'
          ? Math.max(0, currentIdx - 1)
          : Math.min(filtered.length - 1, currentIdx + 1);
        const next = filtered[nextIdx];
        if (next) {
          store.setActivePhotoId(next.id);
          store.selectPhoto(next.id, shift, shift);
        }
        return;
      }

      if (key === 'Home') {
        e.preventDefault();
        if (filtered.length > 0) {
          store.setActivePhotoId(filtered[0].id);
          store.selectPhoto(filtered[0].id, shift);
        }
        return;
      }

      if (key === 'End') {
        e.preventDefault();
        if (filtered.length > 0) {
          const last = filtered[filtered.length - 1];
          store.setActivePhotoId(last.id);
          store.selectPhoto(last.id, shift);
        }
        return;
      }

      // Selection
      if (ctrl && key === 'a') {
        e.preventDefault();
        if (shift) store.deselectAll();
        else store.selectAll();
        return;
      }

      if (key === ' ' && viewMode === 'browser') {
        e.preventDefault();
        if (activePhotoId) store.toggleSelection(activePhotoId);
        return;
      }

      // Ratings
      if (!ctrl && !shift && !e.altKey && /^[0-5]$/.test(key)) {
        const rating = parseInt(key, 10) as Rating;
        const targets = selectedArr.length > 0 ? selectedArr : activePhotoId ? [activePhotoId] : [];
        if (targets.length > 0) store.applyRating(targets, rating);
        return;
      }

      // Color labels
      const LABEL_MAP: Record<string, ColorLabel> = {
        '6': 'red', '7': 'yellow', '8': 'green', '9': 'blue',
      };
      if (!ctrl && !shift && LABEL_MAP[key]) {
        const targets = selectedArr.length > 0 ? selectedArr : activePhotoId ? [activePhotoId] : [];
        if (targets.length > 0) store.applyLabel(targets, LABEL_MAP[key]);
        return;
      }

      // Flags
      if (!ctrl) {
        const targets = selectedArr.length > 0 ? selectedArr : activePhotoId ? [activePhotoId] : [];
        if (key === 'p' || key === 'P') { store.applyFlag(targets, 'pick'); return; }
        if (key === 'x' || key === 'X') { store.applyFlag(targets, 'reject'); return; }
        if (key === 'u' || key === 'U') { store.applyFlag(targets, 'none'); return; }
      }

      // Thumbnail size
      if (!ctrl && key === '+') {
        store.setViewOptions({ thumbnailSize: Math.min(360, store.viewOptions.thumbnailSize + 20) });
        return;
      }
      if (!ctrl && key === '-') {
        store.setViewOptions({ thumbnailSize: Math.max(80, store.viewOptions.thumbnailSize - 20) });
        return;
      }

      // Panels
      if (key === 'Tab' && !ctrl && !shift) {
        e.preventDefault();
        store.toggleMetadataPanel();
        return;
      }
      if (key === '\\') { store.toggleSidebar(); return; }
      if (shift && key === 'I') { store.toggleEXIFPanel(); return; }

      // Slideshow
      if (shift && key === 'D') { store.setViewMode('slideshow'); return; }

      // Viewer shortcuts
      if (key === 'f' || key === 'F') {
        if (viewMode === 'viewer') {
          // fullscreen handled by viewer component
        }
        return;
      }

      // Ctrl+E — edit metadata
      if (ctrl && key === 'e') {
        e.preventDefault();
        store.setViewOptions({ ...store.viewOptions });
        if (!store.showMetadataPanel) store.toggleMetadataPanel();
        return;
      }

      // Ctrl+O — open folder
      if (ctrl && key === 'o') {
        e.preventDefault();
        document.dispatchEvent(new CustomEvent('pm:openFolder'));
        return;
      }
    },
    [store]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);
}
