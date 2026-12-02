from typing import Literal
from pydantic import BaseModel, Field

DocumentCategoryType = Literal[
    "land_acquisition_proposal",
    "survey_report",
    "land_record",
    "compensation_document",
    "approval_document",
    "rr_document",
    "possession_document",
    "other",
]


class ClassificationOutput(BaseModel):
    document_type: DocumentCategoryType = Field(description="Classified NLAMS document category")
    confidence: float = Field(ge=0.0, le=1.0, description="Confidence score 0..1")
    rationale: str = Field(description="Short rationale citing key terms found")


class ParcelClaim(BaseModel):
    parcel_code: str
    survey_number: str | None = None
    owner_name: str | None = None
    claimed_area_acres: float | None = None
    page: int | None = None
    quote: str | None = None


class CorridorVertex(BaseModel):
    label: str | None = None
    x: float = Field(description="Longitude (preferred) or first coordinate value from document")
    y: float = Field(description="Latitude (preferred) or second coordinate value from document")
    order_hint: Literal["auto", "lon_lat", "lat_lon", "utm43n"] = "auto"
    page: int | None = None
    quote: str | None = None


class ExtractedDocumentData(BaseModel):
    project_name: str | None = None
    project_code: str | None = None
    state: str | None = None
    district: str | None = None
    locality: str | None = None
    total_area_requested_acres: float | None = None
    total_area_quote: str | None = None
    total_area_page: int | None = None
    estimated_budget_inr: float | None = None
    historical_benchmark_inr: float | None = None
    budget_quote: str | None = None
    budget_page: int | None = None
    parcel_claims: list[ParcelClaim] = Field(default_factory=list)
    corridor_vertices: list[CorridorVertex] = Field(default_factory=list)
    corridor_crs: str | None = None
    claimed_corridor_area_acres: float | None = None
    owner_names: list[str] = Field(default_factory=list)
    base_land_value_inr: float | None = None
    solatium_amount_inr: float | None = None
    structures_value_inr: float | None = None
    assessed_compensation_inr: float | None = None
    disbursed_amount_inr: float | None = None
    utr_number: str | None = None
    certificate_number: str | None = None
    possession_date: str | None = None
    authority: str | None = None
    referenced_annexures: list[str] = Field(default_factory=list)
    missing_annexure_notes: list[str] = Field(default_factory=list)
    unsigned_markers: list[str] = Field(default_factory=list)
