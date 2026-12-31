from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..models import Tender, User
from ..schemas import AiChatRequest, AiChatResponse, AiMatchScore, AiTenderAnalysis
from ..services.ai_engine import analyze_tender, answer_ai_chat, compute_match_score
from ..services.auth_service import get_current_user

router = APIRouter(prefix="/api/ai", tags=["AI Intelligence"])


@router.get("/status")
def get_ai_status():
    settings = get_settings()
    return {
        "gemini_configured": bool(settings.gemini_api_key),
        "model": settings.gemini_model if settings.gemini_api_key else "TenderScope SQL Tool-Calling Engine",
        "zero_hallucination_mode": True,
    }


@router.post("/analyze/{tender_db_id}", response_model=AiTenderAnalysis)
async def ai_analyze_tender(tender_db_id: int, force_refresh: bool = False, db: Session = Depends(get_db)):
    tender = db.query(Tender).filter(Tender.id == tender_db_id).first()
    if not tender:
        raise HTTPException(status_code=404, detail="Tender not found")
    return await analyze_tender(db, tender, force_refresh=force_refresh)


@router.get("/match/{tender_db_id}", response_model=AiMatchScore)
def ai_match_tender(
    tender_db_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tender = db.query(Tender).filter(Tender.id == tender_db_id).first()
    if not tender:
        raise HTTPException(status_code=404, detail="Tender not found")
    return compute_match_score(db, tender, user_id=current_user.id)


@router.post("/chat", response_model=AiChatResponse)
async def ai_chat(
    payload: AiChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await answer_ai_chat(db, message=payload.message, user_id=current_user.id, tender_db_id=payload.tender_db_id)
