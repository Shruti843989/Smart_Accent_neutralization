import React, { useState, useRef } from 'react';
import { Play, Pause, Download, Volume2, Sparkles, AudioWaveform } from 'lucide-react';

export default function AudioPlayer({ originalUrl, convertedUrl, strength, durationSec }) {
  const [isPlayingOrig, setIsPlayingOrig] = useState(false);
  const [isPlayingConv, setIsPlayingConv] = useState(false);
  
  const origAudioRef = useRef(null);
  const convAudioRef = useRef(null);

  const toggleOrig = () => {
    if (!origAudioRef.current) return;
    if (isPlayingOrig) {
      origAudioRef.current.pause();
      setIsPlayingOrig(false);
    } else {
      if (convAudioRef.current) {
        convAudioRef.current.pause();
        setIsPlayingConv(false);
      }
      origAudioRef.current.play();
      setIsPlayingOrig(true);
    }
  };

  const toggleConv = () => {
    if (!convAudioRef.current) return;
    if (isPlayingConv) {
      convAudioRef.current.pause();
      setIsPlayingConv(false);
    } else {
      if (origAudioRef.current) {
        origAudioRef.current.pause();
        setIsPlayingOrig(false);
      }
      convAudioRef.current.play();
      setIsPlayingConv(true);
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-6 flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-200 flex items-center gap-2">
          <AudioWaveform className="w-5 h-5 text-cyan-400" />
          3. Side-by-Side Audio Comparison
        </h2>
        <span className="text-xs text-gray-400 font-mono">
          Duration: {durationSec ? `${durationSec}s` : '5–15s'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Original Audio Card */}
        <div className="p-5 rounded-xl bg-gray-900/80 border border-gray-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Original Speech</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-gray-800 text-gray-400 font-mono">α = 0.0</span>
            </div>
            <p className="text-sm font-medium text-gray-200">Source Accent Audio</p>
          </div>

          <div className="my-4 flex items-center gap-1.5 h-10 justify-center px-4 bg-gray-950/60 rounded-lg border border-gray-850">
            {[35, 60, 40, 80, 20, 90, 45, 70, 30, 85, 50, 65, 40, 75, 55, 30, 80].map((h, i) => (
              <div
                key={i}
                style={{ height: isPlayingOrig ? `${h}%` : '20%' }}
                className={`w-1 rounded-full bg-indigo-500/70 transition-all duration-200 ${
                  isPlayingOrig ? 'animate-pulse' : ''
                }`}
              />
            ))}
          </div>

          <audio
            ref={origAudioRef}
            src={originalUrl}
            onEnded={() => setIsPlayingOrig(false)}
            onPause={() => setIsPlayingOrig(false)}
            onPlay={() => setIsPlayingOrig(true)}
          />

          <button
            onClick={toggleOrig}
            className="w-full py-2.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors border border-gray-700"
          >
            {isPlayingOrig ? <Pause className="w-4 h-4 text-indigo-400" /> : <Play className="w-4 h-4 text-indigo-400" />}
            {isPlayingOrig ? 'Pause Original' : 'Play Original Audio'}
          </button>
        </div>

        {/* Converted Neutralized Audio Card */}
        <div className="p-5 rounded-xl bg-gradient-to-br from-gray-900/90 via-indigo-950/20 to-purple-950/20 border border-indigo-500/30 flex flex-col justify-between shadow-xl">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-purple-300 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Accent Neutralized
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono border border-purple-500/30">
                α = {strength.toFixed(2)}
              </span>
            </div>
            <p className="text-sm font-medium text-gray-100">Converted Speech Output</p>
          </div>

          <div className="my-4 flex items-center gap-1.5 h-10 justify-center px-4 bg-gray-950/70 rounded-lg border border-purple-500/20">
            {[40, 75, 50, 95, 30, 85, 60, 90, 40, 100, 70, 80, 50, 85, 65, 40, 90].map((h, i) => (
              <div
                key={i}
                style={{ height: isPlayingConv ? `${h}%` : '20%' }}
                className={`w-1 rounded-full bg-gradient-to-t from-purple-500 to-cyan-400 transition-all duration-200 ${
                  isPlayingConv ? 'animate-pulse' : ''
                }`}
              />
            ))}
          </div>

          <audio
            ref={convAudioRef}
            src={convertedUrl}
            onEnded={() => setIsPlayingConv(false)}
            onPause={() => setIsPlayingConv(false)}
            onPlay={() => setIsPlayingConv(true)}
          />

          <div className="flex gap-2">
            <button
              onClick={toggleConv}
              className="flex-1 py-2.5 rounded-lg gradient-btn text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-md"
            >
              {isPlayingConv ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isPlayingConv ? 'Pause Converted' : 'Play Converted Speech'}
            </button>

            <a
              href={convertedUrl}
              download="accent_tune_converted.wav"
              className="p-2.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white transition-colors border border-gray-700 flex items-center justify-center"
              title="Download Converted WAV"
            >
              <Download className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
