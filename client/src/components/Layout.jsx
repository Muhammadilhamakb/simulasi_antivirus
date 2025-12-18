import React from 'react';

export default function Layout({ children }) {
  return (
    <div className="min-h-screen bg-gray-50 text-slate-800">
      <header className="bg-white border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-slate-900 flex items-center justify-center text-white font-bold">DC</div>
            <div>
              <div className="text-sm text-gray-500">Demo</div>
              <div className="text-lg font-semibold">Digital Certificate System</div>
            </div>
          </div>
          <nav className="text-sm text-gray-600">
            <span className="mr-4">Docs</span>
            <span className="mr-4">Support</span>
            <span>About</span>
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {children}
        <footer className="mt-12 pb-8 text-sm text-gray-500">
          <div>Demo — in-memory keys for education only. Use HSM/KeyVault in production.</div>
        </footer>
      </main>
    </div>
  );
}
