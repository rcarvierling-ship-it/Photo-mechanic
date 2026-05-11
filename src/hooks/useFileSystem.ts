import { useCallback } from 'react';
import { useAppStore } from '../store/useAppStore';
import type { Photo, Folder } from '../types/photo';
import { generateThumbnail, isImageFile } from '../utils/thumbnailGenerator';
import { parseXMP, xmpPathForPhoto } from '../utils/xmpSidecar';
import exifr from 'exifr';

const isElectron = typeof window !== 'undefined' && typeof window.electron !== 'undefined';

let photoIdCounter = 0;
function nextId() {
  return `photo-${++photoIdCounter}-${Math.random().toString(36).slice(2, 8)}`;
}

// ─── EXIF parsing ─────────────────────────────────────────────────────────────

interface ParsedEXIF {
  make?: string; model?: string; lens?: string; focalLength?: number; aperture?: number;
  shutterSpeed?: string; iso?: number; exposureMode?: string; whiteBalance?: string;
  flash?: string; dateTimeOriginal?: Date; width?: number; height?: number;
  orientation?: number; gps?: { lat: number; lng: number; altitude?: number };
  colorSpace?: string; software?: string;
}
interface ParsedIPTC {
  headline?: string; caption?: string; keywords?: string[]; city?: string; state?: string;
  country?: string; countryCode?: string; creator?: string; credit?: string; source?: string;
  copyright?: string; jobIdentifier?: string; instructions?: string; title?: string;
}

async function parseEXIF(fileOrPath: File | string): Promise<{ exif: ParsedEXIF; iptc: ParsedIPTC }> {
  try {
    let raw: any;
    if (typeof fileOrPath === 'string' && isElectron) {
      // Read only the first 128 KB — EXIF/IPTC always lives at the start of the file.
      // This avoids loading a 50 MB RAW just to get metadata.
      const dataUrl = await window.electron.readFileChunk(fileOrPath, 131072);
      const base64 = dataUrl.split(',')[1] ?? dataUrl;
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      raw = await exifr.parse(bytes.buffer, { tiff: true, exif: true, gps: true, iptc: true } as any);
    } else if (fileOrPath instanceof File) {
      raw = await exifr.parse(fileOrPath, { tiff: true, exif: true, gps: true, iptc: true } as any);
    }
    if (!raw) return { exif: {}, iptc: {} };

    const exif: ParsedEXIF = {
      make: raw.Make, model: raw.Model, lens: raw.LensModel || raw.Lens,
      focalLength: raw.FocalLength, aperture: raw.FNumber || raw.ApertureValue,
      shutterSpeed: raw.ExposureTime
        ? raw.ExposureTime < 1 ? `1/${Math.round(1 / raw.ExposureTime)}` : `${raw.ExposureTime}`
        : undefined,
      iso: raw.ISO, exposureMode: raw.ExposureMode, whiteBalance: raw.WhiteBalance,
      flash: raw.Flash, dateTimeOriginal: raw.DateTimeOriginal,
      width: raw.ExifImageWidth || raw.ImageWidth,
      height: raw.ExifImageHeight || raw.ImageHeight,
      orientation: raw.Orientation,
      gps: raw.latitude && raw.longitude
        ? { lat: raw.latitude, lng: raw.longitude, altitude: raw.GPSAltitude }
        : undefined,
      colorSpace: raw.ColorSpace, software: raw.Software,
    };

    const iptc: ParsedIPTC = {
      headline: raw.Headline,
      caption: raw['Caption-Abstract'] || raw.ImageDescription || raw.Description,
      keywords: raw.Keywords ? (Array.isArray(raw.Keywords) ? raw.Keywords : [raw.Keywords]) : [],
      city: raw.City, state: raw['Province-State'],
      country: raw['Country-PrimaryLocationName'],
      countryCode: raw['Country-PrimaryLocationCode'],
      creator: raw.Creator || raw.Byline || raw.Artist,
      credit: raw.Credit, source: raw.Source,
      copyright: raw.CopyrightNotice || raw.Copyright,
      jobIdentifier: raw.OriginalTransmissionReference || raw.JobID,
      instructions: raw.SpecialInstructions, title: raw.ObjectName || raw.Title,
    };
    return { exif, iptc };
  } catch {
    return { exif: {}, iptc: {} };
  }
}

// ─── Thumbnail from any URL (localfile:// or data URL) ───────────────────────

async function generateThumbnailFromUrl(
  src: string, maxSize: number
): Promise<{ thumbnail: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const { naturalWidth: w, naturalHeight: h } = img;
      const scale = Math.min(maxSize / w, maxSize / h, 1);
      const tw = Math.round(w * scale);
      const th = Math.round(h * scale);
      const canvas = document.createElement('canvas');
      canvas.width = tw; canvas.height = th;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, tw, th);
      resolve({ thumbnail: canvas.toDataURL('image/jpeg', 0.85), width: w, height: h });
    };
    img.onerror = reject;
    img.src = src;
  });
}

// ─── Electron-native folder loading ──────────────────────────────────────────

async function loadFolderNative(dirPath: string): Promise<{ photos: Photo[]; folder: Folder }> {
  const entries = await window.electron.readDir(dirPath);
  const imageEntries = entries.filter((e) => e.isImage && !e.isDirectory);

  const photos: Photo[] = [];
  const CONCURRENCY = 6;

  for (let i = 0; i < imageEntries.length; i += CONCURRENCY) {
    const batch = imageEntries.slice(i, i + CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map(async (entry) => {
        try {
          const { exif, iptc } = await parseEXIF(entry.path);
          const localUrl = window.electron.toLocalFileUrl(entry.path);

          // Generate thumbnail using localfile:// URL — no IPC file transfer needed
          let thumbnail: string | undefined;
          let w: number | undefined, h: number | undefined;
          const previewableExts = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.heic', '.heif', '.avif']);
          if (previewableExts.has(entry.ext)) {
            try {
              const res = await generateThumbnailFromUrl(localUrl, 256);
              thumbnail = res.thumbnail; w = res.width; h = res.height;
            } catch {}
          }

          const photo: Photo = {
            id: nextId(),
            filename: entry.name,
            path: entry.path,
            localUrl,
            size: entry.size,
            dateModified: new Date(entry.mtime),
            dateCreated: exif.dateTimeOriginal || new Date(entry.mtime),
            thumbnail,
            width: w || exif.width,
            height: h || exif.height,
            exif,
            iptc,
            rating: 0,
            colorLabel: 'none',
            flag: 'none',
            selected: false,
          };

          // Load XMP sidecar if present — overrides embedded EXIF/IPTC
          const xmpContent = await window.electron.readTextFile(xmpPathForPhoto(entry.path));
          if (xmpContent) {
            const xmp = parseXMP(xmpContent);
            if (Object.keys(xmp.iptc).length) photo.iptc = { ...photo.iptc, ...xmp.iptc };
            if (xmp.rating !== undefined) photo.rating = xmp.rating;
            if (xmp.colorLabel) photo.colorLabel = xmp.colorLabel;
            if (xmp.flag) photo.flag = xmp.flag;
          }

          return photo;
        } catch {
          return null;
        }
      }),
    );
    batchResults.forEach((p) => { if (p) photos.push(p); });
  }

  photos.sort((a, b) => a.filename.localeCompare(b.filename));
  const folderName = dirPath.split(/[\\/]/).pop() || dirPath;
  const folder: Folder = {
    id: `folder-${Date.now()}`,
    name: folderName,
    path: dirPath,
    photoCount: photos.length,
  };
  return { photos, folder };
}

// ─── Browser folder loading (fallback) ───────────────────────────────────────

async function loadFolderBrowser(): Promise<{ photos: Photo[]; folder: Folder } | null> {
  if (!('showDirectoryPicker' in window)) {
    alert('Your browser does not support the File System Access API. Please use Chrome or Edge.');
    return null;
  }
  const dirHandle = await (window as any).showDirectoryPicker({ mode: 'read' });
  const photos: Photo[] = [];
  const promises: Promise<void>[] = [];

  for await (const [name, handle] of dirHandle.entries()) {
    if (handle.kind !== 'file' || !isImageFile(name)) continue;
    const p = (async () => {
      try {
        const file = await handle.getFile();
        const { exif, iptc } = await parseEXIF(file);
        let thumbnail: string | undefined;
        let width: number | undefined, height: number | undefined;
        const ext = name.split('.').pop()?.toLowerCase() || '';
        if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'].includes(ext)) {
          try {
            const res = await generateThumbnail(file, 256);
            thumbnail = res.thumbnail; width = res.width; height = res.height;
          } catch {}
        }
        photos.push({
          id: nextId(), filename: name, path: `${dirHandle.name}/${name}`,
          size: file.size, dateModified: new Date(file.lastModified),
          dateCreated: exif.dateTimeOriginal || new Date(file.lastModified),
          thumbnail, width: width || exif.width, height: height || exif.height,
          exif, iptc, rating: 0, colorLabel: 'none', flag: 'none', selected: false,
          fileHandle: handle as FileSystemFileHandle,
        });
      } catch {}
    })();
    promises.push(p);
  }
  await Promise.all(promises);
  photos.sort((a, b) => a.filename.localeCompare(b.filename));
  return {
    photos,
    folder: { id: `folder-${Date.now()}`, name: dirHandle.name, path: dirHandle.name, photoCount: photos.length, handle: dirHandle },
  };
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useFileSystem() {
  const store = useAppStore();

  const openFolder = useCallback(async () => {
    store.setStatusMessage('Opening folder…');
    try {
      if (isElectron) {
        const dirPath = await window.electron.openFolderDialog();
        if (!dirPath) { store.setStatusMessage('Ready'); return; }
        store.setStatusMessage(`Scanning ${dirPath}…`);
        const { photos, folder } = await loadFolderNative(dirPath);
        store.setFolders([folder]);
        store.setCurrentFolder(folder);
        store.setPhotos(photos);
        store.deselectAll();
        store.setActivePhotoId(photos[0]?.id ?? null);
        store.setStatusMessage(`Loaded ${photos.length} photos from ${folder.name}`);
      } else {
        const result = await loadFolderBrowser();
        if (!result) { store.setStatusMessage('Ready'); return; }
        const { photos, folder } = result;
        store.setFolders([folder]);
        store.setCurrentFolder(folder);
        store.setPhotos(photos);
        store.deselectAll();
        store.setActivePhotoId(photos[0]?.id ?? null);
        store.setStatusMessage(`Loaded ${photos.length} photos from ${folder.name}`);
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        store.setStatusMessage(`Error: ${err.message}`);
      } else {
        store.setStatusMessage('Ready');
      }
    }
  }, [store]);

  const loadDemoPhotos = useCallback(async () => {
    store.setStatusMessage('Loading demo gallery…');
    const demoPhotos: Photo[] = DEMO_PHOTOS.map((d, i) => ({
      id: `demo-${i}`,
      filename: d.filename,
      path: `/demo/${d.filename}`,
      size: d.size,
      dateModified: new Date(d.date),
      dateCreated: new Date(d.date),
      thumbnail: d.color,
      width: d.w,
      height: d.h,
      exif: {
        make: d.make, model: d.model, lens: d.lens, focalLength: d.focal,
        aperture: d.aperture, shutterSpeed: d.shutter, iso: d.iso,
        dateTimeOriginal: new Date(d.date), width: d.w, height: d.h, gps: d.gps,
      },
      iptc: {
        caption: d.caption, headline: d.headline, keywords: d.keywords,
        creator: d.creator, copyright: `© ${new Date(d.date).getFullYear()} ${d.creator}`,
        city: d.city, country: d.country, credit: d.credit,
      },
      rating: d.rating as any,
      colorLabel: d.label as any,
      flag: 'none',
      selected: false,
    }));
    const demoFolder: Folder = { id: 'demo', name: 'Demo Gallery', path: '/demo', photoCount: demoPhotos.length };
    store.setFolders([demoFolder]);
    store.setCurrentFolder(demoFolder);
    store.setPhotos(demoPhotos);
    store.setActivePhotoId(demoPhotos[0]?.id ?? null);
    store.setStatusMessage(`Loaded ${demoPhotos.length} demo photos`);
  }, [store]);

  const getFullResUrl = useCallback(async (photo: Photo): Promise<string> => {
    if (photo.localUrl) return photo.localUrl;
    if (photo.fullResUrl) return photo.fullResUrl;
    if (isElectron && photo.path && !photo.path.startsWith('/demo')) {
      return window.electron.toLocalFileUrl(photo.path);
    }
    if (photo.fileHandle) {
      const file = await photo.fileHandle.getFile();
      return URL.createObjectURL(file);
    }
    return photo.thumbnail || '';
  }, []);

  return { openFolder, loadDemoPhotos, getFullResUrl, isElectron };
}

// ─── Demo data ────────────────────────────────────────────────────────────────

const DEMO_PHOTOS = [
  { filename: 'DSC_0001.JPG', size: 8_200_000, date: '2024-03-15T08:32:10', make: 'Nikon', model: 'Z8', lens: 'NIKKOR Z 24-70mm f/2.8 S', focal: 35, aperture: 2.8, shutter: '1/500', iso: 200, w: 8256, h: 5504, caption: 'Golden hour light over the mountain peaks', headline: 'Mountain Sunrise', keywords: ['landscape', 'mountains', 'sunrise', 'golden hour'], creator: 'Alex Morgan', city: 'Denver', country: 'United States', credit: 'Alex Morgan Photography', rating: 5, label: 'green', gps: { lat: 39.7392, lng: -104.9903 }, color: 'linear-gradient(135deg, #f97316 0%, #eab308 100%)' },
  { filename: 'DSC_0002.JPG', size: 7_400_000, date: '2024-03-15T09:15:22', make: 'Nikon', model: 'Z8', lens: 'NIKKOR Z 70-200mm f/2.8 S', focal: 135, aperture: 4, shutter: '1/1000', iso: 400, w: 8256, h: 5504, caption: 'Eagles soaring above the canyon ridge', headline: 'Canyon Wildlife', keywords: ['wildlife', 'birds', 'eagle', 'nature'], creator: 'Alex Morgan', city: 'Grand Canyon', country: 'United States', credit: 'Alex Morgan Photography', rating: 4, label: 'blue', gps: { lat: 36.0544, lng: -112.1401 }, color: 'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)' },
  { filename: 'IMG_2847.CR3', size: 22_000_000, date: '2024-03-16T14:22:05', make: 'Canon', model: 'EOS R5', lens: 'RF 85mm f/1.2L USM', focal: 85, aperture: 1.4, shutter: '1/2000', iso: 100, w: 8192, h: 5464, caption: 'Portrait at the festival, soft bokeh background', headline: 'Festival Portrait', keywords: ['portrait', 'festival', 'bokeh', 'people'], creator: 'Sarah Chen', city: 'Austin', country: 'United States', credit: 'Chen Photography', rating: 5, label: 'red', gps: undefined, color: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)' },
  { filename: 'IMG_2848.CR3', size: 21_500_000, date: '2024-03-16T14:24:37', make: 'Canon', model: 'EOS R5', lens: 'RF 85mm f/1.2L USM', focal: 85, aperture: 1.4, shutter: '1/2000', iso: 100, w: 8192, h: 5464, caption: 'Street musician performing at dusk', headline: 'Street Music', keywords: ['street', 'music', 'dusk', 'culture'], creator: 'Sarah Chen', city: 'Austin', country: 'United States', credit: 'Chen Photography', rating: 3, label: 'yellow', gps: undefined, color: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)' },
  { filename: 'A7R5_0091.ARW', size: 35_000_000, date: '2024-03-17T06:05:44', make: 'Sony', model: 'A7R V', lens: 'FE 16-35mm f/2.8 GM', focal: 16, aperture: 8, shutter: '30s', iso: 50, w: 9504, h: 6336, caption: 'Milky Way arch over the desert, 30s exposure', headline: 'Milky Way', keywords: ['astrophotography', 'milky way', 'night sky', 'desert', 'stars'], creator: 'Jordan Lee', city: 'Moab', country: 'United States', credit: 'Lee Nightscapes', rating: 5, label: 'purple', gps: { lat: 38.5733, lng: -109.5498 }, color: 'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 40%, #7c3aed 100%)' },
  { filename: 'A7R5_0092.ARW', size: 33_000_000, date: '2024-03-17T06:18:12', make: 'Sony', model: 'A7R V', lens: 'FE 50mm f/1.4 GM', focal: 50, aperture: 2, shutter: '1/125', iso: 3200, w: 9504, h: 6336, caption: 'Campfire light illuminating the red rock formation', headline: 'Desert Camp', keywords: ['camping', 'desert', 'fire', 'adventure', 'night'], creator: 'Jordan Lee', city: 'Moab', country: 'United States', credit: 'Lee Nightscapes', rating: 4, label: 'orange', gps: { lat: 38.5820, lng: -109.5512 }, color: 'linear-gradient(135deg, #7c2d12 0%, #ea580c 60%, #fbbf24 100%)' },
  { filename: 'GFX100_0023.RAF', size: 52_000_000, date: '2024-03-18T11:44:30', make: 'Fujifilm', model: 'GFX100 II', lens: 'GF 110mm f/2 R LM WR', focal: 110, aperture: 2.8, shutter: '1/320', iso: 125, w: 11648, h: 8736, caption: 'Architectural detail of the Art Deco facade', headline: 'Architecture', keywords: ['architecture', 'art deco', 'building', 'detail', 'urban'], creator: 'Mia Torres', city: 'Chicago', country: 'United States', credit: 'Torres Architectural', rating: 4, label: 'cyan', gps: { lat: 41.8781, lng: -87.6298 }, color: 'linear-gradient(135deg, #0f766e 0%, #0284c7 100%)' },
  { filename: 'GFX100_0024.RAF', size: 51_500_000, date: '2024-03-18T12:10:05', make: 'Fujifilm', model: 'GFX100 II', lens: 'GF 23mm f/4 R LM WR', focal: 23, aperture: 5.6, shutter: '1/250', iso: 200, w: 11648, h: 8736, caption: 'Chicago skyline reflected in the river at noon', headline: 'Chicago Skyline', keywords: ['cityscape', 'skyline', 'reflection', 'chicago', 'river'], creator: 'Mia Torres', city: 'Chicago', country: 'United States', credit: 'Torres Architectural', rating: 3, label: 'none', gps: { lat: 41.8836, lng: -87.6268 }, color: 'linear-gradient(135deg, #1e40af 0%, #0891b2 100%)' },
  { filename: 'DJI_0145.DNG', size: 16_000_000, date: '2024-03-19T17:30:00', make: 'DJI', model: 'Air 3', lens: 'DJI 24mm', focal: 24, aperture: 1.7, shutter: '1/1600', iso: 100, w: 4056, h: 3040, caption: 'Aerial view of the coastal cliffs at golden hour', headline: 'Coastal Aerial', keywords: ['aerial', 'drone', 'coastal', 'cliffs', 'ocean', 'golden hour'], creator: 'Sam Rivera', city: 'Big Sur', country: 'United States', credit: 'Rivera Aerial', rating: 5, label: 'green', gps: { lat: 36.2704, lng: -121.8081 }, color: 'linear-gradient(135deg, #0369a1 0%, #065f46 60%, #d97706 100%)' },
  { filename: 'DJI_0146.DNG', size: 15_800_000, date: '2024-03-19T17:45:22', make: 'DJI', model: 'Air 3', lens: 'DJI 70mm', focal: 70, aperture: 2.8, shutter: '1/1000', iso: 100, w: 4056, h: 3040, caption: 'Waves crashing on sea stacks seen from above', headline: 'Sea Stacks Aerial', keywords: ['aerial', 'ocean', 'waves', 'sea stacks', 'nature'], creator: 'Sam Rivera', city: 'Big Sur', country: 'United States', credit: 'Rivera Aerial', rating: 4, label: 'blue', gps: { lat: 36.2715, lng: -121.8092 }, color: 'linear-gradient(135deg, #1e3a5f 0%, #0ea5e9 100%)' },
  { filename: 'LEICA_0012.DNG', size: 25_000_000, date: '2024-03-20T09:00:00', make: 'Leica', model: 'M11', lens: 'Summilux-M 35mm f/1.4 ASPH', focal: 35, aperture: 1.4, shutter: '1/250', iso: 200, w: 9528, h: 6328, caption: 'Quiet morning street in Paris, bakery just opening', headline: 'Paris Morning', keywords: ['street photography', 'paris', 'morning', 'france', 'lifestyle'], creator: 'Eva Blanc', city: 'Paris', country: 'France', credit: 'Blanc Street', rating: 5, label: 'yellow', gps: { lat: 48.8566, lng: 2.3522 }, color: 'linear-gradient(135deg, #78350f 0%, #d97706 50%, #fef3c7 100%)' },
  { filename: 'LEICA_0013.DNG', size: 24_500_000, date: '2024-03-20T09:22:15', make: 'Leica', model: 'M11', lens: 'APO-Summicron-M 50mm f/2 ASPH', focal: 50, aperture: 2, shutter: '1/500', iso: 400, w: 9528, h: 6328, caption: 'Children playing in front of the Eiffel Tower', headline: 'Eiffel Moment', keywords: ['street photography', 'paris', 'eiffel tower', 'children', 'travel'], creator: 'Eva Blanc', city: 'Paris', country: 'France', credit: 'Blanc Street', rating: 4, label: 'red', gps: { lat: 48.8584, lng: 2.2945 }, color: 'linear-gradient(135deg, #7f1d1d 0%, #dc2626 50%, #fca5a5 100%)' },
];
