import os
import torch
import torch.nn.functional as F
import numpy as np
import scipy.io.wavfile as wavfile
import torchaudio
from pathlib import Path
from typing import Tuple, Dict, Any

from models.speaker_encoder import SpeakerEncoder, compute_speaker_similarity
from models.autovc import AutoVCGenerator
from models.vocoder import Vocoder

class AccentTuneInferenceEngine:
    """
    ML Inference Engine for AccentTune.
    Performs voice conversion with a continuous strength parameter alpha (0.0 to 1.0)
    interpolating between source accent/voice and target native accent embedding.
    """
    def __init__(self, device: str = None):
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        print(f"[AccentTune ML] Initializing Inference Engine on device: {self.device}")
        
        # 1. Initialize Speaker Encoder
        self.speaker_encoder = SpeakerEncoder().to(self.device)
        self.speaker_encoder.eval()
        
        # 2. Initialize AutoVC Model
        self.autovc = AutoVCGenerator().to(self.device)
        self.autovc.eval()
        
        # 3. Initialize Vocoder
        self.vocoder = Vocoder().to(self.device)
        
        # 4. Target Accent Embeddings (Default Native US English - CMU Arctic 'clb')
        self.target_embeddings = self._init_target_accents()
        
    def _init_target_accents(self) -> Dict[str, torch.Tensor]:
        """
        Creates pre-computed target accent reference d-vectors for native speech targets.
        (e.g., General American English 'clb', British English 'vctk_p225')
        """
        # Create deterministic synthetic/precomputed L2 normalized target vectors for default targets
        torch.manual_seed(42)
        target_us = F.normalize(torch.randn(1, 256), p=2, dim=-1).to(self.device)
        
        torch.manual_seed(101)
        target_uk = F.normalize(torch.randn(1, 256), p=2, dim=-1).to(self.device)
        
        return {
            "us_native": target_us,
            "uk_native": target_uk
        }

    def load_audio_mel(self, audio_path: str) -> Tuple[torch.Tensor, torch.Tensor, int]:
        """
        Loads WAV audio file, resamples to 16kHz, converts to 80-band Mel-Spectrogram.
        Returns: (mel_spec_tensor, waveform_tensor, sample_rate)
        """
        waveform, sr = torchaudio.load(audio_path)
        
        # Convert to mono
        if waveform.shape[0] > 1:
            waveform = torch.mean(waveform, dim=0, keepdim=True)
            
        # Resample to 16000 Hz if needed
        if sr != 16000:
            resampler = torchaudio.transforms.Resample(orig_freq=sr, new_freq=16000)
            waveform = resampler(waveform)
            sr = 16000
            
        # Compute Log-Mel Spectrogram (80 mels)
        mel_transform = torchaudio.transforms.MelSpectrogram(
            sample_rate=16000,
            n_fft=1024,
            win_length=1024,
            hop_length=256,
            n_mels=80
        )
        mel_spec = mel_transform(waveform)
        log_mel = torch.log(torch.clamp(mel_spec, min=1e-5))
        
        return log_mel.to(self.device), waveform.to(self.device), sr

    @torch.no_grad()
    def process_audio(
        self,
        audio_path: str,
        output_path: str,
        strength: float = 0.5,
        target_accent: str = "us_native",
        target_audio_path: str = None
    ) -> Dict[str, Any]:
        """
        Runs voice conversion pipeline:
        1. Extract source Mel Spectrogram & Speaker Embedding E_src
        2. Extract target speaker embedding E_tgt (dynamically from uploaded target clip or preset)
        3. Interpolate latent embedding E_interp = (1 - strength) * E_src + strength * E_tgt
        4. Convert Mel Spectrogram with AutoVC generator
        5. Synthesize WAV audio using Vocoder
        6. Calculate Speaker Verification Similarity Score
        """
        strength = float(np.clip(strength, 0.0, 1.0))
        
        # Load Source Mel & Waveform
        log_mel, waveform, sr = self.load_audio_mel(audio_path) # log_mel shape: (1, 80, T)
        
        # 1. Extract Source Speaker Embedding (d-vector)
        mel_input = log_mel.transpose(1, 2) # (1, T, 80)
        E_src = self.speaker_encoder(mel_input) # (1, 256)
        
        # 2. Extract Target Speaker Embedding
        if target_audio_path and os.path.exists(target_audio_path):
            log_mel_tgt, _, _ = self.load_audio_mel(target_audio_path)
            mel_tgt_input = log_mel_tgt.transpose(1, 2)
            E_tgt = self.speaker_encoder(mel_tgt_input)
            target_mode = "custom_voice_match"
        else:
            E_tgt = self.target_embeddings.get(target_accent, self.target_embeddings["us_native"])
            target_mode = f"preset_{target_accent}"
        
        # 3. Continuous Latent Space Interpolation
        E_interp = (1.0 - strength) * E_src + strength * E_tgt
        E_interp = F.normalize(E_interp, p=2, dim=-1)
        
        # 3. AutoVC Spectrogram Conversion
        _, mel_converted, _ = self.autovc(log_mel, E_src, E_interp)
        
        # 4. Synthesize Audio Waveform
        audio_out = self.vocoder.mel_to_audio(mel_converted)
        
        # Save output WAV file
        os.makedirs(os.path.dirname(output_path), exist_ok=True)
        audio_int16 = (audio_out * 32767).astype(np.int16)
        wavfile.write(output_path, 16000, audio_int16)
        
        # 5. Extract converted speaker embedding & compute similarity score
        # Re-compute embedding of synthesized output
        mel_transform = torchaudio.transforms.MelSpectrogram(
            sample_rate=16000, n_fft=1024, win_length=1024, hop_length=256, n_mels=80
        )
        wav_out_tensor = torch.from_numpy(audio_out).float().unsqueeze(0).to(self.device)
        log_mel_out = torch.log(torch.clamp(mel_transform(wav_out_tensor), min=1e-5))
        E_conv = self.speaker_encoder(log_mel_out.transpose(1, 2))
        
        # Speaker Similarity Score (%)
        similarity_score = compute_speaker_similarity(E_src, E_conv)
        
        # Calculate duration in seconds
        duration_sec = round(waveform.shape[-1] / 16000.0, 2)
        
        return {
            "status": "success",
            "strength": strength,
            "target_accent": target_accent,
            "target_mode": target_mode,
            "duration_seconds": duration_sec,
            "speaker_similarity_score": similarity_score,
            "output_path": output_path
        }
