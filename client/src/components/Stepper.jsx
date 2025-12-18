import React from 'react';

/**
 * Stepper props:
 * - steps: [{ id, label }]
 * - active: id of active step
 */
export default function Stepper({ steps = [], active }) {
  return (
    <div className="flex items-center gap-6">
      {steps.map((s, idx) => {
        const isActive = s.id === active;
        const isDone = steps.findIndex(x => x.id === active) > idx;
        return (
          <div key={s.id} className="flex items-center gap-4">
            <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold
              ${isDone ? 'bg-green-500 text-white' : isActive ? 'bg-slate-900 text-white' : 'bg-gray-100 text-gray-600'}`}>
              {isDone ? '✓' : idx + 1}
            </div>
            <div className="min-w-[120px]">
              <div className={`text-sm ${isActive ? 'text-slate-900 font-semibold' : 'text-gray-500'}`}>{s.label}</div>
            </div>
            {idx !== steps.length - 1 && <div className="w-8 h-px bg-gray-200" />}
          </div>
        );
      })}
    </div>
  );
}
