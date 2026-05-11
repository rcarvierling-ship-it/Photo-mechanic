import { format } from 'date-fns';
import type { Photo } from '../types/photo';

export interface CodeReplacementContext {
  photo?: Partial<Photo>;
  sequence?: number;
  sessionDate?: Date;
  customVars?: Record<string, string>;
}

interface Replacement {
  pattern: RegExp;
  description: string;
  example: string;
  resolve: (ctx: CodeReplacementContext, match: string, ...groups: string[]) => string;
}

const REPLACEMENTS: Replacement[] = [
  {
    pattern: /\{filename\}/gi,
    description: 'Original filename without extension',
    example: 'IMG_1234',
    resolve: ({ photo }) => {
      if (!photo?.filename) return '{filename}';
      return photo.filename.replace(/\.[^.]+$/, '');
    },
  },
  {
    pattern: /\{ext\}/gi,
    description: 'File extension (lowercase)',
    example: 'jpg',
    resolve: ({ photo }) => {
      if (!photo?.filename) return '{ext}';
      return (photo.filename.split('.').pop() || '').toLowerCase();
    },
  },
  {
    pattern: /\{EXT\}/g,
    description: 'File extension (uppercase)',
    example: 'JPG',
    resolve: ({ photo }) => {
      if (!photo?.filename) return '{EXT}';
      return (photo.filename.split('.').pop() || '').toUpperCase();
    },
  },
  {
    pattern: /\{YYYY\}/g,
    description: 'Year (4 digits)',
    example: '2024',
    resolve: ({ photo, sessionDate }) => {
      const d = photo?.exif?.dateTimeOriginal || sessionDate || new Date();
      return format(d, 'yyyy');
    },
  },
  {
    pattern: /\{YY\}/g,
    description: 'Year (2 digits)',
    example: '24',
    resolve: ({ photo, sessionDate }) => {
      const d = photo?.exif?.dateTimeOriginal || sessionDate || new Date();
      return format(d, 'yy');
    },
  },
  {
    pattern: /\{MM\}/g,
    description: 'Month (2 digits)',
    example: '03',
    resolve: ({ photo, sessionDate }) => {
      const d = photo?.exif?.dateTimeOriginal || sessionDate || new Date();
      return format(d, 'MM');
    },
  },
  {
    pattern: /\{MMM\}/g,
    description: 'Month abbreviation',
    example: 'Mar',
    resolve: ({ photo, sessionDate }) => {
      const d = photo?.exif?.dateTimeOriginal || sessionDate || new Date();
      return format(d, 'MMM');
    },
  },
  {
    pattern: /\{DD\}/g,
    description: 'Day (2 digits)',
    example: '15',
    resolve: ({ photo, sessionDate }) => {
      const d = photo?.exif?.dateTimeOriginal || sessionDate || new Date();
      return format(d, 'dd');
    },
  },
  {
    pattern: /\{HH\}/g,
    description: 'Hour 24h (2 digits)',
    example: '14',
    resolve: ({ photo, sessionDate }) => {
      const d = photo?.exif?.dateTimeOriginal || sessionDate || new Date();
      return format(d, 'HH');
    },
  },
  {
    pattern: /\{hh\}/g,
    description: 'Hour 12h (2 digits)',
    example: '02',
    resolve: ({ photo, sessionDate }) => {
      const d = photo?.exif?.dateTimeOriginal || sessionDate || new Date();
      return format(d, 'hh');
    },
  },
  {
    pattern: /\{mm\}/g,
    description: 'Minutes (2 digits)',
    example: '30',
    resolve: ({ photo, sessionDate }) => {
      const d = photo?.exif?.dateTimeOriginal || sessionDate || new Date();
      return format(d, 'mm');
    },
  },
  {
    pattern: /\{ss\}/g,
    description: 'Seconds (2 digits)',
    example: '45',
    resolve: ({ photo, sessionDate }) => {
      const d = photo?.exif?.dateTimeOriginal || sessionDate || new Date();
      return format(d, 'ss');
    },
  },
  {
    pattern: /\{camera\}/gi,
    description: 'Camera model',
    example: 'EOS R5',
    resolve: ({ photo }) => photo?.exif?.model || 'Unknown',
  },
  {
    pattern: /\{make\}/gi,
    description: 'Camera manufacturer',
    example: 'Canon',
    resolve: ({ photo }) => photo?.exif?.make || 'Unknown',
  },
  {
    pattern: /\{lens\}/gi,
    description: 'Lens name',
    example: 'EF 24-70mm',
    resolve: ({ photo }) => photo?.exif?.lens || 'Unknown',
  },
  {
    pattern: /\{iso\}/gi,
    description: 'ISO value',
    example: '800',
    resolve: ({ photo }) => String(photo?.exif?.iso || 0),
  },
  {
    pattern: /\{focal\}/gi,
    description: 'Focal length in mm',
    example: '50',
    resolve: ({ photo }) => String(photo?.exif?.focalLength || 0),
  },
  {
    pattern: /\{aperture\}/gi,
    description: 'Aperture (f-number)',
    example: '2.8',
    resolve: ({ photo }) => String(photo?.exif?.aperture || 0),
  },
  {
    pattern: /\{caption\}/gi,
    description: 'IPTC Caption',
    example: 'Photo caption text',
    resolve: ({ photo }) => photo?.iptc?.caption || '',
  },
  {
    pattern: /\{headline\}/gi,
    description: 'IPTC Headline',
    example: 'Photo headline',
    resolve: ({ photo }) => photo?.iptc?.headline || '',
  },
  {
    pattern: /\{keywords\}/gi,
    description: 'Keywords (comma separated)',
    example: 'sports, outdoor, action',
    resolve: ({ photo }) => (photo?.iptc?.keywords || []).join(', '),
  },
  {
    pattern: /\{creator\}/gi,
    description: 'Creator/Photographer name',
    example: 'John Doe',
    resolve: ({ photo }) => photo?.iptc?.creator || '',
  },
  {
    pattern: /\{credit\}/gi,
    description: 'IPTC Credit',
    example: 'AP Photo',
    resolve: ({ photo }) => photo?.iptc?.credit || '',
  },
  {
    pattern: /\{city\}/gi,
    description: 'IPTC City',
    example: 'New York',
    resolve: ({ photo }) => photo?.iptc?.city || '',
  },
  {
    pattern: /\{country\}/gi,
    description: 'IPTC Country',
    example: 'United States',
    resolve: ({ photo }) => photo?.iptc?.country || '',
  },
  {
    pattern: /\{rating\}/gi,
    description: 'Star rating (0-5)',
    example: '3',
    resolve: ({ photo }) => String(photo?.rating ?? 0),
  },
  {
    pattern: /\{label\}/gi,
    description: 'Color label name',
    example: 'red',
    resolve: ({ photo }) => photo?.colorLabel || 'none',
  },
  {
    pattern: /\{jobid\}/gi,
    description: 'IPTC Job Identifier',
    example: 'JOB-2024-001',
    resolve: ({ photo }) => photo?.iptc?.jobIdentifier || '',
  },
  {
    pattern: /\{seq#(\d+)\}/gi,
    description: 'Sequence number padded to N digits',
    example: '0042 (for seq#4)',
    resolve: ({ sequence }, _match, digits) => {
      const num = sequence ?? 1;
      return String(num).padStart(parseInt(digits, 10), '0');
    },
  },
  {
    pattern: /\{seq\}/gi,
    description: 'Sequence number',
    example: '42',
    resolve: ({ sequence }) => String(sequence ?? 1),
  },
];

export function applyCodeReplacements(template: string, ctx: CodeReplacementContext): string {
  let result = template;
  for (const r of REPLACEMENTS) {
    result = result.replace(r.pattern, (...args) => {
      const match = args[0] as string;
      const groups = args.slice(1, -2) as string[];
      return r.resolve(ctx, match, ...groups);
    });
  }
  if (ctx.customVars) {
    for (const [key, val] of Object.entries(ctx.customVars)) {
      result = result.replace(new RegExp(`\\{${key}\\}`, 'gi'), val);
    }
  }
  return result;
}

export function getAvailableCodes(): Array<{ code: string; description: string; example: string }> {
  const unique = new Map<string, { description: string; example: string }>();
  for (const r of REPLACEMENTS) {
    const src = r.pattern.source;
    const code = src.replace(/\\\{|\\\}|gi?|\\d\+/g, m =>
      m === '\\{' ? '{' : m === '\\}' ? '}' : m === '\\d+' ? 'N' : ''
    ).replace(/\(\.\+\)/g, 'N');
    if (!unique.has(code)) {
      unique.set(code, { description: r.description, example: r.example });
    }
  }
  return Array.from(unique.entries()).map(([code, { description, example }]) => ({ code, description, example }));
}

export function previewTemplate(template: string): string {
  const sampleCtx: CodeReplacementContext = {
    photo: {
      filename: 'IMG_2847.CR3',
      exif: {
        make: 'Canon',
        model: 'EOS R5',
        lens: 'RF 24-70mm f/2.8L',
        focalLength: 50,
        aperture: 2.8,
        iso: 400,
        dateTimeOriginal: new Date('2024-03-15T14:32:45'),
      },
      iptc: {
        caption: 'Sample caption',
        headline: 'Sample headline',
        keywords: ['sports', 'outdoor'],
        creator: 'Jane Photographer',
        credit: 'Jane Photo Agency',
        city: 'New York',
        country: 'United States',
        jobIdentifier: 'JOB-001',
      },
      rating: 4,
      colorLabel: 'green',
    },
    sequence: 42,
    sessionDate: new Date('2024-03-15T14:32:45'),
  };
  return applyCodeReplacements(template, sampleCtx);
}
