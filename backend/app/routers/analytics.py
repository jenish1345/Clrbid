from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas import AnalyticsResponse
from ..services.analytics import compute_analytics

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("", response_model=AnalyticsResponse)
def get_analytics(
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    state: Optional[str] = None,
    sector: Optional[str] = None,
    only_active: bool = False,
    db: Session = Depends(get_db),
):
    return compute_analytics(
        db,
        date_from=date_from,
        date_to=date_to,
        state=state,
        sector=sector,
        only_active=only_active,
    )
