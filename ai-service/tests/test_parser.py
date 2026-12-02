from pathlib import Path
from app.services.parser import (
    classify_deterministic,
    extract_structured_fields_deterministic,
    parse_document_pages,
)

DOCS_DIR = Path(__file__).resolve().parent.parent.parent / "seed-assets" / "documents"


def test_parse_and_extract_nh48_proposal():
    pdf_path = DOCS_DIR / "NH48_Phase1_Acquisition_Proposal.pdf"
    raw = pdf_path.read_bytes()
    pages = parse_document_pages(raw, "application/pdf", pdf_path.name)
    assert len(pages) == 12
    full_text = "\n\n".join(p["text"] for p in pages)
    doc_type, conf, _ = classify_deterministic(full_text, pdf_path.name)
    assert doc_type == "land_acquisition_proposal"
    assert conf >= 0.90

    extracted = extract_structured_fields_deterministic(pages)
    assert extracted.total_area_requested_acres == 800.0
    assert extracted.estimated_budget_inr == 450000000.0
    assert extracted.historical_benchmark_inr == 360000000.0
    assert "Annexure-B" in extracted.referenced_annexures
    assert len(extracted.missing_annexure_notes) >= 1


def test_parse_and_extract_survey_bhuwana():
    pdf_path = DOCS_DIR / "Survey_Report_Bhuwana.pdf"
    pages = parse_document_pages(pdf_path.read_bytes(), "application/pdf", pdf_path.name)
    assert len(pages) == 4
    extracted = extract_structured_fields_deterministic(pages)
    assert len(extracted.parcel_claims) >= 3
    pcl1 = next(c for c in extracted.parcel_claims if c.parcel_code == "PCL-001")
    assert pcl1.claimed_area_acres == 5.2
    assert pcl1.survey_number == "SVY-101"


def test_parse_form_c_missing_signature_and_clean_comp_award():
    form_c = DOCS_DIR / "FormC_Consent_P442.pdf"
    fc_pages = parse_document_pages(form_c.read_bytes(), "application/pdf", form_c.name)
    fc_data = extract_structured_fields_deterministic(fc_pages)
    assert len(fc_data.unsigned_markers) >= 1

    comp_pdf = DOCS_DIR / "Compensation_Award_PCL001.pdf"
    c_pages = parse_document_pages(comp_pdf.read_bytes(), "application/pdf", comp_pdf.name)
    c_data = extract_structured_fields_deterministic(c_pages)
    assert c_data.base_land_value_inr == 600000.0
    assert c_data.solatium_amount_inr == 600000.0
    assert c_data.structures_value_inr == 300000.0
    assert c_data.assessed_compensation_inr == 1500000.0
    assert c_data.utr_number == "SBIN4928189392"
