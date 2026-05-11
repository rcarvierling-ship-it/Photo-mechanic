import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { clsx } from 'clsx';

interface Props {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  footer?: React.ReactNode;
  noPad?: boolean;
}

const sizeMap = {
  sm:   'max-w-md',
  md:   'max-w-xl',
  lg:   'max-w-3xl',
  xl:   'max-w-5xl',
  full: 'max-w-[92vw] h-[90vh]',
};

export default function Modal({ title, onClose, children, size = 'md', footer, noPad }: Props) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === overlayRef.current) onClose(); }}
    >
      <div
        className={clsx(
          'relative flex flex-col bg-pm-panel border border-pm-border rounded-lg shadow-2xl w-full mx-4',
          sizeMap[size],
          size === 'full' && 'overflow-hidden',
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-pm-border flex-shrink-0">
          <span className="font-semibold text-sm text-pm-text">{title}</span>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-pm-hover text-pm-muted hover:text-pm-text transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className={clsx('flex-1 overflow-auto', !noPad && 'p-4')}>
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-pm-border flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
