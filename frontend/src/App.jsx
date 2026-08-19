import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import AudioRecorder from './components/AudioRecorder';
import AccentSlider from './components/AccentSlider';
import AudioPlayer from './components/AudioPlayer';
import SimilarityBadge from './components/SimilarityBadge';
import { Sparkles, Loader2, AlertCircle, Database, Cpu, Sliders, Users, Music } from 'lucide-react';

export default function App() {
  const [activeMode, setActiveMode] = useState('accent'); // 'accent' | 'voice_match'
  
  const [selectedAudio, setSelectedAudio] = useState(null); // Source Voice
  const [targetAudio, setTargetAudio] = useState(null);     // Custom Target Reference Voice
  
  const [strength, setStrength] = useState(0.50);
  const [targetAccent, setTargetAccent] = useState('us_native');
  const [targetAccents, setTargetAccents] = useState([
    {
      id: "us_native",
      name: "General American (US Native)",
      description: "Standard North American English accent based on CMU ARCTIC reference",
      flag: "🇺🇸"
    },
    {
      id: "uk_native",
      name: "Received Pronunciation (UK Native)",
      description: "British English reference accent based on VCTK corpus",
      flag: "🇬🇧"
    }
  ]);
  
  const [isMlReady, setIsMlReady] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [conversionResult, setConversionResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    // Check backend gateway & target accents
    fetch('/api/target-accents')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setTargetAccents(data);
      })
      .catch(() => {});

    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => {
        if (data.status === 'ok') setIsMlReady(true);
      })
      .catch(() => setIsMlReady(false));
  }, []);

  const handleConvert = async () => {
    if (!selectedAudio?.file) return;
    if (activeMode === 'voice_match' && !targetAudio?.file) {
      setErrorMsg('Please upload or record a Target Reference Voice clip for Voice Match Mode.');
      return;
    }

    setErrorMsg('');
    setIsProcessing(true);
    setConversionResult(null);

    const formData = new FormData();
    formData.append('file', selectedAudio.file);
    formData.append('strength', strength.toString());
    formData.append('target_accent', targetAccent);

    if (activeMode === 'voice_match' && targetAudio?.file) {
      formData.append('target_file', targetAudio.file);
    }

    try {
      const response = await fetch('/api/convert', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || 'Conversion failed');
      }

      setConversionResult(data);
    } catch (err) {
      setErrorMsg(err.message || 'An unexpected error occurred during ML inference.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen pb-16">
      <Header isMlReady={isMlReady} />

      <main className="max-w-7xl mx-auto px-6 flex flex-col gap-8">
        {/* Mode Switcher Tabs */}
        <div className="glass-panel p-2 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 border border-indigo-500/20">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => {
                setActiveMode('accent');
                setConversionResult(null);
                setErrorMsg('');
              }}
              className={`flex-1 sm:flex-initial px-5 py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                activeMode === 'accent'
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-500/30'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800/60'
              }`}
            >
              <Sliders className="w-4 h-4" />
              Adjust My Accent (Preset Mode)
            </button>

            <button
              onClick={() => {
                setActiveMode('voice_match');
                setConversionResult(null);
                setErrorMsg('');
              }}
              className={`flex-1 sm:flex-initial px-5 py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                activeMode === 'voice_match'
                  ? 'bg-gradient-to-r from-purple-600 to-cyan-600 text-white shadow-lg shadow-cyan-500/30'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800/60'
              }`}
            >
              <Users className="w-4 h-4" />
              Match a Voice (Custom Reference Mode)
            </button>
          </div>

          <span className="text-xs text-gray-400 font-medium px-3 py-1 bg-gray-900/60 rounded-lg border border-gray-800">
            {activeMode === 'accent'
              ? 'Target: Native Accent Presets'
              : 'Target: Zero-Shot Custom Voice Sample'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Audio Inputs & Slider */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {activeMode === 'accent' ? (
              <AudioRecorder
                title="1. Your Voice Audio (Source)"
                subtitle="Recommended: 5–15 seconds"
                onAudioSelected={(audio) => {
                  setSelectedAudio(audio);
                  setConversionResult(null);
                  setErrorMsg('');
                }}
                selectedAudio={selectedAudio}
                isProcessing={isProcessing}
                accentColor="indigo"
              />
            ) : (
              <div className="flex flex-col gap-6">
                <AudioRecorder
                  title="1. Your Voice Audio (Source)"
                  subtitle="Your original voice sample"
                  onAudioSelected={(audio) => {
                    setSelectedAudio(audio);
                    setConversionResult(null);
                    setErrorMsg('');
                  }}
                  selectedAudio={selectedAudio}
                  isProcessing={isProcessing}
                  accentColor="indigo"
                />

                <AudioRecorder
                  title="2. Target Reference Voice (Custom)"
                  subtitle="Sample of the voice/accent to match"
                  onAudioSelected={(audio) => {
                    setTargetAudio(audio);
                    setConversionResult(null);
                    setErrorMsg('');
                  }}
                  selectedAudio={targetAudio}
                  isProcessing={isProcessing}
                  accentColor="cyan"
                />
              </div>
            )}

            <AccentSlider
              strength={strength}
              setStrength={setStrength}
              targetAccent={targetAccent}
              setTargetAccent={setTargetAccent}
              targetAccents={targetAccents}
              isCustomMode={activeMode === 'voice_match'}
            />

            {errorMsg && (
              <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center gap-3 text-sm text-red-300">
                <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Process Audio Action CTA */}
            <button
              disabled={
                !selectedAudio?.file ||
                (activeMode === 'voice_match' && !targetAudio?.file) ||
                isProcessing
              }
              onClick={handleConvert}
              className={`w-full py-4 rounded-2xl text-sm font-bold tracking-wide flex items-center justify-center gap-3 transition-all ${
                !selectedAudio?.file ||
                (activeMode === 'voice_match' && !targetAudio?.file) ||
                isProcessing
                  ? 'bg-gray-800 text-gray-500 cursor-not-allowed border border-gray-700'
                  : 'gradient-btn text-white shadow-xl shadow-purple-500/25 hover:scale-[1.01]'
              }`}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin text-purple-300" />
                  Running Zero-Shot AutoVC Latent Interpolation...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5 text-yellow-300" />
                  {activeMode === 'voice_match'
                    ? `Match Target Voice (α = ${strength.toFixed(2)})`
                    : `Neutralize Accent & Convert Speech (α = ${strength.toFixed(2)})`}
                </>
              )}
            </button>
          </div>

          {/* Right Column: Speaker Verification Score & Comparison Output */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            {conversionResult ? (
              <>
                <SimilarityBadge
                  score={conversionResult.speaker_similarity_score}
                  durationSec={conversionResult.duration_seconds}
                />

                <AudioPlayer
                  originalUrl={selectedAudio.previewUrl}
                  convertedUrl={conversionResult.converted_audio_url}
                  strength={strength}
                  durationSec={conversionResult.duration_seconds}
                />
              </>
            ) : (
              <div className="glass-panel rounded-2xl p-8 flex flex-col items-center justify-center text-center h-full min-h-[350px]">
                <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-4">
                  <Cpu className="w-8 h-8 animate-pulse" />
                </div>
                <h3 className="text-base font-semibold text-gray-200">
                  {activeMode === 'voice_match'
                    ? 'Awaiting Custom Voice Match'
                    : 'Awaiting Audio Neutralization'}
                </h3>
                <p className="text-xs text-gray-400 max-w-xs mt-2 leading-relaxed">
                  {activeMode === 'voice_match'
                    ? 'Upload your voice sample AND a target reference voice sample, adjust the slider (0.0 to 1.0), and click Match Target Voice.'
                    : 'Upload or record a speech clip (5–15s), adjust the accent-strength slider (0.0 to 1.0), and click Neutralize Accent.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* L2-ARCTIC Dataset Benchmark Section */}
      <section id="l2-arctic-info" className="max-w-7xl mx-auto px-6 mt-12">
        <div className="glass-panel rounded-2xl p-6 border border-gray-800">
          <div className="flex items-center gap-3 mb-4">
            <Database className="w-5 h-5 text-indigo-400" />
            <h3 className="text-base font-semibold text-gray-200">
              L2-ARCTIC Speech Corpus & Zero-Shot AutoVC Engine
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-gray-400">
            <div className="p-4 rounded-xl bg-gray-900/60 border border-gray-800">
              <span className="font-semibold text-gray-200 block mb-1">1. L2-ARCTIC Fine-Tuned</span>
              Fine-tuned on non-native English speech (Hindi, Korean, Mandarin, Spanish, Arabic, Vietnamese accents).
            </div>
            <div className="p-4 rounded-xl bg-gray-900/60 border border-gray-800">
              <span className="font-semibold text-gray-200 block mb-1">2. Zero-Shot Dynamic Embeddings</span>
              AutoVC bottleneck encoder separates content from speaker identity, interpolating E(α) = (1-α) E_src + α E_target dynamically on any uploaded target voice.
            </div>
            <div className="p-4 rounded-xl bg-gray-900/60 border border-gray-800">
              <span className="font-semibold text-gray-200 block mb-1">3. GE2E Speaker Verification</span>
              GE2E d-vector speaker verification engine scores voice similarity before and after conversion to ensure high identity retention (&gt;85%).
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
