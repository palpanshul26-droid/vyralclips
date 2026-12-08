"""Faster-Whisper word-level transcription, AI multi-language translation, and 14-style ASS generator."""

from __future__ import annotations

import gc
import json
import logging
import os
import re
import subprocess
import sys
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Iterable

import httpx

from app.config import CAPTION_LANGUAGES, CAPTION_STYLES, WHISPER_MODELS, settings

logger = logging.getLogger(__name__)


@dataclass
class WordTiming:
    word: str
    start: float
    end: float


@dataclass
class TranscriptSegment:
    start: float
    end: float
    text: str
    words: list[WordTiming]


def _hex_to_ass(hex_color: str, alpha: int = 0) -> str:
    """Convert #RRGGBB and alpha (0=opaque..255=transparent) to ASS &HAABBGGRR&."""
    clean = hex_color.lstrip("#")
    r = clean[0:2]
    g = clean[2:4]
    b = clean[4:6]
    return f"&H{alpha:02X}{b.upper()}{g.upper()}{r.upper()}&"


def _format_ass_time(seconds: float) -> str:
    """Format seconds as H:MM:SS.cs for ASS dialogue lines."""
    total_cs = max(0, int(round(seconds * 100)))
    cs = total_cs % 100
    total_s = total_cs // 100
    s = total_s % 60
    total_m = total_s // 60
    m = total_m % 60
    h = total_m // 60
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def _escape_ass_text(text: str) -> str:
    return text.replace("\\", "").replace("{", "(").replace("}", ")").strip()


@lru_cache(maxsize=1)
def _get_whisper_model(model_name: str):
    """Load Faster-Whisper CPU int8 model lazily."""
    from faster_whisper import WhisperModel

    chosen = model_name if model_name in WHISPER_MODELS else settings.WHISPER_MODEL
    return WhisperModel(
        chosen,
        device="cpu",
        compute_type=settings.WHISPER_COMPUTE_TYPE,
        cpu_threads=2,
    )


def extract_16k_mono_wav(input_media: Path, wav_out: Path, start: float | None = None, end: float | None = None) -> Path:
    """Extract lightweight 16kHz mono PCM WAV for Faster-Whisper transcription."""
    cmd = ["ffmpeg", "-y", "-threads", "1"]
    if start is not None and start > 0:
        cmd.extend(["-ss", f"{start:.3f}"])
    if end is not None and start is not None and end > start:
        cmd.extend(["-t", f"{end - start:.3f}"])
    cmd.extend([
        "-i", str(input_media),
        "-vn",
        "-acodec", "pcm_s16le",
        "-ar", "16000",
        "-ac", "1",
        str(wav_out),
    ])
    subprocess.run(cmd, capture_output=True, check=True)
    return wav_out


def load_cached_words_slice(source_path: Path, start: float, end: float) -> list[WordTiming] | None:
    """Reuse word timestamps cached during analysis to avoid loading Whisper a second time."""
    cache_file = source_path.with_suffix(".words.json")
    if not cache_file.is_file():
        return None
    try:
        raw = json.loads(cache_file.read_text(encoding="utf-8"))
        sliced: list[WordTiming] = []
        for item in raw:
            ws = float(item["start"])
            we = float(item["end"])
            if we >= start and ws <= end:
                rel_start = max(0.0, ws - start)
                rel_end = max(rel_start + 0.05, min(end - start, we - start))
                sliced.append(WordTiming(word=str(item["word"]), start=rel_start, end=rel_end))
        return sliced
    except Exception:
        return None


def load_cached_transcript(source_path: Path) -> tuple[list[dict], str]:
    """Load cached timed transcript segments and detected language."""
    tfile = source_path.with_suffix(".transcript.json")
    if not tfile.is_file():
        return [], "en"
    try:
        data = json.loads(tfile.read_text(encoding="utf-8"))
        return data.get("segments", []), data.get("detectedLanguage", "en")
    except Exception:
        return [], "en"


def _transcribe_wav_in_process(wav_path: Path, chosen_model: str) -> tuple[list[TranscriptSegment], str]:
    """Run Faster-Whisper directly on an extracted 16kHz WAV."""
    model = _get_whisper_model(chosen_model)
    segments_iter, info = model.transcribe(
        str(wav_path),
        beam_size=1,
        best_of=1,
        condition_on_previous_text=False,
        word_timestamps=True,
        vad_filter=True,
    )
    detected_lang = getattr(info, "language", None) or "en"
    results: list[TranscriptSegment] = []
    for seg in segments_iter:
        words: list[WordTiming] = []
        if seg.words:
            for w in seg.words:
                token = (w.word or "").strip()
                if token:
                    words.append(
                        WordTiming(
                            word=token,
                            start=max(0.0, float(w.start)),
                            end=max(float(w.start) + 0.05, float(w.end)),
                        )
                    )
        elif seg.text.strip():
            tokens = seg.text.strip().split()
            span = max(0.2, float(seg.end) - float(seg.start))
            step = span / max(1, len(tokens))
            for idx, tok in enumerate(tokens):
                ws = float(seg.start) + idx * step
                words.append(WordTiming(word=tok, start=ws, end=ws + step))

        if words:
            results.append(
                TranscriptSegment(
                    start=float(seg.start),
                    end=float(seg.end),
                    text=seg.text.strip(),
                    words=words,
                )
            )
    return results, detected_lang


def transcribe_with_language(
    media_path: Path,
    work_dir: Path,
    start: float | None = None,
    end: float | None = None,
    model_name: str | None = None,
) -> tuple[list[TranscriptSegment], str]:
    """Transcribe speech with Faster-Whisper in an isolated subprocess in low-memory mode."""
    wav_path = work_dir / f"whisper_{media_path.stem}.wav"
    out_json = work_dir / f"whisper_{media_path.stem}.json"
    chosen_model = model_name if model_name in WHISPER_MODELS else settings.WHISPER_MODEL
    low_mem = os.getenv("LOW_MEMORY_MODE", "true").lower() == "true"

    try:
        extract_16k_mono_wav(media_path, wav_path, start=start, end=end)
        if low_mem:
            backend_root = Path(__file__).resolve().parents[2]
            env = {**os.environ, "PYTHONPATH": str(backend_root)}
            proc = subprocess.run(
                [
                    sys.executable,
                    "-m",
                    "app.services.caption_service",
                    str(wav_path),
                    chosen_model,
                    str(out_json),
                ],
                cwd=str(backend_root),
                env=env,
                capture_output=True,
                text=True,
            )
            if proc.returncode != 0:
                raise RuntimeError((proc.stderr or proc.stdout or "Whisper worker failed").strip()[-300:])
            payload = json.loads(out_json.read_text(encoding="utf-8"))
            results = [
                TranscriptSegment(
                    start=float(s["start"]),
                    end=float(s["end"]),
                    text=str(s["text"]),
                    words=[
                        WordTiming(word=w["word"], start=float(w["start"]), end=float(w["end"]))
                        for w in s["words"]
                    ],
                )
                for s in payload.get("segments", [])
            ]
            return results, payload.get("detectedLanguage", "en")

        return _transcribe_wav_in_process(wav_path, chosen_model)
    finally:
        if low_mem:
            _get_whisper_model.cache_clear()
        wav_path.unlink(missing_ok=True)
        out_json.unlink(missing_ok=True)
        gc.collect()


def transcribe_with_word_timestamps(
    media_path: Path,
    work_dir: Path,
    start: float | None = None,
    end: float | None = None,
    model_name: str | None = None,
) -> list[TranscriptSegment]:
    """Backwards-compatible helper returning only transcript segments."""
    segments, _ = transcribe_with_language(
        media_path, work_dir, start=start, end=end, model_name=model_name
    )
    return segments


async def translate_segments_via_gemini(
    segments: list[dict],
    target_language: str,
) -> tuple[list[dict], str]:
    """Translate timed transcript segments into target_language while preserving timestamps."""
    if not segments:
        return [], "empty"
    lang_info = CAPTION_LANGUAGES.get(target_language)
    if not lang_info:
        return segments, "unsupported-lang"
    if not settings.GEMINI_API_KEY:
        return segments, "no-api-key"

    indexed = [{"idx": i, "text": s["text"]} for i, s in enumerate(segments)]
    prompt = (
        f"Translate each subtitle line below into natural, idiomatic {lang_info['name']} ({lang_info['nativeName']}).\n"
        "Keep every line concise for short-form video captions.\n"
        'Return ONLY valid JSON: {"translations": [{"idx": 0, "text": "..."}]}.\n\n'
        f"LINES:\n{json.dumps(indexed, ensure_ascii=False)}"
    )

    candidate_models = [settings.GEMINI_MODEL, *settings.GEMINI_FALLBACK_MODELS]
    seen: set[str] = set()
    ordered_models = [m for m in candidate_models if m and not (m in seen or seen.add(m))]

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        for model_name in ordered_models:
            endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
            try:
                resp = await client.post(
                    endpoint,
                    headers={
                        "Content-Type": "application/json",
                        "x-goog-api-key": settings.GEMINI_API_KEY,
                    },
                    json=payload,
                )
                if resp.status_code in (400, 404):
                    continue
                resp.raise_for_status()
                raw_text = (
                    resp.json()
                    .get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [{}])[0]
                    .get("text", "")
                )
                cleaned = raw_text.strip()
                fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, flags=re.DOTALL)
                if fence:
                    cleaned = fence.group(1)
                parsed = json.loads(cleaned)
                mapping = {
                    int(item["idx"]): str(item["text"]).strip()
                    for item in parsed.get("translations", [])
                    if "idx" in item and "text" in item
                }
                translated = []
                for i, seg in enumerate(segments):
                    translated.append({
                        "start": float(seg["start"]),
                        "end": float(seg["end"]),
                        "text": mapping.get(i) or seg["text"],
                    })
                return translated, f"gemini:{model_name}"
            except Exception as exc:
                logger.warning("Gemini translation failed on %s: %s", model_name, exc)

    return segments, "translation-fallback"


def segments_to_proportional_words(
    segments: list[dict],
    clip_start: float = 0.0,
    clip_end: float | None = None,
    language_code: str = "en",
) -> list[WordTiming]:
    """Distribute word/phrase timings evenly across translated segment spans."""
    words: list[WordTiming] = []
    is_cjk = language_code in ("ja", "zh")
    for seg in segments:
        s0 = float(seg["start"])
        s1 = float(seg["end"])
        if clip_end is not None and (s1 < clip_start or s0 > clip_end):
            continue
        rel_s = max(0.0, s0 - clip_start)
        rel_e = max(rel_s + 0.25, (min(clip_end, s1) if clip_end is not None else s1) - clip_start)
        text = str(seg.get("text", "")).strip()
        if not text:
            continue

        if is_cjk and " " not in text:
            # Group CJK characters into 2-3 char tokens for smooth caption pacing
            tokens = [text[i : i + 3] for i in range(0, len(text), 3)]
        else:
            tokens = text.split()

        step = (rel_e - rel_s) / max(1, len(tokens))
        for idx, tok in enumerate(tokens):
            ws = rel_s + idx * step
            words.append(WordTiming(word=tok, start=ws, end=max(ws + 0.06, ws + step)))
    return words


def flatten_words(segments: Iterable[TranscriptSegment]) -> list[WordTiming]:
    words: list[WordTiming] = []
    for seg in segments:
        words.extend(seg.words)
    return words


def group_words_into_cues(words: list[WordTiming], max_words: int = 3) -> list[list[WordTiming]]:
    """Group word timings into crisp short-form mobile cues (1–3 words per line)."""
    if not words:
        return []
    cues: list[list[WordTiming]] = []
    current: list[WordTiming] = []
    for word in words:
        if current:
            gap = word.start - current[-1].end
            ends_sentence = current[-1].word.endswith((".", "!", "?", "।", "。", "؟"))
            if len(current) >= max_words or gap > 0.45 or ends_sentence:
                cues.append(current)
                current = []
        current.append(word)
    if current:
        cues.append(current)
    return cues


def _style_definition(style_id: str) -> str:
    """Return the [V4+ Styles] Format + Style line for any of the 14 caption styles."""
    white = _hex_to_ass("#FFFFFF")
    black = _hex_to_ass("#0F172A")
    gold = _hex_to_ass("#FACC15")
    cyan = _hex_to_ass("#22D3EE")
    coral = _hex_to_ass("#FB7185")
    glass_bg = _hex_to_ass("#0F172A", alpha=110)

    sans = "Noto Sans"
    mono = "DejaVu Sans Mono"
    serif = "Noto Serif"

    presets = {
        "classic_clean": (sans, 64, white, gold, black, _hex_to_ass("#000000", 140), -1, 1, 4, 2),
        "pop_in_bold": (sans, 74, white, gold, black, _hex_to_ass("#000000", 120), -1, 1, 6, 3),
        "minimalist_glass": (sans, 60, white, cyan, glass_bg, glass_bg, -1, 3, 12, 0),
        "karaoke_highlight": (sans, 68, gold, white, black, _hex_to_ass("#000000", 130), -1, 1, 5, 2),
        "hormozi_bounce": (sans, 80, gold, white, black, _hex_to_ass("#000000", 100), -1, 1, 7, 4),
        "neon_glow": (sans, 72, white, cyan, cyan, _hex_to_ass("#06B6D4", 160), -1, 1, 5, 0),
        "kinetic_slide": (sans, 70, white, coral, black, _hex_to_ass("#000000", 120), -1, 1, 5, 3),
        "typewriter_pulse": (mono, 62, white, cyan, black, _hex_to_ass("#000000", 120), -1, 1, 4, 2),
        "word_zoom": (sans, 88, white, gold, black, _hex_to_ass("#000000", 110), -1, 1, 7, 4),
        "floating_3d_shadow": (sans, 76, white, gold, black, _hex_to_ass("#020617", 40), -1, 1, 4, 9),
        "glitch_cyber": (sans, 74, white, cyan, _hex_to_ass("#EC4899"), _hex_to_ass("#06B6D4", 80), -1, 1, 5, 4),
        "split_color_viral": (sans, 76, coral, white, black, _hex_to_ass("#000000", 110), -1, 1, 6, 3),
        "elastic_wave": (sans, 76, white, gold, black, _hex_to_ass("#000000", 110), -1, 1, 6, 3),
        "custom_font_clean": (serif, 68, _hex_to_ass("#FEFCE8"), gold, black, _hex_to_ass("#000000", 140), -1, 1, 4, 3),
    }

    font, size, pri, sec, outl, back, bold, bstyle, outline, shadow = presets.get(
        style_id, presets["classic_clean"]
    )
    return (
        f"Style: Default,{font},{size},{pri},{sec},{outl},{back},"
        f"{bold},0,0,0,100,100,1,0,{bstyle},{outline},{shadow},2,60,60,310,1"
    )


def build_ass_subtitles(
    words: list[WordTiming],
    style_id: str,
    play_res_x: int = 1080,
    play_res_y: int = 1920,
    language_code: str = "en",
) -> str:
    """Build a complete ASS subtitle document for the selected style and language."""
    if style_id not in CAPTION_STYLES:
        style_id = "classic_clean"

    lang_meta = CAPTION_LANGUAGES.get(language_code, CAPTION_LANGUAGES["en"])
    allow_upper = bool(lang_meta.get("uppercase", True))

    def fmt_word(w_text: str, upper: bool = False) -> str:
        clean = _escape_ass_text(w_text)
        return clean.upper() if (upper and allow_upper) else clean

    header = "\n".join([
        "[Script Info]",
        "ScriptType: v4.00+",
        f"PlayResX: {play_res_x}",
        f"PlayResY: {play_res_y}",
        "WrapStyle: 2",
        "ScaledBorderAndShadow: yes",
        "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        _style_definition(style_id),
        "",
        "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ])

    events: list[str] = []
    center_x = play_res_x // 2
    base_y = int(play_res_y * 0.78)

    if style_id == "word_zoom":
        cues = [[w] for w in words]
    elif style_id in ("hormozi_bounce", "glitch_cyber", "elastic_wave", "split_color_viral"):
        cues = group_words_into_cues(words, max_words=2)
    else:
        cues = group_words_into_cues(words, max_words=3)

    lime = _hex_to_ass("#4ADE80")
    gold = _hex_to_ass("#FACC15")
    white = _hex_to_ass("#FFFFFF")
    coral = _hex_to_ass("#FB7185")
    mint = _hex_to_ass("#34D399")
    magenta = _hex_to_ass("#F472B6")
    cyan = _hex_to_ass("#22D3EE")

    for cue_idx, cue in enumerate(cues):
        cue_start = cue[0].start
        cue_end = max(cue_start + 0.15, cue[-1].end)
        start_str = _format_ass_time(cue_start)
        end_str = _format_ass_time(cue_end)

        if style_id == "classic_clean":
            line_text = " ".join(fmt_word(w.word) for w in cue)
            styled = f"{{\\fad(60,60)}}{line_text}"
            events.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{styled}")

        elif style_id == "pop_in_bold":
            line_text = " ".join(fmt_word(w.word, upper=True) for w in cue)
            styled = f"{{\\fscx122\\fscy122\\t(0,110,\\fscx100\\fscy100)}}{line_text}"
            events.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{styled}")

        elif style_id == "minimalist_glass":
            line_text = " ".join(fmt_word(w.word) for w in cue)
            styled = f"{{\\fad(90,90)}}{line_text}"
            events.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{styled}")

        elif style_id == "karaoke_highlight":
            parts = []
            for w in cue:
                dur_cs = max(10, int(round((w.end - w.start) * 100)))
                parts.append(f"{{\\kf{dur_cs}}}{fmt_word(w.word)}")
            events.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{' '.join(parts)}")

        elif style_id == "hormozi_bounce":
            for w_idx, active in enumerate(cue):
                ws = _format_ass_time(active.start)
                we = _format_ass_time(cue[w_idx + 1].start if w_idx + 1 < len(cue) else cue_end)
                rendered_words = []
                for j, w in enumerate(cue):
                    token = fmt_word(w.word, upper=True)
                    if j == w_idx:
                        accent = lime if (cue_idx + j) % 2 else gold
                        rendered_words.append(f"{{\\c{accent}\\fscx114\\fscy114}}{token}{{\\c{white}\\fscx100\\fscy100}}")
                    else:
                        rendered_words.append(f"{{\\c{white}}}{token}")
                anim = "{\\fscx90\\fscy90\\t(0,80,\\fscx108\\fscy108)\\t(80,150,\\fscx100\\fscy100)}"
                events.append(f"Dialogue: 0,{ws},{we},Default,,0,0,0,,{anim}{' '.join(rendered_words)}")

        elif style_id == "neon_glow":
            line_text = " ".join(fmt_word(w.word, upper=True) for w in cue)
            styled = f"{{\\be4\\fad(80,80)}}{line_text}"
            events.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{styled}")

        elif style_id == "kinetic_slide":
            line_text = " ".join(fmt_word(w.word) for w in cue)
            styled = f"{{\\move({center_x},{base_y + 50},{center_x},{base_y},0,150)\\fad(90,70)}}{line_text}"
            events.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{styled}")

        elif style_id == "typewriter_pulse":
            for w_idx, active in enumerate(cue):
                ws = _format_ass_time(active.start)
                we = _format_ass_time(cue[w_idx + 1].start if w_idx + 1 < len(cue) else cue_end)
                prefix = " ".join(fmt_word(w.word) for w in cue[: w_idx + 1])
                events.append(f"Dialogue: 0,{ws},{we},Default,,0,0,0,,{prefix}{{\\c{cyan}}}_{{\\c{white}}}")

        elif style_id == "word_zoom":
            token = fmt_word(cue[0].word, upper=True)
            styled = f"{{\\fscx75\\fscy75\\t(0,95,\\fscx112\\fscy112)\\t(95,180,\\fscx100\\fscy100)}}{token}"
            events.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{styled}")

        elif style_id == "floating_3d_shadow":
            line_text = " ".join(fmt_word(w.word) for w in cue)
            styled = f"{{\\move({center_x},{base_y + 20},{center_x},{base_y},0,220)\\fad(80,80)}}{line_text}"
            events.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{styled}")

        elif style_id == "glitch_cyber":
            line_text = " ".join(fmt_word(w.word, upper=True) for w in cue)
            styled = (
                f"{{\\c{magenta}\\t(0,55,\\c{cyan})\\t(55,110,\\c{white})"
                f"\\fscx115\\fscy95\\t(0,110,\\fscx100\\fscy100)}}{line_text}"
            )
            events.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{styled}")

        elif style_id == "split_color_viral":
            parts = []
            for j, w in enumerate(cue):
                col = coral if (cue_idx + j) % 2 == 0 else mint
                parts.append(f"{{\\c{col}}}{fmt_word(w.word, upper=True)}")
            styled = f"{{\\fscx108\\fscy108\\t(0,120,\\fscx100\\fscy100)}}{' '.join(parts)}"
            events.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{styled}")

        elif style_id == "elastic_wave":
            line_text = " ".join(fmt_word(w.word) for w in cue)
            styled = (
                f"{{\\frz-3\\fscx85\\fscy85\\t(0,100,\\frz2\\fscx110\\fscy110)"
                f"\\t(100,190,\\frz0\\fscx100\\fscy100)}}{line_text}"
            )
            events.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{styled}")

        else:  # custom_font_clean
            line_text = " ".join(fmt_word(w.word) for w in cue)
            styled = f"{{\\fad(100,100)}}{line_text}"
            events.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{styled}")

    return header + "\n" + "\n".join(events) + "\n"


if __name__ == "__main__":
    # Isolated low-memory CLI worker: python -m app.services.caption_service <wav> <model> <out_json>
    wav_arg = Path(sys.argv[1])
    model_arg = sys.argv[2]
    out_arg = Path(sys.argv[3])
    segs, lang = _transcribe_wav_in_process(wav_arg, model_arg)
    out_arg.write_text(
        json.dumps(
            {
                "detectedLanguage": lang,
                "segments": [
                    {
                        "start": s.start,
                        "end": s.end,
                        "text": s.text,
                        "words": [{"word": w.word, "start": w.start, "end": w.end} for w in s.words],
                    }
                    for s in segs
                ],
            },
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
