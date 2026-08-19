import os
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
import torchaudio
from pathlib import Path
import numpy as np

from models.autovc import AutoVCGenerator
from models.speaker_encoder import SpeakerEncoder

class L2ArcticDataset(Dataset):
    """
    Dataset loader for L2-ARCTIC Non-Native English Speech Corpus.
    Directory Structure Expected:
    l2_arctic/
       ├── HNI/ (Hindi accent)
       ├── KOR/ (Korean accent)
       ├── CHN/ (Mandarin accent)
       ├── SPA/ (Spanish accent)
       ├── ARA/ (Arabic accent)
       └── VIE/ (Vietnamese accent)
    """
    def __init__(self, data_dir: str, segment_length: int = 16000 * 4):
        self.data_dir = Path(data_dir)
        self.segment_length = segment_length
        self.audio_files = []
        
        if self.data_dir.exists():
            for wav_path in self.data_dir.rglob("*.wav"):
                self.audio_files.append(str(wav_path))
        else:
            print(f"[Warning] L2-ARCTIC directory {data_dir} not found. Place dataset files in {data_dir}")

    def __len__(self):
        return max(1, len(self.audio_files))

    def __getitem__(self, idx):
        if not self.audio_files:
            # Fallback synthetic batch for dry-run testing
            dummy_mel = torch.randn(80, 128)
            dummy_emb = torch.randn(256)
            return dummy_mel, dummy_emb

        audio_path = self.audio_files[idx % len(self.audio_files)]
        waveform, sr = torchaudio.load(audio_path)
        if sr != 16000:
            resampler = torchaudio.transforms.Resample(orig_freq=sr, new_freq=16000)
            waveform = resampler(waveform)
            
        mel_transform = torchaudio.transforms.MelSpectrogram(
            sample_rate=16000, n_fft=1024, win_length=1024, hop_length=256, n_mels=80
        )
        log_mel = torch.log(torch.clamp(mel_transform(waveform.mean(dim=0, keepdim=True)), min=1e-5)).squeeze(0)
        
        # Crop or pad to fixed frames
        if log_mel.size(1) < 128:
            log_mel = torch.nn.functional.pad(log_mel, (0, 128 - log_mel.size(1)))
        else:
            log_mel = log_mel[:, :128]
            
        dummy_emb = torch.randn(256)
        return log_mel, dummy_emb

def train_l2_arctic_adaptation(data_dir: str = "./datasets/l2_arctic", epochs: int = 5, lr: float = 1e-4):
    """
    Fine-tunes AutoVC backbone on L2-ARCTIC non-native speech dataset.
    """
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"[AccentTune Fine-Tune] Starting L2-ARCTIC adaptation on device: {device}")
    
    dataset = L2ArcticDataset(data_dir=data_dir)
    dataloader = DataLoader(dataset, batch_size=4, shuffle=True)
    
    model = AutoVCGenerator().to(device)
    speaker_encoder = SpeakerEncoder().to(device)
    speaker_encoder.eval()
    
    optimizer = optim.Adam(model.parameters(), lr=lr)
    criterion = nn.MSELoss()
    
    for epoch in range(1, epochs + 1):
        model.train()
        total_loss = 0.0
        for step, (mel, emb) in enumerate(dataloader):
            mel = mel.to(device) # (batch, 80, T)
            emb = emb.to(device) # (batch, 256)
            
            optimizer.zero_grad()
            mel_outputs, mel_outputs_post, _ = model(mel, emb, emb)
            
            loss_reconst = criterion(mel_outputs, mel)
            loss_post = criterion(mel_outputs_post, mel)
            loss = loss_reconst + loss_post
            
            loss.backward()
            optimizer.step()
            
            total_loss += loss.item()
            
        avg_loss = total_loss / len(dataloader)
        print(f"[Epoch {epoch}/{epochs}] Average Loss: {avg_loss:.4f}")
        
    # Save fine-tuned checkpoint
    os.makedirs("./checkpoints", exist_ok=True)
    torch.save(model.state_dict(), "./checkpoints/autovc_l2_arctic_finetuned.pt")
    print(f"[OK] Fine-tuned model saved to ./checkpoints/autovc_l2_arctic_finetuned.pt")

if __name__ == "__main__":
    train_l2_arctic_adaptation()
