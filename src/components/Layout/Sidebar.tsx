import { Folder, FolderOpen, Star, Circle, Flag, Tag, Filter, X } from 'lucide-react';
import { clsx } from 'clsx';
import { useAppStore } from '../../store/useAppStore';
import type { Rating, ColorLabel, Flag as FlagType } from '../../types/photo';
import { COLOR_LABEL_COLORS, COLOR_LABEL_NAMES } from '../../utils/formatters';

export default function Sidebar() {
  const store = useAppStore();
  const filtered = store.getFilteredPhotos();

  const ratingCounts: Record<number, number> = {};
  const labelCounts: Record<string, number> = {};
  const flagCounts: Record<string, number> = { pick: 0, reject: 0, none: 0 };
  store.photos.forEach((p) => {
    ratingCounts[p.rating] = (ratingCounts[p.rating] || 0) + 1;
    labelCounts[p.colorLabel] = (labelCounts[p.colorLabel] || 0) + 1;
    flagCounts[p.flag] = (flagCounts[p.flag] || 0) + 1;
  });

  const toggleRating = (r: Rating) => {
    const { ratings } = store.filterOptions;
    store.setFilterOptions({
      ratings: ratings.includes(r) ? ratings.filter((x) => x !== r) : [...ratings, r],
    });
  };

  const toggleLabel = (l: ColorLabel) => {
    const { labels } = store.filterOptions;
    store.setFilterOptions({
      labels: labels.includes(l) ? labels.filter((x) => x !== l) : [...labels, l],
    });
  };

  const toggleFlag = (f: FlagType) => {
    const { flags } = store.filterOptions;
    store.setFilterOptions({
      flags: flags.includes(f) ? flags.filter((x) => x !== f) : [...flags, f],
    });
  };

  const hasFilters =
    store.filterOptions.ratings.length > 0 ||
    store.filterOptions.labels.length > 0 ||
    store.filterOptions.flags.length > 0;

  return (
    <div className="flex flex-col h-full bg-pm-surface border-r border-pm-border overflow-y-auto overflow-x-hidden w-48 flex-shrink-0 select-none">
      {/* Folders */}
      <SidebarSection title="Folders" icon={Folder}>
        {store.folders.length === 0 ? (
          <p className="text-2xs text-pm-subtle px-2 py-1">No folder open</p>
        ) : (
          store.folders.map((f) => (
            <div
              key={f.id}
              className={clsx(
                'flex items-center gap-2 px-2 py-1 rounded cursor-pointer text-xs',
                store.currentFolder?.id === f.id
                  ? 'bg-pm-accent text-white'
                  : 'text-pm-text hover:bg-pm-hover',
              )}
              onClick={() => store.setCurrentFolder(f)}
            >
              <FolderOpen size={13} className="flex-shrink-0" />
              <span className="truncate">{f.name}</span>
              <span className="ml-auto text-2xs opacity-60">{f.photoCount}</span>
            </div>
          ))
        )}
      </SidebarSection>

      {/* Filters */}
      <SidebarSection
        title="Filters"
        icon={Filter}
        action={hasFilters && (
          <button onClick={() => store.clearFilters()} className="text-2xs text-pm-accent hover:text-blue-300">
            <X size={10} />
          </button>
        )}
      >
        <div className="text-2xs text-pm-muted px-2 pb-0.5">
          Showing {filtered.length} of {store.photos.length}
        </div>

        {/* Ratings */}
        <div className="px-1 pt-1">
          <div className="text-2xs text-pm-subtle uppercase tracking-wide px-1 pb-0.5">Rating</div>
          {[5, 4, 3, 2, 1, 0].map((r) => {
            const count = ratingCounts[r] || 0;
            const active = store.filterOptions.ratings.includes(r as Rating);
            return (
              <button
                key={r}
                onClick={() => toggleRating(r as Rating)}
                className={clsx(
                  'w-full flex items-center gap-1.5 px-1 py-0.5 rounded text-xs transition-colors',
                  active ? 'bg-pm-accent/20 text-pm-accent' : 'hover:bg-pm-hover text-pm-text',
                )}
              >
                <span className="flex items-center gap-0.5">
                  {r === 0 ? (
                    <span className="text-pm-muted text-2xs">No rating</span>
                  ) : (
                    Array.from({ length: r }).map((_, i) => (
                      <Star key={i} size={9} className="fill-yellow-400 text-yellow-400" />
                    ))
                  )}
                </span>
                <span className="ml-auto text-2xs text-pm-muted">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Labels */}
        <div className="px-1 pt-1">
          <div className="text-2xs text-pm-subtle uppercase tracking-wide px-1 pb-0.5">Labels</div>
          {(['red', 'yellow', 'green', 'blue', 'purple', 'cyan', 'orange', 'pink', 'none'] as ColorLabel[]).map((label) => {
            const count = labelCounts[label] || 0;
            if (count === 0 && label !== 'none') return null;
            const active = store.filterOptions.labels.includes(label);
            return (
              <button
                key={label}
                onClick={() => toggleLabel(label)}
                className={clsx(
                  'w-full flex items-center gap-1.5 px-1 py-0.5 rounded text-xs transition-colors',
                  active ? 'bg-pm-accent/20 text-pm-accent' : 'hover:bg-pm-hover text-pm-text',
                )}
              >
                <Circle
                  size={9}
                  style={{ fill: COLOR_LABEL_COLORS[label], color: COLOR_LABEL_COLORS[label] }}
                  className={label === 'none' ? 'text-pm-subtle fill-transparent border' : ''}
                />
                <span className="text-xs">{COLOR_LABEL_NAMES[label]}</span>
                <span className="ml-auto text-2xs text-pm-muted">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Flags */}
        <div className="px-1 pt-1 pb-1">
          <div className="text-2xs text-pm-subtle uppercase tracking-wide px-1 pb-0.5">Flags</div>
          {([
            { key: 'pick',   label: 'Picks',   color: 'text-green-400' },
            { key: 'reject', label: 'Rejects', color: 'text-red-400'   },
            { key: 'none',   label: 'Unflagged', color: 'text-pm-muted' },
          ] as { key: FlagType; label: string; color: string }[]).map(({ key, label, color }) => {
            const count = flagCounts[key] || 0;
            const active = store.filterOptions.flags.includes(key);
            return (
              <button
                key={key}
                onClick={() => toggleFlag(key)}
                className={clsx(
                  'w-full flex items-center gap-1.5 px-1 py-0.5 rounded text-xs transition-colors',
                  active ? 'bg-pm-accent/20 text-pm-accent' : 'hover:bg-pm-hover text-pm-text',
                )}
              >
                <Flag size={9} className={color} />
                <span>{label}</span>
                <span className="ml-auto text-2xs text-pm-muted">{count}</span>
              </button>
            );
          })}
        </div>
      </SidebarSection>

      {/* Quick stats */}
      <SidebarSection title="Selection" icon={Tag}>
        <div className="px-2 py-1 space-y-0.5">
          <StatRow label="Total" value={store.photos.length} />
          <StatRow label="Selected" value={store.selectedIds.size} />
          <StatRow label="Picks" value={flagCounts.pick} />
          <StatRow label="Rejects" value={flagCounts.reject} />
        </div>
      </SidebarSection>
    </div>
  );
}

function SidebarSection({
  title, icon: Icon, children, action,
}: {
  title: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="border-b border-pm-border">
      <div className="flex items-center justify-between px-2 py-1.5">
        <div className="flex items-center gap-1.5">
          <Icon size={11} className="text-pm-muted" />
          <span className="text-2xs font-semibold text-pm-muted uppercase tracking-wide">{title}</span>
        </div>
        {action}
      </div>
      <div className="pb-1">{children}</div>
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between text-xs">
      <span className="text-pm-muted">{label}</span>
      <span className="text-pm-text">{value}</span>
    </div>
  );
}
