import { SHORTCUTS } from '../../hooks/useKeyboard';
import Modal from './Modal';
import { useAppStore } from '../../store/useAppStore';
import Button from './Button';

export default function ShortcutsDialog() {
  const store = useAppStore();
  const groups: Record<string, typeof SHORTCUTS> = {};
  for (const s of SHORTCUTS) {
    if (!groups[s.group]) groups[s.group] = [];
    groups[s.group].push(s);
  }

  return (
    <Modal
      title="Keyboard Shortcuts"
      onClose={() => store.setShortcutsOpen(false)}
      size="lg"
      footer={<Button variant="secondary" onClick={() => store.setShortcutsOpen(false)}>Close</Button>}
    >
      <div className="columns-2 gap-6 text-xs">
        {Object.entries(groups).map(([group, shortcuts]) => (
          <div key={group} className="mb-4 break-inside-avoid">
            <h3 className="font-semibold text-pm-muted text-2xs uppercase tracking-wider mb-2">{group}</h3>
            <div className="space-y-1">
              {shortcuts.map((s, i) => (
                <div key={i} className="flex items-center justify-between gap-3">
                  <span className="text-pm-muted">{s.description}</span>
                  <Kbd shortcut={s} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

function Kbd({ shortcut }: { shortcut: (typeof SHORTCUTS)[0] }) {
  const parts: string[] = [];
  if (shortcut.ctrl) parts.push('Ctrl');
  if (shortcut.shift) parts.push('Shift');
  if (shortcut.alt) parts.push('Alt');
  parts.push(shortcut.key === ' ' ? 'Space' : shortcut.key);
  return (
    <div className="flex gap-0.5 flex-shrink-0">
      {parts.map((p) => (
        <kbd key={p} className="px-1 py-0.5 bg-pm-bg border border-pm-border rounded text-2xs text-pm-text font-mono">
          {p}
        </kbd>
      ))}
    </div>
  );
}
