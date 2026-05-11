import { useState } from 'react';
import { getAvailableCodes, previewTemplate } from '../../utils/codeReplacements';
import Modal from './Modal';
import { useAppStore } from '../../store/useAppStore';
import Button from './Button';
import { Copy } from 'lucide-react';

export default function CodeRefDialog() {
  const store = useAppStore();
  const [testTemplate, setTestTemplate] = useState('{YYYY}{MM}{DD}_{seq#4}_{filename}');
  const codes = getAvailableCodes();
  const preview = previewTemplate(testTemplate);

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code).catch(() => {});
  };

  return (
    <Modal
      title="Code Replacements Reference"
      onClose={() => store.setCodeRefOpen(false)}
      size="lg"
      footer={<Button variant="secondary" onClick={() => store.setCodeRefOpen(false)}>Close</Button>}
    >
      <div className="space-y-4">
        {/* Live test */}
        <div className="bg-pm-bg border border-pm-border rounded p-3">
          <label className="block text-xs text-pm-muted mb-1 font-medium">Test Template</label>
          <input
            value={testTemplate}
            onChange={(e) => setTestTemplate(e.target.value)}
            className="pm-input w-full font-mono mb-2"
          />
          <div className="flex items-center gap-2">
            <span className="text-2xs text-pm-muted">Preview:</span>
            <code className="text-xs text-pm-accent font-mono bg-pm-accent/10 px-2 py-0.5 rounded">{preview}</code>
          </div>
        </div>

        {/* Code table */}
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="text-pm-muted text-2xs uppercase border-b border-pm-border">
              <th className="text-left py-1 px-2">Code</th>
              <th className="text-left py-1 px-2">Description</th>
              <th className="text-left py-1 px-2">Example</th>
            </tr>
          </thead>
          <tbody>
            {codes.map(({ code, description, example }) => (
              <tr key={code} className="border-b border-pm-border/30 hover:bg-pm-hover group">
                <td className="py-1 px-2">
                  <div className="flex items-center gap-1">
                    <code className="text-pm-accent font-mono bg-pm-accent/10 px-1 rounded">{code}</code>
                    <button
                      onClick={() => copyCode(code)}
                      className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-pm-hover text-pm-muted hover:text-pm-text transition-all"
                      title="Copy code"
                    >
                      <Copy size={11} />
                    </button>
                  </div>
                </td>
                <td className="py-1 px-2 text-pm-muted">{description}</td>
                <td className="py-1 px-2 text-pm-subtle font-mono">{example}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="text-2xs text-pm-subtle">
          Codes are case-insensitive (except {'{EXT}'} vs {'{ext}'}).
          Combine freely: <code className="text-pm-accent">{'{YYYY}-{MM}-{DD}_{seq#5}_{filename}'}</code>
        </p>
      </div>
    </Modal>
  );
}
