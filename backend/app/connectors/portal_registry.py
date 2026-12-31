from datetime import datetime
from typing import Dict, List


OFFICIAL_PORTAL_REGISTRY: List[Dict] = [
    {
        "code": "worldbank_india",
        "name": "World Bank India Public Procurement (State & Central Agencies)",
        "portal_url": "https://projects.worldbank.org/en/projects-operations/procurement?country=India",
        "category": "Central & State",
        "integration_mode": "live_api",
        "status": "healthy",
        "robots_policy": "Official Public JSON API (v2/procnotices)",
        "coverage_notes": (
            "Live automated REST API connector indexing official Indian central & state government "
            "procurement notices (IFB, REOI, RFP, Awards) with full notice text, deadlines, and agency contacts."
        ),
    },
    {
        "code": "tntenders",
        "name": "Tamil Nadu e-Procurement Portal (tntenders.gov.in)",
        "portal_url": "https://tntenders.gov.in/#/ActiveTenders",
        "category": "State",
        "integration_mode": "verified_snapshot",
        "status": "healthy",
        "robots_policy": "CAPTCHA-gated SPA search (user-assisted verified extraction)",
        "coverage_notes": (
            "42 verified active Consultancy/Advisory/DPR/PMC tenders published Dec 2026 (closing Jan 2027), "
            "retrieved directly from tntenders.gov.in on 31 Dec 2026 after manual CAPTCHA verification. "
            "Automated background crawling is intentionally disabled to respect CAPTCHA controls."
        ),
    },
    {
        "code": "cppp",
        "name": "Central Public Procurement Portal (CPPP)",
        "portal_url": "https://eprocure.gov.in/eprocure/app",
        "category": "Central",
        "integration_mode": "captcha_gated",
        "status": "manual_only",
        "robots_policy": "NIC GePNIC JS session + CAPTCHA required for search",
        "coverage_notes": (
            "Official Government of India central tender portal (migrated with GeM-CPPP). "
            "Requires interactive browser session and CAPTCHA for search; direct official link provided."
        ),
    },
    {
        "code": "gem",
        "name": "Government e-Marketplace (GeM BidPlus)",
        "portal_url": "https://bidplus.gem.gov.in/all-bids",
        "category": "Central",
        "integration_mode": "auth_gated",
        "status": "manual_only",
        "robots_policy": "Bot-protected / TLS session-gated endpoints",
        "coverage_notes": (
            "Official GeM public bids portal for central ministries, state departments, and PSUs. "
            "Automated HTTP access is restricted by server-side bot protection; direct official link provided."
        ),
    },
    {
        "code": "ireps",
        "name": "Indian Railways e-Procurement System (IREPS)",
        "portal_url": "https://www.ireps.gov.in/",
        "category": "Central / PSU",
        "integration_mode": "robots_restricted",
        "status": "manual_only",
        "robots_policy": "robots.txt explicitly specifies: User-agent: * Disallow: /",
        "coverage_notes": (
            "Automated crawling is strictly disabled in compliance with IREPS robots.txt policy. "
            "Use the official portal link for direct railway tender discovery."
        ),
    },
    {
        "code": "defproc",
        "name": "Defence eProcurement Portal (defproc.gov.in)",
        "portal_url": "https://defproc.gov.in/nicgep/app",
        "category": "Defence",
        "integration_mode": "captcha_gated",
        "status": "manual_only",
        "robots_policy": "NIC GePNIC JS session + CAPTCHA / DSC auth required",
        "coverage_notes": (
            "Official Ministry of Defence e-Procurement portal. Protected by NIC GePNIC session evaluation "
            "and CAPTCHA; direct official link provided."
        ),
    },
    {
        "code": "state_gepnic",
        "name": "State e-Procurement Portals (NIC GePNIC: MH, WB, KL, KA, UP, OD)",
        "portal_url": "https://etenders.gov.in/eprocure/app",
        "category": "State",
        "integration_mode": "partial",
        "status": "partial",
        "robots_policy": "NIC GePNIC CAPTCHA-gated; partial state notices ingested via World Bank India feed",
        "coverage_notes": (
            "Aggregates state-level notices published via official World Bank-assisted Indian state agencies "
            "(West Bengal, Odisha, Assam, Uttarakhand, Maharashtra, Kerala, etc.) alongside direct NIC eTenders portal access."
        ),
    },
    {
        "code": "psu_portals",
        "name": "Major PSU Tender Portals (NTPC, BHEL, ONGC, ISRO, GAIL)",
        "portal_url": "https://eprocure.gov.in/cppp/",
        "category": "PSU",
        "integration_mode": "manual_only",
        "status": "manual_only",
        "robots_policy": "Distributed enterprise SRM / SAP Ariba portals",
        "coverage_notes": (
            "Major Indian PSUs publish on GeM-CPPP and individual SRM portals. "
            "Centralized PSU index link provided; custom CSV/JSON import supported in Workspace."
        ),
    },
]
