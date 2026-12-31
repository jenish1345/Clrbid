import hashlib
import hmac
import secrets
from datetime import datetime, timedelta
from typing import Optional
import jwt
from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..models import AlertRule, BusinessProfile, TenderList, User

DEMO_EMAIL = "demo@tenderscope.ai"
DEMO_PASSWORD = "DemoPass123!"


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1)
    return f"scrypt${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        scheme, salt, hex_digest = stored_hash.split("$")
        if scheme != "scrypt":
            return False
        dk = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1)
        return hmac.compare_digest(dk.hex(), hex_digest)
    except Exception:
        return False


def create_access_token(user_id: int, email: str) -> str:
    settings = get_settings()
    exp = datetime.utcnow() + timedelta(minutes=settings.jwt_expire_minutes)
    payload = {"sub": str(user_id), "email": email, "exp": exp}
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> Optional[int]:
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
        sub = payload.get("sub")
        return int(sub) if sub is not None else None
    except Exception:
        return None


def ensure_user_defaults(db: Session, user: User) -> None:
    if not db.query(BusinessProfile).filter(BusinessProfile.user_id == user.id).first():
        db.add(BusinessProfile(user_id=user.id))
    if not db.query(TenderList).filter(TenderList.user_id == user.id).first():
        db.add_all(
            [
                TenderList(
                    user_id=user.id,
                    name="High Priority Q1 2027",
                    description="Shortlisted strategic tenders with upcoming January 2027 deadlines",
                    color="#2563EB",
                ),
                TenderList(
                    user_id=user.id,
                    name="Consultancy & Advisory",
                    description="Management consulting, DPR, PMC, and feasibility opportunities",
                    color="#0F766E",
                ),
            ]
        )
    if not db.query(AlertRule).filter(AlertRule.user_id == user.id).first():
        db.add_all(
            [
                AlertRule(
                    user_id=user.id,
                    name="Tamil Nadu Consultancy & DPR",
                    keywords="Consultancy, DPR, PMC, Feasibility, Advisory",
                    state="Tamil Nadu",
                    category="Consultancy",
                    is_active=True,
                    frequency="daily",
                ),
                AlertRule(
                    user_id=user.id,
                    name="Water & Urban Infrastructure",
                    keywords="Water, Sewerage, STP, Smart City, CITIIS",
                    sector="Water & Sanitation",
                    is_active=True,
                    frequency="daily",
                ),
            ]
        )
    db.commit()


def ensure_demo_user(db: Session) -> User:
    user = db.query(User).filter(User.email == DEMO_EMAIL).first()
    if not user:
        user = User(
            email=DEMO_EMAIL,
            full_name="Demo Procurement Analyst",
            password_hash=hash_password(DEMO_PASSWORD),
            role="analyst",
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    ensure_user_defaults(db, user)
    return user


def get_current_user(
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    """Resolves Bearer JWT user when provided; seamlessly uses demo workspace user when unauthenticated."""
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        uid = decode_access_token(token)
        if not uid:
            raise HTTPException(status_code=401, detail="Invalid or expired access token")
        user = db.query(User).filter(User.id == uid).first()
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    return ensure_demo_user(db)
