from app.services.parser import extract_structured_fields_deterministic
from app.services.rule_engine import evaluate_all_rules
from app.services import spatial_matcher
from app.services.spatial_matcher import match_corridor_against_data_json


def test_extract_corridor_vertices_multiple_formats():
    pages = [
        {
            "page_num": 1,
            "text": (
                "Dwarka Expressway Sector 110 Interchange\n"
                "Total Area Requested: 42.5 acres\n"
                "Corner 1: Latitude 28.4960, Longitude 77.0165\n"
                "Corner 2: [77.0220, 28.4960]\n"
                "Corner 3 | 77.0220 | 28.5005\n"
                "Corner 4: (28.5005, 77.0165)\n"
            ),
        }
    ]
    extracted = extract_structured_fields_deterministic(pages)
    assert extracted.claimed_corridor_area_acres == 42.5
    assert len(extracted.corridor_vertices) == 4
    assert extracted.corridor_vertices[0].order_hint == "lon_lat"
    assert extracted.corridor_vertices[0].x == 77.0165
    assert extracted.corridor_vertices[0].y == 28.4960


def test_spatial_matcher_intersects_sarai_allahwardi_and_rule12():
    # Box intersecting Sarai Allahwardi (0502601178R.json) in Gurugram
    vertices = [
        {"label": "C1", "x": 77.0165, "y": 28.4960, "order_hint": "lon_lat", "page": 1},
        {"label": "C2", "x": 77.0220, "y": 28.4960, "order_hint": "lon_lat", "page": 1},
        {"label": "C3", "x": 77.0220, "y": 28.5005, "order_hint": "lon_lat", "page": 1},
        {"label": "C4", "x": 77.0165, "y": 28.5005, "order_hint": "lon_lat", "page": 1},
    ]
    result = match_corridor_against_data_json(vertices)
    assert result["hasPolygon"] is True
    assert result["geometryValid"] is True
    assert result["corridorGeojson"] is not None
    assert result["corridorAcres"] > 20.0
    assert len(result["matchedParcels"]) > 0

    first_parcel = result["matchedParcels"][0]
    assert first_parcel["gisCode"].startswith("05026")
    assert 0.01 <= first_parcel["overlapFraction"] <= 1.0
    assert first_parcel["areaAcres"] > 0
    assert first_parcel["geometryGeojson"]["type"] in ("Polygon", "MultiPolygon")
    assert isinstance(first_parcel["owners"], list)

    # Verify at least some matched parcels carry real landowner records
    owned = [p for p in result["matchedParcels"] if len(p["owners"]) > 0]
    assert len(owned) > 0
    assert len(result["deduplicatedStakeholders"]) > 0

    # Verify Rule 12 flags mismatch between inflated text claim and polygon geodesic area
    findings, rules_run = evaluate_all_rules(
        document_name="Sector110_Corridor_Schedule.pdf",
        classification="land_acquisition_proposal",
        confidence=0.98,
        extracted={
            "total_area_requested_acres": 500.0,
            "claimed_corridor_area_acres": 500.0,
            "total_area_page": 1,
            "parcel_claims": [],
            "referenced_annexures": [],
            "missing_annexure_notes": [],
            "unsigned_markers": [],
        },
        self_check_issues=[],
        db_context={"project": {}, "parcels": [], "baseline": {}, "siblings": []},
        corridor_match=result,
    )
    assert rules_run == 42
    titles = {f["title"] for f in findings}
    assert "Document Claimed Area vs Polygon Coordinate Acreage Mismatch" in titles


def test_spatial_matcher_live_bhunaksha_fallback_for_uncached_village(monkeypatch):
    # Pick an uncached village entry in villages_index.json and mock _fetch_live_bhunaksha_plots
    monkeypatch.setattr(
        spatial_matcher,
        "_load_villages_index",
        lambda _dir: [
            {
                "gisCode": "0502699999R",
                "villageName": "LiveFallbackVillage",
                "tehsilName": "Gurugram",
                "districtName": "Gurugram",
                "bboxWgs84": [77.0500, 28.5100, 77.0600, 28.5200],
            }
        ],
    )
    monkeypatch.setattr(
        spatial_matcher,
        "_fetch_live_bhunaksha_plots",
        lambda _bbox, _max_plots, uncached_codes: [
            {
                "type": "Feature",
                "properties": {
                    "gisCode": "0502699999R",
                    "plotNo": "42//1",
                    "villageName": "LiveFallbackVillage",
                    "tehsilName": "Gurugram",
                    "districtName": "Gurugram",
                    "areaAcres": 1.25,
                    "areaMismatch": False,
                    "owners": [
                        {
                            "name": "सुरेश कुमार पुत्र रामलाल",
                            "shareRaw": "हिस्सा/भाग : 20.0 Marla",
                            "shareValue": 20.0,
                            "shareUnit": "Marla",
                        }
                    ],
                },
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [
                        [
                            [77.0510, 28.5110],
                            [77.0530, 28.5110],
                            [77.0530, 28.5130],
                            [77.0510, 28.5130],
                            [77.0510, 28.5110],
                        ]
                    ],
                },
            }
        ]
        if "0502699999R" in uncached_codes
        else [],
    )

    result = match_corridor_against_data_json(
        [
            {"label": "C1", "x": 77.0505, "y": 28.5105, "order_hint": "lon_lat"},
            {"label": "C2", "x": 77.0540, "y": 28.5105, "order_hint": "lon_lat"},
            {"label": "C3", "x": 77.0540, "y": 28.5140, "order_hint": "lon_lat"},
            {"label": "C4", "x": 77.0505, "y": 28.5140, "order_hint": "lon_lat"},
        ]
    )
    assert result["hasPolygon"] is True
    assert result["uncachedVillages"] == []
    assert len(result["matchedParcels"]) == 1
    assert result["matchedParcels"][0]["surveyNumber"] == "0502699999R:42//1"
    assert result["matchedParcels"][0]["familyHeadName"] == "सुरेश कुमार पुत्र रामलाल"
    assert len(result["deduplicatedStakeholders"]) == 1
