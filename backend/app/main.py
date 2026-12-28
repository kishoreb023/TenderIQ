from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import companies
from app.api.routes import tenders
from app.api.routes import tender_documents
from app.api.routes import tender_analysis
from app.services.ai.ollama_service import check_ollama_status

app = FastAPI(
    title="TenderIQ API",
    description="AI-Powered Tender Intelligence & Bid Decision Support Platform",
    version="2.0.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8081",
        "http://127.0.0.1:8081",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://tenderiq-rho.vercel.app",
    ],
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "Welcome to TenderIQ API",
        "version": "2.0.0",
        "docs": "/docs"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "TenderIQ API"
    }


@app.get("/health/ollama")
def ollama_health():
    """
    Probe the local Ollama instance and return connection status.
    Used by the Settings page to verify the AI model is available.
    """
    result = check_ollama_status()
    return {
        "ollama": result["ok"],
        "message": result["message"],
        "model": "qwen2.5:7b"
    }


# Register API routers
app.include_router(tenders.router)
app.include_router(companies.router)
app.include_router(tender_documents.router)
app.include_router(tender_analysis.router)