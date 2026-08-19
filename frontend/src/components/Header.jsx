import React from 'react';
import { Sparkles, Mic, Activity } from 'lucide-react';

export default function Header({ isMlReady = true }) {
  return (
    <header className="w-full glass-panel border-b border-indigo-500/20 px-6 py-4 mb-8">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl gradient-btn flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <Sparkles className="w-6 h-6 text-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight gradient-text">AccentTune</h1>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 font-medium">
                AutoVC ML v1.0
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              Continuous Speech Accent Neutralization & Speaker Identity Preservation
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-900/80 border border-gray-800 text-xs">
            <span className={`w-2 h-2 rounded-full ${isMlReady ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`}></span>
            <span className="text-gray-300">
              {isMlReady ? 'ML Service Connected' : 'Connecting ML Backend...'}
            </span>
          </div>

          <a
            href="#l2-arctic-info"
            className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors hidden sm:block"
          >
            L2-ARCTIC Benchmark
          </a>
        </div>
      </div>
    </header>
  );
}
