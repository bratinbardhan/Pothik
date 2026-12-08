from contextlib import asynccontextmanager
from pathlib import Path
import json
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from db import init_db

BASE_DIR = Path(__file__).resolve().parent
SEED_PATH = BASE_DIR / "data" / "north_bengal_seed.json"

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield

app = FastAPI(title="Pothik API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def load_seed() -> dict:
    if not SEED_PATH.exists():
        return {
            "destinations": [],
            "corridors": [],
            "stays_and_dining": [],
            "transport_options": [],
            "emergency_directory": {},
            "essentials_pois": [],
        }
    with SEED_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)

@app.get("/api/health")
def health_check():
    return {"status": "ok", "app": "Pothik", "seed_exists": SEED_PATH.exists()}

@app.get("/api/destinations")
def get_destinations():
    return {"destinations": load_seed().get("destinations", [])}

@app.get("/api/corridors")
def get_corridors():
    return {"corridors": load_seed().get("corridors", [])}

@app.get("/api/stays-dining")
def get_stays_dining():
    return {"stays_and_dining": load_seed().get("stays_and_dining", [])}

@app.get("/api/transport")
def get_transport():
    return {"transport_options": load_seed().get("transport_options", [])}

@app.get("/api/emergency-directory")
def get_emergency_directory():
    data = load_seed()
    return {
        "emergency_directory": data.get("emergency_directory", {}),
        "essentials_pois": data.get("essentials_pois", []),
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
