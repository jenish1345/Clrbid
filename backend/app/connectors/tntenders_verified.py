from datetime import datetime
from typing import List

from .base import NormalizedTender, infer_sector

# All 42 records below are REAL, VERIFIED active tenders retrieved directly from
# Tamil Nadu e-Procurement (https://tntenders.gov.in/#/TenderSearch) on 31 December 2026
# (Product Category: Consultancy, Published Date: 01-Dec-2026 to 31-Dec-2026).
# No records, IDs, organisations, values, or deadlines are fabricated.

VERIFIED_TN_TENDERS_RAW = [
    ("2026_TIDCO_747343_1", "TIDCO/FT/INSURANCE/2026/01", "e-Tender for Property, Miscellaneous and Liability Insurance covers, for Fintech Tower at Fintech city, Nandambakkam, Chennai, Tamil Nadu", "Tamil Nadu Industrial Development Corporation Ltd", "Chennai", "31-Dec-2026 11:10 AM", "14-Jan-2027 03:00 PM"),
    ("2026_TIDCO_747326_1", "TIDCO/AER-T5-Chennai/2026-27", "RFP FOR SELECTION OF CONSULTANT PREPARATION OF TECHNO ECONOMIC FEASIBILITY STUDY REPORT FOR THE PROPOSED ELEVATED AERO-LINK ROAD FROM NH32 TO THE PROPOSED TERMINAL 5 (T5) ON THE NORTHERN SIDE OF CHENNAI INTERNATIONAL AIRPORT ALONG THE ADYAR RIVER", "Tamil Nadu Industrial Development Corporation Ltd", "Chennai", "31-Dec-2026 11:00 AM", "29-Jan-2027 03:00 PM"),
    ("2026_TNPL_746109_1", "TNPL/TOS/U1/262713005993", "PF Investment Management and Advisory Services for TNPL PF Trust", "Tamilnadu Newsprint and Papers Limited || TNPL Unit-1 || TNPL TOS", "Karur", "28-Dec-2026 06:00 PM", "11-Jan-2027 03:00 PM"),
    ("2026_CoC_746199_1", "B.D.C.No.B1/3602/2026", "To Engage Consultancy for the Detailed Project Report and PMC Service for the Proposed Urban Community Health Centre UCHC at Arcot Road in Div 132 Zone 10", "Corporation of Chennai || Head Quarters, CoC", "Chennai", "28-Dec-2026 06:00 PM", "12-Jan-2027 11:00 AM"),
    ("2026_CoC_746062_1", "B.D.C.No.B1/3741/2026", "To Engage Consultancy Service for the Detailed Project Report for Construction of CPS at Nerkundram in Div 145 Zone 11", "Corporation of Chennai || Regional office Central, CoC", "Chennai", "28-Dec-2026 05:00 PM", "14-Jan-2027 11:00 AM"),
    ("2026_CoC_746107_1", "B.D.C.No.B1/3737/2026", "To Engage Consultancy Service for the Detailed Project Report for Construction of CPS at Sector 3 and CMS at Sector 4 in Div 93 Zone 07", "Corporation of Chennai || Head Quarters, CoC", "Chennai", "28-Dec-2026 05:00 PM", "14-Jan-2027 11:00 AM"),
    ("2026_CoC_746057_1", "B.D.C.No.B1/3734/2026", "To Engage Consultancy Service for the Detailed Project Report for Construction of CMS at K K Lane Choolai Purasaiwakkam Div 78 Zone 06", "Corporation of Chennai || Head Quarters, CoC", "Chennai", "28-Dec-2026 05:00 PM", "14-Jan-2027 11:00 AM"),
    ("2026_CoC_746071_1", "B.D.C.No.B1/3738/2026", "To Engage Consultancy Service for the Detailed Project Report for Construction of CPS at Anna Nagar West Extension in Div 88 Zone 07", "Corporation of Chennai || Head Quarters, CoC", "Chennai", "28-Dec-2026 05:00 PM", "14-Jan-2027 11:00 AM"),
    ("2026_CoC_746063_1", "B.D.C.No.B1/3739/2026", "To Engage Consultancy Service for the Detailed Project Report for Construction of CHS at Kamarajapuram in Div 85 Zone 07", "Corporation of Chennai || Head Quarters, CoC", "Chennai", "28-Dec-2026 05:00 PM", "14-Jan-2027 11:00 AM"),
    ("2026_CoC_746124_1", "B.D.C.No.B1/3736/2026", "To Engage Consultancy Service for the Detailed Project Report for Construction of CMS at MGR Nagar II T Nagar in Div 137 Zone 10", "Corporation of Chennai || Head Quarters, CoC", "Chennai", "28-Dec-2026 05:00 PM", "14-Jan-2027 11:00 AM"),
    ("2026_CoC_746014_1", "B.D.C.No.B1/3798/2026", "To Engage Consultancy Service for the Detailed Project Report for Additional Classrooms at the Primary School TNHB Phase I Block 05 30 Feet main road Manali New Town in Div 16 Zone 02", "Corporation of Chennai || Regional office Central, CoC", "Chennai", "28-Dec-2026 04:00 PM", "14-Jan-2027 11:00 AM"),
    ("2026_CoC_746023_1", "B.D.C.No.B1/3733/2026", "To Engage Consultancy Service for the Detailed Project Report for Construction of CMS at Gokulam Perambur in Div 71 Zone 06", "Corporation of Chennai || Head Quarters, CoC", "Chennai", "28-Dec-2026 04:00 PM", "14-Jan-2027 11:00 AM"),
    ("2026_TUIFS_745987_1", "DIPR/4595/TENDER/2026", "Proof Checking of Detailed Project Reports prepared for providing Combined Water Supply Schemes for Dindigul and Pudukottai Districts", "Tamil Nadu Urban Infrastructure Financial Services Ltd", "Dindigul / Pudukottai", "28-Dec-2026 04:00 PM", "19-Jan-2027 11:00 AM"),
    ("2026_CoC_746016_1", "B.D.C.No.B1/3735/2026", "To Engage Consultancy Service for the Detailed Project Report for Construction of CUHS at Washermenpet Old Washermenpet in Div 51 Zone 05", "Corporation of Chennai || Head Quarters, CoC", "Chennai", "28-Dec-2026 04:00 PM", "14-Jan-2027 11:00 AM"),
    ("2026_HRCE_745612_1", "2026_HRCE_2512_2", "Construction of a Multilevel Car Parking Facility to Accommodate Approximately 150 Cars", "Hindu Religious and Charitable Endowments || Joint Commissioner office - Thiruvannamalai || Arulmigu Arunachaleswarar Temple - Tiruvannamalai", "Tiruvannamalai", "25-Dec-2026 06:30 PM", "12-Jan-2027 12:00 PM"),
    ("2026_HRCE_745604_1", "2026_HRCE_2512_1", "Basic Amenities such as Car Parking, Luggage Center, Cheppal stand, Dormitary, Rooms, Devotees Waiting Hall, Tonsure Hall, Bathing and Toilet Facilities at Ammani Amman Mandapam", "Hindu Religious and Charitable Endowments || Joint Commissioner office - Thiruvannamalai || Arulmigu Arunachaleswarar Temple - Tiruvannamalai", "Tiruvannamalai", "25-Dec-2026 06:00 PM", "12-Jan-2027 12:00 PM"),
    ("2026_HRCE_745560_1", "2026_HRCE_2512", "Selection of an Architectural and Design Consultant for Planning, Preparation of Estimate Reports, Preparation of Building Drawings and Structural Design Vetting for Providing Basic Amenities to Devotees", "Hindu Religious and Charitable Endowments || Joint Commissioner office - Thiruvannamalai || Arulmigu Arunachaleswarar Temple - Tiruvannamalai", "Tiruvannamalai", "25-Dec-2026 05:30 PM", "12-Jan-2027 12:00 PM"),
    ("2026_TUFID_745024_1", "TUFIDCO/UCF/490/MM/2026", "Consultancy Services", "TN Urban Finance and Infrastructure Devp Corp Ltd", "Chennai", "24-Dec-2026 05:30 PM", "25-Jan-2027 12:00 PM"),
    ("2026_PWD_744651_1", "PWD/BCMC1/23/2026-27", "Practicing Company Secretary", "PWD || PWD CE buildings || Buildings (C and M) Circle 1, PWD, Chennai", "Chennai", "23-Dec-2026 06:00 PM", "21-Jan-2027 03:00 PM"),
    ("2026_TNMSC_742274_1", "199/TNMSC/ENGG/CIVIL/2026", "PREPARATION OF A MASTER PLAN TO CREATE MODERN HEALTHCARE INFRASTRUCTURE COMMENSURATE WITH FUTURE HEALTH NEEDS IN GOVERNMENT MEDICAL COLLEGE HOSPITALS AND GOVERNMENT DISTRICT HEADQUARTERS HOSPITALS ACROSS THE STATE OF TAMIL NADU", "Tamilnadu Medical Services Corporation || Services", "Statewide, Tamil Nadu", "23-Dec-2026 09:15 AM", "22-Jan-2027 03:00 PM"),
    ("2026_TNMSC_744232_1", "201/ TNMSC/CIVIL/ MHC/2026-Consultancy", "ENGAGEMENT OF CONSULTANT TO PREPARE A DETAILED PROJECT REPORT (DPR) FOR THE ESTABLISHMENT OF MASTER HEALTH CHECK-UP (MHC) CENTRES IN GOVERNMENT MEDICAL COLLEGE HOSPITALS AND GOVERNMENT HEADQUARTERS HOSPITALS ACROSS TAMIL NADU", "Tamilnadu Medical Services Corporation || Services", "Statewide, Tamil Nadu", "22-Dec-2026 06:55 PM", "08-Jan-2027 03:00 PM"),
    ("2026_MAWS_744147_1", "MSCL / 000003 / 2024", "Selection of IEC/BCC Implementation agency for Solid Waste Management, Source segregation and behavior change communication in Madurai City Under CITIIS 2.0 Scheme", "MAWS || Madurai Municipal Corporation", "Madurai", "22-Dec-2026 06:55 PM", "07-Jan-2027 03:00 PM"),
    ("2026_MAWS_743662_1", "5617_1/2026/MCE1", "Engagement of Consultancy Services for Prepatation of Detailed Project Report DPR for lntegrated Sewage Treatment Plant STP Upgradation, Treated Water Reuse, and Underground Sewerage System UGSS Extension and Revamping in Thanjavur City Municipal", "MAWS || Thanjavur Corporation", "Thanjavur", "22-Dec-2026 09:00 AM", "07-Jan-2027 03:00 PM"),
    ("2026_CoC_743341_1", "B.D.C.No.B1/3683/2026", "To Engage Consultancy Service for the Detailed Project Report for Construction of CHSS at Rotler Street in Div 58 Zone 05", "Corporation of Chennai || Regional office Central, CoC", "Chennai", "21-Dec-2026 05:00 PM", "04-Jan-2027 11:00 AM"),
    ("2026_CoC_743359_1", "B.D.C.No.B1/3215/2026", "To Engage Consultancy Service for the Detailed Project Report for Construction of New Classroom block at Chennai Higher Secondary School CHSS at Maduvinkarai Five Furlong Road campus in Div 172 Zone 13", "Corporation of Chennai || Regional office Central, CoC", "Chennai", "21-Dec-2026 05:00 PM", "04-Jan-2027 11:00 AM"),
    ("2026_CoC_743163_1", "B.D.C.No.B1/3681/2026", "To Engage Consultancy Service for the Detailed Project Report for Construction of Class Rooms G plus 1 with Staircase and Toilet for Chennai primary School at MMDA 59th Street in Div 19 Zone 02", "Corporation of Chennai || Regional office Central, CoC", "Chennai", "21-Dec-2026 02:00 PM", "04-Jan-2027 11:00 AM"),
    ("2026_CoC_743107_1", "B.D.C.No.B1/3680/2026", "To Engage Consultancy Service for the Detailed Project Report for Construction of Class Roms G plus 1 with Staircase and Toilet for Chennai primary School at Manali New Town 57th Block 35th Street in Div 15 Zone 02", "Corporation of Chennai || Regional office Central, CoC", "Chennai", "21-Dec-2026 02:00 PM", "04-Jan-2027 11:00 AM"),
    ("2026_CoC_743250_1", "B.D.C.No.B1/3682/2026", "To Engage Consultancy Service for the Detailed Project Report for Construction of Chennai Middle School at VK Pillai Street Choolai in Div 58 Zone 05", "Corporation of Chennai || Regional office Central, CoC", "Chennai", "21-Dec-2026 02:00 PM", "04-Jan-2027 11:00 AM"),
    ("2026_TNCRM_742438_1", "IN-TNSHORE-568368-CS-LCS", "Engaging a Communication Firm for the TNSHORE Project", "Tamil Nadu Coastal Restoration Mission", "Chennai", "19-Dec-2026 04:15 PM", "19-Jan-2027 03:00 PM"),
    ("2026_TIDCO_742314_1", "TIDCO/DIC/2026-27", "REQUEST FOR PROPOSAL (RFP) FOR SELECTION OF MARKETING CONSULTANT FOR INVESTMENT PROMOTION AND MARKETING OF TAMIL NADU DEFENCE INDUSTRIAL CORRIDOR (TNDIC)", "Tamil Nadu Industrial Development Corporation Ltd", "Chennai", "18-Dec-2026 05:10 PM", "22-Jan-2027 03:00 PM"),
    ("2026_TNCRM_742112_1", "IN-TNSHORE-568380-CS-LCS", "Consultancy Firm for Providing Statutory Audit Services under the TN SHORE Project", "Tamil Nadu Coastal Restoration Mission", "Chennai", "18-Dec-2026 03:15 PM", "18-Jan-2027 03:00 PM"),
    ("2026_TNPCB_741492_1", "TNPCB/4483/2026-ITW-1/2026", "Selection of Consultancy Firm to Provide Project Management Support, Functional and Technical Study, Preparation of FRS and Preparation of System Integrator Tender Documents for the Revamping and Integration of TNPCBs OCMMS", "Tamil Nadu Pollution Control Board", "Chennai", "18-Dec-2026 09:00 AM", "05-Jan-2027 02:00 PM"),
    ("2026_DSCOC_740613_1", "398/24-25", "NABL consultant services", "Directorate of Seed certification and Organic Certification || Seed Testing Laboratory - Coimbatore", "Coimbatore", "16-Dec-2026 05:30 PM", "07-Jan-2027 10:00 AM"),
    ("2026_TIDCO_740625_1", "TIDCO/Aerospace Park-Sulur/2026-27", "REQUEST FOR PROPOSAL FOR SELECTION OF CONSULTANT FOR PREPARATION OF DETAILED PROJECT REPORT (DPR), BILL OF QUANTITIES (BOQ) AND GOOD FOR CONSTRUCTION (GFC) DRAWINGS FOR INFRASTRUCTURE WORKS OF THE AEROSPACE PARK AT SULUR, COIMBATORE", "Tamil Nadu Industrial Development Corporation Ltd", "Coimbatore", "16-Dec-2026 04:00 PM", "28-Jan-2027 03:00 PM"),
    ("2026_MAWS_738160_1", "107_1/2024/MCE4", "Engaging Programme Management Consultant (PMC) for Implementation of CITIS 2.0 Projects for Thanjavur Smart City Limited", "MAWS || Thanjavur Corporation", "Thanjavur", "12-Dec-2026 02:00 PM", "11-Jan-2027 03:00 PM"),
    ("2026_TNHB_736565_1", "TNHB/MC/02/2026-27", "ENGAGEMENT OF ARCHITECTURAL CONSULTANT FOR THE PROPOSED CONSTRUCTION OF 60 RESIDENTIAL FLATS (UNDER SELF FINANCE SCHEME) OF VILWARAYANATHAM VILLAGE IN GUNDUSALAI ROAD AT CUDDALORE DISTRICT", "Tamil Nadu Housing Board || Madurai Circle", "Cuddalore", "11-Dec-2026 12:00 PM", "19-Jan-2027 12:00 PM"),
    ("2026_CMDAC_735740_1", "Tender Notice No.E-Gov/SPEED/2026-2027 -1", "SPEED Single Platform for Efficient Expedited Development", "Chennai Metropolitan Development Authority || Construction Wing", "Chennai", "09-Dec-2026 06:55 PM", "25-Jan-2027 03:00 PM"),
    ("2026_PWD_734924_1", "17 BCM/2026-27", "Services work", "PWD || PWD CE buildings || Buildings (C and M) Circle 2, PWD, Chennai", "Chennai", "09-Dec-2026 03:00 PM", "19-Jan-2027 03:00 PM"),
    ("2026_MAWS_734510_1", "107_2/2024/MCE4", "Selection of IEC/BCC Implementation Agency for Solid Waste Management, Source Segregation and Behavior Change Communication in Thanjavur City Municipal Corporation", "MAWS || Thanjavur Corporation", "Thanjavur", "08-Dec-2026 06:00 PM", "11-Jan-2027 03:00 PM"),
    ("2026_MAWS_733959_1", "107/2024/MCE4", "Selection of Consultancy Firm for Preparation of Detailed Project Report DPR and technical consultancy services for CITIIS 2.0 An integrated solid waste management Project of Thanjavur City Municipal Corporation", "MAWS || Thanjavur Corporation", "Thanjavur", "08-Dec-2026 04:00 PM", "11-Jan-2027 03:00 PM"),
    ("2026_TUIFS_733004_1", "DIPR/3781/TENDER/2026", "Consulting Services for Preparation of Feasibility Reports and Bid Documents for Conversion and Retrofitting of Existing Streetlights into Energy Efficient LED Streetlights for various Urban Local Bodies (ULBs) in Tamil Nadu", "Tamil Nadu Urban Infrastructure Financial Services Ltd", "Statewide, Tamil Nadu", "08-Dec-2026 11:30 AM", "04-Jan-2027 11:00 AM"),
    ("2026_MAWS_733123_1", "E5/6052/2025", "KfW Scheme_Request for Proposal for appointment of Project Management Consultant PMC to implement Under Ground Sewerage Scheme to left out and added areas and Construction of 35.25 MLD STP SBR Technology to Karur corporation", "MAWS || Karur Municipality", "Karur", "08-Dec-2026 09:00 AM", "25-Jan-2027 03:00 PM"),
]


def _parse_tn_dt(dt_str: str) -> datetime:
    return datetime.strptime(dt_str, "%d-%b-%Y %I:%M %p")


def fetch_verified_tn_tenders() -> List[NormalizedTender]:
    results: List[NormalizedTender] = []
    verified_ts = datetime(2026, 12, 31, 15, 18, 0)

    for tid, ref_no, title, org_chain, district, pub_s, close_s in VERIFIED_TN_TENDERS_RAW:
        parts = [p.strip() for p in org_chain.split("||")]
        organisation = parts[0]
        department = " — ".join(parts[1:]) if len(parts) > 1 else parts[0]
        pub_dt = _parse_tn_dt(pub_s)
        close_dt = _parse_tn_dt(close_s)
        sector = infer_sector(f"{title} {org_chain}")

        results.append(
            NormalizedTender(
                tender_id=tid,
                reference_number=ref_no,
                title=title,
                description=(
                    f"Official Open Tender published on Tamil Nadu e-Procurement Portal (tntenders.gov.in) "
                    f"under Product Category: Consultancy by {org_chain}. "
                    f"Tender Reference: {ref_no}. Full NIT & BOQ documents are hosted on the official portal."
                ),
                organisation=organisation,
                department=department,
                state="Tamil Nadu",
                district=district,
                location=f"{district}, Tamil Nadu",
                sector=sector,
                tender_category="Consultancy",
                procurement_method="Open Tender",
                published_date=pub_dt,
                closing_date=close_dt,
                # Values & EMD are inside the CAPTCHA-gated detail page / NIT PDF;
                # strictly stored as None rather than fabricated!
                estimated_value_inr=None,
                emd_amount_inr=None,
                tender_fee_inr=None,
                source_code="tntenders",
                source_name="Tamil Nadu e-Procurement (tntenders.gov.in)",
                source_url="https://tntenders.gov.in/#/ActiveTenders",
                portal_search_hint=f"Open tntenders.gov.in/#/ActiveTenders and search Tender ID: {tid}",
                documents=[
                    {
                        "title": f"Official Tamil Nadu e-Procurement Portal (Search ID: {tid})",
                        "url": "https://tntenders.gov.in/#/ActiveTenders",
                        "type": "portal",
                    },
                    {
                        "title": "Tamil Nadu Advanced Tender Search",
                        "url": "https://tntenders.gov.in/#/TenderSearch",
                        "type": "search",
                    },
                ],
                last_verified_at=verified_ts,
            )
        )

    return results
