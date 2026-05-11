import { Camera, Aperture, MapPin, HardDrive } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  formatAperture, formatFocalLength, formatFileSize, formatDate, formatDimensions,
} from '../../utils/formatters';

export default function EXIFPanel() {
  const store = useAppStore();
  const photo = store.focusedPhoto();

  if (!photo) {
    return (
      <div className="w-52 bg-pm-panel border-l border-pm-border flex items-center justify-center">
        <p className="text-pm-subtle text-xs text-center px-3">No photo selected</p>
      </div>
    );
  }

  const { exif } = photo;

  return (
    <div className="w-52 bg-pm-panel border-l border-pm-border overflow-y-auto flex-shrink-0">
      <div className="px-2 py-2 border-b border-pm-border">
        <span className="text-xs font-semibold text-pm-text">EXIF Data</span>
      </div>

      <div className="p-2 space-y-3 text-xs">
        {/* Camera */}
        <ExifGroup icon={Camera} title="Camera">
          <Row label="Make"    value={exif.make} />
          <Row label="Model"   value={exif.model} />
          <Row label="Lens"    value={exif.lens} />
          <Row label="Software" value={exif.software} />
        </ExifGroup>

        {/* Exposure */}
        <ExifGroup icon={Aperture} title="Exposure">
          <Row label="Aperture"     value={formatAperture(exif.aperture)} />
          <Row label="Shutter"      value={exif.shutterSpeed ? `${exif.shutterSpeed}s` : undefined} />
          <Row label="ISO"          value={exif.iso ? `ISO ${exif.iso}` : undefined} />
          <Row label="Focal Length" value={formatFocalLength(exif.focalLength)} />
          <Row label="Exp. Mode"    value={exif.exposureMode} />
          <Row label="White Bal."   value={exif.whiteBalance} />
          <Row label="Flash"        value={exif.flash} />
        </ExifGroup>

        {/* File */}
        <ExifGroup icon={HardDrive} title="File">
          <Row label="Filename"  value={photo.filename} mono />
          <Row label="Size"      value={formatFileSize(photo.size)} />
          <Row label="Dimensions" value={formatDimensions(photo.width, photo.height)} />
          <Row label="Color Space" value={exif.colorSpace} />
          <Row label="Date"      value={formatDate(exif.dateTimeOriginal)} />
        </ExifGroup>

        {/* GPS */}
        {exif.gps && (
          <ExifGroup icon={MapPin} title="GPS Location">
            <Row label="Latitude"  value={exif.gps.lat.toFixed(6)} mono />
            <Row label="Longitude" value={exif.gps.lng.toFixed(6)} mono />
            {exif.gps.altitude && <Row label="Altitude" value={`${exif.gps.altitude.toFixed(0)}m`} />}
            <div className="mt-1">
              <a
                href={`https://www.openstreetmap.org/?mlat=${exif.gps.lat}&mlon=${exif.gps.lng}&zoom=14`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-2xs text-pm-accent hover:text-blue-300 transition-colors"
              >
                View on map ↗
              </a>
            </div>
          </ExifGroup>
        )}
      </div>
    </div>
  );
}

function ExifGroup({
  icon: Icon, title, children,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-1 mb-1">
        <Icon size={11} className="text-pm-muted" />
        <span className="text-2xs font-semibold text-pm-muted uppercase tracking-wide">{title}</span>
      </div>
      <div className="space-y-0.5 pl-1">{children}</div>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value?: string | null; mono?: boolean }) {
  if (!value || value === '—') return null;
  return (
    <div className="flex justify-between gap-1">
      <span className="text-pm-subtle text-2xs flex-shrink-0">{label}</span>
      <span className={`text-pm-text text-2xs text-right truncate max-w-[120px] ${mono ? 'font-mono' : ''}`} title={value}>
        {value}
      </span>
    </div>
  );
}
