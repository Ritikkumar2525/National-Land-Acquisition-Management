#!/usr/bin/env python3
"""
Generate realistic, multi-page land acquisition PDFs for NLAMS seeding.
Some documents intentionally contain discrepancies (acreage mismatch,
missing annexures, missing signatures, budget anomalies) so the Python
LangGraph + Groq AI agent detects real findings on first run.
"""

from pathlib import Path
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas


OUTPUT_DIR = Path(__file__).resolve().parent.parent / "seed-assets" / "documents"


def _draw_header(c: canvas.Canvas, title: str, doc_code: str, page_num: int, total_pages: int) -> None:
    width, height = A4
    c.setFont("Helvetica-Bold", 11)
    c.drawString(20 * mm, height - 18 * mm, "NATIONAL LAND ACQUISITION MANAGEMENT SYSTEM (NLAMS)")
    c.setFont("Helvetica", 9)
    c.drawString(20 * mm, height - 23 * mm, f"{title}  |  Document Ref: {doc_code}")
    c.line(20 * mm, height - 26 * mm, width - 20 * mm, height - 26 * mm)
    c.setFont("Helvetica", 8)
    c.drawRightString(width - 20 * mm, 14 * mm, f"Page {page_num} of {total_pages}")


def _draw_paragraphs(c: canvas.Canvas, lines: list[str], start_y_mm: float = 255) -> None:
    y = start_y_mm * mm
    c.setFont("Helvetica", 10)
    for line in lines:
        if line.startswith("## "):
            y -= 4 * mm
            c.setFont("Helvetica-Bold", 11)
            c.drawString(20 * mm, y, line[3:])
            c.setFont("Helvetica", 10)
            y -= 6 * mm
        elif line == "":
            y -= 4 * mm
        else:
            c.drawString(20 * mm, y, line)
            y -= 5.5 * mm


def build_nh48_proposal(path: Path) -> None:
    c = canvas.Canvas(str(path), pagesize=A4)
    total_pages = 12
    for page in range(1, total_pages + 1):
        _draw_header(c, "NH-48 Highway Expansion — Phase 1 Proposal", "DOC-PROP-NH48-01", page, total_pages)
        if page == 1:
            _draw_paragraphs(c, [
                "## OFFICIAL LAND ACQUISITION PROPOSAL",
                "Project Name: NH-48 Highway Expansion",
                "Project Code: PRJ-NH48-001",
                "Implementing Agency: National Highways Authority of India (NHAI)",
                "State: Rajasthan",
                "District: Udaipur",
                "Proposal Title: Initial Land Acquisition Proposal (Phase 1)",
                "Submitted By: Amit Singh, Regional Officer, NHAI",
                "Date: 2026-01-20",
            ])
        elif page == 3:
            _draw_paragraphs(c, [
                "## Section 2: Land Requirement & Corridor Alignment",
                "Widening of NH-48 from 4 lanes to 6 lanes passing through Udaipur district.",
                "Affected Revenue Villages: Village Bhuwana, Village Sukher, Village Amberi.",
                "",
                "...the total land required for phase 1 of NH-48 widening is estimated at 800 acres...",
                "Total Area Requested: 800 acres",
                "Agricultural Land: 610 acres | Commercial: 110 acres | Residential/Barren: 80 acres",
            ])
        elif page == 8:
            _draw_paragraphs(c, [
                "## Section 4: Estimated Compensation & Financial Outlay",
                "Estimated Budget: INR 45,00,00,000 (Rs. 45 Crores)",
                "Average Estimated Compensation Rate: INR 5,62,500 per acre",
                "Historical District Average Benchmark: INR 36,00,00,000 for comparable corridor width.",
                "Includes 100% Solatium under RFCTLARR Act 2013 and structure valuation provisions.",
            ])
        elif page == 12:
            _draw_paragraphs(c, [
                "## Section 7: Mandatory Attachments & Certification",
                "...detailed parcel boundaries are provided in Annexure-B attached herewith...",
                "Referenced Attachments: Annexure-A (Corridor Alignment Summary), Annexure-B (Survey Map).",
                "Note: Annexure-B map sheets are omitted from this consolidated upload.",
                "",
                "Authorized Signatory: Amit Singh (NHAI Regional Office, Udaipur)",
            ])
        else:
            _draw_paragraphs(c, [
                f"## Section {page}: Corridor Survey & Stakeholder Schedule",
                f"Standard statutory compliance notes for NH-48 Highway Expansion (Page {page}).",
                "Includes Gazette notification preparation under Section 3(A) of NH Act 1956.",
            ])
        c.showPage()
    c.save()


def build_survey_report_bhuwana(path: Path) -> None:
    c = canvas.Canvas(str(path), pagesize=A4)
    total_pages = 4
    for page in range(1, total_pages + 1):
        _draw_header(c, "Joint Measurement Survey Report — Village Bhuwana", "DOC-SVY-BHU-02", page, total_pages)
        if page == 1:
            _draw_paragraphs(c, [
                "## JOINT MEASUREMENT SURVEY REPORT",
                "Project Name: NH-48 Highway Expansion (PRJ-NH48-001)",
                "District: Udaipur | State: Rajasthan | Locality: Village Bhuwana",
                "Survey Team: District Revenue Inspector & NHAI GIS Unit",
                "Survey Date: 2026-02-15",
            ])
        elif page == 2:
            _draw_paragraphs(c, [
                "## Parcel Measurement Schedule",
                "Parcel Identifier: PCL-001 | Survey Number: SVY-101 | Owner: Ramesh Patel",
                "Land Type: Agricultural | Claimed Survey Area: 5.2 acres",
                "",
                "Parcel Identifier: PCL-002 | Survey Number: SVY-102 | Owner: Suresh Kumar",
                "Land Type: Agricultural | Claimed Survey Area: 3.8 acres",
                "",
                "Parcel Identifier: PCL-007 | Survey Number: SVY-103 | Owner: Dinesh Sharma",
                "Land Type: Barren | Claimed Survey Area: 1.5 acres",
            ])
        else:
            _draw_paragraphs(c, [
                f"## Field Verification Notes (Page {page})",
                "Boundary pillars verified along village revenue chain markers.",
                "Signed: Patwari Circle Bhuwana & Tehsildar Udaipur.",
            ])
        c.showPage()
    c.save()


def build_form_c_metro_p442(path: Path) -> None:
    c = canvas.Canvas(str(path), pagesize=A4)
    total_pages = 2
    _draw_header(c, "Form-C Consent to Acquire — Metro Rail Phase III", "DOC-FRMC-HYD-442", 1, total_pages)
    _draw_paragraphs(c, [
        "## FORM-C CONSENT TO ACQUIRE LAND",
        "Project Name: Metro Rail Phase III (PRJ-METRO-002)",
        "State: Telangana | District: Hyderabad",
        "Parcel Identifier: P-442 | Survey Number: SVY-HYD-442",
        "Measured Area: 2.4 acres | Land Type: Agricultural",
        "Primary Owner: Ramesh Singh",
        "Joint Co-Owner: Kavita Singh",
    ])
    c.showPage()

    _draw_header(c, "Form-C Consent to Acquire — Signatures", "DOC-FRMC-HYD-442", 2, total_pages)
    _draw_paragraphs(c, [
        "## Statutory Consent Declarations & Signatures",
        "1. Primary Owner Signature (Ramesh Singh): [SIGNED DIGITALLY - 2026-09-12]",
        "2. Co-Owner Signature (Kavita Singh): [MISSING / UNSIGNED]",
        "3. Land Acquisition Officer Attestation: Pending co-owner consent completion.",
    ])
    c.showPage()
    c.save()


def build_compensation_award_pcl001(path: Path) -> None:
    c = canvas.Canvas(str(path), pagesize=A4)
    total_pages = 3
    for page in range(1, total_pages + 1):
        _draw_header(c, "Compensation Award & Disbursement Order", "DOC-COMP-PCL001-03", page, total_pages)
        if page == 1:
            _draw_paragraphs(c, [
                "## FINAL COMPENSATION AWARD UNDER RFCTLARR ACT 2013",
                "Project Name: NH-48 Highway Expansion (PRJ-NH48-001)",
                "Parcel Identifier: PCL-001 | Survey Number: SVY-101",
                "Beneficiary / Owner Name: Ramesh Patel",
                "Aadhaar (Masked): XXXX-XXXX-4921",
                "Bank Account: State Bank of India | Acct: *******8832 | IFSC: SBIN000123",
            ])
        elif page == 2:
            _draw_paragraphs(c, [
                "## Assessment & Payment Breakdown",
                "Base Land Value (Guideline): INR 6,00,000",
                "Solatium (100% of Base): INR 6,00,000",
                "Structures & Assets Valuation: INR 3,00,000",
                "Total Assessed Compensation: INR 15,00,000",
                "Disbursed Amount: INR 15,00,000",
                "Payment Method: DBT | UTR Number: SBIN4928189392 | Disbursed At: 2026-05-15",
            ])
        else:
            _draw_paragraphs(c, [
                "## Approval & Audit Certification",
                "Approved By: Rajesh Sharma, District Authority, Udaipur",
                "Status: Disbursed in full. No pending encumbrances.",
            ])
        c.showPage()
    c.save()


def build_possession_certificate_pcl007(path: Path) -> None:
    c = canvas.Canvas(str(path), pagesize=A4)
    total_pages = 2
    _draw_header(c, "Certificate of Physical & Legal Possession", "DOC-POSS-PCL007-04", 1, total_pages)
    _draw_paragraphs(c, [
        "## CERTIFICATE OF POSSESSION",
        "Certificate Number: POSS-UDR-2026-007",
        "Project Name: NH-48 Highway Expansion (PRJ-NH48-001)",
        "Acquired Parcel: PCL-007 | Survey Number: SVY-103",
        "Locality: Village Bhuwana, District Udaipur, Rajasthan",
        "Original Owner: Dinesh Sharma",
        "Handover Authority: District Collectorate, Udaipur",
        "Possession Date: 2026-02-15",
    ])
    c.showPage()

    _draw_header(c, "Certificate of Physical & Legal Possession — Sign-Off", "DOC-POSS-PCL007-04", 2, total_pages)
    _draw_paragraphs(c, [
        "## Statutory Handover Attestation",
        "Physical and legal possession of parcel PCL-007 (1.5 acres, Barren) has been",
        "transferred free from all encumbrances pursuant to the Land Acquisition Act.",
        "",
        "Signed: Land Acquisition Officer, Udaipur (Rajesh Sharma)",
        "Signed: Authority Signatory, District Collectorate Udaipur",
    ])
    c.showPage()
    c.save()


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    generators = {
        "NH48_Phase1_Acquisition_Proposal.pdf": build_nh48_proposal,
        "Survey_Report_Bhuwana.pdf": build_survey_report_bhuwana,
        "FormC_Consent_P442.pdf": build_form_c_metro_p442,
        "Compensation_Award_PCL001.pdf": build_compensation_award_pcl001,
        "Possession_Certificate_PCL007.pdf": build_possession_certificate_pcl007,
    }
    for filename, fn in generators.items():
        target = OUTPUT_DIR / filename
        fn(target)
        print(f"Generated {target} ({target.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
