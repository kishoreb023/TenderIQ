"""
Legacy TenderAnalysisService entrypoint.

Delegates directly to app.services.ai.tender_analysis_service.TenderAnalysisService
to ensure full end-to-end analysis (financial extraction, AI normalization,
company matching, suitability scoring, risk engine, missing info detection, and bid checklist).
"""

from app.services.ai.tender_analysis_service import TenderAnalysisService

__all__ = ["TenderAnalysisService"]