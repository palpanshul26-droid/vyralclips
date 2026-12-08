const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export function resolveApiUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function wakeBackendIfAsleep(onProgress) {
  onProgress?.('Connecting to AI server...');
  const deadline = Date.now() + 70000;
  let attempt = 0;
  while (Date.now() < deadline) {
    attempt += 1;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const res = await fetch(resolveApiUrl('/api/health'), { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) return;
    } catch {
      // Render Free Tier may still be waking from 15m sleep
    }
    if (attempt === 1) {
      onProgress?.('Waking up Render AI server (first load takes ~45s)...');
    }
    await sleep(3000);
  }
}

async function pollAnalysisJob(jobId, onProgress) {
  let transientFailures = 0;
  for (let i = 0; i < 400; i += 1) {
    await sleep(1500);
    let pollRes;
    try {
      pollRes = await fetch(resolveApiUrl(`/api/analyze/jobs/${jobId}`));
      transientFailures = 0;
    } catch {
      transientFailures += 1;
      if (transientFailures >= 4) {
        throw new Error('Lost connection to backend while analyzing video.');
      }
      continue;
    }

    if (pollRes.status === 404) {
      throw new Error(
        'Analysis job disappeared because the backend restarted (try a shorter video on Render 512MB Free Tier).'
      );
    }

    if (!pollRes.ok) {
      const err = await pollRes.json().catch(() => ({}));
      throw new Error(err.detail || 'Video analysis failed.');
    }

    const job = await pollRes.json();
    if (job.progress) onProgress?.(job.progress);
    if (job.status === 'completed' && job.result) return job.result;
    if (job.status === 'failed') {
      throw new Error(job.error || 'Video analysis failed on backend.');
    }
  }
  throw new Error('Video analysis timed out.');
}

export async function analyzeUploadedFile(file, onProgress) {
  await wakeBackendIfAsleep(onProgress);
  onProgress?.('Uploading video to AI server...');

  const form = new FormData();
  form.append('file', file);

  const startRes = await fetch(resolveApiUrl('/api/analyze/upload-job'), {
    method: 'POST',
    body: form,
  });

  if (startRes.status === 404) {
    const legacyRes = await fetch(resolveApiUrl('/api/analyze/upload'), {
      method: 'POST',
      body: form,
    });
    if (!legacyRes.ok) {
      const err = await legacyRes.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to analyze uploaded video.');
    }
    return legacyRes.json();
  }

  if (!startRes.ok) {
    const err = await startRes.json().catch(() => ({}));
    throw new Error(err.detail || 'Failed to upload video.');
  }

  const job = await startRes.json();
  onProgress?.(job.progress || 'Analyzing video...');
  return pollAnalysisJob(job.jobId, onProgress);
}

export async function analyzeVideoUrl(url, uid, onProgress) {
  await wakeBackendIfAsleep(onProgress);
  onProgress?.('Fetching video from URL...');

  const startRes = await fetch(resolveApiUrl('/api/analyze/url-job'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, uid }),
  });

  if (startRes.status === 404) {
    const legacyRes = await fetch(resolveApiUrl('/api/analyze/url'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, uid }),
    });
    if (!legacyRes.ok) {
      const err = await legacyRes.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to analyze video URL.');
    }
    return legacyRes.json();
  }

  if (!startRes.ok) {
    const err = await startRes.json().catch(() => ({}));
    throw new Error(err.detail || 'Failed to start URL analysis.');
  }

  const job = await startRes.json();
  onProgress?.(job.progress || 'Analyzing URL...');
  return pollAnalysisJob(job.jobId, onProgress);
}

export async function translateTranscript({ sourceId, targetLanguage, startTime, endTime }) {
  const res = await fetch(resolveApiUrl('/api/transcript/translate'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sourceId, targetLanguage, startTime, endTime }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Failed to translate transcript.');
  }
  return res.json();
}

export async function renderViralClip(payload, onProgress) {
  const startRes = await fetch(resolveApiUrl('/api/clips/jobs'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (startRes.status === 404) {
    const legacyRes = await fetch(resolveApiUrl('/api/clips/render'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!legacyRes.ok) {
      const err = await legacyRes.json().catch(() => ({}));
      throw new Error(err.detail || 'Clip rendering failed.');
    }
    return legacyRes.json();
  }

  if (!startRes.ok) {
    const err = await startRes.json().catch(() => ({}));
    throw new Error(err.detail || 'Could not start clip export.');
  }

  const initialJob = await startRes.json();
  onProgress?.(initialJob.progress || 'Queued...');

  let transientFailures = 0;
  for (let attempt = 0; attempt < 400; attempt += 1) {
    await sleep(1500);
    let pollRes;
    try {
      pollRes = await fetch(resolveApiUrl(`/api/clips/jobs/${initialJob.jobId}`));
      transientFailures = 0;
    } catch {
      transientFailures += 1;
      if (transientFailures >= 4) {
        throw new Error(
          'Lost connection to backend while rendering (server may have restarted or run out of 512MB RAM on Render Free Tier).'
        );
      }
      continue;
    }

    if (pollRes.status === 404) {
      throw new Error(
        'Render job disappeared because the backend restarted mid-render (try a shorter clip or 1080p on Render Free Tier).'
      );
    }

    if (!pollRes.ok) {
      const err = await pollRes.json().catch(() => ({}));
      throw new Error(err.detail || 'Clip rendering failed.');
    }

    const job = await pollRes.json();
    if (job.progress) onProgress?.(job.progress);

    if (job.status === 'completed' && job.result) {
      return job.result;
    }
    if (job.status === 'failed') {
      throw new Error(job.error || 'Clip rendering failed on backend.');
    }
  }

  throw new Error('Render timed out after 10 minutes.');
}
