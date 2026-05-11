export type ColorLabel =
  | 'none' | 'red' | 'yellow' | 'green' | 'blue' | 'purple' | 'cyan' | 'orange' | 'pink';

export type Flag = 'none' | 'pick' | 'reject';

export type Rating = 0 | 1 | 2 | 3 | 4 | 5;

export interface GPSCoords {
  lat: number;
  lng: number;
  altitude?: number;
}

export interface EXIFData {
  make?: string;
  model?: string;
  lens?: string;
  focalLength?: number;
  aperture?: number;
  shutterSpeed?: string;
  iso?: number;
  exposureMode?: string;
  whiteBalance?: string;
  flash?: string;
  dateTimeOriginal?: Date;
  width?: number;
  height?: number;
  orientation?: number;
  gps?: GPSCoords;
  colorSpace?: string;
  software?: string;
  bitDepth?: number;
  compression?: string;
  fileSize?: number;
}

export interface IPTCData {
  headline?: string;
  caption?: string;
  keywords?: string[];
  city?: string;
  state?: string;
  country?: string;
  countryCode?: string;
  creator?: string;
  creatorJobTitle?: string;
  creatorAddress?: string;
  creatorCity?: string;
  creatorState?: string;
  creatorPostalCode?: string;
  creatorCountry?: string;
  creatorPhone?: string;
  creatorEmail?: string;
  creatorWebsite?: string;
  credit?: string;
  source?: string;
  copyright?: string;
  rightsUsageTerms?: string;
  jobIdentifier?: string;
  instructions?: string;
  transmissionReference?: string;
  category?: string;
  supplementalCategories?: string[];
  urgency?: number;
  genre?: string[];
  scene?: string[];
  subjectCode?: string[];
  dateCreated?: string;
  timeCreated?: string;
  title?: string;
  editStatus?: string;
  event?: string;
  location?: string;
}

export interface Photo {
  id: string;
  filename: string;
  path: string;
  localUrl?: string;
  size: number;
  dateModified: Date;
  dateCreated: Date;
  thumbnail?: string;
  preview?: string;
  fullResUrl?: string;
  fileHandle?: FileSystemFileHandle;
  width?: number;
  height?: number;
  exif: EXIFData;
  iptc: IPTCData;
  rating: Rating;
  colorLabel: ColorLabel;
  flag: Flag;
  selected: boolean;
  duplicate?: boolean;
  duplicateOf?: string;
  hash?: string;
}

export interface Folder {
  id: string;
  name: string;
  path: string;
  photoCount: number;
  handle?: FileSystemDirectoryHandle;
  children?: Folder[];
}

export interface IngestSettings {
  sourcePaths: string[];
  primaryDest: string;
  secondaryDest?: string;
  renameTemplate: string;
  folderTemplate: string;
  applyStationery: boolean;
  stationeryId?: string;
  verifyTransfer: boolean;
  ejectAfter: boolean;
  deletAfterCopy: boolean;
  handleDuplicates: 'skip' | 'rename' | 'overwrite';
  fileTypes: string[];
  includeVideos: boolean;
  createContactSheet: boolean;
}

export interface StationeryPad {
  id: string;
  name: string;
  iptc: Partial<IPTCData>;
  applyRating?: Rating;
  applyLabel?: ColorLabel;
}

export interface ViewOptions {
  mode: 'grid' | 'list' | 'filmstrip';
  thumbnailSize: number;
  showFilenames: boolean;
  showMetadata: boolean;
  showRatings: boolean;
  showLabels: boolean;
  sortBy: 'filename' | 'date' | 'size' | 'rating' | 'label';
  sortDesc: boolean;
}

export interface FilterOptions {
  ratings: Rating[];
  labels: ColorLabel[];
  flags: Flag[];
  searchQuery: string;
  dateRange?: { from: Date; to: Date };
  hasCaptions: boolean | null;
  hasKeywords: boolean | null;
}
