import os
import sys
import shutil
import uuid
from pathlib import Path

# Ensure ml_service directory is in sys.path
ml_dir = str(Path(__file__).parent)
if ml_dir not in sys.path:
    sys.path.insert(0, ml_dir)

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from inference import AccentTuneInferenceEngine

app = FastAPI(title="AccentTune ML Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

TEMP_DIR = Path(__file__).parent / "temp"
OUTPUT_DIR = Path(__file__).parent / "outputs"
os.makedirs(TEMP_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

# Global ML Engine Instance
engine = None

@app.on_event("startup")
def startup_event():
    global engine
    engine = AccentTuneInferenceEngine()

@app.get("/health")
def health_check():
    return {"status": "ok", "service": "AccentTune ML Inference Service", "device": engine.device if engine else "cpu"}

@app.post("/infer")
async def infer_accent_tune(
    file: UploadFile = File(...),
    target_file: UploadFile = File(None),
    strength: float = Form(0.5),
    target_accent: str = Form("us_native")
):
    """
    Runs speech ML inference pipeline with continuous strength slider (0.0 to 1.0)
    and returns converted audio along with speaker similarity score.
    Supports optional target_file for Custom Voice Reference Mode.
    """
    if not engine:
        raise HTTPException(status_code=500, detail="ML Engine not initialized")

    job_id = str(uuid.uuid4())[:8]
    input_ext = Path(file.filename).suffix or ".wav"
    input_path = TEMP_DIR / f"input_{job_id}{input_ext}"
    
    target_input_path = None
    if target_file and target_file.filename:
        tgt_ext = Path(target_file.filename).suffix or ".wav"
        target_input_path = TEMP_DIR / f"target_{job_id}{tgt_ext}"
        with open(target_input_path, "wb") as buffer:
            shutil.copyfileobj(target_file.file, buffer)

    output_filename = f"converted_{job_id}.wav"
    output_path = OUTPUT_DIR / output_filename

    # Save uploaded source audio file
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        results = engine.process_audio(
            audio_path=str(input_path),
            output_path=str(output_path),
            strength=strength,
            target_accent=target_accent,
            target_audio_path=str(target_input_path) if target_input_path else None
        )
        
        results["audio_url"] = f"/audio/{output_filename}"
        results["job_id"] = job_id
        return results
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Inference error: {str(e)}")
    finally:
        # Cleanup temporary input files
        for temp_p in [input_path, target_input_path]:
            if temp_p and temp_p.exists():
                try:
                    os.remove(temp_p)
                except Exception:
                    pass

@app.get("/audio/{filename}")
def get_audio_file(filename: str):
    file_path = OUTPUT_DIR / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Audio file not found")
    return FileResponse(path=str(file_path), media_type="audio/wav", filename=filename)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
