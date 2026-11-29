/* Voice Stickers (استيكر صوتي) — by Amr Ramadan
 * One voice sticker = one STATIC 512x512 WebP image + one short sound clip
 * (up to 10 seconds, matching WhatsApp Sound Stickers for static stickers).
 * Pure client-side: no server, no API key.
 * Pure functions are exported for Node tests (module.exports guard at the end).
 */
'use strict';

/* ================= Pure helpers (no DOM) ================= */

const STICKER_SIZE = 512;
const STICKER_MAX_BYTES = 100 * 1024; // WhatsApp stickers should stay under ~100 KB
const WEBP_QUALITIES = [0.85, 0.7, 0.5, 0.35];
const MAX_STICKERS = 8;               // max voice stickers in one pack
const MAX_SOUND_SECONDS = 10;         // WhatsApp: 10s audio for static stickers
const AUTO_SOUND_SECONDS = 5;         // auto-extract: 5s of audio per sticker

function formatTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function formatBytes(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / (1024 * 1024)).toFixed(2) + ' MB';
}

/**
 * Clamp a trim window inside [0, duration], keeping at least 0.5s
 * and at most maxWindow seconds (default 10s for WhatsApp Sound Stickers).
 */
function clampTrim(start, end, duration, maxWindow) {
  if (maxWindow === undefined || maxWindow === null) maxWindow = MAX_SOUND_SECONDS;
  start = Math.max(0, Math.min(start, duration));
  end = Math.max(0, Math.min(end, duration));
  if (end - start < 0.5) {
    if (start + 0.5 <= duration) end = start + 0.5;
    else start = Math.max(0, end - 0.5);
  }
  if (end - start > maxWindow) {
    end = Math.min(start + maxWindow, duration);
    start = Math.max(0, end - maxWindow);
  }
  return { start: start, end: end };
}

/** Default sound window around a picked frame: 2s before, 3s after, max 10s. */
function autoSoundWindow(frameTime, duration) {
  return clampTrim(frameTime - 2, frameTime + 3, duration, MAX_SOUND_SECONDS);
}

/** Source rect for cover-fit (crop) of src into a square of `dst`. */
function computeCoverRect(srcW, srcH, dst) {
  const scale = Math.max(dst / srcW, dst / srcH);
  const sw = dst / scale;
  const sh = dst / scale;
  return { sx: (srcW - sw) / 2, sy: (srcH - sh) / 2, sw: sw, sh: sh };
}

/** Destination rect for contain-fit (letterbox) of src into a square of `dst`. */
function computeContainRect(srcW, srcH, dst) {
  const scale = Math.min(dst / srcW, dst / srcH);
  const dw = srcW * scale;
  const dh = srcH * scale;
  return { dx: (dst - dw) / 2, dy: (dst - dh) / 2, dw: dw, dh: dh };
}

/** Frame times for auto-extract: every `interval` seconds, starting near the beginning. */
function autoExtractTimes(duration, interval, max) {
  const times = [];
  const start = Math.min(0.5, duration / 2);
  for (let t = start; t < duration && times.length < max; t += interval) {
    times.push(Math.min(t, duration - 0.01));
  }
  return times;
}

/**
 * Auto-extract plan: for each frame time, the audio segment starts at that
 * frame and lasts 5s, or until the next frame, whichever is shorter.
 * Returns [{frameTime, audioStart, audioEnd}].
 */
function autoExtractSegments(duration, interval, max) {
  const times = autoExtractTimes(duration, interval, max);
  return times.map((t, i) => {
    const nextT = (i + 1 < times.length) ? times[i + 1] : duration;
    const audioEnd = Math.min(t + AUTO_SOUND_SECONDS, nextT, duration);
    return { frameTime: t, audioStart: t, audioEnd: Math.max(audioEnd, t + 0.5) };
  });
}

/** File names for one voice sticker pair: image + audio share the same base. */
function pairFileNames(index, audioExt) {
  const base = 'voice-sticker-' + String(index + 1).padStart(2, '0');
  return { image: base + '.webp', audio: base + '.' + (audioExt || 'ogg') };
}

/** Honest voice file naming: .ogg only for real Opus/OGG, else .webm. */
function voiceFileName(mimeType) {
  const m = (mimeType || '').toLowerCase();
  if (m.indexOf('ogg') !== -1 && m.indexOf('opus') !== -1) {
    return { name: 'voice.ogg', ext: 'ogg', label: 'Opus OGG — نفس صيغة الصوت اللي واتساب بيستخدمها' };
  }
  if (m.indexOf('webm') !== -1 && m.indexOf('opus') !== -1) {
    return { name: 'voice.webm', ext: 'webm', label: 'WebM Opus — متصفحك مش بيدعم OGG، فالصوت اتحفظ WebM بصوت Opus' };
  }
  if (m.indexOf('webm') !== -1) {
    return { name: 'voice.webm', ext: 'webm', label: 'WebM — متصفحك مش بيدعم Opus، فالصوت اتحفظ بصيغة WebM' };
  }
  return { name: 'voice.webm', ext: 'webm', label: 'صيغة المتصفح الافتراضية (WebM)' };
}

/** Next WebP quality to try when the blob is still over the size cap. */
function nextWebpQuality(currentQuality) {
  const i = WEBP_QUALITIES.indexOf(currentQuality);
  if (i === -1 || i === WEBP_QUALITIES.length - 1) return null;
  return WEBP_QUALITIES[i + 1];
}

/** Pick the best MediaRecorder mime type the browser supports. */
function pickRecorderMime(isTypeSupported) {
  const candidates = [
    'audio/ogg; codecs=opus',
    'audio/webm; codecs=opus',
    'audio/webm',
    'audio/ogg',
    ''
  ];
  for (const c of candidates) {
    try {
      if (c === '' || isTypeSupported(c)) return c;
    } catch (e) { /* ignore */ }
  }
  return '';
}

/** Wrap text into lines that fit maxWidth, using ctx.measureText. */
function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width <= maxWidth || !line) {
      line = test;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    STICKER_SIZE: STICKER_SIZE,
    STICKER_MAX_BYTES: STICKER_MAX_BYTES,
    WEBP_QUALITIES: WEBP_QUALITIES,
    MAX_STICKERS: MAX_STICKERS,
    MAX_SOUND_SECONDS: MAX_SOUND_SECONDS,
    AUTO_SOUND_SECONDS: AUTO_SOUND_SECONDS,
    formatTime: formatTime,
    formatBytes: formatBytes,
    clampTrim: clampTrim,
    autoSoundWindow: autoSoundWindow,
    computeCoverRect: computeCoverRect,
    computeContainRect: computeContainRect,
    autoExtractTimes: autoExtractTimes,
    autoExtractSegments: autoExtractSegments,
    pairFileNames: pairFileNames,
    voiceFileName: voiceFileName,
    nextWebpQuality: nextWebpQuality,
    pickRecorderMime: pickRecorderMime,
    wrapText: wrapText
  };
}

/* ================= DOM app ================= */

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', init);
}

function init() {
  const $ = (id) => document.getElementById(id);

  // Elements
  const videoInput = $('video-input');
  const dropzone = $('dropzone');
  const videoWrap = $('video-wrap');
  const video = $('video');
  const videoDuration = $('video-duration');
  const videoSize = $('video-size');
  const videoName = $('video-name');
  const uploadError = $('upload-error');
  const seek = $('seek');
  const seekTime = $('seek-time');
  const playPause = $('play-pause');
  const captureBtn = $('capture-btn');
  const previewSegmentBtn = $('preview-segment-btn');
  const trimStart = $('trim-start');
  const trimEnd = $('trim-end');
  const trimStartLabel = $('trim-start-label');
  const trimEndLabel = $('trim-end-label');
  const trimDuration = $('trim-duration');
  const fitMode = $('fit-mode');
  const bgColor = $('bg-color');
  const textTop = $('text-top');
  const textBottom = $('text-bottom');
  const textSize = $('text-size');
  const textSizeVal = $('text-size-val');
  const pendingPreview = $('pending-preview');
  const pendingImg = $('pending-img');
  const pendingMeta = $('pending-meta');
  const createBtn = $('create-btn');
  const autoBtn = $('auto-btn');
  const intervalSel = $('interval');
  const recordWrap = $('record-progress-wrap');
  const recordBar = $('record-progress');
  const recordStatus = $('record-status');
  const makeStatus = $('make-status');
  const makeError = $('make-error');
  const packGrid = $('pack-grid');
  const packEmpty = $('pack-empty');
  const shareAllBtn = $('share-all-btn');
  const shareNote = $('share-note');
  const shareError = $('share-error');
  const downloadAllBtn = $('download-all-btn');

  // State
  let videoFile = null;
  let videoURL = null;
  let duration = 0;
  // One voice sticker: {id, frame(canvas 512 raw), top, bottom, size, fit, bg,
  //   audioBlob, audioMime, audioInfo, audioSeconds, frameTime}
  let pack = [];
  let nextId = 1;
  let pendingFrame = null;   // canvas 512 raw
  let pendingTime = 0;
  // Audio graph
  let audioCtx = null;
  let mediaSource = null;
  let streamDest = null;
  let mediaRecorder = null;
  let recording = false;
  let recordChunks = [];
  let recordResolve = null;
  let recordReject = null;
  let recordStart = 0;
  let recordEnd = 0;
  // Playback (tap-to-play in the app)
  let playingId = null;
  let playingAudio = null;
  let playingURL = null;
  // Segment preview
  let previewing = false;
  let previewEnd = 0;

  function showError(el, msg) {
    el.textContent = msg;
    el.hidden = false;
  }
  function hideError(el) { el.hidden = true; }
  function showStatus(el, msg) {
    el.textContent = msg;
    el.hidden = false;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  /* ---------- Upload ---------- */
  dropzone.addEventListener('click', () => videoInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); videoInput.click(); }
  });
  ['dragenter', 'dragover'].forEach((ev) => dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.add('drag');
  }));
  ['dragleave', 'drop'].forEach((ev) => dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.remove('drag');
  }));
  dropzone.addEventListener('drop', (e) => {
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) loadVideoFile(f);
  });
  videoInput.addEventListener('change', () => {
    if (videoInput.files && videoInput.files[0]) loadVideoFile(videoInput.files[0]);
  });

  function loadVideoFile(file) {
    hideError(uploadError);
    hideError(makeError);
    if (!file.type || file.type.indexOf('video/') !== 0) {
      showError(uploadError, 'الملف ده مش فيديو — اختار ملف MP4 أو WebM أو MOV.');
      return;
    }
    stopPlayback();
    if (videoURL) URL.revokeObjectURL(videoURL);
    videoFile = file;
    videoURL = URL.createObjectURL(file);
    video.src = videoURL;
    video.load();
    videoWrap.hidden = false;
    videoName.textContent = file.name;
    videoSize.textContent = formatBytes(file.size);
    videoDuration.textContent = '…';
    pack = [];
    nextId = 1;
    pendingFrame = null;
    pendingPreview.hidden = true;
    renderPack();
  }

  video.addEventListener('loadedmetadata', () => {
    duration = video.duration || 0;
    videoDuration.textContent = 'المدة: ' + formatTime(duration);
    seek.max = duration;
    trimStart.max = duration;
    trimEnd.max = duration;
    setTrim(0, Math.min(MAX_SOUND_SECONDS, duration));
    captureBtn.disabled = false;
    previewSegmentBtn.disabled = false;
    createBtn.disabled = false;
    autoBtn.disabled = false;
  });

  video.addEventListener('timeupdate', () => {
    if (recording) {
      const p = Math.min(100, ((video.currentTime - recordStart) / Math.max(0.01, recordEnd - recordStart)) * 100);
      recordBar.style.width = p + '%';
      recordStatus.textContent = 'جارٍ تسجيل الصوت… ' + formatTime(video.currentTime - recordStart) + ' / ' + formatTime(recordEnd - recordStart);
      if (video.currentTime >= recordEnd) finishRecordingStop();
    } else if (previewing) {
      if (video.currentTime >= previewEnd) {
        previewing = false;
        video.pause();
        previewSegmentBtn.textContent = '▶ اسمع مقطع الصوت';
      }
    } else {
      seek.value = video.currentTime;
      seekTime.textContent = formatTime(video.currentTime) + ' / ' + formatTime(duration);
    }
  });

  video.addEventListener('play', () => { playPause.textContent = '⏸ إيقاف مؤقت'; });
  video.addEventListener('pause', () => { playPause.textContent = '▶ تشغيل'; });
  // If the video itself ends while recording, stop the recorder too.
  video.addEventListener('ended', () => { if (recording) finishRecordingStop(); });

  playPause.addEventListener('click', () => {
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  });
  seek.addEventListener('input', () => {
    video.currentTime = parseFloat(seek.value) || 0;
  });

  textSize.addEventListener('input', () => { textSizeVal.textContent = textSize.value; });

  /* ---------- Trim (sound window, max 10s) ---------- */
  function setTrim(start, end) {
    const t = clampTrim(start, end, duration);
    trimStart.value = t.start;
    trimEnd.value = t.end;
    updateTrimLabels();
  }
  function updateTrimLabels() {
    const t = clampTrim(parseFloat(trimStart.value) || 0, parseFloat(trimEnd.value) || 0, duration);
    trimStartLabel.textContent = formatTime(t.start);
    trimEndLabel.textContent = formatTime(t.end);
    trimDuration.textContent = 'مدة المقطع: ' + formatTime(t.end - t.start) + ' (بحد أقصى 10 ثواني)';
  }
  trimStart.addEventListener('input', () => setTrim(parseFloat(trimStart.value) || 0, parseFloat(trimEnd.value) || 0));
  trimEnd.addEventListener('input', () => setTrim(parseFloat(trimStart.value) || 0, parseFloat(trimEnd.value) || 0));

  previewSegmentBtn.addEventListener('click', () => {
    if (!duration) return;
    if (previewing) {
      previewing = false;
      video.pause();
      previewSegmentBtn.textContent = '▶ اسمع مقطع الصوت';
      return;
    }
    const t = clampTrim(parseFloat(trimStart.value) || 0, parseFloat(trimEnd.value) || 0, duration);
    previewEnd = t.end;
    previewing = true;
    video.muted = false;
    video.currentTime = t.start;
    video.play().catch(() => { previewing = false; });
    previewSegmentBtn.textContent = '⏸ إيقاف المعاينة';
  });

  /* ---------- Sticker image ---------- */

  function drawFrameCanvas(fit, bg) {
    const c = document.createElement('canvas');
    c.width = STICKER_SIZE;
    c.height = STICKER_SIZE;
    const ctx = c.getContext('2d');
    if (fit === 'contain') {
      ctx.fillStyle = bg || '#0d1117';
      ctx.fillRect(0, 0, STICKER_SIZE, STICKER_SIZE);
      const r = computeContainRect(video.videoWidth, video.videoHeight, STICKER_SIZE);
      ctx.drawImage(video, r.dx, r.dy, r.dw, r.dh);
    } else {
      const r = computeCoverRect(video.videoWidth, video.videoHeight, STICKER_SIZE);
      ctx.drawImage(video, r.sx, r.sy, r.sw, r.sh, 0, 0, STICKER_SIZE, STICKER_SIZE);
    }
    return c;
  }

  function renderStickerCanvas(st) {
    const c = document.createElement('canvas');
    c.width = STICKER_SIZE;
    c.height = STICKER_SIZE;
    const ctx = c.getContext('2d');
    ctx.drawImage(st.frame, 0, 0);
    drawStickerText(ctx, st.top, st.bottom, st.size);
    return c;
  }

  function drawStickerText(ctx, top, bottom, size) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const font = (px) => '700 ' + px + 'px "Noto Kufi Arabic", "Noto Naskh Arabic", sans-serif';
    const maxW = STICKER_SIZE - 24;
    if (top) {
      ctx.font = font(size);
      const lines = wrapText(ctx, top, maxW);
      lines.forEach((line, i) => {
        const y = 14 + i * (size + 6);
        ctx.lineWidth = Math.max(4, size / 7);
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.strokeText(line, STICKER_SIZE / 2, y);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(line, STICKER_SIZE / 2, y);
      });
    }
    if (bottom) {
      ctx.font = font(size);
      const lines = wrapText(ctx, bottom, maxW);
      ctx.textBaseline = 'bottom';
      lines.slice().reverse().forEach((line, i) => {
        const y = STICKER_SIZE - 16 - i * (size + 6);
        ctx.lineWidth = Math.max(4, size / 7);
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.strokeText(line, STICKER_SIZE / 2, y);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(line, STICKER_SIZE / 2, y);
      });
    }
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
  }

  async function exportWebpUnderCap(canvas) {
    let quality = WEBP_QUALITIES[0];
    let blob = await canvasToBlob(canvas, 'image/webp', quality);
    while (blob && blob.size > STICKER_MAX_BYTES) {
      const next = nextWebpQuality(quality);
      if (next === null) break;
      quality = next;
      blob = await canvasToBlob(canvas, 'image/webp', quality);
    }
    return { blob: blob, quality: quality };
  }

  /* ---------- Capture frame ---------- */

  captureBtn.addEventListener('click', () => {
    if (!duration) return;
    video.pause();
    previewing = false;
    previewSegmentBtn.textContent = '▶ اسمع مقطع الصوت';
    pendingTime = video.currentTime;
    pendingFrame = drawFrameCanvas(fitMode.value, bgColor.value);
    // Default sound window: a few seconds around the picked frame (max 10s).
    const w = autoSoundWindow(pendingTime, duration);
    setTrim(w.start, w.end);
    updatePendingPreview();
  });

  function currentStickerDraft() {
    return {
      frame: pendingFrame,
      top: textTop.value.trim(),
      bottom: textBottom.value.trim(),
      size: parseInt(textSize.value, 10) || 44,
      fit: fitMode.value,
      bg: bgColor.value
    };
  }

  function updatePendingPreview() {
    if (!pendingFrame) { pendingPreview.hidden = true; return; }
    const canvas = renderStickerCanvas(currentStickerDraft());
    pendingImg.src = canvas.toDataURL('image/webp', 0.85);
    const t = clampTrim(parseFloat(trimStart.value) || 0, parseFloat(trimEnd.value) || 0, duration);
    pendingMeta.textContent = 'اللقطة من ' + formatTime(pendingTime) + ' · الصوت من ' + formatTime(t.start) + ' لـ ' + formatTime(t.end) + ' (' + formatTime(t.end - t.start) + ')';
    pendingPreview.hidden = false;
  }
  [textTop, textBottom, textSize, fitMode, bgColor].forEach((el) => {
    el.addEventListener('input', () => { if (pendingFrame) updatePendingPreview(); });
  });

  /* ---------- Audio recording ---------- */

  function ensureAudioGraph() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      mediaSource = audioCtx.createMediaElementSource(video);
      streamDest = audioCtx.createMediaStreamDestination();
      mediaSource.connect(streamDest);
      mediaSource.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') return audioCtx.resume();
    return Promise.resolve();
  }

  function seekTo(t) {
    return new Promise((resolve) => {
      let done = false;
      const finish = () => { if (!done) { done = true; video.removeEventListener('seeked', finish); resolve(); } };
      video.addEventListener('seeked', finish);
      video.currentTime = t;
      setTimeout(finish, 2500); // safety net if seeked never fires
    });
  }

  /** Record the video's audio from `start` to `end` (seconds) in real time. */
  function recordSegment(start, end, onProgress) {
    return new Promise(async (resolve, reject) => {
      if (typeof MediaRecorder === 'undefined') {
        reject(new Error('no-recorder'));
        return;
      }
      try {
        await ensureAudioGraph();
      } catch (e) {
        reject(new Error('no-audio'));
        return;
      }
      const mime = pickRecorderMime((m) => {
        try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; }
      });
      recordChunks = [];
      try {
        mediaRecorder = mime ? new MediaRecorder(streamDest.stream, { mimeType: mime }) : new MediaRecorder(streamDest.stream);
      } catch (e) {
        reject(new Error('no-recorder'));
        return;
      }
      mediaRecorder.ondataavailable = (e) => { if (e.data && e.data.size) recordChunks.push(e.data); };
      mediaRecorder.onstop = () => {
        recording = false;
        recordWrap.hidden = true;
        const usedMime = mime || (recordChunks[0] && recordChunks[0].type) || 'audio/webm';
        const blob = new Blob(recordChunks, { type: usedMime });
        if (recordResolve) { const r = recordResolve; recordResolve = null; r({ blob: blob, mime: usedMime }); }
      };
      mediaRecorder.onerror = () => {
        recording = false;
        recordWrap.hidden = true;
        if (recordReject) { const r = recordReject; recordReject = null; r(new Error('record-error')); }
      };
      recordResolve = resolve;
      recordReject = reject;
      recording = true;
      recordStart = start;
      recordEnd = end;
      recordWrap.hidden = false;
      recordBar.style.width = '0%';
      recordStatus.textContent = 'جارٍ تسجيل الصوت…';
      // Safety net: force-stop a little after the segment should have ended.
      const safetyTimer = setTimeout(() => { if (recording) finishRecordingStop(); }, (end - start + 3) * 1000);
      const clearSafety = () => clearTimeout(safetyTimer);
      const origResolve = recordResolve;
      recordResolve = (v) => { clearSafety(); origResolve(v); };
      const origReject = recordReject;
      recordReject = (e) => { clearSafety(); origReject(e); };
      try {
        video.muted = false;
        video.volume = 1;
        await seekTo(start);
        await video.play();
        mediaRecorder.start(250);
      } catch (e) {
        recording = false;
        recordWrap.hidden = true;
        recordResolve = null;
        recordReject = null;
        clearSafety();
        reject(new Error('play-error'));
      }
    });
  }

  function finishRecordingStop() {
    if (!recording) return;
    video.pause();
    try { if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop(); } catch (e) { /* ignore */ }
  }

  /* ---------- Create a voice sticker ---------- */

  function setBusy(busy) {
    createBtn.disabled = busy;
    autoBtn.disabled = busy;
    captureBtn.disabled = busy;
  }

  createBtn.addEventListener('click', async () => {
    hideError(makeError);
    makeStatus.hidden = true;
    if (!duration) { showError(makeError, 'ارفع فيديو الأول.'); return; }
    if (pack.length >= MAX_STICKERS) {
      showError(makeError, 'وصلت للحد الأقصى: ' + MAX_STICKERS + ' استيكرات صوتية في الحزمة. امسح واحد عشان تضيف غيره.');
      return;
    }
    if (!pendingFrame) {
      // No frame captured yet — capture the current frame first.
      video.pause();
      pendingTime = video.currentTime;
      pendingFrame = drawFrameCanvas(fitMode.value, bgColor.value);
      const w = autoSoundWindow(pendingTime, duration);
      setTrim(w.start, w.end);
      updatePendingPreview();
    }
    const draft = currentStickerDraft();
    const t = clampTrim(parseFloat(trimStart.value) || 0, parseFloat(trimEnd.value) || 0, duration);
    setBusy(true);
    showStatus(makeStatus, '🎙️ بسجّل الصوت من ' + formatTime(t.start) + ' لـ ' + formatTime(t.end) + '…');
    try {
      const rec = await recordSegment(t.start, t.end);
      const info = voiceFileName(rec.mime);
      pack.push({
        id: nextId++,
        frame: draft.frame,
        top: draft.top, bottom: draft.bottom, size: draft.size,
        fit: draft.fit, bg: draft.bg,
        audioBlob: rec.blob, audioMime: rec.mime, audioInfo: info,
        audioSeconds: t.end - t.start, frameTime: pendingTime
      });
      showStatus(makeStatus, '✅ الاستيكر الصوتي جاهز! دوس عليه في الحزمة عشان تسمع صوته.');
      renderPack();
    } catch (e) {
      if (e && e.message === 'no-recorder') {
        showError(makeError, 'متصفحك مش بيدعم تسجيل الصوت (MediaRecorder) — جرّب كروم على أندرويد.');
      } else if (e && e.message === 'no-audio') {
        showError(makeError, 'تعذّر تشغيل الصوت في متصفحك — جرّب كروم على أندرويد.');
      } else {
        showError(makeError, 'تعذّر تسجيل الصوت — جرّب تاني.');
      }
    } finally {
      setBusy(false);
    }
  });

  /* ---------- Auto-extract ---------- */

  autoBtn.addEventListener('click', async () => {
    hideError(makeError);
    makeStatus.hidden = true;
    if (!duration) return;
    const interval = parseFloat(intervalSel.value) || 2;
    const segments = autoExtractSegments(duration, interval, MAX_STICKERS - pack.length);
    if (!segments.length) {
      showError(makeError, pack.length >= MAX_STICKERS
        ? 'وصلت للحد الأقصى: ' + MAX_STICKERS + ' استيكرات صوتية في الحزمة.'
        : 'الفيديو قصير جدًا للاستخراج التلقائي — استخدم زر «التقاط الإطار الحالي».');
      return;
    }
    setBusy(true);
    video.pause();
    const wasMuted = video.muted;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      showStatus(makeStatus, 'بعمل الاستيكر ' + (i + 1) + ' من ' + segments.length + '… (صوت ' + formatTime(seg.audioEnd - seg.audioStart) + ')');
      video.muted = true;
      await seekTo(seg.frameTime);
      const frame = drawFrameCanvas(fitMode.value, bgColor.value);
      try {
        const rec = await recordSegment(seg.audioStart, seg.audioEnd);
        const info = voiceFileName(rec.mime);
        pack.push({
          id: nextId++,
          frame: frame,
          top: '', bottom: '', size: 44,
          fit: fitMode.value, bg: bgColor.value,
          audioBlob: rec.blob, audioMime: rec.mime, audioInfo: info,
          audioSeconds: seg.audioEnd - seg.audioStart, frameTime: seg.frameTime
        });
        renderPack();
      } catch (e) {
        showError(makeError, 'تعذّر تسجيل صوت الاستيكر ' + (i + 1) + ' — كمّلنا باللي اتعمل.');
        break;
      }
    }
    video.muted = wasMuted;
    showStatus(makeStatus, 'تم ✅ — ' + pack.length + ' استيكرات صوتية في الحزمة. دوس على أي واحد عشان تسمع صوته.');
    setBusy(false);
  });

  /* ---------- Pack: tap to play ---------- */

  function stopPlayback() {
    if (playingAudio) {
      try { playingAudio.pause(); } catch (e) { /* ignore */ }
      playingAudio = null;
    }
    if (playingURL) { URL.revokeObjectURL(playingURL); playingURL = null; }
    playingId = null;
    previewing = false;
    previewSegmentBtn.textContent = '▶ اسمع مقطع الصوت';
  }

  function togglePlay(id) {
    const st = pack.find((s) => s.id === id);
    if (!st) return;
    if (playingId === id) {
      stopPlayback();
      renderPack();
      return;
    }
    stopPlayback();
    playingURL = URL.createObjectURL(st.audioBlob);
    playingAudio = new Audio(playingURL);
    playingAudio.onended = () => { stopPlayback(); renderPack(); };
    playingAudio.onerror = () => { stopPlayback(); renderPack(); };
    playingId = id;
    playingAudio.play().catch(() => { stopPlayback(); renderPack(); });
    renderPack();
  }

  function renderPack() {
    packGrid.innerHTML = '';
    packEmpty.hidden = pack.length > 0;
    pack.forEach((st, idx) => {
      const canvas = renderStickerCanvas(st);
      const item = document.createElement('div');
      item.className = 'voice-item' + (st.id === playingId ? ' playing' : '');
      const img = document.createElement('img');
      img.src = canvas.toDataURL('image/webp', 0.8);
      img.alt = 'استيكر صوتي ' + (idx + 1);
      img.addEventListener('click', () => togglePlay(st.id));
      const soundBadge = document.createElement('span');
      soundBadge.className = 'sound-badge';
      soundBadge.textContent = st.id === playingId ? '⏸ مشغّل…' : '🔊 ' + formatTime(st.audioSeconds);
      soundBadge.addEventListener('click', () => togglePlay(st.id));
      const actions = document.createElement('div');
      actions.className = 'voice-actions';
      const shareOne = document.createElement('button');
      shareOne.className = 'btn btn-whatsapp btn-small';
      shareOne.textContent = '📲 واتساب';
      shareOne.addEventListener('click', () => shareOneSticker(st));
      const dlImg = document.createElement('button');
      dlImg.className = 'btn btn-teal btn-small';
      dlImg.textContent = '⬇ الصورة';
      dlImg.addEventListener('click', () => downloadStickerImage(st, idx));
      const dlAud = document.createElement('button');
      dlAud.className = 'btn btn-teal btn-small';
      dlAud.textContent = '⬇ الصوت';
      dlAud.addEventListener('click', () => downloadStickerAudio(st, idx));
      const del = document.createElement('button');
      del.className = 'btn btn-danger btn-small';
      del.textContent = '🗑';
      del.setAttribute('aria-label', 'حذف الاستيكر');
      del.addEventListener('click', () => {
        if (playingId === st.id) stopPlayback();
        pack = pack.filter((s) => s.id !== st.id);
        renderPack();
      });
      actions.appendChild(shareOne);
      actions.appendChild(dlImg);
      actions.appendChild(dlAud);
      actions.appendChild(del);
      item.appendChild(img);
      item.appendChild(soundBadge);
      item.appendChild(actions);
      packGrid.appendChild(item);
    });
  }

  /* ---------- Per-sticker files ---------- */

  async function stickerImageFile(st, idx) {
    const canvas = renderStickerCanvas(st);
    const info = await exportWebpUnderCap(canvas);
    if (!info.blob) return null;
    const names = pairFileNames(idx, st.audioInfo.ext);
    return new File([info.blob], names.image, { type: 'image/webp' });
  }

  function stickerAudioFile(st, idx) {
    const names = pairFileNames(idx, st.audioInfo.ext);
    return new File([st.audioBlob], names.audio, { type: st.audioBlob.type });
  }

  async function downloadStickerImage(st, idx) {
    const file = await stickerImageFile(st, idx);
    if (!file) { showError(shareError, 'تعذّر تصدير صورة الاستيكر — جرّب متصفح تاني.'); return; }
    downloadBlob(file, file.name);
  }

  function downloadStickerAudio(st, idx) {
    const file = stickerAudioFile(st, idx);
    downloadBlob(file, file.name);
  }

  async function shareOneSticker(st) {
    hideError(shareError);
    const idx = pack.indexOf(st);
    const imgFile = await stickerImageFile(st, idx);
    if (!imgFile) { showError(shareError, 'تعذّر تجهيز صورة الاستيكر — جرّب التحميل الفردي.'); return; }
    const files = [imgFile, stickerAudioFile(st, idx)];
    const shareData = { files: files };
    if (!navigator.share || (navigator.canShare && !navigator.canShare(shareData))) {
      showError(shareError, 'موبايلك مش بيقبل مشاركة الملفات دي من المتصفح — حمّل الصورة والصوت وابعتها من واتساب بنفسك.');
      return;
    }
    try {
      await navigator.share(shareData);
    } catch (e) {
      if (e && e.name !== 'AbortError') {
        showError(shareError, 'المشاركة مكملتش — ممكن تحمّل الصورة والصوت وتبعتهم من واتساب بنفسك.');
      }
    }
  }

  /* ---------- Share all / ZIP ---------- */

  function updateShareUI() {
    const canShareFiles = !!(navigator.canShare && navigator.share);
    if (canShareFiles) {
      shareNote.textContent = 'زرار المشاركة بيفتح قايمة المشاركة في موبايلك — اختار واتساب وهيتبعت صورة كل استيكر مع صوته.';
    } else {
      shareAllBtn.style.display = 'none';
      shareNote.textContent = 'متصفحك مش بيدعم المشاركة بالملفات — حمّل الاستيكرات والأصوات وابعتها من واتساب بنفسك.';
    }
    if (typeof JSZip === 'undefined') {
      downloadAllBtn.disabled = true;
      downloadAllBtn.title = 'تحميل مكتبة ZIP فشل — التحميل الفردي شغال عادي';
    }
  }
  updateShareUI();

  async function collectPairFiles() {
    const files = [];
    for (let i = 0; i < pack.length; i++) {
      const imgFile = await stickerImageFile(pack[i], i);
      if (imgFile) files.push(imgFile);
      files.push(stickerAudioFile(pack[i], i));
    }
    return files;
  }

  shareAllBtn.addEventListener('click', async () => {
    hideError(shareError);
    if (!pack.length) {
      showError(shareError, 'لسه مفيش استيكرات صوتية — اعمل استيكر الأول.');
      return;
    }
    shareAllBtn.disabled = true;
    shareAllBtn.textContent = '⏳ بجهّز الملفات…';
    try {
      const files = await collectPairFiles();
      if (!files.length) { showError(shareError, 'تعذّر تجهيز الملفات — جرّب التحميل الفردي.'); return; }
      const shareData = { files: files };
      if (navigator.canShare && !navigator.canShare(shareData)) {
        showError(shareError, 'موبايلك مش بيقبل مشاركة كل الملفات دي مرة واحدة — جرّب تشارك استيكر واحد، أو حمّل الكل ZIP.');
        return;
      }
      await navigator.share(shareData);
    } catch (e) {
      if (e && e.name !== 'AbortError') {
        showError(shareError, 'المشاركة مكملتش — ممكن تحمّل الكل ZIP وتبعته من واتساب بنفسك.');
      }
    } finally {
      shareAllBtn.disabled = false;
      shareAllBtn.textContent = '📲 مشاركة الكل على واتساب';
    }
  });

  downloadAllBtn.addEventListener('click', async () => {
    hideError(shareError);
    if (typeof JSZip === 'undefined') {
      showError(shareError, 'مكتبة ZIP متحملتش من الإنترنت — التحميل الفردي لكل استيكر شغال عادي.');
      return;
    }
    if (!pack.length) {
      showError(shareError, 'لسه مفيش استيكرات صوتية — اعمل استيكر الأول.');
      return;
    }
    downloadAllBtn.disabled = true;
    downloadAllBtn.textContent = '⏳ بجهّز الملف…';
    try {
      const zip = new JSZip();
      const folder = zip.folder('voice-stickers');
      for (let i = 0; i < pack.length; i++) {
        const imgFile = await stickerImageFile(pack[i], i);
        if (imgFile) folder.file(imgFile.name, imgFile);
        const audFile = stickerAudioFile(pack[i], i);
        folder.file(audFile.name, audFile);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(zipBlob, 'voice-stickers.zip');
    } catch (e) {
      showError(shareError, 'تعذّر عمل ملف ZIP — جرّب التحميل الفردي لكل استيكر.');
    } finally {
      downloadAllBtn.disabled = false;
      downloadAllBtn.textContent = '⬇ تحميل الكل (ZIP)';
    }
  });
}
