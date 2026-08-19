import os
import shutil
import uuid
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse

from app.config import settings
from app.services.audio_utils import validate_audio_file
from app.services.ml_client import send_inference_request, check_ml_service_health

router = APIRouter()

@router.get("/health")
async def health_check():
    ml_health = await check_ml_service_health()
    return {
        "status": "ok",
        "gateway": settings.APP_NAME,
        "ml_service": ml_health
    }

@router.get("/target-accents")
def get_target_accents():
    """
    Returns supported target native accent references for neutralization.
    """
    return [
        {
            "id": "us_native",
            "name": "General American (US Native)",
            "description": "Standard North American English accent based on CMU ARCTIC reference",
            "flag": "🇺🇸"
        },
        {
            "id": "uk_native",
            "name": "Received Pronunciation (UK Native)",
            "description": "British English reference accent based on VCTK corpus",
            "flag": "🇬🇧"
        }
    ]

@router.post("/convert")
async def convert_accent(
    file: UploadFile = File(...),
    target_file: UploadFile = File(None),
    strength: float = Form(0.5),
    target_accent: str = Form("us_native")
):
    """
    Accent Tune Voice Conversion Endpoint:
    1. Validates source audio clip length (1 to 30 seconds) and format.
    2. Optional: Validates target reference audio clip length & format if provided (Voice Match Mode).
    3. Calls decoupled ML Inference Service with accent strength parameter (0.0 to 1.0).
    4. Returns converted audio stream URL & speaker similarity score.
    """
    if not (0.0 <= strength <= 1.0):
        raise HTTPException(status_code=400, detail="Accent strength parameter must be between 0.0 and 1.0")

    file_id = str(uuid.uuid4())[:8]
    ext = Path(file.filename).suffix or ".wav"
    temp_file_path = settings.STORAGE_DIR / f"input_{file_id}{ext}"
    
    temp_target_path = None
    if target_file and target_file.filename:
        tgt_ext = Path(target_file.filename).suffix or ".wav"
        temp_target_path = settings.STORAGE_DIR / f"target_{file_id}{tgt_ext}"
        with open(temp_target_path, "wb") as buffer:
            shutil.copyfileobj(target_file.file, buffer)

    # Save uploaded source file
    with open(temp_file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        # Validate source audio duration & format
        duration = validate_audio_file(
            file_path=str(temp_file_path),
            filename=file.filename,
            min_dur=settings.MIN_AUDIO_DURATION_SEC,
            max_dur=settings.MAX_AUDIO_DURATION_SEC
        )

        # Validate target reference audio if provided
        if temp_target_path:
            validate_audio_file(
                file_path=str(temp_target_path),
                filename=target_file.filename,
                min_dur=settings.MIN_AUDIO_DURATION_SEC,
                max_dur=settings.MAX_AUDIO_DURATION_SEC
            )

        # Call ML Inference Service
        result = await send_inference_request(
            file_path=str(temp_file_path),
            filename=file.filename,
            strength=strength,
            target_accent=target_accent,
            target_file_path=str(temp_target_path) if temp_target_path else None,
            target_filename=target_file.filename if target_file else None
        )

        # Construct full audio download URL
        audio_filename = result["audio_url"].split("/")[-1]
        result["converted_audio_url"] = f"/api/audio/{audio_filename}"
        result["input_duration_sec"] = duration

        return result
    finally:
        # Clean up input temporary files
        for p in [temp_file_path, temp_target_path]:
            if p and p.exists():
                try:
                    os.remove(p)
                except Exception:
                    pass

@router.get("/audio/{filename}")
async def get_audio_file(filename: str):
    """
    Proxies or serves output converted audio file from ML service outputs folder.
    """
    ml_output_path = Path(__file__).parent.parent.parent.parent / "ml_service" / "outputs" / filename
    if not ml_output_path.exists():
        raise HTTPException(status_code=404, detail="Audio file not found")
    return FileResponse(path=str(ml_output_path), media_type="audio/wav", filename=filename)
