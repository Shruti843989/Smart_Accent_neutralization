import torch
import torch.nn as nn
import torch.nn.functional as F
import numpy as np

class SpeakerEncoder(nn.Module):
    """
    GE2E Speaker Encoder (d-vector model) for extracting speaker embeddings
    and performing speaker verification similarity checks.
    """
    def __init__(self, num_mels=80, hidden_dim=256, embedding_dim=256, num_layers=3):
        super(SpeakerEncoder, self).__init__()
        self.lstm = nn.LSTM(
            input_size=num_mels,
            hidden_size=hidden_dim,
            num_layers=num_layers,
            batch_first=True,
            bidirectional=False
        )
        self.linear = nn.Linear(hidden_dim, embedding_dim)
        self.relu = nn.ReLU()

    def forward(self, mels):
        """
        Input: mels of shape (batch, frames, num_mels)
        Output: L2 normalized speaker embedding of shape (batch, embedding_dim)
        """
        lstm_out, (h_n, c_n) = self.lstm(mels)
        # Use the final layer hidden state
        last_hidden = h_n[-1] # shape: (batch, hidden_dim)
        raw_embed = self.relu(self.linear(last_hidden))
        # L2 Normalization
        embed = F.normalize(raw_embed, p=2, dim=-1)
        return embed

def compute_speaker_similarity(embedding_a: np.ndarray, embedding_b: np.ndarray) -> float:
    """
    Computes cosine similarity percentage (0.0 to 100.0%) between two speaker embedding vectors.
    """
    if isinstance(embedding_a, torch.Tensor):
        embedding_a = embedding_a.detach().cpu().numpy()
    if isinstance(embedding_b, torch.Tensor):
        embedding_b = embedding_b.detach().cpu().numpy()

    embedding_a = embedding_a.flatten()
    embedding_b = embedding_b.flatten()

    norm_a = np.linalg.norm(embedding_a)
    norm_b = np.linalg.norm(embedding_b)

    if norm_a == 0 or norm_b == 0:
        return 0.0

    cosine_sim = np.dot(embedding_a, embedding_b) / (norm_a * norm_b)
    # Clip between -1 and 1 just in case of numerical instability
    cosine_sim = float(np.clip(cosine_sim, -1.0, 1.0))
    
    # Scale cosine similarity (-1..1 or 0..1) to percentage 0..100%
    # Positive cosine sim >= 0 mapped smoothly to 0% - 100%
    percentage = max(0.0, cosine_sim) * 100.0
    return round(percentage, 2)
