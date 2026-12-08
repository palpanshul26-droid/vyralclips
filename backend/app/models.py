"""Pydantic schemas for VyralClipper API requests and responses."""

from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field


PlanId = Literal["free", "pro_299", "studio_1200"]
QualityId = Literal["1080p", "4k", "4k60"]
WhisperModelId = Literal["tiny", "base"]


class ViralMoment(BaseModel):
    id: str
    startTime: float = Field(..., ge=0.0, description="Clip start in seconds")
    endTime: float = Field(..., gt=0.0, description="Clip end in seconds")
    viralityScore: int = Field(..., ge=0, le=100)
    title: str
    hookReason: str


class TranscriptCue(BaseModel):
    start: float
    end: float
    text: str


class AnalyzeUrlRequest(BaseModel):
    url: str = Field(..., min_length=5)
    uid: Optional[str] = None


class AnalyzeResponse(BaseModel):
    sourceId: str
    duration: float
    width: int
    height: int
    fps: float
    detectedLanguage: str = "en"
    transcriptPreview: str
    transcriptSegments: list[TranscriptCue] = Field(default_factory=list)
    moments: list[ViralMoment]
    analyzerSource: str = "gemini"


class AnalyzeJobStatus(BaseModel):
    jobId: str
    status: Literal["queued", "processing", "completed", "failed"]
    progress: str = "Queued for AI analysis..."
    result: Optional[AnalyzeResponse] = None
    error: Optional[str] = None


class TranslateTranscriptRequest(BaseModel):
    sourceId: str
    targetLanguage: str = "en"
    startTime: Optional[float] = Field(default=None, ge=0.0)
    endTime: Optional[float] = Field(default=None, gt=0.0)


class TranslateTranscriptResponse(BaseModel):
    sourceId: str
    targetLanguage: str
    segments: list[TranscriptCue]
    fullText: str
    translatorSource: str = "gemini"


class RenderClipRequest(BaseModel):
    sourceId: str
    startTime: float = Field(..., ge=0.0)
    endTime: float = Field(..., gt=0.0)
    enableReframe: bool = True
    enableAudioEnhance: bool = True
    enableCaptions: bool = True
    whisperModel: WhisperModelId = "tiny"
    captionStyle: str = "classic_clean"
    captionLanguage: str = "en"
    plan: PlanId = "free"
    quality: QualityId = "1080p"
    uid: Optional[str] = None


class RenderClipResponse(BaseModel):
    clipId: str
    downloadUrl: str
    duration: float
    width: int
    height: int
    fps: int
    fileSizeMb: float = 0.0
    watermarkApplied: bool
    captionStyle: str
    captionLanguage: str = "en"
    audioEnhanced: bool
    reframed: bool
    wordCount: int


class RenderJobStatus(BaseModel):
    jobId: str
    status: Literal["queued", "processing", "completed", "failed"]
    progress: str = "Queued..."
    result: Optional[RenderClipResponse] = None
    error: Optional[str] = None
