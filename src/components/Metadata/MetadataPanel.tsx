import { useState, useEffect } from 'react';
import { Save, RotateCcw, Copy, Clipboard, ChevronDown, ChevronRight, Plus, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import type { IPTCData } from '../../types/photo';
import RatingStars from '../Common/RatingStars';
import { COLOR_LABEL_COLORS, COLOR_LABEL_NAMES } from '../../utils/formatters';
import type { Rating, ColorLabel, Flag } from '../../types/photo';

export default function MetadataPanel() {
  const store = useAppStore();
  const photo = store.focusedPhoto();
  const selectedArr = Array.from(store.selectedIds);
  const isMulti = selectedArr.length > 1;
  const targets = isMulti ? selectedArr : photo ? [photo.id] : [];

  const [iptc, setIptc] = useState<Partial<IPTCData>>(photo?.iptc ?? {});
  const [dirty, setDirty] = useState(false);
  const [clipboard, setClipboard] = useState<Partial<IPTCData> | null>(null);
  const [sections, setSections] = useState({
    rating: true,
    description: true,
    creator: true,
    location: true,
    rights: false,
    job: false,
  });

  useEffect(() => {
    if (!isMulti && photo) {
      setIptc(photo.iptc);
      setDirty(false);
    }
  }, [photo?.id, isMulti]);

  const update = (key: keyof IPTCData, val: any) => {
    setIptc((prev) => ({ ...prev, [key]: val }));
    setDirty(true);
  };

  const save = () => {
    store.applyIPTC(targets, iptc);
    setDirty(false);
    store.setStatusMessage(`Metadata saved to ${targets.length} photo(s)`);
  };

  const revert = () => {
    if (!photo) return;
    setIptc(photo.iptc);
    setDirty(false);
  };

  const copyAll = () => setClipboard({ ...iptc });
  const pasteAll = () => {
    if (!clipboard) return;
    setIptc((prev) => ({ ...prev, ...clipboard }));
    setDirty(true);
  };

  const toggleSection = (key: keyof typeof sections) =>
    setSections((s) => ({ ...s, [key]: !s[key] }));

  if (!photo && targets.length === 0) {
    return (
      <div className="w-64 bg-pm-panel border-l border-pm-border flex items-center justify-center">
        <p className="text-pm-subtle text-xs text-center px-4">
          Select a photo to edit metadata
        </p>
      </div>
    );
  }

  return (
    <div className="w-64 bg-pm-panel border-l border-pm-border flex flex-col flex-shrink-0 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-2 border-b border-pm-border flex-shrink-0">
        <div>
          <span className="text-xs font-semibold text-pm-text">IPTC / XMP</span>
          {isMulti && <span className="ml-1 text-2xs text-pm-muted">({selectedArr.length} photos)</span>}
        </div>
        <div className="flex items-center gap-1">
          <button onClick={copyAll} title="Copy metadata" className="p-1 rounded hover:bg-pm-hover text-pm-muted hover:text-pm-text transition-colors">
            <Copy size={12} />
          </button>
          <button onClick={pasteAll} disabled={!clipboard} title="Paste metadata" className="p-1 rounded hover:bg-pm-hover text-pm-muted hover:text-pm-text disabled:opacity-30 transition-colors">
            <Clipboard size={12} />
          </button>
          <button onClick={revert} disabled={!dirty} title="Revert changes" className="p-1 rounded hover:bg-pm-hover text-pm-muted hover:text-pm-text disabled:opacity-30 transition-colors">
            <RotateCcw size={12} />
          </button>
          <button
            onClick={save}
            disabled={!dirty && targets.length === 0}
            title="Save metadata (Ctrl+S)"
            className={`p-1 rounded transition-colors text-xs ${dirty ? 'bg-pm-accent text-white hover:bg-blue-600' : 'hover:bg-pm-hover text-pm-muted hover:text-pm-text'}`}
          >
            <Save size={12} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Rating & Label */}
        <Section title="Rating & Labels" open={sections.rating} onToggle={() => toggleSection('rating')}>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-2xs text-pm-muted">Rating</span>
              <RatingStars
                rating={(!isMulti && photo?.rating) || 0}
                size={14}
                onChange={(r: Rating) => {
                  store.applyRating(targets, r);
                }}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-2xs text-pm-muted">Label</span>
              <div className="flex gap-1">
                {(['none', 'red', 'yellow', 'green', 'blue', 'purple'] as ColorLabel[]).map((l) => (
                  <button
                    key={l}
                    title={COLOR_LABEL_NAMES[l]}
                    onClick={() => store.applyLabel(targets, l)}
                    className={`w-4 h-4 rounded-full border transition-all ${
                      (!isMulti && photo?.colorLabel === l) ? 'ring-1 ring-white scale-125' : 'opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: COLOR_LABEL_COLORS[l], borderColor: l === 'none' ? '#555' : COLOR_LABEL_COLORS[l] }}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-2xs text-pm-muted">Flag</span>
              <div className="flex gap-1">
                {([
                  { key: 'pick',   label: 'P', color: 'text-green-400 hover:bg-green-400/20' },
                  { key: 'none',   label: 'U', color: 'text-pm-muted hover:bg-pm-hover' },
                  { key: 'reject', label: 'X', color: 'text-red-400 hover:bg-red-400/20' },
                ] as { key: Flag; label: string; color: string }[]).map(({ key, label, color }) => (
                  <button
                    key={key}
                    onClick={() => store.applyFlag(targets, key)}
                    title={`Flag: ${key}`}
                    className={`w-6 h-5 rounded text-2xs font-bold transition-colors ${color} ${
                      !isMulti && photo?.flag === key ? 'ring-1 ring-current' : ''
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Section>

        {/* Description */}
        <Section title="Description" open={sections.description} onToggle={() => toggleSection('description')}>
          <div className="space-y-2">
            <Field label="Headline">
              <input
                value={iptc.headline || ''}
                onChange={(e) => update('headline', e.target.value)}
                className="pm-input"
                placeholder="Headline"
              />
            </Field>
            <Field label="Caption">
              <textarea
                value={iptc.caption || ''}
                onChange={(e) => update('caption', e.target.value)}
                className="pm-input resize-none"
                rows={3}
                placeholder="Caption/Description"
              />
            </Field>
            <Field label="Keywords">
              <KeywordsEditor
                keywords={iptc.keywords || []}
                onChange={(kw) => update('keywords', kw)}
              />
            </Field>
            <Field label="Job ID">
              <input
                value={iptc.jobIdentifier || ''}
                onChange={(e) => update('jobIdentifier', e.target.value)}
                className="pm-input"
                placeholder="Job identifier"
              />
            </Field>
            <Field label="Instructions">
              <textarea
                value={iptc.instructions || ''}
                onChange={(e) => update('instructions', e.target.value)}
                className="pm-input resize-none"
                rows={2}
                placeholder="Special instructions"
              />
            </Field>
          </div>
        </Section>

        {/* Creator */}
        <Section title="Creator / Contact" open={sections.creator} onToggle={() => toggleSection('creator')}>
          <div className="space-y-2">
            <Field label="Creator">
              <input value={iptc.creator || ''} onChange={(e) => update('creator', e.target.value)} className="pm-input" placeholder="Photographer name" />
            </Field>
            <Field label="Job Title">
              <input value={iptc.creatorJobTitle || ''} onChange={(e) => update('creatorJobTitle', e.target.value)} className="pm-input" placeholder="Job title" />
            </Field>
            <Field label="Email">
              <input value={iptc.creatorEmail || ''} onChange={(e) => update('creatorEmail', e.target.value)} className="pm-input" placeholder="Email" type="email" />
            </Field>
            <Field label="Phone">
              <input value={iptc.creatorPhone || ''} onChange={(e) => update('creatorPhone', e.target.value)} className="pm-input" placeholder="Phone" />
            </Field>
            <Field label="Website">
              <input value={iptc.creatorWebsite || ''} onChange={(e) => update('creatorWebsite', e.target.value)} className="pm-input" placeholder="Website" />
            </Field>
            <Field label="Credit">
              <input value={iptc.credit || ''} onChange={(e) => update('credit', e.target.value)} className="pm-input" placeholder="Credit line" />
            </Field>
            <Field label="Source">
              <input value={iptc.source || ''} onChange={(e) => update('source', e.target.value)} className="pm-input" placeholder="Source" />
            </Field>
          </div>
        </Section>

        {/* Location */}
        <Section title="Location" open={sections.location} onToggle={() => toggleSection('location')}>
          <div className="space-y-2">
            <Field label="Location">
              <input value={iptc.location || ''} onChange={(e) => update('location', e.target.value)} className="pm-input" placeholder="Sub-location" />
            </Field>
            <Field label="City">
              <input value={iptc.city || ''} onChange={(e) => update('city', e.target.value)} className="pm-input" placeholder="City" />
            </Field>
            <Field label="State">
              <input value={iptc.state || ''} onChange={(e) => update('state', e.target.value)} className="pm-input" placeholder="State/Province" />
            </Field>
            <Field label="Country">
              <input value={iptc.country || ''} onChange={(e) => update('country', e.target.value)} className="pm-input" placeholder="Country" />
            </Field>
            <Field label="Code">
              <input value={iptc.countryCode || ''} onChange={(e) => update('countryCode', e.target.value)} className="pm-input" placeholder="ISO country code" maxLength={3} />
            </Field>
          </div>
        </Section>

        {/* Rights */}
        <Section title="Rights & Usage" open={sections.rights} onToggle={() => toggleSection('rights')}>
          <div className="space-y-2">
            <Field label="Copyright">
              <input value={iptc.copyright || ''} onChange={(e) => update('copyright', e.target.value)} className="pm-input" placeholder="© 2024 Your Name" />
            </Field>
            <Field label="Usage Terms">
              <textarea value={iptc.rightsUsageTerms || ''} onChange={(e) => update('rightsUsageTerms', e.target.value)} className="pm-input resize-none" rows={2} placeholder="Rights/usage terms" />
            </Field>
          </div>
        </Section>

        {/* Job */}
        <Section title="Job / Transmission" open={sections.job} onToggle={() => toggleSection('job')}>
          <div className="space-y-2">
            <Field label="Event">
              <input value={iptc.event || ''} onChange={(e) => update('event', e.target.value)} className="pm-input" placeholder="Event name" />
            </Field>
            <Field label="Ref">
              <input value={iptc.transmissionReference || ''} onChange={(e) => update('transmissionReference', e.target.value)} className="pm-input" placeholder="Transmission reference" />
            </Field>
          </div>
        </Section>

        {/* Apply button */}
        {dirty && (
          <div className="sticky bottom-0 px-2 py-2 bg-pm-panel border-t border-pm-border">
            <button
              onClick={save}
              className="w-full py-1.5 bg-pm-accent hover:bg-blue-600 text-white text-xs font-medium rounded transition-colors"
            >
              Apply to {targets.length} Photo{targets.length !== 1 ? 's' : ''}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Section({
  title, open, onToggle, children,
}: {
  title: string; open: boolean; onToggle: () => void; children: React.ReactNode;
}) {
  return (
    <div className="border-b border-pm-border">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-2 py-1.5 hover:bg-pm-hover text-left"
      >
        <span className="text-2xs font-semibold text-pm-muted uppercase tracking-wide">{title}</span>
        {open ? <ChevronDown size={11} className="text-pm-subtle" /> : <ChevronRight size={11} className="text-pm-subtle" />}
      </button>
      {open && <div className="px-2 pb-2 space-y-2">{children}</div>}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-2xs text-pm-muted mb-0.5">{label}</label>
      {children}
    </div>
  );
}

function KeywordsEditor({ keywords, onChange }: { keywords: string[]; onChange: (kw: string[]) => void }) {
  const [input, setInput] = useState('');

  const add = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    const newKws = trimmed.split(/[,;]/).map((k) => k.trim()).filter(Boolean);
    const merged = [...new Set([...keywords, ...newKws])];
    onChange(merged);
    setInput('');
  };

  const remove = (kw: string) => onChange(keywords.filter((k) => k !== kw));

  return (
    <div>
      <div className="flex flex-wrap gap-1 mb-1 min-h-[24px]">
        {keywords.map((kw) => (
          <span key={kw} className="flex items-center gap-0.5 bg-pm-bg border border-pm-border rounded px-1 py-0.5 text-2xs text-pm-text">
            {kw}
            <button onClick={() => remove(kw)} className="text-pm-subtle hover:text-red-400 ml-0.5">
              <X size={9} />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-1">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } }}
          className="pm-input flex-1"
          placeholder="Add keywords…"
        />
        <button onClick={add} className="p-1 rounded hover:bg-pm-hover text-pm-muted hover:text-pm-text transition-colors">
          <Plus size={13} />
        </button>
      </div>
    </div>
  );
}
