"""Low-memory (<512MB RAM) sequential AI video clipping pipeline with multi-language captions."""

from __future__ import annotations

import asyncio
import gc
import os
import shutil
import subprocess
import uuid
from pathlib import Path
from typing import Callable

from app.config import CAPTION_LANGUAGES, CAPTION_STYLES, PLANS, QUALITY_PRESETS, settings
from app.models import RenderClipRequest, RenderClipResponse
from app.services.audio_service import enhance_audio_track
from app.services.caption_service import (
    WordTiming,
    build_ass_subtitles,
    flatten_words,
    load_cached_transcript,
    load_cached_words_slice,
    segments_to_proportional_words,
    transcribe_with_language,
    translate_segments_via_gemini,
)
from app.services.downloader import probe_video
from app.services.reframe_service import analyze_face_tracking, write_sendcmd_script

# Process strictly one clip at a time to stay under 512MB RAM on free-tier CPU hosts.
_PIPELINE_LOCK = asyncio.Semaphore(1)


def resolve_plan_permissions(plan_id: str, requested_quality: str, requested_style: str) -> tuple[dict, str, str]:
    """Enforce server-side subscription limits on quality, caption style, and watermark."""
    plan = PLANS.get(plan_id, PLANS["free"])

    quality_order = ["1080p", "4k", "4k60"]
    max_q = plan["maxQuality"]
    req_idx = quality_order.index(requested_quality) if requested_quality in quality_order else 0
    max_idx = quality_order.index(max_q)
    effective_quality = quality_order[min(req_idx, max_idx)]

    style_meta = CAPTION_STYLES.get(requested_style, CAPTION_STYLES["classic_clean"])
    if style_meta["tier"] not in plan["allowedTiers"]:
        effective_style = "classic_clean"
    else:
        effective_style = style_meta["id"]

    return plan, effective_quality, effective_style


def _build_watermark_filter(width: int) -> str:
    """Subtle translucent watermark for Free tier exports."""
    font_size = max(24, int(width * 0.028))
    return (
        f"drawtext=text='VyralClipper Free':fontsize={font_size}:"
        "fontcolor=white@0.42:x=w-tw-36:y=48:"
        "shadowcolor=black@0.35:shadowx=2:shadowy=2"
    )


def _run_ffmpeg(cmd: list[str], cwd: Path | None = None, step_name: str = "FFmpeg") -> None:
    proc = subprocess.run(cmd, cwd=str(cwd) if cwd else None, capture_output=True, text=True)
    if proc.returncode != 0:
        tail = (proc.stderr or "").strip().splitlines()[-8:]
        raise RuntimeError(f"{step_name} failed: {' | '.join(tail)}")


def _resolve_caption_words(
    source_path: Path,
    segment_mp4: Path,
    job_dir: Path,
    start: float,
    end: float,
    whisper_model: str,
    target_language: str,
    report: Callable[[str], None],
) -> list[WordTiming]:
    """Produce word-level timings in the requested Whisper model and caption language."""
    target_lang = target_language if target_language in CAPTION_LANGUAGES else "en"
    cached_segments, detected_lang = load_cached_transcript(source_path)

    # If user picked a higher-accuracy Whisper model ('base') or has no cache, transcribe segment
    if whisper_model != settings.WHISPER_MODEL or not cached_segments:
        report(f"Transcribing speech with Whisper ({whisper_model})...")
        segments, detected_lang = transcribe_with_language(
            segment_mp4, job_dir, model_name=whisper_model
        )
        raw_segments = [
            {"start": s.start, "end": s.end, "text": s.text}
            for s in segments
        ]
        base_offset = 0.0
        direct_words = flatten_words(segments)
    else:
        raw_segments = [
            s for s in cached_segments
            if float(s["end"]) >= start and float(s["start"]) <= end
        ]
        base_offset = start
        direct_words = load_cached_words_slice(source_path, start=start, end=end) or []

    # Same language -> use exact Whisper word timestamps
    if target_lang == (detected_lang or "en"):
        if direct_words:
            return direct_words
        return segments_to_proportional_words(
            raw_segments, clip_start=base_offset, clip_end=(end if base_offset else None), language_code=target_lang
        )

    # Different language -> translate timed segments via Gemini AI & sync words
    if not raw_segments:
        return []

    lang_label = CAPTION_LANGUAGES[target_lang]["name"]
    report(f"Translating captions to {lang_label}...")
    translated_segs, _ = asyncio.run(translate_segments_via_gemini(raw_segments, target_lang))
    return segments_to_proportional_words(
        translated_segs,
        clip_start=base_offset,
        clip_end=(end if base_offset else None),
        language_code=target_lang,
    )


def _run_clip_pipeline_sync(
    source_path: Path,
    req: RenderClipRequest,
    progress_cb: Callable[[str], None] | None = None,
) -> RenderClipResponse:
    clip_id = uuid.uuid4().hex[:12]
    job_dir = settings.WORK_DIR / f"job_{clip_id}"
    job_dir.mkdir(parents=True, exist_ok=True)
    output_mp4 = settings.EXPORT_DIR / f"vyral_{clip_id}.mp4"

    low_mem = os.getenv("LOW_MEMORY_MODE", "true").lower() == "true"
    threads = os.getenv("FFMPEG_THREADS", "2")
    preset_name = "superfast" if low_mem else "veryfast"
    scale_flags = "bilinear" if low_mem else "lanczos"

    def report(msg: str) -> None:
        if progress_cb:
            progress_cb(msg)

    try:
        meta = probe_video(source_path)
        start = max(0.0, min(req.startTime, max(0.0, meta.duration - 1.0)))
        end = min(meta.duration, max(start + 1.0, req.endTime))
        clip_duration = round(end - start, 2)

        plan, effective_quality, effective_style = resolve_plan_permissions(
            req.plan, req.quality, req.captionStyle
        )
        effective_lang = req.captionLanguage if req.captionLanguage in CAPTION_LANGUAGES else "en"
        preset = QUALITY_PRESETS[effective_quality]
        out_w, out_h, out_fps = preset["width"], preset["height"], preset["fps"]
        crf = "23" if (low_mem and effective_quality == "1080p") else preset["crf"]

        # 1. Trim exact segment with reset timestamps (0.0s base)
        report("Trimming viral segment...")
        segment_mp4 = job_dir / "segment.mp4"
        trim_cmd = [
            "ffmpeg",
            "-y",
            "-threads", threads,
            "-ss", f"{start:.3f}",
            "-t", f"{clip_duration:.3f}",
            "-i", str(source_path),
            "-c:v", "libx264",
            "-preset", preset_name,
            "-crf", "20",
            "-pix_fmt", "yuv420p",
        ]
        if meta.has_audio:
            trim_cmd.extend(["-c:a", "aac", "-b:a", "128k", "-ar", "48000"])
        else:
            trim_cmd.append("-an")
        trim_cmd.append(str(segment_mp4))
        _run_ffmpeg(trim_cmd, step_name="Trim segment")

        seg_meta = probe_video(segment_mp4)

        # 2. Build video filter chain (AI Reframe 9:16 + AI Captions + Watermark)
        vf_parts: list[str] = []
        if req.enableReframe:
            report("Tracking speaker face for 9:16 reframe...")
            reframe_plan = analyze_face_tracking(
                segment_mp4,
                src_w=seg_meta.width,
                src_h=seg_meta.height,
                fps=seg_meta.fps,
            )
            cmd_file = write_sendcmd_script(reframe_plan, job_dir / "crop_cmds.txt")
            if cmd_file is not None:
                vf_parts.append("sendcmd=f=crop_cmds.txt")
            vf_parts.append(
                f"crop=w={reframe_plan.crop_w}:h={reframe_plan.crop_h}:x={reframe_plan.default_x}:y={reframe_plan.default_y}"
            )
            vf_parts.append(f"scale={out_w}:{out_h}:flags={scale_flags}")
        else:
            vf_parts.append(
                f"scale={out_w}:{out_h}:force_original_aspect_ratio=decrease:flags={scale_flags},"
                f"pad={out_w}:{out_h}:(ow-iw)/2:(oh-ih)/2:color=#0F172A"
            )

        # 3. AI Captions (Whisper tiny/base + multi-language translation + ASS burn)
        word_count = 0
        if req.enableCaptions and seg_meta.has_audio:
            words = _resolve_caption_words(
                source_path=source_path,
                segment_mp4=segment_mp4,
                job_dir=job_dir,
                start=start,
                end=end,
                whisper_model=req.whisperModel,
                target_language=effective_lang,
                report=report,
            )
            word_count = len(words)
            if words:
                ass_content = build_ass_subtitles(
                    words,
                    style_id=effective_style,
                    play_res_x=out_w,
                    play_res_y=out_h,
                    language_code=effective_lang,
                )
                (job_dir / "subs.ass").write_text(ass_content, encoding="utf-8")
                vf_parts.append("ass=subs.ass")

        # 4. Watermark on Free tier
        if plan["watermark"]:
            vf_parts.append(_build_watermark_filter(out_w))

        # 5. AI Audio Enhance (48kHz WAV -> DeepFilterNet/RNNoise/afftdn -> -14 LUFS)
        audio_input_path: Path | None = None
        if req.enableAudioEnhance and seg_meta.has_audio:
            report("Enhancing voice & normalizing to -14 LUFS...")
            enhanced_wav = job_dir / "enhanced.wav"
            enhance_audio_track(
                segment_mp4,
                enhanced_wav,
                work_dir=job_dir,
                mode=plan["audioMode"],
            )
            audio_input_path = enhanced_wav

        # 6. Final streaming FFmpeg render pass (compact size + crisp bitrate cap)
        report("Rendering final 9:16 MP4 export...")
        render_cmd = ["ffmpeg", "-y", "-threads", threads, "-i", "segment.mp4"]
        if audio_input_path is not None:
            render_cmd.extend(["-i", "enhanced.wav"])

        render_cmd.extend([
            "-vf", ",".join(vf_parts),
            "-r", str(out_fps),
            "-c:v", "libx264",
            "-preset", preset_name,
            "-crf", crf,
        ])
        if effective_quality == "1080p":
            render_cmd.extend(["-maxrate", "2400k", "-bufsize", "4800k"])

        render_cmd.extend([
            "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
        ])

        if audio_input_path is not None:
            render_cmd.extend(["-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "128k", "-shortest"])
        elif seg_meta.has_audio:
            render_cmd.extend(["-map", "0:v:0", "-map", "0:a:0", "-c:a", "aac", "-b:a", "128k"])
        else:
            render_cmd.append("-an")

        render_cmd.append(str(output_mp4))
        _run_ffmpeg(render_cmd, cwd=job_dir, step_name="Final MP4 render")

        size_mb = round(output_mp4.stat().st_size / (1024 * 1024), 2) if output_mp4.is_file() else 0.0

        return RenderClipResponse(
            clipId=clip_id,
            downloadUrl=f"/api/clips/{output_mp4.name}",
            duration=clip_duration,
            width=out_w,
            height=out_h,
            fps=out_fps,
            fileSizeMb=size_mb,
            watermarkApplied=bool(plan["watermark"]),
            captionStyle=effective_style,
            captionLanguage=effective_lang,
            audioEnhanced=bool(req.enableAudioEnhance and seg_meta.has_audio),
            reframed=req.enableReframe,
            wordCount=word_count,
        )
    finally:
        shutil.rmtree(job_dir, ignore_errors=True)
        gc.collect()


async def render_clip_sequential(
    source_path: Path,
    req: RenderClipRequest,
    progress_cb: Callable[[str], None] | None = None,
) -> RenderClipResponse:
    """Serialize heavy video renders under a 1-slot semaphore to prevent OOM."""
    async with _PIPELINE_LOCK:
        return await asyncio.to_thread(_run_clip_pipeline_sync, source_path, req, progress_cb)
