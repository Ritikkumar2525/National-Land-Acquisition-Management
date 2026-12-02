import io
import re
from typing import Any
from docx import Document as DocxDocument
from pypdf import PdfReader
from app.schemas.extraction import CorridorVertex, ExtractedDocumentData, ParcelClaim


def _parse_number(raw: str) -> float | None:
    cleaned = re.sub(r"[^\d.]", "", raw)
    if not cleaned:
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def parse_document_pages(raw_bytes: bytes, mime_type: str, filename: str) -> list[dict[str, Any]]:
    """Extract per-page text and structural cues from PDF, DOCX, TXT, or Image bytes."""
    lower = filename.lower()
    if mime_type == "application/pdf" or lower.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(raw_bytes))
        pages: list[dict[str, Any]] = []
        for idx, page in enumerate(reader.pages, start=1):
            text = (page.extract_text() or "").strip()
            pages.append(
                {
                    "page_num": idx,
                    "text": text,
                    "char_count": len(text),
                    "needs_ocr": len(text) < 40,
                    "ocr_used": False,
                }
            )
        return pages

    if "wordprocessingml" in mime_type or lower.endswith(".docx"):
        doc = DocxDocument(io.BytesIO(raw_bytes))
        paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
        table_lines: list[str] = []
        for table in doc.tables:
            for row in table.rows:
                table_lines.append(" | ".join(c.text.strip() for c in row.cells))
        combined = "\n".join(paragraphs + table_lines)
        return [{"page_num": 1, "text": combined, "char_count": len(combined), "needs_ocr": False, "ocr_used": False}]

    if mime_type.startswith("text/") or lower.endswith(".txt"):
        text = raw_bytes.decode("utf-8", errors="replace").strip()
        return [{"page_num": 1, "text": text, "char_count": len(text), "needs_ocr": False, "ocr_used": False}]

    return [
        {
            "page_num": 1,
            "text": "",
            "char_count": 0,
            "needs_ocr": True,
            "ocr_used": False,
            "image_bytes_len": len(raw_bytes),
        }
    ]


def classify_deterministic(full_text: str, filename: str, hint: str | None = None) -> tuple[str, float, str]:
    txt = f"{filename}\n{full_text}".lower()
    if "proposal" in txt or "land acquisition proposal" in txt:
        return ("land_acquisition_proposal", 0.96, "Contains Land Acquisition Proposal headings and budget/area schedule.")
    if "survey" in txt or "measurement" in txt:
        return ("survey_report", 0.95, "Contains survey parcel measurement schedule.")
    if "form-c" in txt or "consent" in txt or "approval" in txt:
        return ("approval_document", 0.94, "Contains Form-C statutory consent declarations.")
    if "compensation" in txt or "solatium" in txt or "utr" in txt:
        return ("compensation_document", 0.97, "Contains RFCTLARR compensation award breakdown.")
    if "possession" in txt or "handover" in txt:
        return ("possession_document", 0.97, "Contains official certificate of physical/legal possession.")
    if "ror" in txt or "jamabandi" in txt or "land record" in txt:
        return ("land_record", 0.92, "Contains land ownership/ROR record references.")
    if "rehabilitation" in txt or "resettlement" in txt:
        return ("rr_document", 0.91, "Contains Rehabilitation & Resettlement plan text.")
    if hint:
        return (hint, 0.80, "Used upload document type metadata hint.")
    return ("other", 0.72, "General unclassified acquisition file.")


def extract_structured_fields_deterministic(pages: list[dict[str, Any]]) -> ExtractedDocumentData:
    """Deterministic regex extractor capturing grounded metrics, page numbers, and source quotes."""
    full_text = "\n".join(p.get("text", "") for p in pages)
    data = ExtractedDocumentData()

    def _find_with_page(pattern: str, flags: int = re.IGNORECASE) -> tuple[re.Match[str] | None, int | None, str | None]:
        for p in pages:
            for line in p.get("text", "").splitlines():
                m = re.search(pattern, line, flags)
                if m:
                    return m, p["page_num"], line.strip()
        return None, None, None

    if m := re.search(r"Project Name:\s*([^\n(|]+)", full_text, re.IGNORECASE):
        data.project_name = m.group(1).strip()
    if m := re.search(r"\b(PRJ-[A-Z0-9-]+)\b", full_text):
        data.project_code = m.group(1).strip()
    if m := re.search(r"State:\s*([A-Za-z ]+?)(?:\s*\||\n|$)", full_text, re.IGNORECASE):
        data.state = m.group(1).strip()
    if m := re.search(r"District:\s*([A-Za-z ]+?)(?:\s*\||\n|$)", full_text, re.IGNORECASE):
        data.district = m.group(1).strip()
    if m := re.search(r"Locality:\s*([^\n|]+)", full_text, re.IGNORECASE):
        data.locality = m.group(1).strip()

    # Project total area request
    area_match, area_page, area_quote = _find_with_page(
        r"(?:Total Area Requested|total land required[^0-9]*?estimated at)\s*:?\s*([0-9]+(?:\.[0-9]+)?)\s*acres"
    )
    if area_match:
        data.total_area_requested_acres = float(area_match.group(1))
        data.total_area_page = area_page
        data.total_area_quote = area_quote

    # Estimated Budget & Benchmark
    budget_m, budget_page, budget_quote = _find_with_page(
        r"Estimated Budget:\s*(?:INR|Rs\.?)\s*([0-9,]+(?:\.[0-9]+)?)"
    )
    if budget_m:
        data.estimated_budget_inr = _parse_number(budget_m.group(1))
        data.budget_page = budget_page
        data.budget_quote = budget_quote

    bench_m, _, _ = _find_with_page(
        r"Historical District Average Benchmark:\s*(?:INR|Rs\.?)\s*([0-9,]+(?:\.[0-9]+)?)"
    )
    if bench_m:
        data.historical_benchmark_inr = _parse_number(bench_m.group(1))

    # Parcel claims inside survey schedules or certificates
    for p in pages:
        lines = p.get("text", "").splitlines()
        cur_claim: ParcelClaim | None = None
        for line in lines:
            pm = re.search(r"(?:Parcel Identifier|Acquired Parcel):\s*([A-Za-z0-9-]+)", line, re.IGNORECASE)
            if pm:
                cur_claim = ParcelClaim(parcel_code=pm.group(1).strip(), page=p["page_num"], quote=line.strip())
                if sm := re.search(r"Survey Number:\s*([A-Za-z0-9-]+)", line, re.IGNORECASE):
                    cur_claim.survey_number = sm.group(1).strip()
                if om := re.search(r"Owner:\s*([^|\n]+)", line, re.IGNORECASE):
                    cur_claim.owner_name = om.group(1).strip()
                data.parcel_claims.append(cur_claim)
            elif cur_claim is not None:
                if am := re.search(r"(?:Claimed Survey Area|Measured Area):\s*([0-9]+(?:\.[0-9]+)?)\s*acres", line, re.IGNORECASE):
                    cur_claim.claimed_area_acres = float(am.group(1))
                    cur_claim.quote = f"{cur_claim.quote} | {line.strip()}"
                    cur_claim = None

    # Handle inline single-parcel area on Form-C or certificate pages
    if data.parcel_claims and data.parcel_claims[0].claimed_area_acres is None:
        m_area, _, _ = _find_with_page(r"(?:Measured Area|\()\s*([0-9]+(?:\.[0-9]+)?)\s*acres")
        if m_area:
            data.parcel_claims[0].claimed_area_acres = float(m_area.group(1))

    # Owners
    for m_own in re.finditer(r"(?:Primary Owner|Joint Co-Owner|Beneficiary / Owner Name|Original Owner|Owner):\s*([^\n|]+)", full_text, re.IGNORECASE):
        name = m_own.group(1).strip()
        if name and name not in data.owner_names:
            data.owner_names.append(name)

    # Compensation fields
    for pattern, attr in [
        (r"Base Land Value[^:]*:\s*(?:INR|Rs\.?)\s*([0-9,]+(?:\.[0-9]+)?)", "base_land_value_inr"),
        (r"Solatium[^:]*:\s*(?:INR|Rs\.?)\s*([0-9,]+(?:\.[0-9]+)?)", "solatium_amount_inr"),
        (r"Structures[^:]*:\s*(?:INR|Rs\.?)\s*([0-9,]+(?:\.[0-9]+)?)", "structures_value_inr"),
        (r"Total Assessed Compensation:\s*(?:INR|Rs\.?)\s*([0-9,]+(?:\.[0-9]+)?)", "assessed_compensation_inr"),
        (r"Disbursed Amount:\s*(?:INR|Rs\.?)\s*([0-9,]+(?:\.[0-9]+)?)", "disbursed_amount_inr"),
    ]:
        m_val, _, _ = _find_with_page(pattern)
        if m_val:
            setattr(data, attr, _parse_number(m_val.group(1)))

    if m_utr := re.search(r"UTR Number:\s*([A-Z0-9]+)", full_text, re.IGNORECASE):
        data.utr_number = m_utr.group(1).strip()
    if m_cert := re.search(r"Certificate Number:\s*([A-Z0-9-]+)", full_text, re.IGNORECASE):
        data.certificate_number = m_cert.group(1).strip()

    # Polygon corner coordinates extraction (explicit Lat/Lon labels, tables, or bracketed pairs)
    num_re = r"(-?\d{2,7}(?:\.\d+)?)"
    for p in pages:
        page_num = p["page_num"]
        for line in p.get("text", "").splitlines():
            clean = line.strip()
            if not clean:
                continue

            # Pattern 1: Explicit labeled Latitude / Longitude in any order on a line
            lat_m = re.search(rf"(?:lat(?:itude)?)\s*[:=]?\s*{num_re}", clean, re.IGNORECASE)
            lon_m = re.search(rf"(?:lon(?:gitude)?|lng)\s*[:=]?\s*{num_re}", clean, re.IGNORECASE)
            if lat_m and lon_m:
                label_m = re.match(r"^([A-Za-z0-9_#-]+(?:\s+[A-Za-z0-9_#-]+)?)\s*[:|,-]", clean)
                data.corridor_vertices.append(
                    CorridorVertex(
                        label=label_m.group(1).strip() if label_m else f"V{len(data.corridor_vertices) + 1}",
                        x=float(lon_m.group(1)),
                        y=float(lat_m.group(1)),
                        order_hint="lon_lat",
                        page=page_num,
                        quote=clean,
                    )
                )
                continue

            # Pattern 2: Bracketed coordinate pairs, e.g. [77.0185, 28.4970] or Corner 1: (77.0185, 28.4970)
            bracket_m = re.search(rf"[\[(]\s*{num_re}\s*[,;\s]\s*{num_re}\s*[\])]", clean)
            if bracket_m:
                # Avoid false-positive years/numbers by ensuring coordinates fall in India lat/lon or UTM magnitude
                v1, v2 = float(bracket_m.group(1)), float(bracket_m.group(2))
                if (6 <= v1 <= 98 and 6 <= v2 <= 98) or (v1 > 10000 and v2 > 10000):
                    label_m = re.match(r"^([A-Za-z0-9_#-]+(?:\s+[A-Za-z0-9_#-]+)?)\s*[:|,-]", clean)
                    data.corridor_vertices.append(
                        CorridorVertex(
                            label=label_m.group(1).strip() if label_m else f"V{len(data.corridor_vertices) + 1}",
                            x=v1,
                            y=v2,
                            order_hint="auto",
                            page=page_num,
                            quote=clean,
                        )
                    )
                    continue

            # Pattern 3: Pipe/space tabular vertex line, e.g. "Corner 1 | 77.0180 | 28.4970" or "V1: 77.0180, 28.4970"
            tab_m = re.match(
                rf"^(?:corner|vertex|pt|point|p|c|v)\s*[-#]?\s*(\d+|[A-Z]\d+)\s*[:|\s]\s*{num_re}\s*[,|\s]\s*{num_re}\b",
                clean,
                re.IGNORECASE,
            )
            if tab_m:
                v1, v2 = float(tab_m.group(2)), float(tab_m.group(3))
                if (6 <= v1 <= 98 and 6 <= v2 <= 98) or (v1 > 10000 and v2 > 10000):
                    data.corridor_vertices.append(
                        CorridorVertex(
                            label=f"Corner {tab_m.group(1)}",
                            x=v1,
                            y=v2,
                            order_hint="auto",
                            page=page_num,
                            quote=clean,
                        )
                    )

    if data.corridor_vertices and data.total_area_requested_acres is not None:
        data.claimed_corridor_area_acres = data.total_area_requested_acres

    # Annexures & Missing markers
    data.referenced_annexures = sorted(set(re.findall(r"Annexure-[A-Z0-9]+", full_text, re.IGNORECASE)))
    for p in pages:
        for line in p.get("text", "").splitlines():
            low = line.lower()
            if "omitted" in low or ("not attached" in low) or ("not found" in low):
                data.missing_annexure_notes.append(f"p.{p['page_num']}: {line.strip()}")
            if "[missing" in low or "unsigned" in low or "pending co-owner" in low:
                data.unsigned_markers.append(f"p.{p['page_num']}: {line.strip()}")

    return data
