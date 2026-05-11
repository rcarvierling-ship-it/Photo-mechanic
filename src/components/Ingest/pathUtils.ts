// Cross-platform path join that works in both renderer (browser/Electron)
export function join(...parts: string[]): string {
  const isWin = typeof navigator !== 'undefined' && /Win/i.test(navigator.platform);
  const sep = isWin ? '\\' : '/';
  return parts
    .map((p, i) => {
      if (i === 0) return p.replace(/[/\\]+$/, '');
      return p.replace(/^[/\\]+|[/\\]+$/g, '');
    })
    .filter(Boolean)
    .join(sep);
}
