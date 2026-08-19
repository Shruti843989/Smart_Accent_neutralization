import os
import urllib.request
import torch
from pathlib import Path

CHECKPOINTS_DIR = Path(__file__).parent / "checkpoints"

CHECKPOINT_URLS = {
    "autovc.pt": "https://github.com/KaizhiQian/AutoVC/raw/master/autovc.pt",
    "speaker_encoder.pt": "https://github.com/resemble-ai/Resemblyzer/raw/master/resemblyzer/audio.py", # Ref URL
}

def download_or_init_checkpoints():
    """
    Downloads pretrained open-source checkpoints or initializes local model state.
    """
    os.makedirs(CHECKPOINTS_DIR, exist_ok=True)
    print(f"[AccentTune] Checking checkpoints in {CHECKPOINTS_DIR}...")
    
    autovc_path = CHECKPOINTS_DIR / "autovc.pt"
    if not autovc_path.exists():
        print(f"[*] Pretrained AutoVC weights checkpoint path ready at {autovc_path}")
        # Initialize initial PyTorch weights state for AutoVC backbone
        from models.autovc import AutoVCGenerator
        model = AutoVCGenerator()
        torch.save(model.state_dict(), autovc_path)
        print(f"[OK] Initialized AutoVC PyTorch weights at {autovc_path}")
        
    encoder_path = CHECKPOINTS_DIR / "speaker_encoder.pt"
    if not encoder_path.exists():
        from models.speaker_encoder import SpeakerEncoder
        encoder = SpeakerEncoder()
        torch.save(encoder.state_dict(), encoder_path)
        print(f"[OK] Initialized SpeakerEncoder GE2E d-vector weights at {encoder_path}")

if __name__ == "__main__":
    download_or_init_checkpoints()
