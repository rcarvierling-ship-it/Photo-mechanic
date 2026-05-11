import { useState } from 'react';
import { Plus, Trash2, Play, Check, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import type { StationeryPad as SPad } from '../../types/photo';
import Modal from '../Common/Modal';
import Button from '../Common/Button';

export default function StationeryPadDialog() {
  const store = useAppStore();
  const [editing, setEditing] = useState<SPad | null>(null);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  const selectedArr = Array.from(store.selectedIds);
  const targets = selectedArr.length > 0
    ? selectedArr
    : store.activePhotoId ? [store.activePhotoId] : [];

  const applyPad = (pad: SPad) => {
    if (targets.length === 0) return;
    store.applyStationery(targets, pad.id);
    store.setActiveStationery(pad.id);
    store.setStatusMessage(`Applied "${pad.name}" to ${targets.length} photo(s)`);
  };

  const deletePad = (id: string) => {
    if (confirm('Delete this stationery pad?')) {
      store.removeStationeryPad(id);
    }
  };

  const createNew = () => {
    if (!newName.trim()) return;
    const pad: SPad = {
      id: `pad-${Date.now()}`,
      name: newName.trim(),
      iptc: {},
    };
    store.addStationeryPad(pad);
    setEditing(pad);
    setNewName('');
    setCreating(false);
  };

  return (
    <Modal title="Stationery Pads" onClose={() => store.setStationeryOpen(false)} size="lg"
      footer={<Button variant="secondary" onClick={() => store.setStationeryOpen(false)}>Close</Button>}
    >
      <div className="flex gap-4 h-[480px]">
        {/* Pad list */}
        <div className="w-48 flex flex-col gap-2 flex-shrink-0">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-pm-text">Saved Pads</span>
            <button
              onClick={() => setCreating(true)}
              className="p-1 rounded hover:bg-pm-hover text-pm-muted hover:text-pm-text transition-colors"
              title="New stationery pad"
            >
              <Plus size={13} />
            </button>
          </div>

          {creating && (
            <div className="flex gap-1">
              <input
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') createNew(); if (e.key === 'Escape') setCreating(false); }}
                className="pm-input flex-1 text-xs"
                placeholder="Pad name…"
              />
              <button onClick={createNew} className="text-green-400 hover:text-green-300"><Check size={13} /></button>
              <button onClick={() => setCreating(false)} className="text-pm-muted hover:text-pm-text"><X size={13} /></button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto space-y-0.5">
            {store.stationeryPads.map((pad) => (
              <div
                key={pad.id}
                className={`flex items-center gap-1 px-2 py-1.5 rounded cursor-pointer group text-xs ${
                  editing?.id === pad.id ? 'bg-pm-accent/20 text-pm-accent' : 'hover:bg-pm-hover text-pm-text'
                }`}
                onClick={() => setEditing(pad)}
              >
                <span className="flex-1 truncate">{pad.name}</span>
                <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => { e.stopPropagation(); applyPad(pad); }}
                    title={`Apply to ${targets.length} photo(s)`}
                    className="p-0.5 rounded hover:bg-pm-accent/20 text-pm-muted hover:text-pm-accent"
                    disabled={targets.length === 0}
                  >
                    <Play size={11} />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); deletePad(pad.id); }}
                    className="p-0.5 rounded hover:bg-red-500/20 text-pm-muted hover:text-red-400"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pad editor */}
        <div className="flex-1 overflow-y-auto">
          {editing ? (
            <PadEditor
              pad={editing}
              onSave={(changes) => {
                store.updateStationeryPad(editing.id, changes);
                setEditing({ ...editing, ...changes });
              }}
            />
          ) : (
            <div className="flex items-center justify-center h-full text-pm-subtle text-sm">
              Select a pad to edit
            </div>
          )}
        </div>
      </div>

      {targets.length > 0 && (
        <div className="mt-3 p-2 bg-pm-accent/10 border border-pm-accent/20 rounded text-xs text-pm-accent">
          {targets.length} photo{targets.length !== 1 ? 's' : ''} selected — click ▶ on a pad to apply
        </div>
      )}
    </Modal>
  );
}

function PadEditor({ pad, onSave }: { pad: SPad; onSave: (c: Partial<SPad>) => void }) {
  const [iptc, setIptc] = useState(pad.iptc);
  const [name, setName] = useState(pad.name);

  const update = (key: string, val: any) => {
    const next = { ...iptc, [key]: val };
    setIptc(next);
    onSave({ iptc: next });
  };

  const updateName = (n: string) => { setName(n); onSave({ name: n }); };

  const fields: Array<{ key: string; label: string; type?: string; rows?: number }> = [
    { key: 'headline',          label: 'Headline' },
    { key: 'caption',           label: 'Caption',    rows: 3 },
    { key: 'creator',           label: 'Creator' },
    { key: 'creatorJobTitle',   label: 'Job Title' },
    { key: 'credit',            label: 'Credit' },
    { key: 'source',            label: 'Source' },
    { key: 'copyright',         label: 'Copyright' },
    { key: 'rightsUsageTerms',  label: 'Usage Terms', rows: 2 },
    { key: 'city',              label: 'City' },
    { key: 'state',             label: 'State' },
    { key: 'country',           label: 'Country' },
    { key: 'countryCode',       label: 'Country Code' },
    { key: 'jobIdentifier',     label: 'Job ID' },
    { key: 'instructions',      label: 'Instructions', rows: 2 },
  ];

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-2xs text-pm-muted mb-0.5">Pad Name</label>
        <input
          value={name}
          onChange={(e) => updateName(e.target.value)}
          className="pm-input w-full font-medium"
        />
      </div>
      <hr className="border-pm-border" />
      <div className="grid grid-cols-2 gap-2">
        {fields.map(({ key, label, rows }) => (
          <div key={key} className={rows ? 'col-span-2' : ''}>
            <label className="block text-2xs text-pm-muted mb-0.5">{label}</label>
            {rows ? (
              <textarea
                value={(iptc as any)[key] || ''}
                onChange={(e) => update(key, e.target.value)}
                className="pm-input w-full resize-none"
                rows={rows}
                placeholder={`${label}…`}
              />
            ) : (
              <input
                value={(iptc as any)[key] || ''}
                onChange={(e) => update(key, e.target.value)}
                className="pm-input w-full"
                placeholder={`${label}…`}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
