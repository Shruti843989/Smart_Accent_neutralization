import os
from pathlib import Path
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    APP_NAME: str = "AccentTune Backend Gateway"
    DEBUG: bool = True
    PORT: int = 8000
    ML_SERVICE_URL: str = os.getenv("ML_SERVICE_URL", "http://127.0.0.1:8001")
    
    # Audio validation constraints
    MIN_AUDIO_DURATION_SEC: float = 1.0
    MAX_AUDIO_DURATION_SEC: float = 30.0
    ALLOWED_AUDIO_FORMATS: list = [".wav", ".mp3", ".ogg", ".flac", ".m4a", ".webm"]
    
    STORAGE_DIR: Path = Path(__file__).parent.parent / "storage"
    
    class Config:
        env_file = ".env"

settings = Settings()
os.makedirs(settings.STORAGE_DIR, exist_ok=True)
