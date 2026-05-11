import { memo } from 'react';
import { clsx } from 'clsx';
import { Flag, CheckSquare } from 'lucide-react';
import type { Photo, Rating } from '../../types/photo';
import RatingStars from '../Common/RatingStars';
import { COLOR_LABEL_COLORS } from '../../utils/formatters';

interface Props {
  photo: Photo;
  size: number;
  isSelected: boolean;
  isActive: boolean;
  onClick: (e: React.MouseEvent) => void;
  onDoubleClick: () => void;
  onRating: (r: Rating) => void;
}

const PhotoCard = memo(function PhotoCard({
  photo, size, isSelected, isActive, onClick, onDoubleClick,
}: Props) {
  const labelColor = photo.colorLabel !== 'none' ? COLOR_LABEL_COLORS[photo.colorLabel] : null;
  const isGradientDemo = photo.thumbnail?.startsWith('linear-gradient');

  return (
    <div
      className={clsx(
        'relative flex flex-col rounded cursor-pointer select-none group transition-all',
        isSelected ? 'ring-2 ring-pm-accent ring-offset-1 ring-offset-pm-bg' : 'hover:ring-1 hover:ring-pm-border',
        isActive && !isSelected && 'ring-2 ring-pm-accent/50 ring-offset-1 ring-offset-pm-bg',
      )}
      style={{ width: size }}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
    >
      {/* Thumbnail container */}
      <div
        className="relative bg-pm-surface rounded-t overflow-hidden flex-shrink-0"
        style={{ height: size, width: size }}
      >
        {photo.thumbnail ? (
          isGradientDemo ? (
            <div className="w-full h-full" style={{ background: photo.thumbnail }}>
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <span className="text-white/60 text-xs font-mono">{photo.filename}</span>
              </div>
            </div>
          ) : (
            <img
              src={photo.thumbnail}
              alt={photo.filename}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          )
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-pm-panel">
            <span className="text-pm-subtle text-2xs">RAW</span>
          </div>
        )}

        {/* Color label strip */}
        {labelColor && (
          <div
            className="absolute bottom-0 left-0 right-0 h-1"
            style={{ backgroundColor: labelColor }}
          />
        )}

        {/* Flag badge */}
        {photo.flag !== 'none' && (
          <div
            className={clsx(
              'absolute top-1 right-1 p-0.5 rounded',
              photo.flag === 'pick' ? 'bg-green-500/80' : 'bg-red-500/80',
            )}
          >
            <Flag size={9} className="text-white" />
          </div>
        )}

        {/* Duplicate badge */}
        {photo.duplicate && (
          <div className="absolute top-1 left-1 bg-yellow-500/80 rounded px-1">
            <span className="text-2xs text-white font-bold">DUP</span>
          </div>
        )}

        {/* Selection checkbox */}
        <div
          className={clsx(
            'absolute top-1 left-1 transition-opacity',
            isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
          )}
        >
          <CheckSquare
            size={14}
            className={clsx(isSelected ? 'text-pm-accent' : 'text-white/70')}
          />
        </div>
      </div>

      {/* Info bar */}
      <div
        className={clsx(
          'px-1 py-0.5 rounded-b text-2xs',
          isSelected ? 'bg-pm-accent/20' : 'bg-pm-surface',
        )}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-pm-muted" style={{ maxWidth: size - 30 }}>
            {photo.filename}
          </span>
          {photo.rating > 0 && (
            <RatingStars rating={photo.rating} size={9} readonly />
          )}
        </div>
      </div>
    </div>
  );
});

export default PhotoCard;
