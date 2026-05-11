export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function formatDimensions(w?: number, h?: number): string {
  if (!w || !h) return '—';
  const mp = ((w * h) / 1_000_000).toFixed(1);
  return `${w} × ${h} (${mp} MP)`;
}

export function formatShutterSpeed(val?: string | number): string {
  if (!val) return '—';
  return String(val);
}

export function formatAperture(val?: number): string {
  if (!val) return '—';
  return `f/${val}`;
}

export function formatFocalLength(val?: number): string {
  if (!val) return '—';
  return `${val}mm`;
}

export function formatISO(val?: number): string {
  if (!val) return '—';
  return `ISO ${val}`;
}

export function formatDate(d?: Date | string): string {
  if (!d) return '—';
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

export function formatDateShort(d?: Date | string): string {
  if (!d) return '—';
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m < 60) return `${m}m ${s}s`;
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${h}h ${min}m`;
}

export function formatSpeed(bytesPerSec: number): string {
  return `${formatFileSize(bytesPerSec)}/s`;
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim();
}

export function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export const COLOR_LABEL_COLORS: Record<string, string> = {
  none:   'transparent',
  red:    '#ef4444',
  yellow: '#eab308',
  green:  '#22c55e',
  blue:   '#3b82f6',
  purple: '#a855f7',
  cyan:   '#06b6d4',
  orange: '#f97316',
  pink:   '#ec4899',
};

export const COLOR_LABEL_NAMES: Record<string, string> = {
  none:   'No Label',
  red:    'Red',
  yellow: 'Yellow',
  green:  'Green',
  blue:   'Blue',
  purple: 'Purple',
  cyan:   'Cyan',
  orange: 'Orange',
  pink:   'Pink',
};
