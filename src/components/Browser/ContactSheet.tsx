import { useRef, useCallback, useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';
import PhotoCard from './PhotoCard';
import type { Photo, Rating } from '../../types/photo';
import { ImageIcon, FolderOpen } from 'lucide-react';
import { useFileSystem } from '../../hooks/useFileSystem';
import { COLOR_LABEL_COLORS } from '../../utils/formatters';
import RatingStars from '../Common/RatingStars';

export default function ContactSheet() {
  const store = useAppStore();
  const { openFolder, loadDemoPhotos } = useFileSystem();
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = store.getFilteredPhotos();
  const isListMode = store.viewOptions.mode === 'list';

  const handleCardClick = useCallback(
    (photo: Photo, e: React.MouseEvent) => {
      store.setActivePhotoId(photo.id);
      store.selectPhoto(photo.id, e.ctrlKey || e.metaKey, e.shiftKey);
    },
    [store],
  );

  const handleDoubleClick = useCallback(
    (photo: Photo) => {
      store.setActivePhotoId(photo.id);
      store.setViewMode('viewer');
    },
    [store],
  );

  const handleRating = useCallback(
    (photo: Photo, rating: Rating) => {
      const targets = store.selectedIds.has(photo.id)
        ? Array.from(store.selectedIds)
        : [photo.id];
      store.applyRating(targets, rating);
    },
    [store],
  );

  useEffect(() => {
    if (store.activePhotoId && containerRef.current) {
      const el = containerRef.current.querySelector(`[data-photo-id="${store.activePhotoId}"]`);
      if (el) {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [store.activePhotoId]);

  if (store.photos.length === 0) {
    return <EmptyState onOpen={openFolder} onDemo={loadDemoPhotos} />;
  }

  if (isListMode) {
    return <ListView filtered={filtered} handleRating={handleRating} />;
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto p-3 bg-pm-bg"
      onClick={(e) => {
        if (e.target === e.currentTarget) store.deselectAll();
      }}
    >
      <div className="flex flex-wrap gap-2" style={{ alignContent: 'flex-start' }}>
        {filtered.map((photo) => (
          <div key={photo.id} data-photo-id={photo.id}>
            <PhotoCard
              photo={photo}
              size={store.viewOptions.thumbnailSize}
              isSelected={store.selectedIds.has(photo.id)}
              isActive={store.activePhotoId === photo.id}
              onClick={(e) => handleCardClick(photo, e)}
              onDoubleClick={() => handleDoubleClick(photo)}
              onRating={(r) => handleRating(photo, r)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function ListView({
  filtered, handleRating,
}: {
  filtered: Photo[];
  handleRating: (photo: Photo, r: Rating) => void;
}) {
  const store = useAppStore();
  return (
    <div className="flex-1 overflow-y-auto bg-pm-bg">
      <table className="w-full border-collapse text-xs">
        <thead className="sticky top-0 bg-pm-surface border-b border-pm-border z-10">
          <tr>
            <th className="text-left px-3 py-2 text-pm-muted font-medium w-8">#</th>
            <th className="text-left px-3 py-2 text-pm-muted font-medium">Filename</th>
            <th className="text-left px-3 py-2 text-pm-muted font-medium">Date</th>
            <th className="text-left px-3 py-2 text-pm-muted font-medium">Size</th>
            <th className="text-left px-3 py-2 text-pm-muted font-medium">Rating</th>
            <th className="text-left px-3 py-2 text-pm-muted font-medium">Label</th>
            <th className="text-left px-3 py-2 text-pm-muted font-medium">Camera</th>
            <th className="text-left px-3 py-2 text-pm-muted font-medium">Caption</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((photo, i) => {
            const isSelected = store.selectedIds.has(photo.id);
            const isActive = store.activePhotoId === photo.id;
            return (
              <tr
                key={photo.id}
                data-photo-id={photo.id}
                className={`border-b border-pm-border/30 cursor-pointer ${
                  isSelected ? 'bg-pm-accent/20' : isActive ? 'bg-pm-hover' : 'hover:bg-pm-hover'
                }`}
                onClick={(e) => {
                  store.setActivePhotoId(photo.id);
                  store.selectPhoto(photo.id, e.ctrlKey || e.metaKey, e.shiftKey);
                }}
                onDoubleClick={() => { store.setActivePhotoId(photo.id); store.setViewMode('viewer'); }}
              >
                <td className="px-3 py-1 text-pm-subtle">{i + 1}</td>
                <td className="px-3 py-1 text-pm-text font-mono">{photo.filename}</td>
                <td className="px-3 py-1 text-pm-muted">{photo.dateCreated?.toLocaleDateString()}</td>
                <td className="px-3 py-1 text-pm-muted">{(photo.size / 1e6).toFixed(1)} MB</td>
                <td className="px-3 py-1">
                  <RatingStars rating={photo.rating} size={10} onChange={(r) => handleRating(photo, r)} />
                </td>
                <td className="px-3 py-1">
                  {photo.colorLabel !== 'none' ? (
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLOR_LABEL_COLORS[photo.colorLabel] }} />
                      <span className="text-pm-muted capitalize">{photo.colorLabel}</span>
                    </span>
                  ) : <span className="text-pm-subtle">—</span>}
                </td>
                <td className="px-3 py-1 text-pm-muted">{photo.exif.model || '—'}</td>
                <td className="px-3 py-1 text-pm-muted truncate max-w-xs">{photo.iptc.caption || '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function EmptyState({ onOpen, onDemo }: { onOpen: () => void; onDemo: () => void }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-pm-bg gap-6">
      <div className="text-center">
        <ImageIcon size={64} className="text-pm-subtle mx-auto mb-4" />
        <h2 className="text-lg font-semibold text-pm-text mb-2">No Photos Loaded</h2>
        <p className="text-pm-muted text-sm mb-6 max-w-sm">
          Open a folder of photos to get started, or load the demo gallery to explore the interface.
        </p>
        <div className="flex gap-3 justify-center">
          <button
            onClick={onOpen}
            className="flex items-center gap-2 px-4 py-2 bg-pm-accent hover:bg-blue-600 text-white rounded text-sm font-medium transition-colors"
          >
            <FolderOpen size={16} />
            Open Folder
          </button>
          <button
            onClick={onDemo}
            className="flex items-center gap-2 px-4 py-2 bg-pm-surface hover:bg-pm-hover border border-pm-border text-pm-text rounded text-sm font-medium transition-colors"
          >
            <ImageIcon size={16} />
            Load Demo
          </button>
        </div>
      </div>
      <div className="text-pm-subtle text-xs text-center space-y-1 max-w-md">
        <p><kbd className="bg-pm-surface border border-pm-border rounded px-1">Ctrl+O</kbd> Open folder</p>
        <p><kbd className="bg-pm-surface border border-pm-border rounded px-1">Ctrl+I</kbd> Ingest photos from card/camera</p>
        <p><kbd className="bg-pm-surface border border-pm-border rounded px-1">?</kbd> Show all keyboard shortcuts</p>
      </div>
    </div>
  );
}
