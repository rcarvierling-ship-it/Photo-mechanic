import { clsx } from 'clsx';
import type { ColorLabel } from '../../types/photo';
import { COLOR_LABEL_COLORS, COLOR_LABEL_NAMES } from '../../utils/formatters';

interface Props {
  label: ColorLabel;
  size?: number;
  showName?: boolean;
  onClick?: () => void;
}

export default function ColorLabelDot({ label, size = 10, showName, onClick }: Props) {
  const color = COLOR_LABEL_COLORS[label];
  return (
    <div
      className={clsx('flex items-center gap-1', onClick && 'cursor-pointer')}
      title={COLOR_LABEL_NAMES[label]}
      onClick={onClick}
    >
      <div
        style={{ width: size, height: size, backgroundColor: color, borderRadius: '50%' }}
        className={clsx(label === 'none' && 'border border-pm-subtle')}
      />
      {showName && <span className="text-xs text-pm-muted">{COLOR_LABEL_NAMES[label]}</span>}
    </div>
  );
}
