// Sticker Maker — by Amr Ramadan
// Upload a photo, frame it on a 512x512 canvas, add text, download a PNG sticker.
// Everything runs in the browser; no uploads, no server.

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const SIZE = 512;

const state = {
  img: null,          // uploaded Image or null
  zoom: 1,            // 0.5 .. 3
  offsetX: 0,         // pan in px
  offsetY: 0,
  bg: '#25D366',      // background color, or null for transparent
  topText: '',
  bottomText: '',
  textSize: 48,
};

function draw() {
  ctx.clearRect(0, 0, SIZE, SIZE);

  // Background (skip when transparent -> checkerboard CSS shows through)
  if (state.bg) {
    ctx.fillStyle = state.bg;
    ctx.fillRect(0, 0, SIZE, SIZE);
  }

  // Photo: cover-fit, centered, with zoom + pan
  if (state.img) {
    const iw = state.img.width, ih = state.img.height;
    const base = Math.max(SIZE / iw, SIZE / ih); // cover
    const scale = base * state.zoom;
    const w = iw * scale, h = ih * scale;
    const x = (SIZE - w) / 2 + state.offsetX;
    const y = (SIZE - h) / 2 + state.offsetY;
    ctx.drawImage(state.img, x, y, w, h);
  } else {
    // Empty-state message
    ctx.fillStyle = 'rgba(230,237,243,0.75)';
    ctx.font = '600 26px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('📁 Upload a photo to start', SIZE / 2, SIZE / 2 - 10);
    ctx.font = '400 18px Inter, sans-serif';
    ctx.fillStyle = 'rgba(139,148,158,0.9)';
    ctx.fillText('Your sticker will appear here', SIZE / 2, SIZE / 2 + 26);
  }

  // Text overlays with outline so they read on any photo
  drawText(state.topText, SIZE / 2, 70);
  drawText(state.bottomText, SIZE / 2, SIZE - 36);
}

function drawText(text, x, y) {
  if (!text) return;
  ctx.font = `800 ${state.textSize}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(4, state.textSize / 8);
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, x, y);
}

// ---- Upload ----
document.getElementById('fileInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      state.img = img;
      state.zoom = 1;
      state.offsetX = 0;
      state.offsetY = 0;
      document.getElementById('zoom').value = 100;
      document.getElementById('zoomVal').textContent = '100%';
      draw();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

// ---- Drag to pan ----
let dragging = false, lastX = 0, lastY = 0;
canvas.addEventListener('pointerdown', (e) => {
  dragging = true; lastX = e.clientX; lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging || !state.img) return;
  const rect = canvas.getBoundingClientRect();
  const k = SIZE / rect.width; // scale screen px -> canvas px
  state.offsetX += (e.clientX - lastX) * k;
  state.offsetY += (e.clientY - lastY) * k;
  lastX = e.clientX; lastY = e.clientY;
  draw();
});
canvas.addEventListener('pointerup', () => { dragging = false; });

// ---- Controls ----
document.getElementById('zoom').addEventListener('input', (e) => {
  state.zoom = e.target.value / 100;
  document.getElementById('zoomVal').textContent = e.target.value + '%';
  draw();
});
document.getElementById('bgColor').addEventListener('input', (e) => {
  state.bg = e.target.value;
  draw();
});
document.getElementById('transparentBtn').addEventListener('click', () => {
  state.bg = null;
  draw();
});
document.getElementById('topText').addEventListener('input', (e) => {
  state.topText = e.target.value;
  draw();
});
document.getElementById('bottomText').addEventListener('input', (e) => {
  state.bottomText = e.target.value;
  draw();
});
document.getElementById('textSize').addEventListener('input', (e) => {
  state.textSize = +e.target.value;
  document.getElementById('textSizeVal').textContent = e.target.value + 'px';
  draw();
});

// ---- Download & reset ----
document.getElementById('downloadBtn').addEventListener('click', () => {
  const a = document.createElement('a');
  a.download = 'sticker-amr.png';
  a.href = canvas.toDataURL('image/png');
  a.click();
});
document.getElementById('resetBtn').addEventListener('click', () => {
  Object.assign(state, {
    img: null, zoom: 1, offsetX: 0, offsetY: 0,
    bg: '#25D366', topText: '', bottomText: '', textSize: 48,
  });
  document.getElementById('fileInput').value = '';
  document.getElementById('zoom').value = 100;
  document.getElementById('zoomVal').textContent = '100%';
  document.getElementById('bgColor').value = '#25D366';
  document.getElementById('topText').value = '';
  document.getElementById('bottomText').value = '';
  document.getElementById('textSize').value = 48;
  document.getElementById('textSizeVal').textContent = '48px';
  draw();
});

document.getElementById('year').textContent = new Date().getFullYear();
draw();
