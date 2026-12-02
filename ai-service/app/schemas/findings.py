from typing import Any, Literal
from pydantic import BaseModel, Field

FindingType = Literal[
    "missing_information",
    "internal_conflict",
    "database_mismatch",
    "document_mismatch",
    "possible_duplicate",
    "workflow_inconsistency",
    "low_confidence",
    "potential_anomaly",
]

SeverityLevel = Literal["low", "medium", "high", "critical"]


class EvidencePayload(BaseModel):
    documentName: str
    page: int | None = None
    field: str
    value: Any = None
    sourceText: str | None = None
    confidence: float = Field(default=0.9, ge=0.0, le=1.0)
    comparedValue: Any = None
    comparedSource: str | None = None
    targetEntity: Literal["projects", "parcels"] | None = None
    targetEntityId: str | None = None
    targetColumn: str | None = None
    suggestedOverrideValue: Any = None


class FindingDraft(BaseModel):
    rule_id: str
    type: FindingType
    severity: SeverityLevel
    title: str
    description: str
    evidence: EvidencePayload
    recommendation: str


class RunCreateRequest(BaseModel):
    runId: str
    runCode: str | None = None
    documentId: str
    documentVersion: int = 1
    documentName: str
    documentTypeHint: str | None = None
    mimeType: str = "application/pdf"
    projectId: str
    parcelId: str | None = None
    storageKey: str
    checksumSha256: str
    callbackUrl: str | None = None


class RunAcceptedResponse(BaseModel):
    accepted: bool = True
    runId: str
    status: str = "queued"
