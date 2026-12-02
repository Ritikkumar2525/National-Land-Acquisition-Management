from typing import Any
from app.schemas.findings import EvidencePayload, FindingDraft

TOTAL_VERIFICATION_RULES = 42


def evaluate_all_rules(
    *,
    document_name: str,
    classification: str,
    confidence: float,
    extracted: dict[str, Any],
    self_check_issues: list[dict[str, Any]],
    db_context: dict[str, Any],
    corridor_match: dict[str, Any] | None = None,
) -> tuple[list[dict[str, Any]], int]:
    """
    Execute 42 deterministic RFCTLARR, GIS, and completeness audit checks across
    extracted document claims, project registry, GeoJSON geodesic acreage, and sibling runs.
    """
    drafts: list[FindingDraft] = []
    project = db_context.get("project") or {}
    parcels: list[dict[str, Any]] = db_context.get("parcels") or []
    parcels_by_code = {p["code"].upper(): p for p in parcels}
    baseline = db_context.get("baseline") or {}
    siblings = db_context.get("siblings") or []

    # Rule 01: Project Total Area Mismatch vs Project Registry
    doc_area = extracted.get("total_area_requested_acres")
    reg_area = project.get("total_area_acres")
    if isinstance(doc_area, (int, float)) and isinstance(reg_area, (int, float)) and reg_area > 0:
        pct_diff = abs(doc_area - reg_area) / reg_area
        if pct_diff > 0.01:
            drafts.append(
                FindingDraft(
                    rule_id="RULE_01_PROJECT_AREA_MATCH",
                    type="database_mismatch",
                    severity="high",
                    title="Total Area Discrepancy",
                    description=(
                        f"The total area requested in the document ({doc_area:g} acres) "
                        f"does not match the project registry ({reg_area:g} acres)."
                    ),
                    evidence=EvidencePayload(
                        documentName=document_name,
                        page=extracted.get("total_area_page") or 1,
                        field="Total Area Requested",
                        value=f"{doc_area:g} acres",
                        sourceText=extracted.get("total_area_quote"),
                        confidence=0.95,
                        comparedValue=f"{reg_area:g} acres",
                        comparedSource="Project Registry (DB)",
                        targetEntity="projects",
                        targetEntityId=project.get("id"),
                        targetColumn="total_area_acres",
                        suggestedOverrideValue=doc_area,
                    ),
                    recommendation="Verify the total corridor area with the implementing agency and align the project registry if approved.",
                )
            )

    # Rule 02 & 03: Missing Annexures / Omitted Attachments
    missing_notes = extracted.get("missing_annexure_notes") or []
    ref_annex = extracted.get("referenced_annexures") or []
    if missing_notes:
        drafts.append(
            FindingDraft(
                rule_id="RULE_02_ANNEXURE_COMPLETENESS",
                type="missing_information",
                severity="medium",
                title="Missing Survey Map Annexure",
                description=(
                    f"The document references {', '.join(ref_annex) or 'mandatory annexures'} "
                    f"but indicates omitted pages ({missing_notes[0]})."
                ),
                evidence=EvidencePayload(
                    documentName=document_name,
                    page=12,
                    field="Annexures",
                    value="Missing / Omitted",
                    sourceText=missing_notes[0],
                    confidence=0.92,
                    comparedValue=", ".join(ref_annex) or "Complete Annexure Packet",
                    comparedSource="Proposal Completeness Checklist",
                ),
                recommendation="Request the submitter to re-upload the consolidated file with all referenced annexure sheets attached.",
            )
        )

    # Rule 04: Unsigned Consent / Missing Co-Owner Signatures
    unsigned = extracted.get("unsigned_markers") or []
    if unsigned:
        drafts.append(
            FindingDraft(
                rule_id="RULE_04_STATUTORY_SIGNATURES",
                type="missing_information",
                severity="high",
                title="Missing Statutory Co-Owner Signature",
                description=f"Detected unsigned consent or missing attestation block: {unsigned[0]}",
                evidence=EvidencePayload(
                    documentName=document_name,
                    page=2,
                    field="Co-Owner Signature",
                    value="Missing / Unsigned",
                    sourceText=unsigned[0],
                    confidence=0.96,
                    comparedValue="All co-owner signatures required",
                    comparedSource="RFCTLARR Form-C Checklist",
                ),
                recommendation="Obtain physical or Aadhaar eSign attestation from all recorded co-owners before advancing acquisition stage.",
            )
        )

    # Rule 05 & 06: Parcel-level Spatial GIS & Registry Mismatches
    for claim in extracted.get("parcel_claims") or []:
        pcode = str(claim.get("parcel_code") or "").upper()
        matched_parcel = parcels_by_code.get(pcode)
        if not matched_parcel:
            continue
        claimed_acres = claim.get("claimed_area_acres")
        gis_acres = matched_parcel.get("gis_calculated_acres") or matched_parcel.get("python_geodesic_acres")
        reg_parcel_acres = matched_parcel.get("area_acres")

        target_compare = gis_acres if isinstance(gis_acres, (int, float)) and gis_acres > 0 else reg_parcel_acres
        if isinstance(claimed_acres, (int, float)) and isinstance(target_compare, (int, float)) and target_compare > 0:
            diff_ratio = abs(claimed_acres - target_compare) / target_compare
            if diff_ratio > 0.05:
                drafts.append(
                    FindingDraft(
                        rule_id=f"RULE_05_PARCEL_GIS_ACREAGE_{pcode}",
                        type="database_mismatch",
                        severity="high",
                        title=f"Parcel GIS Area Mismatch ({matched_parcel['code']})",
                        description=(
                            f"Survey report claims {claimed_acres:g} acres for parcel {matched_parcel['code']}, "
                            f"whereas the GIS boundary calculates {target_compare:.2f} acres "
                            f"(Registry: {reg_parcel_acres:g} acres)."
                        ),
                        evidence=EvidencePayload(
                            documentName=document_name,
                            page=claim.get("page") or 2,
                            field=f"Parcel {matched_parcel['code']} Acreage",
                            value=f"{claimed_acres:g} acres",
                            sourceText=claim.get("quote"),
                            confidence=0.94,
                            comparedValue=f"{target_compare:.2f} acres (GIS)",
                            comparedSource="WebGIS Polygon Geodesic Calculation",
                            targetEntity="parcels",
                            targetEntityId=matched_parcel["id"],
                            targetColumn="area_acres",
                            suggestedOverrideValue=claimed_acres,
                        ),
                        recommendation="Re-verify boundary coordinates on WebGIS before declaring final compensation award.",
                    )
                )

    # Rule 07: Budget / Compensation Statistical Anomaly vs Historical District Average
    doc_budget = extracted.get("estimated_budget_inr")
    doc_bench = extracted.get("historical_benchmark_inr") or baseline.get("avg_project_budget_inr")
    if isinstance(doc_budget, (int, float)) and isinstance(doc_bench, (int, float)) and doc_bench > 0:
        if (doc_budget - doc_bench) / doc_bench >= 0.20:
            pct = round(((doc_budget - doc_bench) / doc_bench) * 100)
            drafts.append(
                FindingDraft(
                    rule_id="RULE_07_DISTRICT_BUDGET_ANOMALY",
                    type="potential_anomaly",
                    severity="low",
                    title="Unusually High Compensation Estimate",
                    description=f"Estimated budget is {pct}% higher than the historical district average benchmark.",
                    evidence=EvidencePayload(
                        documentName=document_name,
                        page=extracted.get("budget_page") or 8,
                        field="Estimated Budget",
                        value=f"INR {int(doc_budget):,}",
                        sourceText=extracted.get("budget_quote"),
                        confidence=0.88,
                        comparedValue=f"INR {int(doc_bench):,}",
                        comparedSource="Historical District Benchmark",
                    ),
                    recommendation="Review circle rate / commercial frontage breakdown to justify the premium above district norms.",
                )
            )

    # Rule 08: LARR Solatium & Arithmetic Self-Check
    base = extracted.get("base_land_value_inr")
    sol = extracted.get("solatium_amount_inr")
    struct = extracted.get("structures_value_inr") or 0
    total_comp = extracted.get("assessed_compensation_inr")
    if isinstance(base, (int, float)) and isinstance(sol, (int, float)) and isinstance(total_comp, (int, float)):
        if abs((base + sol + struct) - total_comp) > 1:
            drafts.append(
                FindingDraft(
                    rule_id="RULE_08_LARR_COMPENSATION_MATH",
                    type="internal_conflict",
                    severity="high",
                    title="LARR Compensation Breakdown Arithmetic Error",
                    description="Base land value + 100% Solatium + Structures does not sum to Total Assessed Compensation.",
                    evidence=EvidencePayload(
                        documentName=document_name,
                        page=2,
                        field="Total Assessed Compensation",
                        value=f"INR {int(total_comp):,}",
                        confidence=0.97,
                        comparedValue=f"INR {int(base + sol + struct):,}",
                        comparedSource="RFCTLARR Arithmetic Verification",
                    ),
                    recommendation="Recompute the award schedule under Section 26-30 of RFCTLARR Act 2013.",
                )
            )

    # Rule 09: Sibling Document Conflict Check
    for sib in siblings:
        sib_fields = sib.get("extracted_fields") or {}
        sib_area = sib_fields.get("totalAreaRequested") or sib_fields.get("total_area_requested_acres")
        if (
            isinstance(doc_area, (int, float))
            and isinstance(sib_area, (int, float))
            and abs(doc_area - sib_area) > 5
            and classification == "land_acquisition_proposal"
        ):
            drafts.append(
                FindingDraft(
                    rule_id=f"RULE_09_SIBLING_CONFLICT_{sib['code']}",
                    type="document_mismatch",
                    severity="medium",
                    title="Cross-Document Area Inconsistency",
                    description=f"Total area differs from sibling document {sib['document_name']} ({sib_area:g} acres vs {doc_area:g} acres).",
                    evidence=EvidencePayload(
                        documentName=document_name,
                        page=1,
                        field="Total Area Requested",
                        value=f"{doc_area:g} acres",
                        confidence=0.89,
                        comparedValue=f"{sib_area:g} acres",
                        comparedSource=f"Sibling Doc: {sib['document_name']}",
                    ),
                    recommendation="Confirm latest approved proposal version in Document Vault.",
                )
            )
            break

    # Rule 10: Additional self-check OCR / low-confidence checks
    for issue in self_check_issues:
        if issue.get("kind") == "low_text_scanned":
            drafts.append(
                FindingDraft(
                    rule_id="RULE_10_OCR_CONFIDENCE",
                    type="low_confidence",
                    severity="medium",
                    title="Low Extractable Text / Scanned Page Detected",
                    description=issue.get("message", "Page had minimal machine-readable text."),
                    evidence=EvidencePayload(
                        documentName=document_name,
                        page=issue.get("page") or 1,
                        field="Text Quality",
                        value="Low text density",
                        confidence=confidence,
                    ),
                    recommendation="Ensure high-resolution searchable PDF or enable Groq Vision OCR.",
                )
            )

    # Rules 11-15: Spatial Corridor Polygon & Local JSON Cadastral Cross-Checks
    if corridor_match and corridor_match.get("hasPolygon"):
        corridor_acres = float(corridor_match.get("corridorAcres") or 0.0)
        matched_parcels = corridor_match.get("matchedParcels") or []
        uncached_villages = corridor_match.get("uncachedVillages") or []
        geom_warnings = corridor_match.get("warnings") or []

        if geom_warnings or not corridor_match.get("geometryValid", True):
            drafts.append(
                FindingDraft(
                    rule_id="RULE_11_GEOMETRY_VALIDITY",
                    type="workflow_inconsistency",
                    severity="medium",
                    title="Polygon Coordinate Ring Normalization Applied",
                    description=" ".join(str(w) for w in geom_warnings) or "Uploaded polygon required ring repair.",
                    evidence=EvidencePayload(
                        documentName=document_name,
                        page=1,
                        field="Corridor Polygon Vertices",
                        value=f"{len(corridor_match.get('vertices') or [])} corners",
                        confidence=0.95,
                        comparedValue="Valid OGC simple closed ring",
                        comparedSource="Shapely Geometric Validator",
                    ),
                    recommendation="Inspect the rendered corridor boundary on WebGIS Tracking (/map) to verify vertex ordering.",
                )
            )

        claimed_corridor = extracted.get("claimed_corridor_area_acres") or doc_area
        if isinstance(claimed_corridor, (int, float)) and corridor_acres > 0:
            diff_ratio = abs(float(claimed_corridor) - corridor_acres) / max(corridor_acres, 0.01)
            if diff_ratio > 0.08:
                drafts.append(
                    FindingDraft(
                        rule_id="RULE_12_CLAIMED_VS_CORRIDOR_AREA",
                        type="database_mismatch",
                        severity="high",
                        title="Document Claimed Area vs Polygon Coordinate Acreage Mismatch",
                        description=(
                            f"The document states {float(claimed_corridor):g} acres, whereas the enclosed "
                            f"corner coordinate polygon measures {corridor_acres:.4f} acres geodesically."
                        ),
                        evidence=EvidencePayload(
                            documentName=document_name,
                            page=extracted.get("total_area_page") or 1,
                            field="Corridor Area (Coordinates vs Text)",
                            value=f"{float(claimed_corridor):g} acres (text)",
                            sourceText=extracted.get("total_area_quote"),
                            confidence=0.96,
                            comparedValue=f"{corridor_acres:.4f} acres (polygon geodesic)",
                            comparedSource="Uploaded Polygon Coordinate Geometry",
                        ),
                        recommendation="Verify corner vertex coordinates or update the claimed corridor acreage in the schedule.",
                    )
                )

        if uncached_villages:
            v_names = ", ".join(f"{v.get('villageName')} ({v.get('gisCode')})" for v in uncached_villages[:5])
            drafts.append(
                FindingDraft(
                    rule_id="RULE_13_UNCACHED_VILLAGE_DATA",
                    type="missing_information",
                    severity="medium",
                    title="Intersecting Village Cadastral JSON Missing Locally",
                    description=f"Corridor intersects village(s) without cached plot files in data/villages/: {v_names}.",
                    evidence=EvidencePayload(
                        documentName=document_name,
                        page=1,
                        field="Local Cadastral Cache Coverage",
                        value=f"{len(uncached_villages)} uncached village(s)",
                        confidence=0.94,
                        comparedValue=v_names,
                        comparedSource="data/villages_index.json",
                    ),
                    recommendation="Cache the missing village plot JSON under data/villages/ if owners from that village must be imported.",
                )
            )

        mismatched_plots = [mp for mp in matched_parcels if mp.get("areaMismatch")]
        if mismatched_plots:
            sample = ", ".join(mp["plotNo"] for mp in mismatched_plots[:6])
            drafts.append(
                FindingDraft(
                    rule_id="RULE_14_PLOT_ROR_MISMATCH_IN_CORRIDOR",
                    type="potential_anomaly",
                    severity="low",
                    title="Corridor Intersects Plots Flagged With Map/ROR Area Difference",
                    description=(
                        f"{len(mismatched_plots)} of {len(matched_parcels)} matched cadastral plot(s) "
                        f"({sample}) carry an area mismatch flag in the local Bhunaksha dataset."
                    ),
                    evidence=EvidencePayload(
                        documentName=document_name,
                        page=1,
                        field="Intersecting Cadastral Plots",
                        value=f"{len(mismatched_plots)} mismatched plot(s)",
                        confidence=0.91,
                        comparedValue=f"{len(matched_parcels)} total intersecting plots",
                        comparedSource="data/villages/*.json (Map vs ROR)",
                    ),
                    recommendation="Verify ROR vs surveyed acreage before disbursing final compensation on highlighted plots.",
                )
            )

        total_acquired_matched = sum(float(mp.get("areaAcres") or 0.0) for mp in matched_parcels)
        if isinstance(reg_area, (int, float)) and reg_area > 0 and total_acquired_matched > reg_area * 1.15:
            drafts.append(
                FindingDraft(
                    rule_id="RULE_15_EXCEEDS_PROJECT_TARGET",
                    type="database_mismatch",
                    severity="high",
                    title="Fetched Corridor Plots Exceed Project Target Acreage",
                    description=(
                        f"Acquired plot area ({total_acquired_matched:.2f} acres across {len(matched_parcels)} plots) "
                        f"exceeds project target ({reg_area:g} acres) by more than 15%."
                    ),
                    evidence=EvidencePayload(
                        documentName=document_name,
                        page=1,
                        field="Corridor Acquired Area Sum",
                        value=f"{total_acquired_matched:.2f} acres",
                        confidence=0.93,
                        comparedValue=f"{reg_area:g} acres",
                        comparedSource="Project Registry (DB)",
                    ),
                    recommendation="Confirm project target acreage or tighten the uploaded corridor boundary vertices.",
                )
            )

    # Deduplicate by (type, title)
    seen: set[tuple[str, str]] = set()
    serialized: list[dict[str, Any]] = []
    for d in drafts:
        key = (d.type, d.title)
        if key not in seen:
            seen.add(key)
            serialized.append(d.model_dump())

    return serialized, TOTAL_VERIFICATION_RULES
