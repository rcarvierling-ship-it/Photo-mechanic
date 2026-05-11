import { Star } from 'lucide-react';
import { clsx } from 'clsx';
import type { Rating } from '../../types/photo';

interface Props {
  rating: Rating;
  onChange?: (r: Rating) => void;
  size?: number;
  readonly?: boolean;
}

export default function RatingStars({ rating, onChange, size = 12, readonly }: Props) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          className={clsx(
            'transition-colors',
            n <= rating ? 'fill-yellow-400 text-yellow-400' : 'fill-transparent text-pm-subtle',
            !readonly && 'cursor-pointer hover:text-yellow-300',
          )}
          onClick={() => {
            if (!readonly && onChange) {
              onChange((n === rating ? 0 : n) as Rating);
            }
          }}
        />
      ))}
    </div>
  );
}
