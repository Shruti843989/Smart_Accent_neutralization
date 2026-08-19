import React from 'react';
import { Sliders, Globe, Zap, Sparkles, UserCheck } from 'lucide-react';

export default function AccentSlider({
  strength,
  setStrength,
  targetAccent,
  setTargetAccent,
  targetAccents = [],
  isCustomMode = false
}) {
  const presets = [
    { label: '0.0 (Original Voice)', value: 0.0, desc: 'Full source voice & accent preserved' },
    { label: '0.25 (Mild Shift)', value: 0.25, desc: 'Subtle identity softening' },
    { label: '0.50 (Balanced Match)', value: 0.50, desc: 'Balanced 50/50 voice fusion' },
    { label: '0.75 (Strong Match)', value: 0.75, desc: 'Strong target voice adaptation' },
    { label: '1.0 (Full Target Voice)', value: 1.0, desc: 'Maximum shift to target reference voice' },
  ];

  const getStrengthLabel = (val) => {
    if (val === 0) return '100% Original Voice';
    if (val < 0.35) return 'Mild Shift';
    if (val < 0.65) return isCustomMode ? 'Balanced Voice Match (50/50)' : 'Balanced Accent Neutralization';
    if (val < 0.9) return isCustomMode ? 'Strong Voice Match' : 'Strong Native Adaptation';
    return isCustomMode ? '100% Uploaded Target Voice' : '100% Native Target Accent';
  };

  return (
    <div className="glass-panel rounded-2xl p-6 flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-200 flex items-center gap-2">
          <Sliders className="w-5 h-5 text-purple-400" />
          {isCustomMode ? "Voice Match Strength (α)" : "Accent Strength & Target Accent"}
        </h2>
        <div className="flex items-center gap-1.5 px-3 py-1 bg-purple-500/10 border border-purple-500/30 rounded-full text-xs text-purple-300 font-mono">
          <Zap className="w-3.5 h-3.5" />
          α = {strength.toFixed(2)}
        </div>
      </div>

      {/* Target Accent Selector (Mode 1 Only) */}
      {!isCustomMode ? (
        <div>
          <label className="text-xs font-semibold text-gray-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-cyan-400" /> Target Native Accent Model
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {targetAccents.map((acc) => (
              <button
                key={acc.id}
                onClick={() => setTargetAccent(acc.id)}
                className={`p-3.5 rounded-xl border text-left transition-all flex items-center gap-3 ${
                  targetAccent === acc.id
                    ? 'border-cyan-400 bg-cyan-500/10 shadow-lg shadow-cyan-500/10'
                    : 'border-gray-800 bg-gray-900/50 hover:bg-gray-800/80 text-gray-400'
                }`}
              >
                <span className="text-2xl">{acc.flag}</span>
                <div>
                  <p className={`text-sm font-semibold ${targetAccent === acc.id ? 'text-cyan-300' : 'text-gray-200'}`}>
                    {acc.name}
                  </p>
                  <p className="text-xs text-gray-400 line-clamp-1">{acc.description}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="p-4 bg-cyan-500/10 border border-cyan-500/30 rounded-xl flex items-center gap-3 text-xs text-cyan-300">
          <UserCheck className="w-5 h-5 shrink-0 text-cyan-400" />
          <div>
            <p className="font-semibold text-cyan-200">Zero-Shot Dynamic Voice Matching</p>
            <p className="text-cyan-400/80 mt-0.5">
              AutoVC extracts d-vector embeddings from your uploaded target audio on the fly and interpolates in continuous latent space.
            </p>
          </div>
        </div>
      )}

      {/* Continuous Accent Strength Slider */}
      <div className="flex flex-col gap-3 pt-2">
        <div className="flex justify-between items-center text-xs">
          <span className="text-gray-400 font-medium">Original Voice (0.0)</span>
          <span className="text-indigo-300 font-bold bg-indigo-500/10 px-2.5 py-0.5 rounded-full border border-indigo-500/30">
            {getStrengthLabel(strength)}
          </span>
          <span className="text-gray-400 font-medium">
            {isCustomMode ? "Uploaded Target Voice (1.0)" : "Native Target (1.0)"}
          </span>
        </div>

        <div className="relative py-2">
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={strength}
            onChange={(e) => setStrength(parseFloat(e.target.value))}
            className="w-full cursor-pointer"
          />
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap gap-2 pt-1">
          {presets.map((p) => (
            <button
              key={p.value}
              onClick={() => setStrength(p.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                Math.abs(strength - p.value) < 0.02
                  ? 'bg-purple-600 text-white border-purple-400 shadow-md shadow-purple-500/30'
                  : 'bg-gray-900/60 border-gray-800 text-gray-400 hover:text-gray-200 hover:bg-gray-800'
              }`}
              title={p.desc}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
