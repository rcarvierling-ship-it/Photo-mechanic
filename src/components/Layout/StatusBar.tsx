import { useAppStore } from '../../store/useAppStore';
import { formatFileSize } from '../../utils/formatters';
import { HardDrive, ImageIcon, Star, Clock } from 'lucide-react';

export default function StatusBar() {
  const { photos, selectedIds, statusMessage, currentFolder } = useAppStore();

  const selected = Array.from(selectedIds).map((id) => photos.find((p) => p.id === id)).filter(Boolean);
  const totalSize = selected.length > 0
    ? selected.reduce((acc, p) => acc + (p?.size || 0), 0)
    : photos.reduce((acc, p) => acc + p.size, 0);

  const avgRating =
    selected.length > 0
      ? selected.reduce((acc, p) => acc + (p?.rating || 0), 0) / selected.length
      : null;

  return (
    <div className="flex items-center gap-4 px-3 py-1 bg-pm-surface border-t border-pm-border text-2xs text-pm-muted flex-shrink-0 select-none">
      <span className="text-pm-text">{statusMessage}</span>
      <div className="flex-1" />

      {currentFolder && (
        <StatusItem icon={HardDrive}>
          {currentFolder.name}
        </StatusItem>
      )}

      <StatusItem icon={ImageIcon}>
        {selectedIds.size > 0 ? `${selectedIds.size} selected` : `${photos.length} photos`}
      </StatusItem>

      <StatusItem icon={HardDrive}>
        {formatFileSize(totalSize)}
      </StatusItem>

      {avgRating !== null && (
        <StatusItem icon={Star}>
          {avgRating.toFixed(1)} avg rating
        </StatusItem>
      )}

      <StatusItem icon={Clock}>
        {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </StatusItem>
    </div>
  );
}

function StatusItem({ icon: Icon, children }: { icon: React.ComponentType<{ size?: number }>; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1">
      <Icon size={10} />
      <span>{children}</span>
    </div>
  );
}
