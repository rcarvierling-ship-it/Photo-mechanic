import { useAppStore } from '../../store/useAppStore';
import { CheckCircle2, AlertCircle, Loader2, Copy, Shield } from 'lucide-react';
import { formatFileSize, formatSpeed } from '../../utils/formatters';

export default function IngestProgress() {
  const { ingestProgress: p } = useAppStore();
  if (!p) return null;

  const pct = p.total > 0 ? (p.copied / p.total) * 100 : 0;
  const bytePct = p.bytesTotal > 0 ? (p.bytesCopied / p.bytesTotal) * 100 : 0;
  const elapsed = (Date.now() - p.startTime.getTime()) / 1000;
  const eta = p.speed > 0 ? (p.bytesTotal - p.bytesCopied) / p.speed : null;

  const stageIcon = {
    scanning: <Loader2 size={16} className="animate-spin text-pm-accent" />,
    copying:  <Copy size={16} className="text-pm-accent" />,
    verifying: <Shield size={16} className="text-yellow-400" />,
    applying_metadata: <Loader2 size={16} className="animate-spin text-pm-accent" />,
    done:  <CheckCircle2 size={16} className="text-green-400" />,
    error: <AlertCircle size={16} className="text-red-400" />,
  }[p.stage];

  const stageLabel = {
    scanning: 'Scanning files…',
    copying:  'Copying files…',
    verifying: 'Verifying copies…',
    applying_metadata: 'Applying metadata…',
    done:  'Ingest complete',
    error: 'Error during ingest',
  }[p.stage];

  return (
    <div className="flex-1 flex flex-col p-4 gap-4">
      {/* Stage header */}
      <div className="flex items-center gap-2">
        {stageIcon}
        <span className="text-sm font-medium text-pm-text">{stageLabel}</span>
      </div>

      {/* Main progress */}
      <div>
        <div className="flex justify-between text-xs text-pm-muted mb-1">
          <span>Files: {p.copied} / {p.total}</span>
          <span>{Math.round(pct)}%</span>
        </div>
        <div className="w-full h-3 bg-pm-bg rounded-full overflow-hidden">
          <div
            className="h-full bg-pm-accent rounded-full transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Bytes progress */}
      <div>
        <div className="flex justify-between text-xs text-pm-muted mb-1">
          <span>Data: {formatFileSize(p.bytesCopied)} / {formatFileSize(p.bytesTotal)}</span>
          <span>{Math.round(bytePct)}%</span>
        </div>
        <div className="w-full h-2 bg-pm-bg rounded-full overflow-hidden">
          <div
            className="h-full bg-green-500 rounded-full transition-all duration-200"
            style={{ width: `${bytePct}%` }}
          />
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Speed"   value={p.speed > 0 ? formatSpeed(p.speed) : '—'} />
        <StatCard label="Elapsed" value={`${Math.round(elapsed)}s`} />
        <StatCard label="ETA"     value={eta ? `${Math.round(eta)}s` : '—'} />
      </div>

      {/* Current file */}
      {p.currentFile && (
        <div className="bg-pm-bg border border-pm-border rounded px-3 py-2">
          <div className="text-2xs text-pm-muted mb-0.5">Current file</div>
          <div className="text-xs text-pm-text font-mono truncate">{p.currentFile}</div>
        </div>
      )}

      {/* Done summary */}
      {p.stage === 'done' && (
        <div className="bg-green-500/10 border border-green-500/20 rounded p-3">
          <div className="flex items-center gap-2 mb-1">
            <CheckCircle2 size={16} className="text-green-400" />
            <span className="text-sm font-medium text-green-400">Ingest Complete</span>
          </div>
          <div className="text-xs text-pm-muted space-y-0.5">
            <div>✓ {p.copied} photos copied successfully</div>
            <div>✓ {formatFileSize(p.bytesCopied)} transferred</div>
            <div>✓ Completed in {Math.round(elapsed)}s</div>
          </div>
        </div>
      )}

      {/* Errors */}
      {p.errors.length > 0 && (
        <div className="bg-red-500/10 border border-red-500/20 rounded p-3">
          <div className="flex items-center gap-2 mb-2">
            <AlertCircle size={14} className="text-red-400" />
            <span className="text-xs font-medium text-red-400">{p.errors.length} error(s)</span>
          </div>
          <div className="max-h-24 overflow-y-auto space-y-0.5">
            {p.errors.map((err, i) => (
              <div key={i} className="text-2xs text-red-300 font-mono">{err}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-pm-bg border border-pm-border rounded p-2 text-center">
      <div className="text-pm-muted text-2xs">{label}</div>
      <div className="text-pm-text text-sm font-medium mt-0.5">{value}</div>
    </div>
  );
}
