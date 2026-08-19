import React from 'react';
import { ShieldCheck, Award, Info, Activity } from 'lucide-react';

export default function SimilarityBadge({ score = 88.5, durationSec = 0 }) {
  const getScoreColor = (val) => {
    if (val >= 85) return { stroke: '#10b981', text: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30', label: 'High Identity Preservation' };
    if (val >= 70) return { stroke: '#f59e0b', text: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/30', label: 'Good Identity Preservation' };
    return { stroke: '#06b6d4', text: 'text-cyan-400', bg: 'bg-cyan-500/10 border-cyan-500/30', label: 'Adapted Speaker Timbre' };
  };

  const status = getScoreColor(score);
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <div className="glass-panel-glow rounded-2xl p-6 flex flex-col items-center justify-center text-center relative overflow-hidden">
      <div className="flex items-center gap-2 mb-3">
        <ShieldCheck className="w-5 h-5 text-emerald-400" />
        <h3 className="text-sm font-semibold text-gray-200 uppercase tracking-wider">
          Speaker Verification Score
        </h3>
      </div>

      <div className="relative w-32 h-32 flex items-center justify-center my-2">
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r={radius}
            className="text-gray-800"
            strokeWidth="8"
            stroke="currentColor"
            fill="transparent"
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            strokeWidth="8"
            stroke={status.stroke}
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-1000 ease-out"
          />
        </svg>

        <div className="absolute flex flex-col items-center justify-center">
          <span className={`text-2xl font-black font-mono tracking-tight ${status.text}`}>
            {score.toFixed(1)}%
          </span>
          <span className="text-[10px] text-gray-400 uppercase tracking-widest font-semibold mt-0.5">
            Similarity
          </span>
        </div>
      </div>

      <div className={`mt-2 px-3 py-1 rounded-full border text-xs font-semibold ${status.bg} ${status.text}`}>
        {status.label}
      </div>

      <div className="mt-4 p-3 bg-gray-900/60 rounded-xl border border-gray-800 text-left text-xs text-gray-400 flex items-start gap-2 max-w-xs">
        <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
        <span>
          Pretrained <strong>GE2E d-vector model</strong> score comparing voice identity embedding vectors before vs after accent conversion.
        </span>
      </div>
    </div>
  );
}
