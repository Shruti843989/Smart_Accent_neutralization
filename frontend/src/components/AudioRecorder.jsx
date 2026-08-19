import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Upload, FileAudio, RefreshCw, AlertCircle } from 'lucide-react';

export default function AudioRecorder({
  onAudioSelected,
  selectedAudio,
  isProcessing,
  title = "1. Input Speech Audio",
  subtitle = "Recommended: 5–15 seconds",
  accentColor = "indigo"
}) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordTime, setRecordTime] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startRecording = async () => {
    setErrorMsg('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorderRef.current.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        const file = new File([audioBlob], `mic_recording_${Date.now()}.wav`, { type: 'audio/wav' });
        
        stream.getTracks().forEach(track => track.stop());
        
        const previewUrl = URL.createObjectURL(audioBlob);
        onAudioSelected({ file, previewUrl, duration: recordTime, isMic: true });
        setIsRecording(false);
        setRecordTime(0);
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      setRecordTime(0);

      timerRef.current = setInterval(() => {
        setRecordTime((prev) => {
          if (prev >= 29) {
            stopRecording();
            return 30;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err) {
      setErrorMsg('Microphone access denied or not supported by browser.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const handleFileUpload = (e) => {
    setErrorMsg('');
    const file = e.target.files?.[0];
    if (!file) return;

    validateAndSetFile(file);
  };

  const validateAndSetFile = (file) => {
    const validTypes = ['audio/wav', 'audio/mp3', 'audio/mpeg', 'audio/ogg', 'audio/flac', 'audio/m4a', 'audio/webm'];
    if (!validTypes.includes(file.type) && !file.name.match(/\.(wav|mp3|ogg|flac|m4a|webm)$/i)) {
      setErrorMsg('Unsupported format. Please upload WAV, MP3, FLAC, M4A, or OGG audio.');
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    onAudioSelected({ file, previewUrl, duration: null, isMic: false });
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const isCyan = accentColor === "cyan";

  return (
    <div className="glass-panel rounded-2xl p-6 relative overflow-hidden transition-all duration-300">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-200 flex items-center gap-2">
          <Mic className={`w-5 h-5 ${isCyan ? 'text-cyan-400' : 'text-indigo-400'}`} />
          {title}
        </h2>
        <span className="text-xs text-gray-400 bg-gray-800/60 px-2.5 py-1 rounded-full border border-gray-700">
          {subtitle}
        </span>
      </div>

      {errorMsg && (
        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl flex items-center gap-2 text-xs text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {selectedAudio ? (
        <div className="p-4 bg-gray-900/90 border border-indigo-500/30 rounded-xl flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg border flex items-center justify-center ${
                isCyan ? 'bg-cyan-600/20 border-cyan-500/30 text-cyan-400' : 'bg-indigo-600/20 border-indigo-500/30 text-indigo-400'
              }`}>
                <FileAudio className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-200 truncate max-w-xs">
                  {selectedAudio.file.name}
                </p>
                <p className="text-xs text-gray-400">
                  {(selectedAudio.file.size / (1024 * 1024)).toFixed(2)} MB • {selectedAudio.isMic ? 'Recorded Mic Clip' : 'Uploaded File'}
                </p>
              </div>
            </div>

            <button
              disabled={isProcessing}
              onClick={() => onAudioSelected(null)}
              className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-red-400 transition-colors disabled:opacity-50"
              title="Remove audio"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <audio src={selectedAudio.previewUrl} controls className="w-full h-8 mt-1 rounded-lg" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Microphone Record Card */}
          <div className="p-6 rounded-xl border border-dashed border-gray-700 bg-gray-900/40 hover:bg-gray-900/60 transition-all flex flex-col items-center justify-center text-center group">
            {isRecording ? (
              <div className="flex flex-col items-center gap-3">
                <div className="relative">
                  <div className="w-16 h-16 rounded-full bg-red-500/20 border border-red-500/50 flex items-center justify-center animate-ping absolute top-0 left-0" />
                  <div className="w-16 h-16 rounded-full bg-red-600 flex items-center justify-center shadow-lg shadow-red-500/50 relative">
                    <Mic className="w-8 h-8 text-white animate-pulse" />
                  </div>
                </div>
                <div className="text-center">
                  <p className="text-sm font-bold text-red-400 font-mono">00:{recordTime < 10 ? `0${recordTime}` : recordTime}</p>
                  <p className="text-xs text-gray-400 mt-0.5">Recording in progress...</p>
                </div>
                <button
                  onClick={stopRecording}
                  className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md"
                >
                  <Square className="w-3.5 h-3.5 fill-white" /> Stop Recording
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <div className={`w-12 h-12 rounded-xl border flex items-center justify-center group-hover:scale-110 transition-transform ${
                  isCyan ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400' : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400'
                }`}>
                  <Mic className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-gray-200">Record Microphone</h3>
                  <p className="text-xs text-gray-400 mt-1">Speak clearly into browser mic</p>
                </div>
                <button
                  onClick={startRecording}
                  className="px-4 py-2 gradient-btn text-white rounded-lg text-xs font-semibold shadow-md mt-1"
                >
                  Start Mic Recording
                </button>
              </div>
            )}
          </div>

          {/* File Upload Drag-and-Drop Area */}
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            className={`p-6 rounded-xl border border-dashed transition-all flex flex-col items-center justify-center text-center relative group cursor-pointer ${
              dragActive
                ? 'border-indigo-400 bg-indigo-500/10'
                : 'border-gray-700 bg-gray-900/40 hover:bg-gray-900/60'
            }`}
          >
            <input
              type="file"
              accept="audio/*"
              onChange={handleFileUpload}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <div className={`w-12 h-12 rounded-xl border flex items-center justify-center group-hover:scale-110 transition-transform mb-3 ${
              isCyan ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400' : 'bg-purple-500/10 border-purple-500/30 text-purple-400'
            }`}>
              <Upload className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-gray-200">Upload Audio File</h3>
            <p className="text-xs text-gray-400 mt-1">Drag & drop WAV, MP3, FLAC clip here</p>
            <span className="mt-3 px-3 py-1 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg text-xs font-medium border border-gray-700 transition-colors">
              Browse Files
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
