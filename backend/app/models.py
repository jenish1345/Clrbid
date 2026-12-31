from datetime import datetime, date
from typing import Optional
from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(200), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(256), nullable=False)
    role: Mapped[str] = mapped_column(String(32), default="analyst", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)


class DataSource(Base):
    __tablename__ = "data_sources"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    portal_url: Mapped[str] = mapped_column(String(500), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    integration_mode: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="healthy")
    robots_policy: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    coverage_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    last_synced_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    last_verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    record_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)


class SyncRun(Base):
    __tablename__ = "sync_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    source_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    trigger_type: Mapped[str] = mapped_column(String(32), default="manual", nullable=False)  # manual, scheduled, import
    started_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    finished_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="running")
    fetched_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    inserted_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    updated_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    deduplicated_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class Tender(Base):
    __tablename__ = "tenders"
    __table_args__ = (
        UniqueConstraint("source_code", "tender_id", name="uq_tender_source_tid"),
        Index("ix_tenders_pub_close", "published_date", "closing_date"),
        Index("ix_tenders_state_sector", "state", "sector"),
        Index("ix_tenders_status_close", "status", "closing_date"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    dedup_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    tender_id: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    reference_number: Mapped[Optional[str]] = mapped_column(String(160), nullable=True, index=True)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    notice_html: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    organisation: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    department: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    state: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    district: Mapped[Optional[str]] = mapped_column(String(120), nullable=True, index=True)
    location: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    sector: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    tender_category: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    procurement_method: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    published_date: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True, index=True)
    closing_date: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True, index=True)

    # NULL means officially unavailable (strictly distinct from 0.0 = Exempt)
    estimated_value_inr: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    emd_amount_inr: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    tender_fee_inr: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    currency: Mapped[str] = mapped_column(String(12), default="INR", nullable=False)

    status: Mapped[str] = mapped_column(String(32), nullable=False, default="active", index=True)
    has_corrigendum: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    corrigendum_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    source_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    source_name: Mapped[str] = mapped_column(String(160), nullable=False)
    source_url: Mapped[str] = mapped_column(String(600), nullable=False)
    portal_search_hint: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    documents_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    contact_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    contact_email: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    contact_phone: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    contact_address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    last_verified_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    saved_entries: Mapped[list["SavedTender"]] = relationship("SavedTender", back_populates="tender", cascade="all, delete-orphan")
    uploaded_documents: Mapped[list["TenderDocument"]] = relationship("TenderDocument", back_populates="tender", cascade="all, delete-orphan")


class TenderDocument(Base):
    """Stores uploaded official NIT / RFP PDFs and page-cited extracted intelligence."""
    __tablename__ = "tender_documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tender_db_id: Mapped[int] = mapped_column(Integer, ForeignKey("tenders.id", ondelete="CASCADE"), nullable=False, index=True)
    uploaded_by_user_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    page_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    extracted_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    extracted_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    provider: Mapped[str] = mapped_column(String(80), default="TenderScope PDF Parser", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    tender: Mapped["Tender"] = relationship("Tender", back_populates="uploaded_documents")


class TenderList(Base):
    __tablename__ = "tender_lists"
    __table_args__ = (UniqueConstraint("user_id", "name", name="uq_tender_list_user_name"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    color: Mapped[str] = mapped_column(String(32), default="#2563EB", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    items: Mapped[list["SavedTender"]] = relationship("SavedTender", back_populates="tender_list")


class SavedTender(Base):
    __tablename__ = "saved_tenders"
    __table_args__ = (UniqueConstraint("user_id", "tender_db_id", name="uq_saved_user_tender"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    tender_db_id: Mapped[int] = mapped_column(Integer, ForeignKey("tenders.id", ondelete="CASCADE"), nullable=False)
    list_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("tender_lists.id", ondelete="SET NULL"), nullable=True)
    application_status: Mapped[str] = mapped_column(String(40), default="saved", nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reminder_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    tender: Mapped["Tender"] = relationship("Tender", back_populates="saved_entries")
    tender_list: Mapped[Optional["TenderList"]] = relationship("TenderList", back_populates="items")


class AlertRule(Base):
    __tablename__ = "alert_rules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    keywords: Mapped[str] = mapped_column(String(300), nullable=False)
    state: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    sector: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    max_emd_inr: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    frequency: Mapped[str] = mapped_column(String(32), default="daily", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)


class AlertNotification(Base):
    """Real alert delivery inbox tracking matched tenders per user & alert rule."""
    __tablename__ = "alert_notifications"
    __table_args__ = (UniqueConstraint("user_id", "alert_rule_id", "tender_db_id", name="uq_alert_notif_unique"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    alert_rule_id: Mapped[int] = mapped_column(Integer, ForeignKey("alert_rules.id", ondelete="CASCADE"), nullable=False)
    tender_db_id: Mapped[int] = mapped_column(Integer, ForeignKey("tenders.id", ondelete="CASCADE"), nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)


class BusinessProfile(Base):
    __tablename__ = "business_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    company_name: Mapped[str] = mapped_column(String(160), default="Apex Advisory & Infrastructure Solutions Pvt Ltd", nullable=False)
    sectors: Mapped[str] = mapped_column(String(400), default="Consultancy & Advisory,Urban Infrastructure,Healthcare,Water & Sanitation,IT & e-Governance", nullable=False)
    preferred_states: Mapped[str] = mapped_column(String(400), default="Tamil Nadu,Karnataka,Maharashtra,West Bengal,Odisha", nullable=False)
    capabilities: Mapped[str] = mapped_column(Text, default="Management Consulting, DPR Preparation, PMC, Feasibility Studies, Strategy, Transaction Advisory, Urban Development, Digital Transformation", nullable=False)
    annual_turnover_lakhs: Mapped[float] = mapped_column(Float, default=1500.0, nullable=False)
    max_emd_budget_lakhs: Mapped[float] = mapped_column(Float, default=25.0, nullable=False)
    certifications: Mapped[str] = mapped_column(String(300), default="ISO 9001:2015, MSME / Udyam Registered, Empanelled Government Consultant", nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


class AiAnalysisCache(Base):
    __tablename__ = "ai_analysis_cache"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tender_db_id: Mapped[int] = mapped_column(Integer, ForeignKey("tenders.id", ondelete="CASCADE"), unique=True, nullable=False)
    provider: Mapped[str] = mapped_column(String(80), nullable=False)
    analysis_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
