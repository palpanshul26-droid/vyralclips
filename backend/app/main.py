"""VyralClipper FastAPI backend server with Range-streaming downloads and multi-language translation."""

from __future__ import annotations

import asyncio
import logging
import re
import shutil
import uuid
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse

from app.config import CAPTION_LANGUAGES, CAPTION_STYLES, PLANS, WHISPER_MODELS, settings
from app.models import (
    AnalyzeJobStatus,
    AnalyzeResponse,
    AnalyzeUrlRequest,
    RenderClipRequest,
    RenderClipResponse,
    RenderJobStatus,
    TranscriptCue,
    TranslateTranscriptRequest,
    TranslateTranscriptResponse,
)
from app.services.caption_service import load_cached_transcript, translate_segments_via_gemini
from app.services.downloader import download_video_from_url, probe_video
from app.services.gemini_analyzer import analyze_viral_moments
from app.services.video_pipeline import render_clip_sequential

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="VyralClipper Zero-Cost AI Video API",
    version="1.1.0",
    description="OpusClip-style AI viral clipping, 9:16 face reframe, audio enhance, and multi-language captions.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SOURCES_DIR = settings.WORK_DIR / "sources"
SOURCES_DIR.mkdir(parents=True, exist_ok=True)
ANALYZE_JOBS: dict[str, AnalyzeJobStatus] = {}
RENDER_JOBS: dict[str, RenderJobStatus] = {}


def _find_source_file(source_id: str) -> Path:
    if not re.fullmatch(r"[a-zA-Z0-9_-]{6,32}", source_id):
        raise HTTPException(status_code=400, detail="Invalid sourceId format.")
    matches = [
        p for p in SOURCES_DIR.glob(f"{source_id}.*")
        if not p.name.endswith((".words.json", ".transcript.json"))
    ]
    if not matches:
        raise HTTPException(status_code=404, detail="Source video not found or expired.")
    return matches[0]


@app.get("/")
def root():
    return {
        "service": "VyralClipper Zero-Cost AI Backend",
        "status": "running",
        "health": "/api/health",
        "docs": "/docs",
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "ffmpeg": shutil.which("ffmpeg") is not None,
        "geminiConfigured": bool(settings.GEMINI_API_KEY),
        "whisperModel": settings.WHISPER_MODEL,
    }


@app.get("/api/meta")
def get_metadata():
    return {
        "plans": list(PLANS.values()),
        "captionStyles": list(CAPTION_STYLES.values()),
        "captionLanguages": list(CAPTION_LANGUAGES.values()),
        "whisperModels": list(WHISPER_MODELS.values()),
    }


@app.post("/api/analyze/upload", response_model=AnalyzeResponse)
async def analyze_uploaded_video(file: UploadFile = File(...)):
    source_id = uuid.uuid4().hex[:12]
    suffix = Path(file.filename or "video.mp4").suffix.lower()
    if suffix not in (".mp4", ".mov", ".webm", ".mkv", ".m4v"):
        suffix = ".mp4"
    target_path = SOURCES_DIR / f"{source_id}{suffix}"

    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    written = 0
    try:
        with target_path.open("wb") as out_f:
            while chunk := await file.read(1024 * 512):
                written += len(chunk)
                if written > max_bytes:
                    raise HTTPException(
                        status_code=413,
                        detail=f"File exceeds {settings.MAX_UPLOAD_MB}MB upload limit.",
                    )
                out_f.write(chunk)

        meta = probe_video(target_path)
        moments, preview, source_tag, cues, detected_lang = await analyze_viral_moments(
            video_path=target_path,
            duration=meta.duration,
            has_audio=meta.has_audio,
            work_dir=settings.WORK_DIR,
        )
        return AnalyzeResponse(
            sourceId=source_id,
            duration=meta.duration,
            width=meta.width,
            height=meta.height,
            fps=meta.fps,
            detectedLanguage=detected_lang,
            transcriptPreview=preview,
            transcriptSegments=cues,
            moments=moments,
            analyzerSource=source_tag,
        )
    except HTTPException:
        target_path.unlink(missing_ok=True)
        raise
    except Exception as exc:
        target_path.unlink(missing_ok=True)
        logger.exception("Upload analysis failed")
        raise HTTPException(status_code=400, detail=f"Failed to process video: {exc}") from exc


@app.post("/api/analyze/url", response_model=AnalyzeResponse)
async def analyze_video_url(payload: AnalyzeUrlRequest):
    source_id = uuid.uuid4().hex[:12]
    downloaded_path: Path | None = None
    try:
        downloaded_path = await download_video_from_url(
            url=payload.url,
            output_dir=SOURCES_DIR,
            source_id=source_id,
        )
        meta = probe_video(downloaded_path)
        moments, preview, source_tag, cues, detected_lang = await analyze_viral_moments(
            video_path=downloaded_path,
            duration=meta.duration,
            has_audio=meta.has_audio,
            work_dir=settings.WORK_DIR,
        )
        return AnalyzeResponse(
            sourceId=source_id,
            duration=meta.duration,
            width=meta.width,
            height=meta.height,
            fps=meta.fps,
            detectedLanguage=detected_lang,
            transcriptPreview=preview,
            transcriptSegments=cues,
            moments=moments,
            analyzerSource=source_tag,
        )
    except Exception as exc:
        if downloaded_path and downloaded_path.exists():
            downloaded_path.unlink(missing_ok=True)
        logger.exception("URL analysis failed")
        raise HTTPException(status_code=400, detail=str(exc)) from exc


async def _execute_upload_analyze_job(job_id: str, source_id: str, target_path: Path) -> None:
    def update_progress(msg: str) -> None:
        if job_id in ANALYZE_JOBS:
            ANALYZE_JOBS[job_id].status = "processing"
            ANALYZE_JOBS[job_id].progress = msg

    try:
        update_progress("Inspecting video metadata...")
        meta = await asyncio.to_thread(probe_video, target_path)
        moments, preview, source_tag, cues, detected_lang = await analyze_viral_moments(
            video_path=target_path,
            duration=meta.duration,
            has_audio=meta.has_audio,
            work_dir=settings.WORK_DIR,
            progress_cb=update_progress,
        )
        ANALYZE_JOBS[job_id].status = "completed"
        ANALYZE_JOBS[job_id].progress = "Analysis ready!"
        ANALYZE_JOBS[job_id].result = AnalyzeResponse(
            sourceId=source_id,
            duration=meta.duration,
            width=meta.width,
            height=meta.height,
            fps=meta.fps,
            detectedLanguage=detected_lang,
            transcriptPreview=preview,
            transcriptSegments=cues,
            moments=moments,
            analyzerSource=source_tag,
        )
    except Exception as exc:
        target_path.unlink(missing_ok=True)
        logger.exception("Background upload analysis job %s failed", job_id)
        ANALYZE_JOBS[job_id].status = "failed"
        ANALYZE_JOBS[job_id].progress = "Failed"
        ANALYZE_JOBS[job_id].error = f"Failed to process video: {exc}"


async def _execute_url_analyze_job(job_id: str, source_id: str, url: str) -> None:
    downloaded_path: Path | None = None

    def update_progress(msg: str) -> None:
        if job_id in ANALYZE_JOBS:
            ANALYZE_JOBS[job_id].status = "processing"
            ANALYZE_JOBS[job_id].progress = msg

    try:
        update_progress("Downloading video from URL...")
        downloaded_path = await download_video_from_url(
            url=url,
            output_dir=SOURCES_DIR,
            source_id=source_id,
        )
        update_progress("Inspecting video metadata...")
        meta = await asyncio.to_thread(probe_video, downloaded_path)
        moments, preview, source_tag, cues, detected_lang = await analyze_viral_moments(
            video_path=downloaded_path,
            duration=meta.duration,
            has_audio=meta.has_audio,
            work_dir=settings.WORK_DIR,
            progress_cb=update_progress,
        )
        ANALYZE_JOBS[job_id].status = "completed"
        ANALYZE_JOBS[job_id].progress = "Analysis ready!"
        ANALYZE_JOBS[job_id].result = AnalyzeResponse(
            sourceId=source_id,
            duration=meta.duration,
            width=meta.width,
            height=meta.height,
            fps=meta.fps,
            detectedLanguage=detected_lang,
            transcriptPreview=preview,
            transcriptSegments=cues,
            moments=moments,
            analyzerSource=source_tag,
        )
    except Exception as exc:
        if downloaded_path and downloaded_path.exists():
            downloaded_path.unlink(missing_ok=True)
        logger.exception("Background URL analysis job %s failed", job_id)
        ANALYZE_JOBS[job_id].status = "failed"
        ANALYZE_JOBS[job_id].progress = "Failed"
        ANALYZE_JOBS[job_id].error = str(exc)


@app.post("/api/analyze/upload-job", response_model=AnalyzeJobStatus)
async def start_upload_analyze_job(file: UploadFile = File(...)):
    source_id = uuid.uuid4().hex[:12]
    suffix = Path(file.filename or "video.mp4").suffix.lower()
    if suffix not in (".mp4", ".mov", ".webm", ".mkv", ".m4v"):
        suffix = ".mp4"
    target_path = SOURCES_DIR / f"{source_id}{suffix}"

    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    written = 0
    try:
        with target_path.open("wb") as out_f:
            while chunk := await file.read(1024 * 512):
                written += len(chunk)
                if written > max_bytes:
                    raise HTTPException(
                        status_code=413,
                        detail=f"File exceeds {settings.MAX_UPLOAD_MB}MB upload limit.",
                    )
                out_f.write(chunk)
    except HTTPException:
        target_path.unlink(missing_ok=True)
        raise
    except Exception as exc:
        target_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=f"Upload failed: {exc}") from exc

    if len(ANALYZE_JOBS) >= 40:
        ANALYZE_JOBS.pop(next(iter(ANALYZE_JOBS)), None)

    job_id = uuid.uuid4().hex[:12]
    job = AnalyzeJobStatus(
        jobId=job_id,
        status="queued",
        progress="Video uploaded! Queued for AI analysis...",
    )
    ANALYZE_JOBS[job_id] = job
    asyncio.create_task(_execute_upload_analyze_job(job_id, source_id, target_path))
    return job


@app.post("/api/analyze/url-job", response_model=AnalyzeJobStatus)
async def start_url_analyze_job(payload: AnalyzeUrlRequest):
    if len(ANALYZE_JOBS) >= 40:
        ANALYZE_JOBS.pop(next(iter(ANALYZE_JOBS)), None)

    source_id = uuid.uuid4().hex[:12]
    job_id = uuid.uuid4().hex[:12]
    job = AnalyzeJobStatus(
        jobId=job_id,
        status="queued",
        progress="Queued for URL download & AI analysis...",
    )
    ANALYZE_JOBS[job_id] = job
    asyncio.create_task(_execute_url_analyze_job(job_id, source_id, payload.url))
    return job


@app.get("/api/analyze/jobs/{job_id}", response_model=AnalyzeJobStatus)
def get_analyze_job_status(job_id: str):
    job = ANALYZE_JOBS.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Analysis job not found or server restarted.")
    return job


@app.post("/api/transcript/translate", response_model=TranslateTranscriptResponse)
async def translate_transcript(payload: TranslateTranscriptRequest):
    if payload.targetLanguage not in CAPTION_LANGUAGES:
        raise HTTPException(status_code=400, detail="Unsupported targetLanguage.")
    source_path = _find_source_file(payload.sourceId)
    cached_segments, detected_lang = load_cached_transcript(source_path)

    filtered = cached_segments
    if payload.startTime is not None and payload.endTime is not None:
        filtered = [
            s for s in cached_segments
            if float(s["end"]) >= payload.startTime and float(s["start"]) <= payload.endTime
        ]

    if not filtered:
        return TranslateTranscriptResponse(
            sourceId=payload.sourceId,
            targetLanguage=payload.targetLanguage,
            segments=[],
            fullText="",
            translatorSource="empty",
        )

    if payload.targetLanguage == detected_lang:
        cues = [TranscriptCue(start=float(s["start"]), end=float(s["end"]), text=str(s["text"])) for s in filtered]
        return TranslateTranscriptResponse(
            sourceId=payload.sourceId,
            targetLanguage=payload.targetLanguage,
            segments=cues,
            fullText=" ".join(c.text for c in cues),
            translatorSource="original",
        )

    translated_raw, source_tag = await translate_segments_via_gemini(filtered, payload.targetLanguage)
    cues = [
        TranscriptCue(start=float(s["start"]), end=float(s["end"]), text=str(s["text"]))
        for s in translated_raw
    ]
    return TranslateTranscriptResponse(
        sourceId=payload.sourceId,
        targetLanguage=payload.targetLanguage,
        segments=cues,
        fullText=" ".join(c.text for c in cues),
        translatorSource=source_tag,
    )


@app.post("/api/clips/render", response_model=RenderClipResponse)
async def render_clip(payload: RenderClipRequest):
    source_path = _find_source_file(payload.sourceId)
    if payload.endTime <= payload.startTime:
        raise HTTPException(status_code=400, detail="endTime must be greater than startTime.")
    try:
        return await render_clip_sequential(source_path, payload)
    except Exception as exc:
        logger.exception("Clip rendering failed")
        raise HTTPException(status_code=500, detail=f"Clip rendering error: {exc}") from exc


async def _execute_render_job(job_id: str, source_path: Path, payload: RenderClipRequest) -> None:
    def update_progress(msg: str) -> None:
        if job_id in RENDER_JOBS:
            RENDER_JOBS[job_id].status = "processing"
            RENDER_JOBS[job_id].progress = msg

    try:
        update_progress("Starting AI video pipeline...")
        result = await render_clip_sequential(source_path, payload, progress_cb=update_progress)
        RENDER_JOBS[job_id].status = "completed"
        RENDER_JOBS[job_id].progress = "Ready for download!"
        RENDER_JOBS[job_id].result = result
    except Exception as exc:
        logger.exception("Background render job %s failed", job_id)
        RENDER_JOBS[job_id].status = "failed"
        RENDER_JOBS[job_id].progress = "Failed"
        RENDER_JOBS[job_id].error = str(exc)


@app.post("/api/clips/jobs", response_model=RenderJobStatus)
async def start_render_job(payload: RenderClipRequest):
    source_path = _find_source_file(payload.sourceId)
    if payload.endTime <= payload.startTime:
        raise HTTPException(status_code=400, detail="endTime must be greater than startTime.")

    if len(RENDER_JOBS) >= 40:
        oldest_key = next(iter(RENDER_JOBS))
        RENDER_JOBS.pop(oldest_key, None)

    job_id = uuid.uuid4().hex[:12]
    job = RenderJobStatus(
        jobId=job_id,
        status="queued",
        progress="Queued for AI clip export...",
    )
    RENDER_JOBS[job_id] = job
    asyncio.create_task(_execute_render_job(job_id, source_path, payload))
    return job


@app.get("/api/clips/jobs/{job_id}", response_model=RenderJobStatus)
def get_render_job_status(job_id: str):
    job = RENDER_JOBS.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Render job not found or server restarted.")
    return job


def _iter_file_range(path: Path, start: int, end: int, chunk_size: int = 1024 * 1024):
    with path.open("rb") as f:
        f.seek(start)
        remaining = (end - start) + 1
        while remaining > 0:
            chunk = f.read(min(chunk_size, remaining))
            if not chunk:
                break
            remaining -= len(chunk)
            yield chunk


@app.get("/api/clips/{filename}")
def download_rendered_clip(filename: str, request: Request):
    if not re.fullmatch(r"vyral_[a-f0-9]{12}\.mp4", filename):
        raise HTTPException(status_code=400, detail="Invalid clip filename.")
    clip_path = (settings.EXPORT_DIR / filename).resolve()
    if not clip_path.is_file() or clip_path.parent != settings.EXPORT_DIR:
        raise HTTPException(status_code=404, detail="Clip not found.")

    file_size = clip_path.stat().st_size
    range_header = request.headers.get("range")
    common_headers = {
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=3600",
    }

    if range_header:
        match = re.match(r"bytes=(\d+)-(\d*)", range_header.strip())
        if match:
            start = int(match.group(1))
            end = int(match.group(2)) if match.group(2) else file_size - 1
            end = min(end, file_size - 1)
            if start >= file_size or start > end:
                raise HTTPException(status_code=416, detail="Requested range not satisfiable.")
            return StreamingResponse(
                _iter_file_range(clip_path, start, end),
                status_code=206,
                media_type="video/mp4",
                headers={
                    **common_headers,
                    "Content-Range": f"bytes {start}-{end}/{file_size}",
                    "Content-Length": str((end - start) + 1),
                },
            )

    return FileResponse(
        path=clip_path,
        media_type="video/mp4",
        filename=filename,
        headers=common_headers,
    )


@app.delete("/api/sources/{source_id}")
def cleanup_source(source_id: str):
    source_path = _find_source_file(source_id)
    source_path.unlink(missing_ok=True)
    source_path.with_suffix(".words.json").unlink(missing_ok=True)
    source_path.with_suffix(".transcript.json").unlink(missing_ok=True)
    return {"deleted": source_id}
