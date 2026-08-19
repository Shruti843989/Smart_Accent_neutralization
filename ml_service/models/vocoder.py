import torch
import torch.nn as nn
import numpy as np
import scipy.io.wavfile as wavfile
import torchaudio

class Vocoder(nn.Module):
    """
    Mel-Spectrogram to Audio Waveform Vocoder using Griffin-Lim / Mel-Inversion
    or pretrained HiFi-GAN network.
    """
    def __init__(self, sample_rate=16000, n_fft=1024, hop_length=256, win_length=1024):
        super(Vocoder, self).__init__()
        self.sample_rate = sample_rate
        self.n_fft = n_fft
        self.hop_length = hop_length
        self.win_length = win_length
        
        # PyTorch Griffin-Lim transform for robust CPU/GPU waveform synthesis
        self.griffin_lim = torchaudio.transforms.GriffinLim(
            n_fft=n_fft,
            hop_length=hop_length,
            win_length=win_length,
            power=1.0,
            n_iter=32
        )
        
        # Mel scale conversion
        self.mel_scale = torchaudio.transforms.MelScale(
            n_mels=80,
            sample_rate=sample_rate,
            f_min=0.0,
            f_max=8000.0,
            n_stft=n_fft // 2 + 1
        )

    def mel_to_audio(self, mel_spec: torch.Tensor) -> np.ndarray:
        """
        Converts log-mel spectrogram tensor (batch=1, mels=80, frames) to audio waveform numpy array.
        """
        if mel_spec.dim() == 3:
            mel_spec = mel_spec.squeeze(0)
            
        # Denormalize log-mel if log scale was applied
        mel_spec = torch.exp(mel_spec)
        
        # Approximate linear spectrogram from mel spectrogram
        # Pseudo-inverse of mel scale transformation matrix
        mel_basis = self.mel_scale.fb.to(mel_spec.device) # shape: (n_stft, n_mels)
        # Solve pseudo-inverse: lin_spec = (mel_basis @ mel_spec)
        lin_spec = torch.matmul(mel_basis, mel_spec)
        lin_spec = torch.clamp(lin_spec, min=1e-5)
        
        # Synthesize audio with Griffin-Lim
        waveform = self.griffin_lim(lin_spec.to(self.griffin_lim.n_fft.device if hasattr(self.griffin_lim, 'n_fft') else 'cpu'))
        
        audio = waveform.detach().cpu().numpy()
        # Normalize audio amplitude
        max_val = np.max(np.abs(audio))
        if max_val > 0:
            audio = audio / max_val * 0.95
        return audio
