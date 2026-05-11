import { useState, useEffect, useCallback, useRef } from 'react';
import {
  X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Maximize2,
  Info, RotateCcw,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useAppStore } from '../../store/useAppStore';
import { useFileSystem } from '../../hooks/useFileSystem';
import RatingStars from '../Common/RatingStars';
import { COLOR_LABEL_COLORS, formatFileSize, formatAperture, formatFocalLength } from '../../utils/formatters';
import type { Rating, Photo } from '../../types/photo';

export default function PhotoViewer() {
  const store = useAppStore();
  const { getFullResUrl } = useFileSystem();
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [imgSrc, setImgSrc] = useState<string>('');
  const [showInfo, setShowInfo] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  const photo = store.focusedPhoto();
  const filtered = store.getFilteredPhotos();
  const currentIdx = filtered.findIndex((p) => p.id === photo?.id);
  const hasPrev = currentIdx > 0;
  const hasNext = currentIdx < filtered.length - 1;

  useEffect(() => {
    if (!photo) return;
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    const isGradient = photo.thumbnail?.startsWith('linear-gradient');
    if (isGradient) { setImgSrc(''); return; }
    getFullResUrl(photo).then(setImgSrc).catch(() => setImgSrc(photo.thumbnail || ''));
  }, [photo?.id]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.85 : 1.15;
    setZoom((z) => Math.max(0.1, Math.min(10, z * delta)));
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (zoom <= 1) return;
    setDragging(true);
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  }, [zoom, offset]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragging) return;
    setOffset({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
  }, [dragging, dragStart]);

  const handleMouseUp = useCallback(() => setDragging(false), []);

  const resetZoom = () => { setZoom(1); setOffset({ x: 0, y: 0 }); };

  const applyRating = (r: Rating) => {
    if (!photo) return;
    const targets = store.selectedIds.size > 1 ? Array.from(store.selectedIds) : [photo.id];
    store.applyRating(targets, r);
  };

  const labelColor = photo?.colorLabel !== 'none' && photo?.colorLabel
    ? COLOR_LABEL_COLORS[photo.colorLabel]
    : null;

  const isGradientDemo = photo?.thumbnail?.startsWith('linear-gradient');

  return (
    <div className="flex flex-col h-full bg-black">
      {/* Top bar */}
      <div className="flex items-center gap-2 px-3 py-2 bg-[#111] border-b border-[#222] flex-shrink-0">
        <button
          onClick={() => store.setViewMode('browser')}
          className="p-1 rounded hover:bg-white/10 text-white/60 hover:text-white transition-colors"
          title="Back to browser (Esc)"
        >
          <X size={16} />
        </button>

        <button disabled={!hasPrev} onClick={() => store.navigatePhoto('prev')}
          className="p-1 rounded hover:bg-white/10 text-white/60 hover:text-white disabled:opacity-30 transition-colors">
          <ChevronLeft size={16} />
        </button>
        <span className="text-white/80 text-xs font-mono min-w-0 flex-1 text-center truncate">
          {photo?.filename} ({currentIdx + 1} / {filtered.length})
        </span>
        <button disabled={!hasNext} onClick={() => store.navigatePhoto('next')}
          className="p-1 rounded hover:bg-white/10 text-white/60 hover:text-white disabled:opacity-30 transition-colors">
          <ChevronRight size={16} />
        </button>

        <div className="flex items-center gap-1 ml-2">
          {photo && <RatingStars rating={photo.rating} size={14} onChange={applyRating} />}
        </div>

        {labelColor && (
          <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: labelColor }} />
        )}

        <div className="flex items-center gap-1 ml-2">
          <button onClick={() => setZoom((z) => Math.min(10, z * 1.25))}
            className="p-1 rounded hover:bg-white/10 text-white/60 hover:text-white transition-colors" title="Zoom in (+)">
            <ZoomIn size={15} />
          </button>
          <span className="text-white/40 text-xs w-10 text-center">{Math.round(zoom * 100)}%</span>
          <button onClick={() => setZoom((z) => Math.max(0.1, z * 0.8))}
            className="p-1 rounded hover:bg-white/10 text-white/60 hover:text-white transition-colors" title="Zoom out (-)">
            <ZoomOut size={15} />
          </button>
          <button onClick={resetZoom}
            className="p-1 rounded hover:bg-white/10 text-white/60 hover:text-white transition-colors" title="Reset zoom">
            <RotateCcw size={13} />
          </button>
          <button onClick={() => setShowInfo(!showInfo)}
            className={clsx('p-1 rounded transition-colors', showInfo ? 'bg-white/20 text-white' : 'hover:bg-white/10 text-white/60 hover:text-white')}
            title="Photo info">
            <Info size={15} />
          </button>
          <button onClick={() => store.setViewMode('slideshow')}
            className="p-1 rounded hover:bg-white/10 text-white/60 hover:text-white transition-colors" title="Slideshow (Shift+D)">
            <Maximize2 size={14} />
          </button>
        </div>
      </div>

      {/* Image area */}
      <div
        className="flex-1 overflow-hidden relative flex items-center justify-center"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{ cursor: zoom > 1 ? (dragging ? 'grabbing' : 'grab') : 'default' }}
      >
        {isGradientDemo ? (
          <div className="w-full h-full" style={{ background: photo?.thumbnail ?? '' }}>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-white/40 text-lg font-mono">{photo?.filename}</span>
              <span className="text-white/20 text-sm mt-1">Demo photo — open real folder for actual images</span>
            </div>
          </div>
        ) : imgSrc ? (
          <img
            ref={imgRef}
            src={imgSrc}
            alt={photo?.filename}
            draggable={false}
            style={{
              transform: `scale(${zoom}) translate(${offset.x / zoom}px, ${offset.y / zoom}px)`,
              transition: dragging ? 'none' : 'transform 0.1s ease',
              maxWidth: '100%',
              maxHeight: '100%',
              objectFit: 'contain',
            }}
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-white/30">
            <span className="text-4xl">📷</span>
            <span className="text-sm">Loading…</span>
          </div>
        )}

        {hasPrev && (
          <button
            className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-black/50 hover:bg-black/80 rounded-full text-white/80 hover:text-white transition-colors"
            onClick={() => store.navigatePhoto('prev')}
          >
            <ChevronLeft size={20} />
          </button>
        )}
        {hasNext && (
          <button
            className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-black/50 hover:bg-black/80 rounded-full text-white/80 hover:text-white transition-colors"
            onClick={() => store.navigatePhoto('next')}
          >
            <ChevronRight size={20} />
          </button>
        )}

        {showInfo && photo && (
          <div className="absolute bottom-3 left-3 bg-black/75 rounded p-3 text-xs text-white/80 space-y-1 font-mono backdrop-blur-sm max-w-xs">
            <div className="font-semibold text-white mb-1">{photo.filename}</div>
            {photo.exif.model && <div>📷 {photo.exif.make} {photo.exif.model}</div>}
            {photo.exif.lens && <div>🔭 {photo.exif.lens}</div>}
            <div className="flex gap-3">
              {photo.exif.aperture && <span>{formatAperture(photo.exif.aperture)}</span>}
              {photo.exif.shutterSpeed && <span>{photo.exif.shutterSpeed}s</span>}
              {photo.exif.iso && <span>ISO {photo.exif.iso}</span>}
              {photo.exif.focalLength && <span>{formatFocalLength(photo.exif.focalLength)}</span>}
            </div>
            {photo.width && photo.height && <div>{photo.width} × {photo.height} px</div>}
            <div>{formatFileSize(photo.size)}</div>
            {photo.iptc.caption && (
              <div className="border-t border-white/20 pt-1 mt-1 text-white/60 italic">{photo.iptc.caption}</div>
            )}
          </div>
        )}
      </div>

      <FilmstripBar currentPhoto={photo?.id} />
    </div>
  );
}

function FilmstripBar({ currentPhoto }: { currentPhoto?: string }) {
  const store = useAppStore();
  const filtered = store.getFilteredPhotos();
  if (filtered.length === 0) return null;

  return (
    <div className="flex gap-1 px-2 py-1.5 bg-[#111] border-t border-[#222] overflow-x-auto flex-shrink-0" style={{ height: 70 }}>
      {filtered.map((photo: Photo) => {
        const isActive = photo.id === currentPhoto;
        const isGrad = photo.thumbnail?.startsWith('linear-gradient');
        return (
          <div
            key={photo.id}
            onClick={() => { store.setActivePhotoId(photo.id); store.selectPhoto(photo.id); }}
            className={clsx(
              'flex-shrink-0 rounded overflow-hidden cursor-pointer transition-all',
              isActive ? 'ring-2 ring-pm-accent' : 'opacity-60 hover:opacity-100',
            )}
            style={{ width: 54, height: 54 }}
          >
            {isGrad ? (
              <div className="w-full h-full" style={{ background: photo.thumbnail }} />
            ) : photo.thumbnail ? (
              <img src={photo.thumbnail} alt={photo.filename} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-pm-surface flex items-center justify-center">
                <span className="text-2xs text-pm-subtle">RAW</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
