import httpx
from fastapi import HTTPException
from app.config import settings

async def send_inference_request(
    file_path: str,
    filename: str,
    strength: float,
    target_accent: str,
    target_file_path: str = None,
    target_filename: str = None
) -> dict:
    """
    Sends audio inference request to the decoupled ML Inference Service endpoint.
    Supports optional target_file for Custom Voice Match mode.
    """
    ml_url = f"{settings.ML_SERVICE_URL.rstrip('/')}/infer"
    
    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            with open(file_path, "rb") as f:
                files = {"file": (filename, f, "audio/wav")}
                
                target_file_obj = None
                if target_file_path and target_filename and os.path.exists(target_file_path):
                    target_file_obj = open(target_file_path, "rb")
                    files["target_file"] = (target_filename, target_file_obj, "audio/wav")
                    
                data = {
                    "strength": str(strength),
                    "target_accent": target_accent
                }
                
                try:
                    response = await client.post(ml_url, files=files, data=data)
                finally:
                    if target_file_obj:
                        target_file_obj.close()
                
            if response.status_code != 200:
                detail = response.json().get("detail", response.text) if response.headers.get("content-type") == "application/json" else response.text
                raise HTTPException(status_code=response.status_code, detail=f"ML Service error: {detail}")
                
            return response.json()
    except httpx.ConnectError:
        raise HTTPException(
            status_code=503,
            detail=f"Unable to connect to ML Inference Service at {settings.ML_SERVICE_URL}. Ensure ml_service/server.py is running."
        )
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail=f"Failed to communicate with ML service: {str(e)}")

async def check_ml_service_health() -> dict:
    ml_url = f"{settings.ML_SERVICE_URL.rstrip('/')}/health"
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            res = await client.get(ml_url)
            if res.status_code == 200:
                return res.json()
            return {"status": "unhealthy", "code": res.status_code}
    except Exception as e:
        return {"status": "offline", "error": str(e)}
