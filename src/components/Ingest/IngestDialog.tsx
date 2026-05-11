import { useState } from 'react';
import {
  FolderOpen, HardDrive, RefreshCw, Settings, ChevronDown, ChevronRight,
  CheckCircle2, Copy, Shield, Play, Eye,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import Modal from '../Common/Modal';
import Button from '../Common/Button';
import { previewTemplate, applyCodeReplacements } from '../../utils/codeReplacements';
import { isImageFile, isVideoFile, generateThumbnail } from '../../utils/thumbnailGenerator';
import IngestProgress from './IngestProgress';
import type { Photo } from '../../types/photo';
import exifr from 'exifr';
import { join as joinPath } from './pathUtils';

const isElectron = typeof window !== 'undefined' && typeof window.electron !== 'undefined';

type IngestStage = 'settings' | 'preview' | 'running' | 'done';

// Represents a file to be ingested — works in both Electron and browser
interface IngestFile {
  name: string;
  size: number;
  lastModified: number;
  sourcePath: string; // full path (Electron) or blank (browser)
  fileHandle?: FileSystemFileHandle; // browser
  getFile: () => Promise<File>;
}

export default function IngestDialog() {
  const store = useAppStore();
  const s = store.ingestSettings;
  const [stage, setStage] = useState<IngestStage>('settings');

  // Electron: just track paths
  const [sourcePath, setSourcePath] = useState<string>('');
  const [destPath, setDestPath] = useState<string>('');
  const [dest2Path, setDest2Path] = useState<string>('');

  // Browser: directory handles
  const [sourceHandle, setSourceHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [destHandle, setDestHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [dest2Handle, setDest2Handle] = useState<FileSystemDirectoryHandle | null>(null);

  const [scanned, setScanned] = useState<IngestFile[]>([]);
  const [sections, setSections] = useState({ destination: true, rename: true, metadata: true, options: false });

  const renamePreview = previewTemplate(s.renameTemplate);
  const folderPreview = previewTemplate(s.folderTemplate);

  const hasSource = isElectron ? !!sourcePath : !!sourceHandle;
  const hasDest   = isElectron ? !!destPath   : !!destHandle;

  // ── Folder pickers ──────────────────────────────────────────────────────────
  const pickSource = async () => {
    if (isElectron) {
      const p = await window.electron.openFolderForIngest();
      if (p) { setSourcePath(p); store.setIngestSettings({ sourcePaths: [p] }); }
    } else {
      try {
        const h = await (window as any).showDirectoryPicker({ mode: 'read' });
        setSourceHandle(h);
        store.setIngestSettings({ sourcePaths: [h.name] });
      } catch {}
    }
  };

  const pickDest = async () => {
    if (isElectron) {
      const p = await window.electron.openFolderForDest('Select Primary Destination');
      if (p) { setDestPath(p); store.setIngestSettings({ primaryDest: p }); }
    } else {
      try {
        const h = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
        setDestHandle(h);
        store.setIngestSettings({ primaryDest: h.name });
      } catch {}
    }
  };

  const pickDest2 = async () => {
    if (isElectron) {
      const p = await window.electron.openFolderForDest('Select Backup Destination');
      if (p) { setDest2Path(p); store.setIngestSettings({ secondaryDest: p }); }
    } else {
      try {
        const h = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
        setDest2Handle(h);
        store.setIngestSettings({ secondaryDest: h.name });
      } catch {}
    }
  };

  // ── Scan source ─────────────────────────────────────────────────────────────
  const scanSource = async () => {
    const files: IngestFile[] = [];

    if (isElectron && sourcePath) {
      const entries = await window.electron.readDir(sourcePath);
      for (const entry of entries) {
        if (entry.isDirectory) continue;
        if (!entry.isImage && !(s.includeVideos && entry.isVideo)) continue;
        if (!s.fileTypes.some((ext) => entry.name.toLowerCase().endsWith(`.${ext}`))) continue;
        const path = entry.path;
        files.push({
          name: entry.name,
          size: entry.size,
          lastModified: entry.mtime,
          sourcePath: path,
          getFile: async () => {
            const dataUrl = await window.electron.readFileBase64(path);
            const base64 = dataUrl.split(',')[1] ?? dataUrl;
            const binary = atob(base64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            return new File([bytes], entry.name, { lastModified: entry.mtime });
          },
        });
      }
    } else if (sourceHandle) {
      for await (const [name, handle] of (sourceHandle as any).entries()) {
        if (handle.kind !== 'file') continue;
        if (!isImageFile(name) && !(s.includeVideos && isVideoFile(name))) continue;
        if (!s.fileTypes.some((ext) => name.toLowerCase().endsWith(`.${ext}`))) continue;
        const fh = handle as FileSystemFileHandle;
        const file = await fh.getFile();
        files.push({
          name, size: file.size, lastModified: file.lastModified, sourcePath: '',
          fileHandle: fh,
          getFile: () => fh.getFile(),
        });
      }
    }

    setScanned(files);
    setStage('preview');
  };

  // ── Run ingest ──────────────────────────────────────────────────────────────
  const startIngest = async () => {
    if ((!destPath && !destHandle) || scanned.length === 0) return;
    setStage('running');

    const totalBytes = scanned.reduce((a, f) => a + f.size, 0);
    store.setIngestProgress({
      stage: 'copying',
      total: scanned.length,
      copied: 0,
      verified: 0,
      currentFile: '',
      bytesTotal: totalBytes,
      bytesCopied: 0,
      startTime: new Date(),
      errors: [],
      speed: 0,
    });

    let copied = 0;
    let bytesCopied = 0;
    const errors: string[] = [];
    const newPhotos: Photo[] = [];
    const startTime = Date.now();

    for (let i = 0; i < scanned.length; i++) {
      const entry = scanned[i];
      try {
        const seq = i + 1;
        const file = await entry.getFile();
        const exifData = await exifr.parse(file, { tiff: true, exif: true } as any).catch(() => ({})) as any;
        const date = exifData?.DateTimeOriginal ? new Date(exifData.DateTimeOriginal) : new Date(entry.lastModified);

        const ctx = {
          photo: {
            filename: entry.name,
            exif: { make: exifData?.Make, model: exifData?.Model, lens: exifData?.LensModel, focalLength: exifData?.FocalLength, aperture: exifData?.FNumber, iso: exifData?.ISO, dateTimeOriginal: date },
            iptc: {},
            rating: 0 as const,
            colorLabel: 'none' as const,
          },
          sequence: seq,
          sessionDate: date,
        };

        const ext = entry.name.split('.').pop() || '';
        const newName = applyCodeReplacements(s.renameTemplate, ctx) + '.' + ext;
        const folderRel = applyCodeReplacements(s.folderTemplate, ctx);

        if (isElectron && destPath) {
          const destFull = joinPath(destPath, folderRel, newName);
          await window.electron.createDir(joinPath(destPath, folderRel));

          if (s.handleDuplicates === 'skip' && await window.electron.exists(destFull)) {
            store.setStatusMessage(`Skipped duplicate: ${newName}`);
          } else {
            await window.electron.copyFile(entry.sourcePath, destFull);

            // Verify transfer: compare file sizes
            if (s.verifyTransfer) {
              const destStat = await window.electron.getStats(destFull);
              if (destStat.size !== entry.size) {
                throw new Error(`Size mismatch: expected ${entry.size} bytes, got ${destStat.size}`);
              }
            }

            // Backup destination
            if (dest2Path) {
              const backupFull = joinPath(dest2Path, folderRel, newName);
              await window.electron.createDir(joinPath(dest2Path, folderRel));
              await window.electron.copyFile(entry.sourcePath, backupFull);
            }
          }
        } else if (destHandle) {
          const destDir = await getOrCreateSubDir(destHandle, folderRel);
          const destFile = await destDir.getFileHandle(newName, { create: true });
          const writable = await (destFile as any).createWritable();
          await writable.write(await file.arrayBuffer());
          await writable.close();

          // Browser backup destination
          if (dest2Handle) {
            const backupDir = await getOrCreateSubDir(dest2Handle, folderRel);
            const backupFile = await backupDir.getFileHandle(newName, { create: true });
            const backupWritable = await (backupFile as any).createWritable();
            await backupWritable.write(await file.arrayBuffer());
            await backupWritable.close();
          }
        }

        copied++;
        bytesCopied += entry.size;
        const elapsed = (Date.now() - startTime) / 1000;
        const speed = elapsed > 0 ? bytesCopied / elapsed : 0;

        store.setIngestProgress({
          stage: 'copying',
          total: scanned.length,
          copied,
          verified: 0,
          currentFile: entry.name,
          bytesTotal: totalBytes,
          bytesCopied,
          startTime: new Date(startTime),
          errors,
          speed,
        });

        // Build photo object
        let thumbnail: string | undefined;
        let w: number | undefined, h: number | undefined;
        try {
          const res = await generateThumbnail(file, 256);
          thumbnail = res.thumbnail; w = res.width; h = res.height;
        } catch {}

        const destFull = isElectron && destPath ? joinPath(destPath, folderRel, newName) : `${folderRel}/${newName}`;
        newPhotos.push({
          id: `ingest-${i}-${Date.now()}`,
          filename: newName,
          path: destFull,
          localUrl: isElectron && destPath ? window.electron.toLocalFileUrl(destFull) : undefined,
          size: entry.size,
          dateModified: new Date(entry.lastModified),
          dateCreated: date,
          thumbnail,
          width: w || exifData?.ExifImageWidth,
          height: h || exifData?.ExifImageHeight,
          exif: { make: exifData?.Make, model: exifData?.Model, lens: exifData?.LensModel, focalLength: exifData?.FocalLength, aperture: exifData?.FNumber, iso: exifData?.ISO, dateTimeOriginal: date, width: w, height: h },
          iptc: s.applyStationery && s.stationeryId
            ? { ...(store.stationeryPads.find((p) => p.id === s.stationeryId)?.iptc || {}) }
            : {},
          rating: 0,
          colorLabel: 'none',
          flag: 'none',
          selected: false,
        });
      } catch (err: any) {
        errors.push(`${entry.name}: ${err.message}`);
      }
    }

    // Delete originals after successful copy
    if (isElectron && s.deletAfterCopy && errors.length === 0) {
      store.setIngestProgress({
        stage: 'copying', total: scanned.length, copied, verified: copied,
        currentFile: 'Deleting originals…', bytesTotal: totalBytes, bytesCopied,
        startTime: new Date(startTime), errors, speed: 0,
      });
      for (const entry of scanned) {
        if (entry.sourcePath) {
          await window.electron.deleteFile(entry.sourcePath).catch(() => {});
        }
      }
    }

    // Eject source volume
    if (isElectron && s.ejectAfter && sourcePath) {
      await window.electron.ejectVolume(sourcePath).catch(() => {});
    }

    store.setIngestProgress({
      stage: 'done',
      total: scanned.length,
      copied,
      verified: s.verifyTransfer ? copied : 0,
      currentFile: '',
      bytesTotal: totalBytes,
      bytesCopied,
      startTime: new Date(startTime),
      errors,
      speed: 0,
    });

    store.addPhotos(newPhotos);
    store.setStatusMessage(`Ingest complete: ${copied} photos copied`);

    if (isElectron) {
      window.electron.notify('Ingest Complete', `${copied} photos copied successfully`);
    }

    setStage('done');
  };

  const close = () => {
    store.setIngestOpen(false);
    store.setIngestProgress(null);
    setStage('settings');
    setScanned([]);
  };

  const sourceLabel = isElectron ? (sourcePath || 'Click to select…') : (sourceHandle?.name || 'Click to select…');
  const destLabel   = isElectron ? (destPath   || 'Click to select…') : (destHandle?.name   || 'Click to select…');
  const dest2Label  = isElectron ? (dest2Path  || 'Optional backup…') : (dest2Handle?.name || 'Optional backup…');

  return (
    <Modal
      title="Ingest Photos"
      onClose={close}
      size="xl"
      noPad
      footer={
        stage === 'settings' ? (
          <>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button variant="primary" onClick={scanSource} disabled={!hasSource}>
              <Eye size={13} /> Scan &amp; Preview
            </Button>
          </>
        ) : stage === 'preview' ? (
          <>
            <Button variant="secondary" onClick={() => setStage('settings')}>Back</Button>
            <span className="text-xs text-pm-muted">{scanned.length} files ready</span>
            <Button variant="primary" onClick={startIngest} disabled={!hasDest}>
              <Play size={13} /> Start Ingest
            </Button>
          </>
        ) : stage === 'done' ? (
          <Button variant="primary" onClick={close}>Done</Button>
        ) : null
      }
    >
      <div className="flex h-[560px]">
        {/* Left: settings */}
        <div className="w-72 flex-shrink-0 border-r border-pm-border overflow-y-auto p-3 space-y-3">
          {/* Source */}
          <IngestSection title="Source" icon={HardDrive}>
            <div className="space-y-2">
              <div>
                <label className="text-2xs text-pm-muted block mb-0.5">Source Folder / Memory Card</label>
                <button onClick={pickSource} className="w-full flex items-center gap-2 px-2 py-1.5 bg-pm-bg border border-pm-border rounded text-xs text-left hover:border-pm-accent transition-colors">
                  <FolderOpen size={13} className="text-pm-muted flex-shrink-0" />
                  <span className={hasSource ? 'text-pm-text' : 'text-pm-subtle'}>{sourceLabel}</span>
                </button>
              </div>
              <div>
                <label className="text-2xs text-pm-muted block mb-0.5">File Types</label>
                <div className="flex flex-wrap gap-1">
                  {['jpg', 'cr3', 'cr2', 'nef', 'arw', 'dng', 'raf', 'png', 'tiff'].map((ext) => (
                    <label key={ext} className="flex items-center gap-0.5 text-2xs cursor-pointer">
                      <input type="checkbox" checked={s.fileTypes.includes(ext)} onChange={(e) => {
                        const next = e.target.checked ? [...s.fileTypes, ext] : s.fileTypes.filter((t) => t !== ext);
                        store.setIngestSettings({ fileTypes: next });
                      }} className="accent-pm-accent" />
                      <span className="text-pm-text uppercase">{ext}</span>
                    </label>
                  ))}
                </div>
                <label className="flex items-center gap-1 text-2xs mt-1 cursor-pointer">
                  <input type="checkbox" checked={s.includeVideos} onChange={(e) => store.setIngestSettings({ includeVideos: e.target.checked })} className="accent-pm-accent" />
                  <span className="text-pm-text">Include video files</span>
                </label>
              </div>
            </div>
          </IngestSection>

          {/* Destination */}
          <IngestSection title="Destination" icon={Copy} open={sections.destination} onToggle={() => setSections((s) => ({ ...s, destination: !s.destination }))}>
            <div className="space-y-2">
              <div>
                <label className="text-2xs text-pm-muted block mb-0.5">Primary Destination</label>
                <button onClick={pickDest} className="w-full flex items-center gap-2 px-2 py-1.5 bg-pm-bg border border-pm-border rounded text-xs text-left hover:border-pm-accent transition-colors">
                  <FolderOpen size={13} className="text-pm-muted flex-shrink-0" />
                  <span className={hasDest ? 'text-pm-text truncate' : 'text-pm-subtle'}>{destLabel}</span>
                </button>
              </div>
              <div>
                <label className="text-2xs text-pm-muted block mb-0.5">Backup Destination (optional)</label>
                <button onClick={pickDest2} className="w-full flex items-center gap-2 px-2 py-1.5 bg-pm-bg border border-pm-border rounded text-xs text-left hover:border-pm-accent transition-colors">
                  <FolderOpen size={13} className="text-pm-muted flex-shrink-0" />
                  <span className={dest2Label !== 'Optional backup…' ? 'text-pm-text truncate' : 'text-pm-subtle'}>{dest2Label}</span>
                </button>
              </div>
              <div>
                <label className="text-2xs text-pm-muted block mb-0.5">Folder Template</label>
                <input value={s.folderTemplate} onChange={(e) => store.setIngestSettings({ folderTemplate: e.target.value })} className="pm-input w-full font-mono text-2xs" />
                <p className="text-2xs text-pm-subtle mt-0.5">→ {folderPreview}</p>
              </div>
            </div>
          </IngestSection>

          {/* Rename */}
          <IngestSection title="Rename Files" icon={RefreshCw} open={sections.rename} onToggle={() => setSections((s) => ({ ...s, rename: !s.rename }))}>
            <div className="space-y-2">
              <div>
                <label className="text-2xs text-pm-muted block mb-0.5">Rename Template</label>
                <input value={s.renameTemplate} onChange={(e) => store.setIngestSettings({ renameTemplate: e.target.value })} className="pm-input w-full font-mono" />
                <p className="text-2xs text-pm-subtle mt-0.5">→ {renamePreview}.<em>ext</em></p>
              </div>
              <CodeButtons onClick={(code) => store.setIngestSettings({ renameTemplate: s.renameTemplate + code })} />
              <div>
                <label className="text-2xs text-pm-muted block mb-0.5">Duplicates</label>
                <select value={s.handleDuplicates} onChange={(e) => store.setIngestSettings({ handleDuplicates: e.target.value as any })} className="pm-input w-full">
                  <option value="skip">Skip</option>
                  <option value="rename">Auto-rename</option>
                  <option value="overwrite">Overwrite</option>
                </select>
              </div>
            </div>
          </IngestSection>

          {/* Metadata */}
          <IngestSection title="Metadata" icon={Settings} open={sections.metadata} onToggle={() => setSections((s) => ({ ...s, metadata: !s.metadata }))}>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" checked={s.applyStationery} onChange={(e) => store.setIngestSettings({ applyStationery: e.target.checked })} className="accent-pm-accent" />
                <span className="text-pm-text">Apply stationery pad</span>
              </label>
              {s.applyStationery && (
                <select value={s.stationeryId || ''} onChange={(e) => store.setIngestSettings({ stationeryId: e.target.value })} className="pm-input w-full">
                  <option value="">— Select pad —</option>
                  {store.stationeryPads.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              )}
            </div>
          </IngestSection>

          {/* Options */}
          <IngestSection title="Options" icon={Shield} open={sections.options} onToggle={() => setSections((s) => ({ ...s, options: !s.options }))}>
            <div className="space-y-2">
              <Checkbox label="Verify transfer" checked={s.verifyTransfer} onChange={(v) => store.setIngestSettings({ verifyTransfer: v })} />
              <Checkbox label="Eject source after copy" checked={s.ejectAfter} onChange={(v) => store.setIngestSettings({ ejectAfter: v })} />
              <Checkbox label="Delete originals after copy" checked={s.deletAfterCopy} onChange={(v) => store.setIngestSettings({ deletAfterCopy: v })} />
            </div>
          </IngestSection>
        </div>

        {/* Right: preview / progress */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {stage === 'settings' && (
            <div className="flex-1 flex items-center justify-center flex-col gap-3 text-pm-subtle">
              <HardDrive size={40} />
              <p className="text-sm">Configure settings then click Scan &amp; Preview</p>
              {!hasSource && <p className="text-xs text-red-400">← Select a source folder first</p>}
            </div>
          )}
          {stage === 'preview' && <IngestPreview files={scanned} />}
          {(stage === 'running' || stage === 'done') && <IngestProgress />}
        </div>
      </div>
    </Modal>
  );
}

function IngestSection({
  title, icon: Icon, children, open, onToggle,
}: {
  title: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  children: React.ReactNode;
  open?: boolean;
  onToggle?: () => void;
}) {
  const controlled = open !== undefined;
  return (
    <div className="border border-pm-border rounded">
      <button onClick={onToggle} className="w-full flex items-center gap-2 px-2 py-1.5 bg-pm-bg/50 hover:bg-pm-hover rounded-t text-left">
        <Icon size={12} className="text-pm-muted" />
        <span className="text-xs font-medium text-pm-text flex-1">{title}</span>
        {controlled && (open ? <ChevronDown size={11} className="text-pm-subtle" /> : <ChevronRight size={11} className="text-pm-subtle" />)}
      </button>
      {(!controlled || open) && <div className="p-2">{children}</div>}
    </div>
  );
}

function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-xs cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-pm-accent" />
      <span className="text-pm-text">{label}</span>
    </label>
  );
}

function CodeButtons({ onClick }: { onClick: (code: string) => void }) {
  const codes = ['{YYYY}', '{MM}', '{DD}', '{seq#4}', '{filename}', '{camera}'];
  return (
    <div className="flex flex-wrap gap-1">
      {codes.map((c) => (
        <button key={c} onClick={() => onClick(c)} className="text-2xs bg-pm-bg border border-pm-border rounded px-1 py-0.5 text-pm-accent hover:bg-pm-accent/10 font-mono transition-colors">{c}</button>
      ))}
    </div>
  );
}

function IngestPreview({ files }: { files: IngestFile[] }) {
  const store = useAppStore();
  const previewCount = Math.min(files.length, 100);
  return (
    <div className="flex-1 overflow-y-auto p-3">
      <div className="mb-3 flex items-center gap-2">
        <CheckCircle2 size={16} className="text-green-400" />
        <span className="text-sm text-pm-text font-medium">{files.length} files found</span>
      </div>
      <table className="w-full text-xs border-collapse">
        <thead className="sticky top-0 bg-pm-panel">
          <tr className="text-pm-muted">
            <th className="text-left py-1 px-2 border-b border-pm-border">#</th>
            <th className="text-left py-1 px-2 border-b border-pm-border">Source</th>
            <th className="text-left py-1 px-2 border-b border-pm-border">→ Renamed</th>
            <th className="text-left py-1 px-2 border-b border-pm-border">Size</th>
          </tr>
        </thead>
        <tbody>
          {files.slice(0, previewCount).map((f, i) => {
            const renamed = previewTemplate(store.ingestSettings.renameTemplate) + '.' + f.name.split('.').pop();
            return (
              <tr key={i} className="border-b border-pm-border/30 hover:bg-pm-hover">
                <td className="py-1 px-2 text-pm-subtle">{i + 1}</td>
                <td className="py-1 px-2 text-pm-muted font-mono">{f.name}</td>
                <td className="py-1 px-2 text-pm-text font-mono">{renamed}</td>
                <td className="py-1 px-2 text-pm-muted">{(f.size / 1e6).toFixed(1)} MB</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {files.length > previewCount && <p className="text-center text-pm-subtle text-xs mt-2">…and {files.length - previewCount} more</p>}
    </div>
  );
}

async function getOrCreateSubDir(root: FileSystemDirectoryHandle, path: string): Promise<FileSystemDirectoryHandle> {
  const parts = path.split('/').filter(Boolean);
  let dir = root;
  for (const part of parts) dir = await dir.getDirectoryHandle(part, { create: true });
  return dir;
}
