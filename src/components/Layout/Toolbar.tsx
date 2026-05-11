import {
  FolderOpen, Download, ChevronDown, Grid3x3, List, Film,
  SlidersHorizontal, Search, Sun, Moon, Keyboard, Code2,
  Layers, Tag, HelpCircle, LayoutGrid,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useAppStore } from '../../store/useAppStore';
import { useFileSystem } from '../../hooks/useFileSystem';

export default function Toolbar() {
  const store = useAppStore();
  const { openFolder, loadDemoPhotos } = useFileSystem();
  const filtered = store.getFilteredPhotos();

  return (
    <div className="flex items-center gap-1 px-2 py-1.5 bg-pm-surface border-b border-pm-border flex-shrink-0 select-none" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}>
      {/* macOS traffic lights spacer */}
      <div className="w-16 flex-shrink-0 hidden mac:block" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties} />

      {/* Logo */}
      <div className="flex items-center gap-2 pr-3 border-r border-pm-border mr-1" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <div className="w-7 h-7 bg-pm-accent rounded flex items-center justify-center flex-shrink-0">
          <LayoutGrid size={14} className="text-white" />
        </div>
        <span className="font-semibold text-xs text-pm-text whitespace-nowrap">PM Plus</span>
      </div>

      {/* File */}
      <ToolbarGroup>
        <ToolbarBtn icon={FolderOpen} label="Open Folder" onClick={openFolder} tooltip="Open Folder (Ctrl+O)" />
        <ToolbarBtn icon={Download} label="Ingest" onClick={() => store.setIngestOpen(true)} tooltip="Ingest Photos (Ctrl+I)" accent />
      </ToolbarGroup>

      <Divider />

      {/* View mode */}
      <ToolbarGroup>
        <ToolbarBtn
          icon={Grid3x3} label="Grid"
          active={store.viewOptions.mode === 'grid'}
          onClick={() => store.setViewOptions({ mode: 'grid' })}
          tooltip="Grid View"
        />
        <ToolbarBtn
          icon={Film} label="Filmstrip"
          active={store.viewOptions.mode === 'filmstrip'}
          onClick={() => store.setViewOptions({ mode: 'filmstrip' })}
          tooltip="Filmstrip View"
        />
        <ToolbarBtn
          icon={List} label="List"
          active={store.viewOptions.mode === 'list'}
          onClick={() => store.setViewOptions({ mode: 'list' })}
          tooltip="List View"
        />
      </ToolbarGroup>

      <Divider />

      {/* Filters */}
      <ToolbarGroup>
        <FilterBtn />
      </ToolbarGroup>

      <Divider />

      {/* Stationery / Metadata */}
      <ToolbarGroup>
        <ToolbarBtn icon={Layers} label="Stationery" onClick={() => store.setStationeryOpen(true)} tooltip="Stationery Pad" />
        <ToolbarBtn icon={Tag} label="IPTC" onClick={() => { if (!store.showMetadataPanel) store.toggleMetadataPanel(); }} tooltip="Toggle Metadata Panel (Tab)" />
      </ToolbarGroup>

      <Divider />

      {/* Sort */}
      <SortDropdown />

      {/* Spacer */}
      <div className="flex-1" />

      {/* Search */}
      <div className="relative mr-1">
        <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-pm-muted pointer-events-none" />
        <input
          className="h-6 w-44 pl-6 pr-2 text-xs bg-pm-bg border border-pm-border rounded text-pm-text placeholder-pm-subtle focus:outline-none focus:border-pm-accent"
          placeholder="Search photos…"
          value={store.filterOptions.searchQuery}
          onChange={(e) => store.setFilterOptions({ searchQuery: e.target.value })}
        />
      </div>

      {/* Count */}
      <span className="text-2xs text-pm-muted whitespace-nowrap mr-2">
        {filtered.length} / {store.photos.length}
      </span>

      <Divider />

      {/* Utility */}
      <ToolbarGroup>
        <ToolbarBtn icon={Code2} label="Codes" onClick={() => store.setCodeRefOpen(true)} tooltip="Code Replacements (Ctrl+K)" />
        <ToolbarBtn icon={Keyboard} label="Keys" onClick={() => store.setShortcutsOpen(true)} tooltip="Keyboard Shortcuts (?)" />
        <ToolbarBtn
          icon={store.darkMode ? Sun : Moon}
          label={store.darkMode ? 'Light' : 'Dark'}
          onClick={() => store.toggleDarkMode()}
          tooltip="Toggle Dark Mode (Ctrl+T)"
        />
        <ToolbarBtn icon={HelpCircle} label="Demo" onClick={loadDemoPhotos} tooltip="Load Demo Gallery" />
      </ToolbarGroup>
    </div>
  );
}

function ToolbarGroup({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center gap-0.5">{children}</div>;
}

function Divider() {
  return <div className="w-px h-5 bg-pm-border mx-1" />;
}

interface TBtnProps {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  onClick?: () => void;
  active?: boolean;
  tooltip?: string;
  accent?: boolean;
}
function ToolbarBtn({ icon: Icon, label, onClick, active, tooltip, accent }: TBtnProps) {
  return (
    <button
      title={tooltip || label}
      onClick={onClick}
      className={clsx(
        'flex items-center gap-1 px-2 h-7 rounded text-xs transition-colors',
        active
          ? 'bg-pm-accent text-white'
          : accent
          ? 'bg-pm-accent/20 hover:bg-pm-accent/30 text-pm-accent border border-pm-accent/30'
          : 'hover:bg-pm-hover text-pm-muted hover:text-pm-text',
      )}
    >
      <Icon size={13} />
      <span className="hidden xl:inline">{label}</span>
    </button>
  );
}

function FilterBtn() {
  const store = useAppStore();
  const hasFilter =
    store.filterOptions.ratings.length > 0 ||
    store.filterOptions.labels.length > 0 ||
    store.filterOptions.flags.length > 0;

  return (
    <button
      title="Filter options"
      className={clsx(
        'flex items-center gap-1 px-2 h-7 rounded text-xs transition-colors',
        hasFilter ? 'bg-pm-accent text-white' : 'hover:bg-pm-hover text-pm-muted hover:text-pm-text',
      )}
      onClick={() => {
        if (hasFilter) store.clearFilters();
      }}
    >
      <SlidersHorizontal size={13} />
      <span className="hidden xl:inline">{hasFilter ? 'Clear Filters' : 'Filter'}</span>
      {hasFilter && (
        <span className="ml-1 bg-white/20 rounded-full w-4 h-4 flex items-center justify-center text-2xs leading-none">
          {store.filterOptions.ratings.length + store.filterOptions.labels.length + store.filterOptions.flags.length}
        </span>
      )}
    </button>
  );
}

function SortDropdown() {
  const store = useAppStore();
  const labels: Record<string, string> = { filename: 'Name', date: 'Date', size: 'Size', rating: 'Rating', label: 'Label' };
  return (
    <div className="flex items-center gap-0.5">
      <span className="text-2xs text-pm-muted mr-1 hidden xl:inline">Sort:</span>
      <select
        value={store.viewOptions.sortBy}
        onChange={(e) => store.setViewOptions({ sortBy: e.target.value as any })}
        className="h-6 text-xs bg-pm-bg border border-pm-border rounded text-pm-text px-1 focus:outline-none"
      >
        {Object.entries(labels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <button
        onClick={() => store.setViewOptions({ sortDesc: !store.viewOptions.sortDesc })}
        className="h-6 w-6 flex items-center justify-center rounded hover:bg-pm-hover text-pm-muted"
        title={store.viewOptions.sortDesc ? 'Descending' : 'Ascending'}
      >
        <ChevronDown size={12} className={clsx('transition-transform', store.viewOptions.sortDesc && 'rotate-180')} />
      </button>
    </div>
  );
}
