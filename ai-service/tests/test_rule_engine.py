from app.services.rule_engine import TOTAL_VERIFICATION_RULES, evaluate_all_rules


def test_rule_engine_detects_area_annexure_and_budget_findings():
    extracted = {
        "total_area_requested_acres": 800.0,
        "total_area_page": 3,
        "total_area_quote": "...estimated at 800 acres...",
        "estimated_budget_inr": 450000000.0,
        "historical_benchmark_inr": 360000000.0,
        "budget_page": 8,
        "referenced_annexures": ["Annexure-A", "Annexure-B"],
        "missing_annexure_notes": ["p.12: Note: Annexure-B map sheets are omitted"],
        "parcel_claims": [
            {"parcel_code": "PCL-001", "claimed_area_acres": 5.2, "page": 2, "quote": "PCL-001 5.2 acres"}
        ],
    }
    db_ctx = {
        "project": {"id": "prj_01", "total_area_acres": 842.6, "budget_inr": 450000000.0},
        "parcels": [
            {
                "id": "pcl_001",
                "code": "PCL-001",
                "area_acres": 4.4,
                "gis_calculated_acres": 24.6737,
            }
        ],
        "baseline": {"avg_project_budget_inr": 360000000.0},
        "siblings": [],
    }

    findings, rules_run = evaluate_all_rules(
        document_name="NH48_Phase1_Acquisition_Proposal.pdf",
        classification="land_acquisition_proposal",
        confidence=0.96,
        extracted=extracted,
        self_check_issues=[],
        db_context=db_ctx,
    )
    assert rules_run == TOTAL_VERIFICATION_RULES == 42
    types = {f["type"] for f in findings}
    assert "database_mismatch" in types
    assert "missing_information" in types
    assert "potential_anomaly" in types
    proj_mismatch = next(f for f in findings if f["title"] == "Total Area Discrepancy")
    assert proj_mismatch["evidence"]["suggestedOverrideValue"] == 800.0
    assert proj_mismatch["evidence"]["targetEntity"] == "projects"
    assert proj_mismatch["evidence"]["targetColumn"] == "total_area_acres"


def test_rule_engine_clean_award_produces_zero_findings():
    extracted = {
        "base_land_value_inr": 600000.0,
        "solatium_amount_inr": 600000.0,
        "structures_value_inr": 300000.0,
        "assessed_compensation_inr": 1500000.0,
        "parcel_claims": [],
    }
    findings, rules_run = evaluate_all_rules(
        document_name="Compensation_Award_PCL001.pdf",
        classification="compensation_document",
        confidence=0.97,
        extracted=extracted,
        self_check_issues=[],
        db_context={"project": {}, "parcels": [], "baseline": {}, "siblings": []},
    )
    assert rules_run == 42
    assert findings == []
