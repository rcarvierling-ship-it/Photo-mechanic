import React from 'react';
import { clsx } from 'clsx';

interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'xs' | 'sm' | 'md';
}

const variantClasses = {
  primary:   'bg-pm-accent hover:bg-blue-600 text-white',
  secondary: 'bg-pm-surface hover:bg-pm-hover border border-pm-border text-pm-text',
  ghost:     'hover:bg-pm-hover text-pm-muted hover:text-pm-text',
  danger:    'bg-red-600/20 hover:bg-red-600/40 border border-red-600/30 text-red-400',
};
const sizeClasses = {
  xs: 'px-2 py-0.5 text-xs rounded',
  sm: 'px-3 py-1 text-xs rounded',
  md: 'px-4 py-1.5 text-sm rounded',
};

export default function Button({ variant = 'secondary', size = 'md', className, children, ...rest }: Props) {
  return (
    <button
      {...rest}
      className={clsx(
        'inline-flex items-center gap-1.5 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
    >
      {children}
    </button>
  );
}
