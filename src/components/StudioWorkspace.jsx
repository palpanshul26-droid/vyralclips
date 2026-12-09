import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  UploadCloud,
  Link2,
  Sparkles,
  ScanFace,
  Volume2,
  Subtitles,
  Wand2,
  Clock,
  Flame,
  Lock,
  AlertCircle,
  RotateCcw,
  Languages,
  Cpu,
  Smartphone,
  SlidersHorizontal,
} from 'lucide-react';
import { CAPTION_LANGUAGES, PLANS, WHISPER_MODELS } from '../constants';
import {
  analyzeUploadedFile,
  analyzeVideoUrl,
  renderViralClip,
  translateTranscript,
} from '../api';
import { incrementDailyClipsUsed } from '../firebase';
import CaptionStylePicker from './CaptionStylePicker';
import VerticalPreviewPlayer from './VerticalPreviewPlayer';
import AdPopupModal from './AdPopupModal';

function ToggleSwitch({ label, description, icon: Icon, checked, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-2xl bg-white/70 p-3.5 text-left border border-white/90 transition hover:bg-white/90 active:scale-[0.99]"
    >
      <div className="flex items-start gap-3 min-w-0">
        <div
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
            checked ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 text-slate-500'
          }`}
        >
          <Icon className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-900">{label}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">{description}</p>
        </div>
      </div>

      <span
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-indigo-600' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </span>
    </button>
  );
}

function formatSec(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export default function StudioWorkspace({
  userProfile,
  recentPayments,
  onQuotaIncremented,
  onOpenPricing,
}) {
  const plan = PLANS[userProfile?.plan] || PLANS.free;
  const fileInputRef = useRef(null);
  const previewRef = useRef(null);

  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [selectedMomentId, setSelectedMomentId] = useState('');
  const [customStart, setCustomStart] = useState(0);
  const [customEnd, setCustomEnd] = useState(30);

  // Mobile tab switcher in Stage 2 ('controls' | 'preview')
  const [mobileTab, setMobileTab] = useState('controls');

  // Revealed after analysis: 3 core options + Whisper & Multi-Language Captions
  const [enableReframe, setEnableReframe] = useState(true);
  const [enableAudioEnhance, setEnableAudioEnhance] = useState(true);
  const [enableCaptions, setEnableCaptions] = useState(true);
  const [whisperModel, setWhisperModel] = useState('tiny');
  const [captionLanguage, setCaptionLanguage] = useState('en');
  const [captionStyleId, setCaptionStyleId] = useState('classic_clean');
  const [quality, setQuality] = useState('1080p');

  // Transcript conversion state
  const [translating, setTranslating] = useState(false);
  const [convertedTranscript, setConvertedTranscript] = useState('');

  const [rendering, setRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState('');
  const [renderedClip, setRenderedClip] = useState(null);
  const [showFreeAdPopup, setShowFreeAdPopup] = useState(false);
  const [error, setError] = useState('');

  const used = userProfile?.dailyClipsUsed ?? 0;
  const limit = userProfile?.dailyClipLimit ?? plan.dailyClipLimit;
  const quotaReached = used >= limit;

  const selectedMoment = useMemo(() => {
    if (!analysis?.moments?.length) return null;
    return analysis.moments.find((m) => m.id === selectedMomentId) || analysis.moments[0];
  }, [analysis, selectedMomentId]);

  const rawSegmentText = useMemo(() => {
    if (!analysis) return '';
    const segs = analysis.transcriptSegments || [];
    const matching = segs.filter(
      (s) => s.end >= Number(customStart) && s.start <= Number(customEnd)
    );
    if (matching.length > 0) {
      return matching.map((s) => s.text).join(' ');
    }
    return analysis.transcriptPreview || '';
  }, [analysis, customStart, customEnd]);

  // Translate transcript whenever user picks a different language or moment
  useEffect(() => {
    if (!analysis?.sourceId) return;
    const detected = analysis.detectedLanguage || 'en';
    if (captionLanguage === detected) {
      setConvertedTranscript(rawSegmentText);
      return;
    }

    let cancelled = false;
    setTranslating(true);
    translateTranscript({
      sourceId: analysis.sourceId,
      targetLanguage: captionLanguage,
      startTime: Number(customStart),
      endTime: Number(customEnd),
    })
      .then((res) => {
        if (!cancelled) {
          setConvertedTranscript(res.fullText || rawSegmentText);
        }
      })
      .catch(() => {
        if (!cancelled) setConvertedTranscript(rawSegmentText);
      })
      .finally(() => {
        if (!cancelled) setTranslating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [analysis, captionLanguage, customStart, customEnd, rawSegmentText]);

  const applyAnalysisResult = (data) => {
    setAnalysis(data);
    setRenderedClip(null);
    setMobileTab('controls');
    const detected = data.detectedLanguage || 'en';
    const isSupported = CAPTION_LANGUAGES.some((l) => l.code === detected);
    setCaptionLanguage(isSupported ? detected : 'en');
    if (data.moments?.length) {
      setSelectedMomentId(data.moments[0].id);
      setCustomStart(data.moments[0].startTime);
      setCustomEnd(data.moments[0].endTime);
    } else {
      setCustomStart(0);
      setCustomEnd(Math.min(45, data.duration));
    }
  };

  const handleResetWorkspace = () => {
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl('');
    setVideoUrlInput('');
    setAnalysis(null);
    setRenderedClip(null);
    setConvertedTranscript('');
    setError('');
    setMobileTab('controls');
  };

  const handleFileUpload = async (file) => {
    if (!file) return;
    setError('');
    setAnalyzing(true);
    setAnalyzeProgress('Connecting to AI server...');
    setAnalysis(null);
    setRenderedClip(null);
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl(URL.createObjectURL(file));

    try {
      const data = await analyzeUploadedFile(file, (msg) => setAnalyzeProgress(msg));
      applyAnalysisResult(data);
    } catch (err) {
      const msg = err?.message || 'Video analysis failed.';
      setError(
        msg === 'Failed to fetch'
          ? 'Could not reach the backend while uploading (Render Free Tier may be waking up or file was too large). Wait 30s and try again.'
          : msg
      );
    } finally {
      setAnalyzing(false);
      setAnalyzeProgress('');
    }
  };

  const handleUrlAnalyze = async (e) => {
    e.preventDefault();
    if (!videoUrlInput.trim()) return;
    setError('');
    setAnalyzing(true);
    setAnalyzeProgress('Connecting to AI server...');
    setAnalysis(null);
    setLocalPreviewUrl('');
    setRenderedClip(null);

    try {
      const data = await analyzeVideoUrl(videoUrlInput.trim(), userProfile.uid, (msg) =>
        setAnalyzeProgress(msg)
      );
      applyAnalysisResult(data);
    } catch (err) {
      const msg = err?.message || 'URL analysis failed.';
      setError(
        msg === 'Failed to fetch'
          ? 'Could not reach the backend (Render Free Tier may be waking up). Wait 30s and try again.'
          : msg
      );
    } finally {
      setAnalyzing(false);
      setAnalyzeProgress('');
    }
  };

  const handleSelectMoment = (moment) => {
    setSelectedMomentId(moment.id);
    setCustomStart(moment.startTime);
    setCustomEnd(moment.endTime);
    setRenderedClip(null);
  };

  const handleRenderClip = async () => {
    if (!analysis?.sourceId) return;
    if (quotaReached) {
      onOpenPricing('pro_299');
      return;
    }
    setError('');
    setRendering(true);
    setRenderProgress('Submitting render job...');
    if (plan.id === 'free') {
      setShowFreeAdPopup(true);
    }
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileTab('preview');
      setTimeout(() => {
        previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
    try {
      const result = await renderViralClip(
        {
          sourceId: analysis.sourceId,
          startTime: Number(customStart),
          endTime: Number(customEnd),
          enableReframe,
          enableAudioEnhance,
          enableCaptions,
          whisperModel,
          captionStyle: captionStyleId,
          captionLanguage,
          plan: plan.id,
          quality,
          uid: userProfile.uid,
        },
        (msg) => setRenderProgress(msg)
      );
      setRenderedClip(result);
      await incrementDailyClipsUsed(userProfile.uid);
      onQuotaIncremented?.();
    } catch (err) {
      const msg = err?.message || 'Clip export failed.';
      setError(
        msg === 'Failed to fetch'
          ? 'Connection dropped during export (Render Free Tier may have timed out or hit its 512MB RAM limit). Please try a shorter clip.'
          : msg
      );
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobileTab('controls');
      }
    } finally {
      setRendering(false);
      setRenderProgress('');
    }
  };

  const pendingPayment = recentPayments?.find((p) => p.status === 'pending');
  const previewSample = useMemo(() => {
    const text = (convertedTranscript || rawSegmentText || '').trim();
    if (!text) return '';
    return text.split(/\s+/).slice(0, 4).join(' ');
  }, [convertedTranscript, rawSegmentText]);

  return (
    <main className="mx-auto mt-4 sm:mt-5 max-w-7xl px-3 sm:px-4">
      {pendingPayment && (
        <div className="mb-4 glass-card flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-amber-200/80 bg-amber-50/70">
          <div className="flex items-center gap-2 text-xs text-amber-900">
            <Clock className="h-4 w-4 text-amber-600 shrink-0" />
            <span>
              Pending UPI verification for{' '}
              <strong>{PLANS[pendingPayment.plan]?.name || pendingPayment.plan}</strong> (UTR:{' '}
              <span className="font-mono font-bold">{pendingPayment.utr}</span>). Admin approval
              activates your upgrade.
            </span>
          </div>
        </div>
      )}

      {/* STAGE 1: Focused Video Upload / URL Input (shown alone until AI finishes analyzing) */}
      {!analysis ? (
        <div className="mx-auto max-w-3xl">
          <div className="glass-card-lg p-5 sm:p-8">
            <div className="text-center mb-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-indigo-600 border border-indigo-100">
                <Sparkles className="h-3.5 w-3.5" />
                Step 1 of 2 · AI Video Analysis
              </span>
              <h1 className="mt-3 text-xl sm:text-2xl font-extrabold text-slate-900">
                Upload a video or paste a link to start
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600">
                Our AI first transcribes your video and finds viral moments. Reframe, Audio Enhance, Whisper &amp; Caption options appear right after.
              </p>
            </div>

            {analyzing ? (
              <div className="flex flex-col items-center justify-center rounded-3xl bg-white/75 p-8 sm:p-10 text-center border border-white shadow-sm">
                <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
                <h2 className="mt-4 text-base font-extrabold text-slate-900">
                  {analyzeProgress || 'AI is analyzing your video...'}
                </h2>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-600">
                  Please keep this tab open. As soon as transcription and Gemini viral hook detection finish, your studio controls will appear here.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {/* Local Dropzone */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dropped = e.dataTransfer.files?.[0];
                    if (dropped) handleFileUpload(dropped);
                  }}
                  className="flex min-h-[168px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-indigo-200/90 bg-white/60 p-5 text-center transition hover:border-indigo-400 hover:bg-white/85 active:scale-[0.99]"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/mp4,video/quicktime,video/webm,video/x-matroska"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0])}
                  />
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                    <UploadCloud className="h-6 w-6" />
                  </div>
                  <p className="mt-3 text-sm font-bold text-slate-900">Upload from Device</p>
                  <p className="mt-1 text-xs text-slate-500">MP4, MOV, WebM up to 500MB</p>
                </div>

                {/* Paste Link */}
                <form
                  onSubmit={handleUrlAnalyze}
                  className="flex min-h-[168px] flex-col justify-between rounded-2xl bg-white/60 p-5 border border-white/90"
                >
                  <div>
                    <label className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <Link2 className="h-4 w-4 text-sky-500" />
                      Paste Video Link
                    </label>
                    <input
                      type="url"
                      value={videoUrlInput}
                      onChange={(e) => setVideoUrlInput(e.target.value)}
                      placeholder="https://youtube.com/watch?v=..."
                      className="mt-3 w-full rounded-xl bg-white/95 px-3.5 py-2.5 text-base sm:text-xs text-slate-900 border border-slate-200 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!videoUrlInput.trim()}
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4 text-sky-300" />
                    Analyze Link with AI
                  </button>
                </form>
              </div>
            )}

            {error && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 border border-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* STAGE 2: AI Analysis Complete -> Reveal Viral Moments, AI Reframe, Audio Enhance, Whisper & Multi-Language Captions */
        <div className="space-y-4">
          {/* Compact Top Summary Bar + Reset */}
          <div className="glass-card flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 border border-emerald-200">
                AI Analysis Ready
              </span>
              <span className="font-semibold text-slate-700">
                {analysis.width}×{analysis.height} · {formatSec(analysis.duration)} · Spoken:{' '}
                <span className="uppercase">{analysis.detectedLanguage || 'en'}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={handleResetWorkspace}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/85 px-3 py-1.5 text-xs font-bold text-slate-700 border border-slate-200 hover:bg-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Video
            </button>
          </div>

          {/* Mobile Tab Bar (switches cleanly between Controls and 9:16 Preview on phones) */}
          <div className="glass-card grid grid-cols-2 gap-1.5 p-1.5 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileTab('controls')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                mobileTab === 'controls'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white/60'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              AI Studio Options
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('preview')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                mobileTab === 'preview'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white/60'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              9:16 Preview {renderedClip ? '· Ready' : ''}
            </button>
          </div>

          <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
            {/* Left Studio Controls (8 cols) */}
            <div
              className={`space-y-5 lg:col-span-8 min-w-0 ${
                mobileTab === 'controls' ? 'block' : 'hidden lg:block'
              }`}
            >
              {/* Viral Moments List */}
              {analysis.moments?.length > 0 && (
                <div className="glass-card p-4 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-3">
                    <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                      <Flame className="h-4.5 w-4.5 text-orange-500" />
                      1. Pick Viral Moment
                    </h2>
                    <span className="text-xs text-slate-500">Or adjust start &amp; end time</span>
                  </div>

                  <div className="space-y-2.5">
                    {analysis.moments.map((moment) => {
                      const active = selectedMoment?.id === moment.id;
                      return (
                        <button
                          key={moment.id}
                          type="button"
                          onClick={() => handleSelectMoment(moment)}
                          className={`w-full rounded-2xl p-3.5 sm:p-4 text-left transition ${
                            active
                              ? 'bg-white/95 ring-2 ring-indigo-500 shadow-md shadow-indigo-500/10'
                              : 'bg-white/60 hover:bg-white/85 border border-white/90'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-900">{moment.title}</span>
                            <div className="flex items-center gap-2">
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                                {formatSec(moment.startTime)} – {formatSec(moment.endTime)}
                              </span>
                              <span className="rounded-full bg-gradient-to-r from-indigo-600 to-sky-500 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                                {moment.viralityScore}/100 Viral
                              </span>
                            </div>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-600">{moment.hookReason}</p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Fine-tune clip timestamps */}
                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-white/65 p-3.5 border border-white">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600">Start Time (sec)</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max={Math.max(0, analysis.duration - 1)}
                        value={customStart}
                        onChange={(e) => setCustomStart(Number(e.target.value))}
                        className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-base sm:text-xs font-semibold text-slate-900 border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600">End Time (sec)</label>
                      <input
                        type="number"
                        step="0.5"
                        min={Number(customStart) + 1}
                        max={analysis.duration}
                        value={customEnd}
                        onChange={(e) => setCustomEnd(Number(e.target.value))}
                        className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-base sm:text-xs font-semibold text-slate-900 border border-slate-200"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* The 3 Core AI Options + Whisper + 12-Language Captions */}
              <div className="glass-card p-4 sm:p-6 space-y-5">
                <h2 className="text-base font-extrabold text-slate-900">
                  2. AI Reframe, Audio Enhance &amp; Whisper Captions
                </h2>

                <div className="grid gap-3 sm:grid-cols-3">
                  <ToggleSwitch
                    label="AI Reframe"
                    description="9:16 BlazeFace smooth crop"
                    icon={ScanFace}
                    checked={enableReframe}
                    onChange={setEnableReframe}
                  />
                  <ToggleSwitch
                    label="AI Audio Enhance"
                    description="Noise removal + -14 LUFS"
                    icon={Volume2}
                    checked={enableAudioEnhance}
                    onChange={setEnableAudioEnhance}
                  />
                  <ToggleSwitch
                    label="AI Captions (Whisper)"
                    description="Word-level + multi-language"
                    icon={Subtitles}
                    checked={enableCaptions}
                    onChange={setEnableCaptions}
                  />
                </div>

                {/* Whisper Model + 12-Language Transcript Conversion */}
                {enableCaptions && (
                  <div className="space-y-4 rounded-2xl bg-white/60 p-4 border border-white">
                    <div className="grid gap-3 sm:grid-cols-2">
                      {/* Whisper Model Option */}
                      <div>
                        <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-2">
                          <Cpu className="h-3.5 w-3.5 text-indigo-500" />
                          Whisper Speech Model
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {WHISPER_MODELS.map((wm) => (
                            <button
                              key={wm.id}
                              type="button"
                              onClick={() => setWhisperModel(wm.id)}
                              className={`rounded-xl p-2.5 text-left transition ${
                                whisperModel === wm.id
                                  ? 'bg-indigo-600 text-white shadow-sm'
                                  : 'bg-white/90 text-slate-700 border border-slate-200 hover:bg-white'
                              }`}
                            >
                              <div className="text-xs font-bold">{wm.name}</div>
                              <div
                                className={`text-[10px] ${
                                  whisperModel === wm.id ? 'text-indigo-100' : 'text-slate-500'
                                }`}
                              >
                                {wm.hint}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* 12-Language Caption Selector */}
                      <div>
                        <label
                          htmlFor="caption-lang-select"
                          className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-2"
                        >
                          <Languages className="h-3.5 w-3.5 text-sky-500" />
                          Caption Language (12 Languages)
                        </label>
                        <select
                          id="caption-lang-select"
                          value={captionLanguage}
                          onChange={(e) => setCaptionLanguage(e.target.value)}
                          className="w-full rounded-xl bg-white/95 px-3.5 py-2.5 text-base sm:text-xs font-bold text-slate-900 border border-slate-200 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                        >
                          {CAPTION_LANGUAGES.map((lang) => (
                            <option key={lang.code} value={lang.code}>
                              {lang.name} — {lang.nativeName}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Converted AI Transcript Preview */}
                    <div className="rounded-xl bg-white/85 p-3 border border-slate-100">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[11px] font-bold text-slate-700">
                          AI Transcript ({CAPTION_LANGUAGES.find((l) => l.code === captionLanguage)?.name})
                        </span>
                        {translating && (
                          <span className="text-[11px] font-semibold text-indigo-600 animate-pulse">
                            Converting transcript...
                          </span>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600 max-h-24 overflow-y-auto">
                        {convertedTranscript ||
                          rawSegmentText ||
                          'No spoken dialogue detected in this clip range.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Export Quality Selector */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/60 p-3.5 border border-white">
                  <span className="text-xs font-bold text-slate-800">Export Resolution</span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: '1080p', label: '1080p', reqPlan: 'free' },
                      { id: '4k', label: '4K Ultra', reqPlan: 'pro_299' },
                      { id: '4k60', label: '4K 60fps', reqPlan: 'studio_1200' },
                    ].map((q) => {
                      const unlocked = plan.availableQualities.includes(q.id);
                      const active = quality === q.id;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => {
                            if (unlocked) setQuality(q.id);
                            else onOpenPricing(q.reqPlan);
                          }}
                          className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                            active
                              ? 'bg-indigo-600 text-white shadow-sm'
                              : 'bg-white/85 text-slate-700 border border-slate-200 hover:bg-white'
                          }`}
                        >
                          {!unlocked && <Lock className="h-3 w-3 text-slate-400" />}
                          {q.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 14 Caption Styles */}
                <div>
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-800">
                      Caption Animation Style (14 Presets)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {plan.id === 'free'
                        ? '4 Free unlocked · Swipe on mobile'
                        : plan.id === 'pro_299'
                          ? '9 Unlocked · Studio locked'
                          : 'All 14 Styles Unlocked'}
                    </span>
                  </div>
                  <CaptionStylePicker
                    selectedStyleId={captionStyleId}
                    userPlanId={plan.id}
                    disabled={!enableCaptions}
                    onSelectStyle={setCaptionStyleId}
                    onUpgradeNeeded={(targetPlan) => onOpenPricing(targetPlan)}
                  />
                </div>

                {error && (
                  <div className="flex items-center gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 border border-rose-200">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={!analysis?.sourceId || rendering}
                  onClick={handleRenderClip}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-sky-500 to-violet-500 py-4 text-sm font-extrabold text-white shadow-xl shadow-indigo-500/25 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
                >
                  <Wand2 className="h-4.5 w-4.5" />
                  {quotaReached
                    ? `Daily Limit Reached (${used}/${limit}) — Upgrade via UPI`
                    : rendering
                      ? renderProgress || 'Processing 9:16 AI Short...'
                      : 'Generate & Export Viral Short'}
                </button>
              </div>
            </div>

            {/* Right Sticky 9:16 Preview Player (4 cols) */}
            <div
              ref={previewRef}
              className={`lg:col-span-4 min-w-0 ${
                mobileTab === 'preview' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="lg:sticky lg:top-24">
                <VerticalPreviewPlayer
                  localPreviewUrl={localPreviewUrl}
                  renderedClip={renderedClip}
                  selectedMoment={selectedMoment}
                  previewCaptionSample={previewSample}
                  enableReframe={enableReframe}
                  enableAudioEnhance={enableAudioEnhance}
                  enableCaptions={enableCaptions}
                  captionStyleId={captionStyleId}
                  captionLanguage={captionLanguage}
                  isFreePlan={plan.watermark}
                  rendering={rendering}
                  renderProgress={renderProgress}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <AdPopupModal
        open={showFreeAdPopup}
        onClose={() => setShowFreeAdPopup(false)}
      />
    </main>
  );
}
