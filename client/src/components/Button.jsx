import React from 'react';

export default function Button({ children, onClick, variant = 'primary', className = '', disabled = false }) {
  const base = 'inline-flex items-center gap-2 px-4 py-2 rounded-lg font-medium focus:outline-none transition';
  const variants = {
    primary: 'bg-slate-900 text-white hover:opacity-95',
    ghost: 'bg-white border border-gray-200 text-slate-800 hover:bg-gray-50',
    danger: 'bg-rose-600 text-white hover:opacity-95',
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${variants[variant] || variants.primary} ${disabled ? 'opacity-60 cursor-not-allowed' : ''} ${className}`}
    >
      {children}
    </button>
  );
}
