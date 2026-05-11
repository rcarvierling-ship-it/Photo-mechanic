import { useState, useEffect } from 'react';
import { X, Play, Pause, ChevronLeft, ChevronRight, Settings2 } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useFileSystem } from '../../hooks/useFileSystem';
import RatingStars from '../Common/RatingStars';
import type { Rating } from '../../types/photo';

export default function Slideshow() {
  const store = useAppStore();
  const { getFullResUrl } = useFileSystem();
  const [playing, setPlaying] = useState(true);
  const [interval, setIntervalVal] = useState(3);
  const [showControls, setShowControls] = useState(true);
  const [imgSrc, setImgSrc] = useState('');
  const [fadeKey, setFadeKey] = useState(0);

  const filtered = store.getFilteredPhotos();
  const photo = store.focusedPhoto();
  const idx = filtered.findIndex((p) => p.id === photo?.id);

  useEffect(() => {
    if (!photo) return;
    const isGrad = photo.thumbnail?.startsWith('linear-gradient');
    if (isGrad) { setImgSrc(''); return; }
    getFullResUrl(photo).then(setImgSrc).catch(() => setImgSrc(photo.thumbnail || ''));
    setFadeKey((k) => k + 1);
  }, [photo?.id]);

  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => store.navigatePhoto('next'), interval * 1000);
    return () => clearInterval(t);
  }, [playing, interval, store]);

  const exit = () => store.setViewMode('browser');

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') store.setViewMode('browser');
      if (e.key === ' ') { e.preventDefault(); setPlaying((p) => !p); }
      if (e.key === 'ArrowLeft') store.navigatePhoto('prev');
      if (e.key === 'ArrowRight') store.navigatePhoto('next');
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [store]);

  const isGrad = photo?.thumbnail?.startsWith('linear-gradient');

  return (
    <div
      className="fixed inset-0 z-50 bg-black flex flex-col"
      onMouseMove={() => { setShowControls(true); }}
    >
      {/* Image */}
      <div className="flex-1 relative flex items-center justify-center overflow-hidden">
        <div
          key={fadeKey}
          className="animate-fadeIn w-full h-full flex items-center justify-center"
        >
          {isGrad ? (
            <div className="w-full h-full" style={{ background: photo?.thumbnail }} />
          ) : imgSrc ? (
            <img src={imgSrc} alt={photo?.filename} className="max-w-full max-h-full object-contain" />
          ) : null}
        </div>

        {/* Caption overlay */}
        {(photo?.iptc.caption || photo?.iptc.headline) && (
          <div className="absolute bottom-20 left-0 right-0 text-center px-8 py-4 pointer-events-none">
            {photo.iptc.headline && (
              <h3 className="text-white text-xl font-semibold drop-shadow-lg mb-1">{photo.iptc.headline}</h3>
            )}
            {photo.iptc.caption && (
              <p className="text-white/80 text-sm drop-shadow-md">{photo.iptc.caption}</p>
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      {showControls && (
        <div className="absolute bottom-0 left-0 right-0 flex items-center gap-3 px-4 py-3 bg-gradient-to-t from-black/80 to-transparent">
          <button onClick={exit} className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">
            <X size={16} />
          </button>

          <button onClick={() => store.navigatePhoto('prev')} className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">
            <ChevronLeft size={16} />
          </button>

          <button onClick={() => setPlaying(!playing)} className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors">
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>

          <button onClick={() => store.navigatePhoto('next')} className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">
            <ChevronRight size={16} />
          </button>

          <span className="text-white/60 text-xs">
            {idx + 1} / {filtered.length}
          </span>
          <span className="text-white/80 text-sm truncate flex-1 text-center">{photo?.filename}</span>

          {photo && (
            <RatingStars
              rating={photo.rating}
              size={16}
              onChange={(r: Rating) => store.applyRating([photo.id], r)}
            />
          )}

          <div className="flex items-center gap-1">
            <Settings2 size={13} className="text-white/40" />
            <select
              value={interval}
              onChange={(e) => setIntervalVal(Number(e.target.value))}
              className="bg-transparent text-white/60 text-xs border-none focus:outline-none cursor-pointer"
            >
              {[2, 3, 5, 7, 10].map((v) => <option key={v} value={v} className="bg-black">{v}s</option>)}
            </select>
          </div>
        </div>
      )}
    </div>
  );
}
