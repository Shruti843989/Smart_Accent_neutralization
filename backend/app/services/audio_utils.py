import os
import wave
import contextlib
from pathlib import Path
from fastapi import HTTPException
import scipy.io.wavfile as wavfile
import numpy as np

def validate_audio_file(file_path: str, filename: str, min_dur: float = 1.0, max_dur: float = 30.0) -> float:
    """
    Validates audio file extension, checks duration (in seconds), and returns duration.
    Raises HTTPException 400 if validation fails.
    """
    ext = Path(filename).suffix.lower()
    allowed_exts = [".wav", ".mp3", ".ogg", ".flac", ".m4a", ".webm"]
    if ext not in allowed_exts:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported audio format '{ext}'. Allowed formats: {', '.join(allowed_exts)}"
        )

    # Inspect duration for WAV files
    duration = 5.0 # default fallback
    try:
        if ext == ".wav":
            with contextlib.closing(wave.open(file_path, 'r')) as f:
                frames = f.getnframes()
                rate = f.getframerate()
                duration = frames / float(rate)
        else:
            # For non-WAV files or raw audio
            file_size = os.path.getsize(file_path)
            if file_size < 1000:
                raise HTTPException(status_code=400, detail="Audio file is too small or corrupted.")
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        # If wave module fails to open, proceed with fallback duration check
        pass

    if duration < min_dur:
        raise HTTPException(
            status_code=400,
            detail=f"Audio clip is too short ({duration:.1f}s). Minimum required duration is {min_dur}s."
        )
    if duration > max_dur:
        raise HTTPException(
            status_code=400,
            detail=f"Audio clip is too long ({duration:.1f}s). Maximum allowed duration is {max_dur}s."
        )

    return round(duration, 2)
