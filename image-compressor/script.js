// Image Compressor — by Amr Ramadan
// Upload a photo, pick quality / max width / format, preview the compressed
// result with before-and-after sizes, and download it.
// Everything runs in the browser; no uploads, no server.

const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('dropZone');
const preview = document.getElementById('preview');
const emptyState = document.getElementById('emptyState');
const stats = document.getElementById('stats');
const downloadBtn = document.getElementById('downloadBtn');

const state = {
  img: null,          // uploaded Image
  fileName: 'image',  // base name without extension
  origBytes: 0,
  origWidth: 0,
  origHeight: 0,
  quality: 0.8,       // 0.10 .. 0.95
  maxWidth: 1080,     // 0 = keep original size
  format: 'image/jpeg',
  blob: null,         // latest compressed output
  outWidth: 0,
  outHeight: 0,
};

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

function extFor(format) {
  return format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
}

// Re-compress from the original image with the current settings.
function compress() {
  if (!state.img) return;

  let w = state.origWidth, h = state.origHeight;
  if (state.maxWidth > 0 && w > state.maxWidth) {
    h = Math.round(h * state.maxWidth / w);
    w = state.maxWidth;
  }
  state.outWidth = w;
  state.outHeight = h;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // JPEG has no transparency: paint white behind, so transparent PNGs
  // don't come out black.
  if (state.format === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(state.img, 0, 0, w, h);

  const quality = state.format === 'image/png' ? undefined : state.quality;
  canvas.toBlob((blob) => {
    if (!blob) return;
    state.blob = blob;
    preview.src = URL.createObjectURL(blob);
    preview.hidden = false;
    emptyState.hidden = true;

    document.getElementById('origSize').textContent = formatBytes(state.origBytes);
    document.getElementById('origDims').textContent =
      state.origWidth + ' × ' + state.origHeight + ' px';
    document.getElementById('newSize').textContent = formatBytes(blob.size);
    document.getElementById('newDims').textContent = w + ' × ' + h + ' px';

    const saved = state.origBytes - blob.size;
    const pct = state.origBytes > 0 ? Math.round(saved / state.origBytes * 100) : 0;
    document.getElementById('savedPct').textContent =
      (pct >= 0 ? '−' + pct + '%' : '+' + Math.abs(pct) + '%');
    document.getElementById('savedBytes').textContent =
      (saved >= 0 ? 'وفّرت ' : 'زادت ') + formatBytes(Math.abs(saved));
    stats.hidden = false;
    downloadBtn.disabled = false;
  }, state.format, quality);
}

function loadFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  state.fileName = file.name.replace(/\.[^.]+$/, '') || 'image';
  state.origBytes = file.size;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      state.img = img;
      state.origWidth = img.naturalWidth;
      state.origHeight = img.naturalHeight;
      compress();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

// ---- Upload: picker, drag & drop, click on the drop zone ----
fileInput.addEventListener('change', (e) => loadFile(e.target.files[0]));
dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
});
['dragenter', 'dragover'].forEach((ev) => dropZone.addEventListener(ev, (e) => {
  e.preventDefault();
  dropZone.classList.add('dragging');
}));
['dragleave', 'drop'].forEach((ev) => dropZone.addEventListener(ev, (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragging');
}));
dropZone.addEventListener('drop', (e) => loadFile(e.dataTransfer.files[0]));

// ---- Controls ----
document.getElementById('quality').addEventListener('input', (e) => {
  state.quality = e.target.value / 100;
  document.getElementById('qualityVal').textContent = e.target.value + '%';
  compress();
});
document.getElementById('maxWidth').addEventListener('change', (e) => {
  state.maxWidth = +e.target.value;
  compress();
});
document.querySelectorAll('.format-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.format-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.format = btn.dataset.format;
    document.getElementById('formatNote').textContent =
      state.format === 'image/png'
        ? 'PNG بيحافظ على الشفافية، بس حجمه أكبر من JPG وWebP.'
        : state.format === 'image/webp'
          ? 'WebP أصغر حجم في الغالب، وبيشتغل على أغلب الموبايلات الحديثة.'
          : 'JPG أصغر حجم للصور العادية. WebP أصغر كمان، وPNG بيحافظ على الشفافية.';
    compress();
  });
});

// ---- Download & reset ----
downloadBtn.addEventListener('click', () => {
  if (!state.blob) return;
  const a = document.createElement('a');
  a.download = state.fileName + '-compressed.' + extFor(state.format);
  a.href = URL.createObjectURL(state.blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
document.getElementById('resetBtn').addEventListener('click', () => {
  Object.assign(state, {
    img: null, fileName: 'image', origBytes: 0, origWidth: 0, origHeight: 0,
    blob: null, outWidth: 0, outHeight: 0,
  });
  fileInput.value = '';
  preview.hidden = true;
  preview.removeAttribute('src');
  emptyState.hidden = false;
  stats.hidden = true;
  downloadBtn.disabled = true;
});

document.getElementById('year').textContent = new Date().getFullYear();
