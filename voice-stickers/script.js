/* Voice Stickers (استيكر صوتي) — by Amr Ramadan
 * One voice sticker = one SHORT MP4 VIDEO CLIP (animated, with its sound),
 * hard-capped at 5 seconds — because WhatsApp keeps only the first 5
 * seconds of audio for video-made sound stickers.
 * The video itself IS the sticker source (not a static frame).
 *
 * IMPORTANT (learned 2026-11-30): WhatsApp stickers are WebP images ONLY
 * (512x512, static <=100KB / animated <=500KB) and WebP carries NO audio,
 * so no exported file can ever be a "sticker with sound". Sound stickers
 * are created INSIDE WhatsApp's own sticker editor: the user picks a short
 * video from the gallery, WhatsApp converts it to an animated sticker, and
 * the Sound button adds the video's original audio (max 5s for video-made
 * stickers). This app's job is therefore to produce the right source file:
 * a short MP4 (H.264 + AAC) with the sound intact, downloaded to the
 * phone, for the user to pick inside WhatsApp's editor. There is NO
 * "share directly to WhatsApp as a sticker" flow — WhatsApp treats a
 * shared .webm as a plain video message, never a sticker.
 * Pure client-side: no server, no API key.
 * Pure functions are exported for Node tests (module.exports guard at the end).
 */
'use strict';

/* ================= Pure helpers (no DOM) ================= */

// WhatsApp keeps only the first 5 seconds of audio for a video-made sticker,
// so the clip itself is hard-capped at 5 seconds. (10s applies only to
// photo-made stickers inside WhatsApp, never to a video clip.)
const MAX_CLIP_SECONDS = 5;
const MIN_CLIP_SECONDS = 0.5;         // shortest usable clip
const MAX_STICKERS = 8;               // max voice stickers in one pack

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
 * Clamp a clip window inside [0, duration], keeping at least 0.5s
 * and at most maxWindow seconds (default 5s).
 */
function clampTrim(start, end, duration, maxWindow) {
  if (maxWindow === undefined || maxWindow === null) maxWindow = MAX_CLIP_SECONDS;
  start = Math.max(0, Math.min(start, duration));
  end = Math.max(0, Math.min(end, duration));
  if (end - start < MIN_CLIP_SECONDS) {
    if (start + MIN_CLIP_SECONDS <= duration) end = start + MIN_CLIP_SECONDS;
    else start = Math.max(0, end - MIN_CLIP_SECONDS);
  }
  if (end - start > maxWindow) {
    end = Math.min(start + maxWindow, duration);
    start = Math.max(0, end - maxWindow);
  }
  return { start: start, end: end };
}

/** Default clip window: from the start of the video, up to 5 seconds. */
function defaultClipWindow(duration) {
  return clampTrim(0, MAX_CLIP_SECONDS, duration, MAX_CLIP_SECONDS);
}

/** Clip window starting at `time`: up to 5 seconds from there. */
function clipWindowFrom(time, duration) {
  return clampTrim(time, time + MAX_CLIP_SECONDS, duration, MAX_CLIP_SECONDS);
}

/** Start times for auto-extract: every `interval` seconds, starting near the beginning. */
function autoExtractTimes(duration, interval, max) {
  const times = [];
  const start = Math.min(0.5, duration / 2);
  for (let t = start; t < duration && times.length < max; t += interval) {
    times.push(Math.min(t, duration - 0.01));
  }
  return times;
}

/**
 * Auto-extract plan: for each start time, the clip lasts 5s, or until the
 * next clip starts, or the end of the video — whichever is shorter.
 * Returns [{start, end}].
 */
function autoExtractClips(duration, interval, max) {
  const times = autoExtractTimes(duration, interval, max);
  return times.map((t, i) => {
    const nextT = (i + 1 < times.length) ? times[i + 1] : duration;
    const end = Math.min(t + MAX_CLIP_SECONDS, nextT, duration);
    const safeEnd = Math.max(end, t + MIN_CLIP_SECONDS);
    return clampTrim(t, safeEnd, duration, MAX_CLIP_SECONDS);
  });
}

/** True when the mime type is an MP4 container (the WhatsApp-ready format). */
function isMp4Mime(mimeType) {
  return (mimeType || '').toLowerCase().indexOf('mp4') !== -1;
}

/** File name for one video-clip voice sticker. MP4 when the clip is MP4. */
function clipFileName(index, mimeType) {
  const ext = isMp4Mime(mimeType) || !mimeType ? '.mp4' : '.webm';
  return 'amr-voice-sticker-' + String(index + 1).padStart(2, '0') + ext;
}

/**
 * Pick the best MediaRecorder mime type for a video clip (video + audio).
 * MP4 (H.264 + AAC) FIRST — it is the only gallery-friendly format
 * WhatsApp accepts as a sticker source. WebM only as a last resort, and
 * the UI must warn the user in that case.
 */
function pickClipMime(isTypeSupported) {
  const candidates = [
    'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    ''
  ];
  for (const c of candidates) {
    try {
      if (c === '' || isTypeSupported(c)) return c;
    } catch (e) { /* ignore */ }
  }
  return '';
}

/** Honest human label for the recorded clip's mime type. */
function clipMimeLabel(mimeType) {
  const m = (mimeType || '').toLowerCase();
  if (m.indexOf('mp4') !== -1) return 'MP4 (H.264 + AAC) — جاهزة لواتساب ✅';
  if (m.indexOf('vp9') !== -1) return 'WebM (VP9 + Opus) ⚠️ — مش صيغة واتساب كمصدر استيكر';
  if (m.indexOf('vp8') !== -1) return 'WebM (VP8 + Opus) ⚠️ — مش صيغة واتساب كمصدر استيكر';
  if (m.indexOf('webm') !== -1) return 'WebM ⚠️ — مش صيغة واتساب كمصدر استيكر';
  return 'فيديو متحرك بصوت (صيغة المتصفح الافتراضية)';
}

/**
 * Pure audio-track detection from a plain info object:
 * { audioTracksLength, captureAudioTracks, mozHasAudio }.
 * True when any source reports an audio track. Never claim sound exists
 * when every check says otherwise.
 */
function detectAudioTrack(info) {
  if (!info) return false;
  if (info.audioTracksLength > 0) return true;
  if (info.captureAudioTracks > 0) return true;
  if (info.mozHasAudio) return true;
  return false;
}

/** Message shown in the UI about the recording format this browser can make. */
function mp4SupportMessage(supportsMp4, canRecord) {
  if (!canRecord) {
    return {
      ok: false,
      text: '⚠️ متصفحك مش بيدعم تسجيل المقاطع — حمّل الفيديو الأصلي واعمل الاستيكر من واتساب نفسه بالخطوات اللي تحت.'
    };
  }
  if (supportsMp4) {
    return { ok: true, text: 'الصيغة: MP4 ✅ جاهزة لواتساب' };
  }
  return {
    ok: false,
    text: '⚠️ متصفحك ده مش بيعمل MP4 (هيطلع WebM) — افتح التطبيق من كروم على أندرويد عشان المقطع يطلع بصيغة واتساب.'
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    MAX_CLIP_SECONDS: MAX_CLIP_SECONDS,
    MIN_CLIP_SECONDS: MIN_CLIP_SECONDS,
    MAX_STICKERS: MAX_STICKERS,
    formatTime: formatTime,
    formatBytes: formatBytes,
    clampTrim: clampTrim,
    defaultClipWindow: defaultClipWindow,
    clipWindowFrom: clipWindowFrom,
    autoExtractTimes: autoExtractTimes,
    autoExtractClips: autoExtractClips,
    isMp4Mime: isMp4Mime,
    clipFileName: clipFileName,
    pickClipMime: pickClipMime,
    clipMimeLabel: clipMimeLabel,
    detectAudioTrack: detectAudioTrack,
    mp4SupportMessage: mp4SupportMessage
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
  const sourceAudioWarning = $('source-audio-warning');
  const seek = $('seek');
  const seekTime = $('seek-time');
  const playPause = $('play-pause');
  const previewClipBtn = $('preview-clip-btn');
  const trimStart = $('trim-start');
  const trimEnd = $('trim-end');
  const trimStartLabel = $('trim-start-label');
  const trimEndLabel = $('trim-end-label');
  const trimDuration = $('trim-duration');
  const formatNote = $('format-note');
  const createBtn = $('create-btn');
  const autoBtn = $('auto-btn');
  const intervalSel = $('interval');
  const recordWrap = $('record-progress-wrap');
  const recordBar = $('record-progress');
  const recordStatus = $('record-status');
  const makeStatus = $('make-status');
  const makeError = $('make-error');
  const fallbackBox = $('fallback-box');
  const fallbackTimes = $('fallback-times');
  const fallbackDownloadBtn = $('fallback-download-btn');
  const packGrid = $('pack-grid');
  const packEmpty = $('pack-empty');
  const packStatus = $('pack-status');
  const downloadAllBtn = $('download-all-btn');
  const downloadNote = $('download-note');

  // State
  let videoFile = null;
  let videoURL = null;
  let duration = 0;
  let sourceHasAudio = null;
  // One voice sticker: {id, clipBlob, mime, seconds, start, end, hasAudio, url}
  let pack = [];
  let nextId = 1;
  // Recording (rendering a clip)
  let mediaRecorder = null;
  let recording = false;
  let recordChunks = [];
  let recordResolve = null;
  let recordReject = null;
  let recordStart = 0;
  let recordEnd = 0;
  // Clip preview (loop the chosen segment with sound)
  let previewing = false;
  let previewStart = 0;
  let previewEnd = 0;
  // Pack playback (tap a sticker to play it with sound)
  let playingId = null;
  let playingVideo = null;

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

  /* ---------- Format the browser can record (MP4 first) ---------- */

  function updateFormatNote() {
    const canRecord = typeof MediaRecorder !== 'undefined' && typeof video.captureStream === 'function';
    let supportsMp4 = false;
    if (canRecord) {
      const mime = pickClipMime((m) => {
        try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; }
      });
      supportsMp4 = isMp4Mime(mime);
    }
    const msg = mp4SupportMessage(supportsMp4, canRecord);
    formatNote.textContent = msg.text;
    formatNote.className = 'hint format-note ' + (msg.ok ? 'ok' : 'warn');
  }
  updateFormatNote();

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
    sourceAudioWarning.hidden = true;
    sourceHasAudio = null;
    fallbackBox.hidden = true;
    if (!file.type || file.type.indexOf('video/') !== 0) {
      showError(uploadError, 'الملف ده مش فيديو — اختار ملف MP4 أو WebM أو MOV.');
      return;
    }
    stopPackPlayback();
    stopPreview();
    if (videoURL) URL.revokeObjectURL(videoURL);
    videoFile = file;
    videoURL = URL.createObjectURL(file);
    video.src = videoURL;
    video.load();
    videoWrap.hidden = false;
    videoName.textContent = file.name;
    videoSize.textContent = formatBytes(file.size);
    videoDuration.textContent = '…';
    pack.forEach((st) => { if (st.url) URL.revokeObjectURL(st.url); });
    pack = [];
    nextId = 1;
    renderPack();
  }

  /**
   * Collect the audio-track signals from a <video> element into the plain
   * info object that detectAudioTrack() understands.
   */
  function audioInfoFromVideo(v) {
    const info = { audioTracksLength: 0, captureAudioTracks: 0, mozHasAudio: false };
    try {
      if (v.audioTracks && v.audioTracks.length) info.audioTracksLength = v.audioTracks.length;
    } catch (e) { /* ignore */ }
    try {
      if (typeof v.captureStream === 'function') {
        const tracks = v.captureStream().getAudioTracks();
        if (tracks) info.captureAudioTracks = tracks.length;
      }
    } catch (e) { /* ignore */ }
    try { if (v.mozHasAudio) info.mozHasAudio = true; } catch (e) { /* ignore */ }
    return info;
  }

  video.addEventListener('loadedmetadata', () => {
    duration = video.duration || 0;
    videoDuration.textContent = 'المدة: ' + formatTime(duration);
    seek.max = duration;
    trimStart.max = duration;
    trimEnd.max = duration;
    const w = defaultClipWindow(duration);
    setTrim(w.start, w.end);
    previewClipBtn.disabled = false;
    createBtn.disabled = false;
    autoBtn.disabled = false;
    // Source-audio check: warn clearly when the uploaded video has no audio
    // track at all — its sticker will come out silent, and we say so upfront.
    sourceHasAudio = detectAudioTrack(audioInfoFromVideo(video));
    sourceAudioWarning.hidden = sourceHasAudio;
  });

  video.addEventListener('timeupdate', () => {
    if (recording) {
      const p = Math.min(100, ((video.currentTime - recordStart) / Math.max(0.01, recordEnd - recordStart)) * 100);
      recordBar.style.width = p + '%';
      recordStatus.textContent = 'جارٍ تجهيز المقطع… ' + formatTime(video.currentTime - recordStart) + ' / ' + formatTime(recordEnd - recordStart);
      if (video.currentTime >= recordEnd) finishRecordingStop();
    } else if (previewing) {
      if (video.currentTime >= previewEnd) video.currentTime = previewStart; // loop the segment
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
    stopPreview();
    video.currentTime = parseFloat(seek.value) || 0;
  });

  /* ---------- Trim (clip window, hard cap 5s) ---------- */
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
    trimDuration.textContent = 'مدة المقطع: ' + formatTime(t.end - t.start) + ' (بحد أقصى 5 ثواني — واتساب بياخد أول 5 ثواني صوت بس)';
  }
  trimStart.addEventListener('input', () => setTrim(parseFloat(trimStart.value) || 0, parseFloat(trimEnd.value) || 0));
  trimEnd.addEventListener('input', () => setTrim(parseFloat(trimStart.value) || 0, parseFloat(trimEnd.value) || 0));

  function stopPreview() {
    if (!previewing) return;
    previewing = false;
    video.pause();
    previewClipBtn.textContent = '▶ معاينة المقطع (متحرك بصوت)';
  }

  previewClipBtn.addEventListener('click', () => {
    if (!duration) return;
    if (previewing) { stopPreview(); return; }
    const t = clampTrim(parseFloat(trimStart.value) || 0, parseFloat(trimEnd.value) || 0, duration);
    previewStart = t.start;
    previewEnd = t.end;
    previewing = true;
    video.muted = false;
    video.currentTime = t.start;
    video.play().catch(() => { previewing = false; });
    previewClipBtn.textContent = '⏸ إيقاف المعاينة';
  });

  /* ---------- Clip rendering (video + audio via captureStream) ---------- */

  function seekTo(t) {
    return new Promise((resolve) => {
      let done = false;
      const finish = () => { if (!done) { done = true; video.removeEventListener('seeked', finish); resolve(); } };
      video.addEventListener('seeked', finish);
      video.currentTime = t;
      setTimeout(finish, 2500); // safety net if seeked never fires
    });
  }

  /**
   * Render the video segment [start, end] into a clip (video + audio) by
   * playing it and recording the video element's captureStream().
   * MP4 (H.264 + AAC) is probed first — it is the WhatsApp-ready format.
   * Rejects with 'unsupported' when the browser can't do it.
   */
  function renderClip(start, end) {
    return new Promise(async (resolve, reject) => {
      if (typeof MediaRecorder === 'undefined' || typeof video.captureStream !== 'function') {
        reject(new Error('unsupported'));
        return;
      }
      const mime = pickClipMime((m) => {
        try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; }
      });
      recordChunks = [];
      let stream;
      try {
        stream = video.captureStream();
      } catch (e) {
        reject(new Error('unsupported'));
        return;
      }
      try {
        mediaRecorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      } catch (e) {
        reject(new Error('unsupported'));
        return;
      }
      mediaRecorder.ondataavailable = (e) => { if (e.data && e.data.size) recordChunks.push(e.data); };
      mediaRecorder.onstop = () => {
        recording = false;
        recordWrap.hidden = true;
        const usedMime = mime || (recordChunks[0] && recordChunks[0].type) || '';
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
      recordStatus.textContent = 'جارٍ تجهيز المقطع…';
      // Safety net: force-stop a little after the segment should have ended.
      const safetyTimer = setTimeout(() => { if (recording) finishRecordingStop(); }, (end - start + 3) * 1000);
      const clearSafety = () => clearTimeout(safetyTimer);
      const origResolve = recordResolve;
      recordResolve = (v) => { clearSafety(); origResolve(v); };
      const origReject = recordReject;
      recordReject = (e) => { clearSafety(); origReject(e); };
      try {
        stopPreview();
        stopPackPlayback();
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

  /* ---------- Fallback (browser can't record clips) ---------- */

  function showFallback(start, end) {
    fallbackTimes.textContent = 'المقطع اللي اخترته: من ' + formatTime(start) + ' لـ ' + formatTime(end) + ' (' + formatTime(end - start) + ') — واتساب هيقصّ الفيديو بنفسه لما تعمله استيكر.';
    fallbackBox.hidden = false;
  }

  fallbackDownloadBtn.addEventListener('click', () => {
    if (videoFile) downloadBlob(videoFile, videoFile.name);
  });

  /* ---------- Create a voice sticker ---------- */

  function setBusy(busy) {
    createBtn.disabled = busy;
    autoBtn.disabled = busy;
    previewClipBtn.disabled = busy;
  }

  function addClipToPack(rendered, start, end, hasAudio, url) {
    const st = {
      id: nextId++,
      clipBlob: rendered.blob,
      mime: rendered.mime,
      seconds: end - start,
      start: start,
      end: end,
      hasAudio: hasAudio,
      url: url || URL.createObjectURL(rendered.blob)
    };
    pack.push(st);
    return st;
  }

  /**
   * In-app proof that a recorded clip actually contains sound: load the
   * clip into a throwaway video element and check for an audio track
   * (audioTracks, else captureStream tracks, else mozHasAudio).
   * Returns true / false (false also when the check itself can't run).
   * Never claim sound exists when the check says otherwise.
   */
  function checkClipAudio(blob, url) {
    return new Promise((resolve) => {
      const v = document.createElement('video');
      v.muted = true;
      v.preload = 'auto';
      v.src = url;
      let done = false;
      const finish = (val) => {
        if (done) return;
        done = true;
        try { v.removeAttribute('src'); v.load(); } catch (e) { /* ignore */ }
        resolve(val);
      };
      v.addEventListener('loadedmetadata', () => {
        finish(detectAudioTrack(audioInfoFromVideo(v)));
      });
      v.addEventListener('error', () => finish(false));
      setTimeout(() => finish(false), 5000);
    });
  }

  createBtn.addEventListener('click', async () => {
    hideError(makeError);
    fallbackBox.hidden = true;
    makeStatus.hidden = true;
    if (!duration) { showError(makeError, 'ارفع فيديو الأول.'); return; }
    if (pack.length >= MAX_STICKERS) {
      showError(makeError, 'وصلت للحد الأقصى: ' + MAX_STICKERS + ' استيكرات صوتية في الحزمة. امسح واحد عشان تضيف غيره.');
      return;
    }
    const t = clampTrim(parseFloat(trimStart.value) || 0, parseFloat(trimEnd.value) || 0, duration);
    setBusy(true);
    showStatus(makeStatus, '🎬 بجهّز المقطع من ' + formatTime(t.start) + ' لـ ' + formatTime(t.end) + '…');
    try {
      const rendered = await renderClip(t.start, t.end);
      const clipUrl = URL.createObjectURL(rendered.blob);
      const hasAudio = await checkClipAudio(rendered.blob, clipUrl);
      addClipToPack(rendered, t.start, t.end, hasAudio, clipUrl);
      fallbackBox.hidden = true;
      const mp4 = isMp4Mime(rendered.mime);
      const doneMsg = '✅ الاستيكر جاهز! حمّله من الحزمة تحت (هيتحفظ في التنزيلات)، وبعدين اعمله استيكر صوتي من واتساب بالخطوات اللي تحت.';
      if (!mp4) {
        showStatus(makeStatus, '⚠️ المقطع اتعمل بصيغة WebM لأن متصفحك مش بيعمل MP4 — واتساب مش بيقبل WebM كمصدر استيكر. افتح التطبيق من كروم على أندرويد عشان يطلع MP4. ' + (hasAudio ? 'المقطع فيه صوت ✅.' : 'والمقطع ده طالع من غير صوت ⚠️.'));
      } else if (hasAudio) {
        showStatus(makeStatus, doneMsg);
      } else {
        showStatus(makeStatus, '✅ الاستيكر اتعمل MP4، بس المقطع ده طالع من غير صوت — الفيديو الأصلي غالبًا من غير صوت. جرّب فيديو تاني أو اتأكد إن صوت الفيديو الأصلي شغال.');
      }
      renderPack();
    } catch (e) {
      if (e && e.message === 'unsupported') {
        showError(makeError, 'متصفحك مش بيدعم تسجيل مقاطع الفيديو (captureStream) — جرّب كروم على أندرويد، أو حمّل الفيديو الأصلي واعمل الاستيكر من واتساب بالخطوات اللي تحت.');
        showFallback(t.start, t.end);
      } else {
        showError(makeError, 'تعذّر تجهيز المقطع — جرّب تاني.');
      }
    } finally {
      setBusy(false);
    }
  });

  /* ---------- Auto-extract ---------- */

  autoBtn.addEventListener('click', async () => {
    hideError(makeError);
    fallbackBox.hidden = true;
    makeStatus.hidden = true;
    if (!duration) return;
    const interval = parseFloat(intervalSel.value) || 2;
    const clips = autoExtractClips(duration, interval, MAX_STICKERS - pack.length);
    if (!clips.length) {
      showError(makeError, pack.length >= MAX_STICKERS
        ? 'وصلت للحد الأقصى: ' + MAX_STICKERS + ' استيكرات صوتية في الحزمة.'
        : 'الفيديو قصير جدًا للاستخراج التلقائي — قصّ المقطع بنفسك من فوق.');
      return;
    }
    setBusy(true);
    video.pause();
    for (let i = 0; i < clips.length; i++) {
      const seg = clips[i];
      showStatus(makeStatus, 'بعمل الاستيكر ' + (i + 1) + ' من ' + clips.length + '… (مقطع ' + formatTime(seg.end - seg.start) + ')');
      try {
        const rendered = await renderClip(seg.start, seg.end);
        const clipUrl = URL.createObjectURL(rendered.blob);
        const hasAudio = await checkClipAudio(rendered.blob, clipUrl);
        addClipToPack(rendered, seg.start, seg.end, hasAudio, clipUrl);
        fallbackBox.hidden = true;
        renderPack();
      } catch (e) {
        if (e && e.message === 'unsupported') {
          showError(makeError, 'متصفحك مش بيدعم تسجيل مقاطع الفيديو (captureStream) — جرّب كروم على أندرويد، أو حمّل الفيديو الأصلي واعمل الاستيكر من واتساب بالخطوات اللي تحت.');
          showFallback(seg.start, seg.end);
        } else {
          showError(makeError, 'تعذّر تجهيز الاستيكر ' + (i + 1) + ' — كمّلنا باللي اتعمل.');
        }
        break;
      }
    }
    showStatus(makeStatus, 'تم ✅ — ' + pack.length + ' استيكرات صوتية في الحزمة. حمّل أي واحد (هيتحفظ في التنزيلات) واعمله استيكر من واتساب بالخطوات اللي تحت.');
    setBusy(false);
  });

  /* ---------- Pack: tap to play (video + sound, looping) ---------- */

  // Update the playing badges/classes in place WITHOUT rebuilding the grid:
  // rebuilding the grid destroys the <video> element that is currently
  // playing — and with it, the sound. (That was the no-sound bug: tapping a
  // sticker showed "playing" while its video element had just been removed.)
  function updatePlayingUI() {
    const items = packGrid.querySelectorAll('.voice-item');
    items.forEach((item, i) => {
      const st = pack[i];
      if (!st) return;
      const isPlaying = st.id === playingId;
      item.classList.toggle('playing', isPlaying);
      const badge = item.querySelector('.sound-badge');
      if (badge) badge.textContent = isPlaying ? '⏸ مشغّل…' : '🔊 ' + formatTime(st.seconds) + ' ▶';
    });
  }

  function stopPackPlayback() {
    if (playingVideo) {
      try { playingVideo.pause(); } catch (e) { /* ignore */ }
      playingVideo.muted = true;
      playingVideo = null;
    }
    playingId = null;
    updatePlayingUI();
  }

  function togglePlay(id, videoEl) {
    if (playingId === id) {
      stopPackPlayback();
      return;
    }
    stopPackPlayback();
    playingId = id;
    playingVideo = videoEl;
    videoEl.muted = false;
    videoEl.volume = 1;
    videoEl.loop = true;
    videoEl.play().catch(() => { stopPackPlayback(); });
    updatePlayingUI();
  }

  function renderPack() {
    // Revoke URLs of videos that are no longer rendered is handled on delete/load;
    // here we just rebuild the grid (existing object URLs are kept on the sticker).
    packGrid.innerHTML = '';
    packEmpty.hidden = pack.length > 0;
    pack.forEach((st, idx) => {
      const item = document.createElement('div');
      item.className = 'voice-item' + (st.id === playingId ? ' playing' : '');
      const vid = document.createElement('video');
      vid.src = st.url;
      vid.muted = true;
      vid.loop = true;
      vid.playsInline = true;
      vid.preload = 'metadata';
      vid.setAttribute('aria-label', 'استيكر صوتي ' + (idx + 1));
      vid.addEventListener('click', () => togglePlay(st.id, vid));
      const soundBadge = document.createElement('span');
      soundBadge.className = 'sound-badge';
      soundBadge.textContent = st.id === playingId ? '⏸ مشغّل…' : '🔊 ' + formatTime(st.seconds) + ' ▶';
      soundBadge.addEventListener('click', () => togglePlay(st.id, vid));
      const meta = document.createElement('div');
      meta.className = 'voice-meta';
      const audioNote = st.hasAudio === true ? ' · 🔊 فيه صوت ✅' : (st.hasAudio === false ? ' · 🔇 من غير صوت ⚠️' : '');
      meta.textContent = clipMimeLabel(st.mime) + ' · ' + formatBytes(st.clipBlob.size) + audioNote;
      const actions = document.createElement('div');
      actions.className = 'voice-actions';
      const dlClip = document.createElement('button');
      dlClip.className = 'btn btn-teal btn-small';
      dlClip.textContent = '⬇ تحميل المقطع';
      dlClip.addEventListener('click', () => {
        downloadBlob(st.clipBlob, clipFileName(idx, st.mime));
        showStatus(packStatus, '✅ حمّلت المقطع — هتلاقيه في التنزيلات/المعرض. اعمله استيكر من واتساب بالخطوات اللي تحت.');
      });
      const del = document.createElement('button');
      del.className = 'btn btn-danger btn-small';
      del.textContent = '🗑';
      del.setAttribute('aria-label', 'حذف الاستيكر');
      del.addEventListener('click', () => {
        if (playingId === st.id) stopPackPlayback();
        if (st.url) URL.revokeObjectURL(st.url);
        pack = pack.filter((s) => s.id !== st.id);
        renderPack();
      });
      actions.appendChild(dlClip);
      actions.appendChild(del);
      item.appendChild(vid);
      item.appendChild(soundBadge);
      item.appendChild(meta);
      item.appendChild(actions);
      packGrid.appendChild(item);
    });
  }

  /* ---------- Download all (ZIP) ---------- */

  if (typeof JSZip === 'undefined') {
    downloadAllBtn.disabled = true;
    downloadAllBtn.title = 'تحميل مكتبة ZIP فشل — التحميل الفردي شغال عادي';
  }
  if (downloadNote) {
    downloadNote.textContent = 'المقاطع بتتحفظ في التنزيلات/المعرض — وبعدين تعمل الاستيكر النهائي من محرر واتساب نفسه بالخطوات اللي تحت. مفيش مشاركة مباشرة على واتساب من هنا، لأن واتساب بيحوّل الفيديو لستيكر جوه المحرر بس.';
  }

  downloadAllBtn.addEventListener('click', async () => {
    if (typeof JSZip === 'undefined') {
      showStatus(packStatus, 'مكتبة ZIP متحملتش من الإنترنت — التحميل الفردي لكل استيكر شغال عادي.');
      return;
    }
    if (!pack.length) {
      showStatus(packStatus, 'لسه مفيش استيكرات صوتية — اعمل استيكر الأول.');
      return;
    }
    downloadAllBtn.disabled = true;
    downloadAllBtn.textContent = '⏳ بجهّز الملف…';
    try {
      const zip = new JSZip();
      const folder = zip.folder('voice-stickers');
      for (let i = 0; i < pack.length; i++) {
        folder.file(clipFileName(i, pack[i].mime), new File([pack[i].clipBlob], clipFileName(i, pack[i].mime), { type: pack[i].clipBlob.type || 'video/mp4' }));
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(zipBlob, 'amr-voice-stickers.zip');
      showStatus(packStatus, '✅ حمّلت الكل ZIP — فك الضغط وهتلاقي المقاطع في التنزيلات. اعمل الاستيكر من واتساب بالخطوات اللي تحت.');
    } catch (e) {
      showStatus(packStatus, 'تعذّر عمل ملف ZIP — جرّب التحميل الفردي لكل استيكر.');
    } finally {
      downloadAllBtn.disabled = false;
      downloadAllBtn.textContent = '⬇ تحميل الكل (ZIP)';
    }
  });
}
