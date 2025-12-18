import React from 'react';

export default function Card({ title, subtitle, children, className = '' }) {
  return (
    <div className={`bg-white border border-gray-100 shadow-sm rounded-2xl p-5 ${className}`}>
      {title && (
        <div className="mb-3">
          <div className="text-sm text-gray-500">{subtitle}</div>
          <div className="text-lg font-semibold text-slate-800">{title}</div>
        </div>
      )}
      <div>{children}</div>
    </div>
  );
}
