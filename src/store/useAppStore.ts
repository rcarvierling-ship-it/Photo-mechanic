import { create } from 'zustand';
import type {
  Photo, Folder, Rating, ColorLabel, Flag,
  ViewOptions, FilterOptions, StationeryPad, IngestSettings, IPTCData,
} from '../types/photo';
import { generateXMP, xmpPathForPhoto } from '../utils/xmpSidecar';

function persistXMP(photos: Photo[], ids: string[]) {
  if (typeof window === 'undefined' || !window.electron) return;
  for (const id of ids) {
    const photo = photos.find((p) => p.id === id);
    if (photo && !photo.path.startsWith('/demo')) {
      window.electron.writeFile(xmpPathForPhoto(photo.path), generateXMP(photo)).catch(() => {});
    }
  }
}

interface AppState {
  // Theme
  darkMode: boolean;
  toggleDarkMode: () => void;

  // Folders
  folders: Folder[];
  currentFolder: Folder | null;
  setFolders: (folders: Folder[]) => void;
  setCurrentFolder: (folder: Folder | null) => void;

  // Photos
  photos: Photo[];
  setPhotos: (photos: Photo[]) => void;
  addPhotos: (photos: Photo[]) => void;
  updatePhoto: (id: string, changes: Partial<Photo>) => void;
  updatePhotos: (ids: string[], changes: Partial<Photo>) => void;
  removePhotos: (ids: string[]) => void;

  // Selection
  selectedIds: Set<string>;
  lastSelectedId: string | null;
  selectPhoto: (id: string, multi?: boolean, range?: boolean) => void;
  selectAll: () => void;
  deselectAll: () => void;
  toggleSelection: (id: string) => void;
  selectedPhotos: () => Photo[];
  focusedPhoto: () => Photo | null;

  // View
  activePhotoId: string | null;
  setActivePhotoId: (id: string | null) => void;
  viewMode: 'browser' | 'viewer' | 'slideshow';
  setViewMode: (mode: 'browser' | 'viewer' | 'slideshow') => void;
  viewOptions: ViewOptions;
  setViewOptions: (opts: Partial<ViewOptions>) => void;

  // Filters
  filterOptions: FilterOptions;
  setFilterOptions: (opts: Partial<FilterOptions>) => void;
  clearFilters: () => void;

  // Stationery pads
  stationeryPads: StationeryPad[];
  activeStationeryId: string | null;
  addStationeryPad: (pad: StationeryPad) => void;
  updateStationeryPad: (id: string, changes: Partial<StationeryPad>) => void;
  removeStationeryPad: (id: string) => void;
  setActiveStationery: (id: string | null) => void;

  // UI panels
  showMetadataPanel: boolean;
  showSidebar: boolean;
  showEXIFPanel: boolean;
  toggleMetadataPanel: () => void;
  toggleSidebar: () => void;
  toggleEXIFPanel: () => void;

  // Dialogs
  ingestOpen: boolean;
  stationeryOpen: boolean;
  settingsOpen: boolean;
  shortcutsOpen: boolean;
  codeRefOpen: boolean;
  setIngestOpen: (v: boolean) => void;
  setStationeryOpen: (v: boolean) => void;
  setSettingsOpen: (v: boolean) => void;
  setShortcutsOpen: (v: boolean) => void;
  setCodeRefOpen: (v: boolean) => void;

  // Ingest
  ingestSettings: IngestSettings;
  setIngestSettings: (s: Partial<IngestSettings>) => void;
  ingestProgress: IngestProgress | null;
  setIngestProgress: (p: IngestProgress | null) => void;

  // Status
  statusMessage: string;
  setStatusMessage: (msg: string) => void;

  // Computed helpers
  getFilteredPhotos: () => Photo[];
  navigatePhoto: (direction: 'prev' | 'next') => void;
  applyRating: (ids: string[], rating: Rating) => void;
  applyLabel: (ids: string[], label: ColorLabel) => void;
  applyFlag: (ids: string[], flag: Flag) => void;
  applyStationery: (ids: string[], padId: string) => void;
  applyIPTC: (ids: string[], iptc: Partial<IPTCData>) => void;
}

export interface IngestProgress {
  stage: 'scanning' | 'copying' | 'verifying' | 'applying_metadata' | 'done' | 'error';
  total: number;
  copied: number;
  verified: number;
  currentFile: string;
  bytesTotal: number;
  bytesCopied: number;
  startTime: Date;
  errors: string[];
  speed: number;
}

const DEFAULT_VIEW_OPTIONS: ViewOptions = {
  mode: 'grid',
  thumbnailSize: 160,
  showFilenames: true,
  showMetadata: false,
  showRatings: true,
  showLabels: true,
  sortBy: 'date',
  sortDesc: false,
};

const DEFAULT_FILTER_OPTIONS: FilterOptions = {
  ratings: [],
  labels: [],
  flags: [],
  searchQuery: '',
  hasCaptions: null,
  hasKeywords: null,
};

const DEFAULT_INGEST: IngestSettings = {
  sourcePaths: [],
  primaryDest: '',
  secondaryDest: '',
  renameTemplate: '{YYYY}{MM}{DD}_{seq#4}',
  folderTemplate: '{YYYY}/{YYYY}-{MM}-{DD}',
  applyStationery: false,
  verifyTransfer: true,
  ejectAfter: false,
  deletAfterCopy: false,
  handleDuplicates: 'skip',
  fileTypes: ['jpg', 'jpeg', 'cr2', 'cr3', 'nef', 'arw', 'dng', 'png', 'tiff'],
  includeVideos: false,
  createContactSheet: false,
};

const DEFAULT_STATIONERY: StationeryPad[] = [
  {
    id: 'default',
    name: 'Default Template',
    iptc: {
      creator: '',
      copyright: `© ${new Date().getFullYear()}`,
      credit: '',
      keywords: [],
    },
  },
];

export const useAppStore = create<AppState>((set, get) => ({
  darkMode: true,
  toggleDarkMode: () => {
    const next = !get().darkMode;
    set({ darkMode: next });
    if (next) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  },

  folders: [],
  currentFolder: null,
  setFolders: (folders) => set({ folders }),
  setCurrentFolder: (currentFolder) => set({ currentFolder }),

  photos: [],
  setPhotos: (photos) => set({ photos }),
  addPhotos: (newPhotos) => set((s) => ({ photos: [...s.photos, ...newPhotos] })),
  updatePhoto: (id, changes) =>
    set((s) => ({ photos: s.photos.map((p) => (p.id === id ? { ...p, ...changes } : p)) })),
  updatePhotos: (ids, changes) =>
    set((s) => ({
      photos: s.photos.map((p) => (ids.includes(p.id) ? { ...p, ...changes } : p)),
    })),
  removePhotos: (ids) =>
    set((s) => ({ photos: s.photos.filter((p) => !ids.includes(p.id)) })),

  selectedIds: new Set(),
  lastSelectedId: null,
  selectPhoto: (id, multi = false, range = false) => {
    const { photos, selectedIds, lastSelectedId } = get();
    if (range && lastSelectedId) {
      const ids = photos.map((p) => p.id);
      const a = ids.indexOf(lastSelectedId);
      const b = ids.indexOf(id);
      const [lo, hi] = a < b ? [a, b] : [b, a];
      const rangeIds = ids.slice(lo, hi + 1);
      const next = new Set(multi ? selectedIds : new Set<string>());
      rangeIds.forEach((rid) => next.add(rid));
      set({ selectedIds: next, lastSelectedId: id });
    } else if (multi) {
      const next = new Set(selectedIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      set({ selectedIds: next, lastSelectedId: id });
    } else {
      set({ selectedIds: new Set([id]), lastSelectedId: id });
    }
  },
  selectAll: () => set((s) => ({ selectedIds: new Set(s.photos.map((p) => p.id)) })),
  deselectAll: () => set({ selectedIds: new Set(), lastSelectedId: null }),
  toggleSelection: (id) => {
    const { selectedIds } = get();
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    set({ selectedIds: next });
  },
  selectedPhotos: () => {
    const { photos, selectedIds } = get();
    return photos.filter((p) => selectedIds.has(p.id));
  },
  focusedPhoto: () => {
    const { photos, activePhotoId } = get();
    return photos.find((p) => p.id === activePhotoId) ?? null;
  },

  activePhotoId: null,
  setActivePhotoId: (id) => set({ activePhotoId: id }),
  viewMode: 'browser',
  setViewMode: (viewMode) => set({ viewMode }),
  viewOptions: DEFAULT_VIEW_OPTIONS,
  setViewOptions: (opts) => set((s) => ({ viewOptions: { ...s.viewOptions, ...opts } })),

  filterOptions: DEFAULT_FILTER_OPTIONS,
  setFilterOptions: (opts) => set((s) => ({ filterOptions: { ...s.filterOptions, ...opts } })),
  clearFilters: () => set({ filterOptions: DEFAULT_FILTER_OPTIONS }),

  stationeryPads: DEFAULT_STATIONERY,
  activeStationeryId: null,
  addStationeryPad: (pad) => set((s) => ({ stationeryPads: [...s.stationeryPads, pad] })),
  updateStationeryPad: (id, changes) =>
    set((s) => ({ stationeryPads: s.stationeryPads.map((p) => (p.id === id ? { ...p, ...changes } : p)) })),
  removeStationeryPad: (id) =>
    set((s) => ({ stationeryPads: s.stationeryPads.filter((p) => p.id !== id) })),
  setActiveStationery: (id) => set({ activeStationeryId: id }),

  showMetadataPanel: true,
  showSidebar: true,
  showEXIFPanel: false,
  toggleMetadataPanel: () => set((s) => ({ showMetadataPanel: !s.showMetadataPanel })),
  toggleSidebar: () => set((s) => ({ showSidebar: !s.showSidebar })),
  toggleEXIFPanel: () => set((s) => ({ showEXIFPanel: !s.showEXIFPanel })),

  ingestOpen: false,
  stationeryOpen: false,
  settingsOpen: false,
  shortcutsOpen: false,
  codeRefOpen: false,
  setIngestOpen: (v) => set({ ingestOpen: v }),
  setStationeryOpen: (v) => set({ stationeryOpen: v }),
  setSettingsOpen: (v) => set({ settingsOpen: v }),
  setShortcutsOpen: (v) => set({ shortcutsOpen: v }),
  setCodeRefOpen: (v) => set({ codeRefOpen: v }),

  ingestSettings: DEFAULT_INGEST,
  setIngestSettings: (s) => set((st) => ({ ingestSettings: { ...st.ingestSettings, ...s } })),
  ingestProgress: null,
  setIngestProgress: (p) => set({ ingestProgress: p }),

  statusMessage: 'Ready',
  setStatusMessage: (msg) => set({ statusMessage: msg }),

  getFilteredPhotos: () => {
    const { photos, filterOptions, viewOptions } = get();
    let result = [...photos];

    const { ratings, labels, flags, searchQuery, hasCaptions, hasKeywords } = filterOptions;

    if (ratings.length > 0) result = result.filter((p) => ratings.includes(p.rating));
    if (labels.length > 0) result = result.filter((p) => labels.includes(p.colorLabel));
    if (flags.length > 0) result = result.filter((p) => flags.includes(p.flag));
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter((p) =>
        p.filename.toLowerCase().includes(q) ||
        p.iptc.caption?.toLowerCase().includes(q) ||
        p.iptc.headline?.toLowerCase().includes(q) ||
        p.iptc.keywords?.some((k) => k.toLowerCase().includes(q)) ||
        p.iptc.creator?.toLowerCase().includes(q)
      );
    }
    if (hasCaptions === true) result = result.filter((p) => !!p.iptc.caption);
    if (hasCaptions === false) result = result.filter((p) => !p.iptc.caption);
    if (hasKeywords === true) result = result.filter((p) => (p.iptc.keywords?.length ?? 0) > 0);
    if (hasKeywords === false) result = result.filter((p) => (p.iptc.keywords?.length ?? 0) === 0);

    const { sortBy, sortDesc } = viewOptions;
    result.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'filename') cmp = a.filename.localeCompare(b.filename);
      else if (sortBy === 'date') cmp = (a.dateCreated?.getTime() ?? 0) - (b.dateCreated?.getTime() ?? 0);
      else if (sortBy === 'size') cmp = a.size - b.size;
      else if (sortBy === 'rating') cmp = a.rating - b.rating;
      else if (sortBy === 'label') cmp = a.colorLabel.localeCompare(b.colorLabel);
      return sortDesc ? -cmp : cmp;
    });
    return result;
  },

  navigatePhoto: (direction) => {
    const { photos, activePhotoId } = get();
    if (!photos.length) return;
    const filtered = get().getFilteredPhotos();
    const idx = filtered.findIndex((p) => p.id === activePhotoId);
    let next: number;
    if (direction === 'prev') next = idx <= 0 ? filtered.length - 1 : idx - 1;
    else next = idx >= filtered.length - 1 ? 0 : idx + 1;
    const nextPhoto = filtered[next];
    if (nextPhoto) {
      set({ activePhotoId: nextPhoto.id, selectedIds: new Set([nextPhoto.id]) });
    }
  },

  applyRating: (ids, rating) => {
    get().updatePhotos(ids, { rating });
    persistXMP(get().photos, ids);
  },
  applyLabel: (ids, label) => {
    get().updatePhotos(ids, { colorLabel: label });
    persistXMP(get().photos, ids);
  },
  applyFlag: (ids, flag) => {
    get().updatePhotos(ids, { flag });
    persistXMP(get().photos, ids);
  },
  applyIPTC: (ids, iptc) => {
    set((s) => ({
      photos: s.photos.map((p) =>
        ids.includes(p.id) ? { ...p, iptc: { ...p.iptc, ...iptc } } : p
      ),
    }));
    persistXMP(get().photos, ids);
  },
  applyStationery: (ids, padId) => {
    const pad = get().stationeryPads.find((p) => p.id === padId);
    if (!pad) return;
    get().applyIPTC(ids, pad.iptc);
    if (pad.applyRating !== undefined) get().applyRating(ids, pad.applyRating);
    if (pad.applyLabel !== undefined) get().applyLabel(ids, pad.applyLabel);
  },
}));
