"""
Lightweight production-ready FastAPI backend for AI Facial Health Monitor.
Exposes research validation reports and dataset status from research/reports/.
Does NOT perform clinical diagnosis or expose participant-level data/secrets.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

PROJECT_ROOT = Path(__file__).resolve().parents[1]
REPORTS_DIR = (PROJECT_ROOT / "research" / "reports").resolve()

ALLOWED_REPORTS = frozenset(
    {
        "validation_summary.json",
        "dataset_validation.json",
        "heart_rate_report.json",
        "glucose_report.json",
    }
)

RESEARCH_DISCLAIMER = (
    "Experimental research prototype only. Not a certified medical device. "
    "Does not provide clinical BP, glucose, or cholesterol diagnosis."
)


def parse_allowed_origins() -> list[str]:
    raw = os.getenv("ALLOWED_ORIGIN", "http://localhost:3000")
    origins = [o.strip() for o in raw.split(",") if o.strip()]
    return origins or ["http://localhost:3000"]


def load_safe_report(filename: str) -> dict[str, Any]:
    if filename not in ALLOWED_REPORTS:
        raise HTTPException(status_code=404, detail="Requested report is not available.")

    target = (REPORTS_DIR / filename).resolve()
    if target.parent != REPORTS_DIR or not target.is_file():
        raise HTTPException(
            status_code=404,
            detail="Validation report has not been generated yet.",
        )

    try:
        data = json.loads(target.read_text(encoding="utf-8"))
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Unable to parse validation report.",
        )

    if not isinstance(data, dict):
        raise HTTPException(
            status_code=500,
            detail="Invalid validation report format.",
        )
    return data


app = FastAPI(
    title="AI Facial Health Monitor — Research Validation API",
    version="1.0.0",
    description="Read-only research validation reporting API (non-diagnostic).",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=parse_allowed_origins(),
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["Content-Type"],
)


@app.get("/health")
def health_check() -> dict[str, Any]:
    available = [f for f in sorted(ALLOWED_REPORTS) if (REPORTS_DIR / f).is_file()]
    return {
        "status": "ok",
        "service": "ai-facial-health-monitor-research-api",
        "reports_available": len(available),
        "disclaimer": RESEARCH_DISCLAIMER,
    }


@app.get("/api/validation-report")
def get_validation_report() -> dict[str, Any]:
    summary = load_safe_report("validation_summary.json")
    return {
        **summary,
        "clinical_status_notes": {
            "blood_pressure": "Pending independent BP reference validation.",
            "cholesterol": "Pending suitable reference dataset and independent laboratory validation.",
        },
        "disclaimer": RESEARCH_DISCLAIMER,
    }


@app.get("/api/datasets/status")
def get_datasets_status() -> dict[str, Any]:
    datasets = load_safe_report("dataset_validation.json")
    return {
        "datasets": datasets,
        "disclaimer": RESEARCH_DISCLAIMER,
    }


@app.get("/api/validation/heart-rate")
def get_heart_rate_validation() -> dict[str, Any]:
    report = load_safe_report("heart_rate_report.json")
    return {
        **report,
        "disclaimer": RESEARCH_DISCLAIMER,
    }


@app.get("/api/validation/glucose")
def get_glucose_validation() -> dict[str, Any]:
    report = load_safe_report("glucose_report.json")
    return {
        **report,
        "disclaimer": RESEARCH_DISCLAIMER,
    }

