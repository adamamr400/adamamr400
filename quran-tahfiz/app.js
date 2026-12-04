/* ===== تحفيظ القرآن الكريم — app.js ===== */
'use strict';

/* ---------- أدوات ---------- */
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const stripBOM = t => (t || '').replace(/^\uFEFF/, '');
const pad3 = n => String(n).padStart(3, '0');
const sssaaa = (s, a) => pad3(s) + pad3(a);
const arDigits = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const fmtTime = sec => {
  if (!isFinite(sec) || sec == null) return '0:00';
  sec = Math.max(0, Math.floor(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
};
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
let toastTimer = null;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3500);
}

/* ---------- القرّاء (روابط موثّقة فقط) ---------- */
const RECITERS = [
  { id: 'husary', name: 'محمود خليل الحصري', short: 'الحصري', type: 'ayah',
    primary: g => `https://cdn.islamic.network/quran/audio/128/ar.husary/${g}.mp3`,
    backup: (s, a) => `https://everyayah.com/data/Husary_128kbps/${sssaaa(s, a)}.mp3` },
  { id: 'abdulbasit', name: 'عبد الباسط عبد الصمد', short: 'عبد الباسط', type: 'ayah',
    primary: g => `https://cdn.islamic.network/quran/audio/64/ar.abdulbasitmurattal/${g}.mp3`,
    backup: (s, a) => `https://everyayah.com/data/Abdul_Basit_Murattal_192kbps/${sssaaa(s, a)}.mp3` },
  { id: 'alafasy', name: 'مشاري راشد العفاسي', short: 'العفاسي', type: 'ayah',
    primary: g => `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${g}.mp3`,
    backup: (s, a) => `https://everyayah.com/data/Alafasy_128kbps/${sssaaa(s, a)}.mp3` },
  { id: 'sobhi', name: 'إسلام صبحي', short: 'إسلام صبحي', type: 'surah',
    missing: [37, 39, 40, 45, 65],
    primary: (s) => `https://cdn.mp3quran.net/audio/islam-sobhi/r1/${pad3(s)}.mp3` },
  { id: 'masad', name: 'عبد الرحمن مسعد', short: 'مسعد', type: 'surah',
    only: [10, 19, 23, 29, 32, 49, 73, 78, 87, 88, 100, 107],
    primary: (s) => `https://archive.org/download/010_20221110/${pad3(s)}.mp3` },
];
const ADHAN_PRIMARY = 'https://archive.org/download/Abdul-Rahman-Al-Sudais-and-Saud-Ash-Shuraim/128KBPS/Athan.mp3';
const ADHAN_FALLBACK = 'https://www.islamcan.com/audio/adhan/azan1.mp3';
const ADHKAR_AUDIO = {
  morning: 'https://archive.org/download/all_dou3a/Adhkar_sabe7_Afessi.mp3',
  evening: 'https://archive.org/download/all_dou3a/Adhkar_Massa_Afessi.mp3',
};
const KHATM_AUDIO = 'https://archive.org/download/Do3a-Khatm-quran_mp3/03-duaKhatmulQuran2012BySheikhSudais1433.mp3';
const SALAWAT_AUDIO = 'https://quran.elbatal-eg.com/salawat/1125.MP3'; // الصلاة على النبي مكررة (تسجيل طويل 3.5 ساعات) — مصدر خارجي
const SURAH_ONLY_NOTE = 'هذا الشيخ متاح تشغيل السورة كاملة فقط — تكرار الآية غير متاح';

/* ---------- الحالة ---------- */
const state = {
  quran: null, surahs: [], adhkar: null, duas: [],
  stories: [], salawat: [], audioDuas: [],
  currentStory: null,
  radios: [],
  manifest: null, tajweed: null, tajweedLoaded: false,
  reciter: store.get('qta_reciter', 'husary'),
  currentSurah: 1, currentAyah: 1,
  readerSurah: 1, // السورة المعروضة فعليًا في القارئ (قد تختلف عن سورة التشغيل أثناء الانتقال التلقائي)
  testMode: false,
  fontSize: store.get('qta_fontSize', 30),
  night: store.get('qta_night', false),
  player: {
    playing: false, repeatMode: 'off', repeatCount: store.get('qta_repeatCount', 3),
    repeatLeft: 0, speed: 1, sleepMins: 0, sleepTimer: null,
    triedBackup: false, mode: 'ayah', surahAvailable: true,
  },
  adhkarTab: 'morning',
  tafsirEdition: 'ar.muyassar',
  tafsirCache: store.get('qta_tafsir_cache', {}),
  actionCtx: null, // {surah, ayah}
};
const audio = $('#audio');
const extraAudio = $('#extraAudio');

/* ---------- تحميل البيانات ---------- */
async function loadJSON(path, tries = 3) {
  let lastErr = null;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(path);
      if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + path);
      return await r.json();
    } catch (e) {
      lastErr = e;
      if (i < tries - 1) await new Promise(res => setTimeout(res, 800));
    }
  }
  throw lastErr;
}
async function loadAll() {
  try {
    const [q, s, ad, du] = await Promise.all([
      loadJSON('data/quran.json'), loadJSON('data/surahs.json'),
      loadJSON('data/adhkar.json'), loadJSON('data/duas.json'),
    ]);
    state.quran = q.data; state.surahs = s; state.adhkar = ad; state.duas = du;
  } catch (e) {
    document.body.innerHTML = '<div style="max-width:480px;margin:40px auto;padding:24px;text-align:center;font-family:serif">' +
      '<h2 style="color:#0f2040">تعذّر تحميل بيانات التطبيق</h2>' +
      '<p>تحقّق من الإنترنت أو من وجود ملفات البيانات، ثم أعد تحميل الصفحة.</p>' +
      '<button onclick="location.reload()" style="background:#c9a227;border:none;padding:12px 24px;border-radius:999px;font-weight:bold;font-size:16px">إعادة المحاولة</button></div>';
    throw e;
  }
  // الأقسام الجديدة (اختيارية — فشلُها لا يوقف التطبيق)
  for (const [key, path] of [['stories', 'data/stories.json'], ['salawat', 'data/salawat.json'], ['audioDuas', 'data/audio-duas.json'], ['radios', 'data/radios.json']]) {
    try { state[key] = await loadJSON(path); } catch (e) { state[key] = []; }
  }
  // manifest (اختياري — فشلُه لا يوقف التطبيق)
  try { state.manifest = await loadJSON('images/manifest.json'); } catch (e) { state.manifest = null; }
  // بيانات التجويد (اختياري — تُضاف لاحقًا من الباحث)
  try {
    const t = await loadJSON('data/tajweed.json');
    state.tajweed = t; state.tajweedLoaded = true;
    // عدّ المقاطع لكل قاعدة (لإخفاء القواعد ذات العدد صفر من المفتاح)
    state.tajweedCounts = {};
    if (t.ayahs && Array.isArray(t.rules)) {
      for (const spans of Object.values(t.ayahs)) for (const sp of spans) {
        const r = t.rules[sp[2]];
        if (r) state.tajweedCounts[r.id] = (state.tajweedCounts[r.id] || 0) + 1;
      }
    }
  } catch (e) { state.tajweed = null; state.tajweedLoaded = false; }
}
const surahMeta = n => state.surahs.find(s => s.number === n);
const surahAyahs = n => state.quran.surahs[n - 1].ayahs;
const ayahObj = (s, a) => surahAyahs(s)[a - 1];
const ayahText = (s, a) => stripBOM(ayahObj(s, a).text);
const globalAyah = (s, a) => ayahObj(s, a).number;
function imgUrl(name){ return (window.IMAGES && window.IMAGES[name]) || ('images/' + name); }
function surahImg(n) {
  if (!state.manifest || !state.manifest.surahs || !state.manifest.surahs.length) return null;
  return imgUrl(state.manifest.surahs[(n - 1) % state.manifest.surahs.length]);
}
function reciterImg(id) {
  if (state.manifest && state.manifest.reciters && state.manifest.reciters[id]) return imgUrl(state.manifest.reciters[id]);
  return null;
}
function bgUrl(name) { return imgUrl(name); }
/* خلفية الصورة لكل قسم — صورة حقيقية من المكتبة، لا لون سادة */
function applySectionBackground(name) {
  const el = $('#viewBgInner');
  if (!el) return;
  const m = state.manifest;
  const file = (m && m.backgrounds && m.backgrounds[name]) || (m && m.hero);
  el.style.backgroundImage = file ? `url(${bgUrl(file)})` : '';
}
function playerImg() { return reciterImg(state.reciter) || surahImg(state.currentSurah); }
function applyManifestImages() {
  const m = state.manifest;
  if (m) {
    if (m.hero) { $('#heroBox').style.backgroundImage = `url(${imgUrl(m.hero)})`; $('#splashBg').style.backgroundImage = `url(${imgUrl(m.hero)})`; }
    if (m.adhan) $('#adhanHead').style.backgroundImage = `url(${imgUrl(m.adhan)})`;
    if (m.adhkar) {
      $('#adhkarHead').style.backgroundImage = `url(${imgUrl(m.adhkar.morning)})`;
      $('#tahfizHead').style.backgroundImage = `url(${imgUrl(m.hero)})`;
      $('#duasHead').style.backgroundImage = `url(${imgUrl((m.duas && m.duas[0]) || m.hero)})`;
    }
    if (m.heads) {
      if (m.heads.stories) $('#storiesHead').style.backgroundImage = `url(${bgUrl(m.heads.stories)})`;
      if (m.heads.salawat) $('#salawatHead').style.backgroundImage = `url(${bgUrl(m.heads.salawat)})`;
      if (m.heads.audioDuas) $('#audioDuasHead').style.backgroundImage = `url(${bgUrl(m.heads.audioDuas)})`;
      if (m.heads.radio) $('#radioHead').style.backgroundImage = `url(${bgUrl(m.heads.radio)})`;
    }
  } else {
    $('#splashBg').style.background = 'linear-gradient(160deg,#0f2040,#1d3f73)';
  }
}

/* ---------- شاشة البداية ---------- */
function hideSplash() {
  const sp = $('#splash');
  if (!sp || sp.classList.contains('hide')) return;
  sp.classList.add('hide');
  $('#app').hidden = false;
  setTimeout(() => sp.remove(), 800);
}
function initSplash() {
  setTimeout(hideSplash, 2400);
  $('#splash').addEventListener('click', hideSplash);
}

/* ---------- التنقل ---------- */
const VIEW_TITLES = { home: 'رحلتك مع كتاب الله', tahfiz: 'سور القرآن الكريم', adhan: 'مواقيت الصلاة', adhkar: 'الأذكار', duas: 'الأدعية', stories: 'قصص الأنبياء', salawat: 'الصلاة على النبي ﷺ', audioDuas: 'أدعية صوتية', radio: 'إذاعات القرآن الكريم' };
function showView(name) {
  if (name !== 'stories') stopStoryVideo();
  $$('.view').forEach(v => v.classList.remove('active'));
  const el = $('#view-' + name);
  if (el) {
    el.classList.add('active');
    el.classList.add('animate-in');
    setTimeout(() => el.classList.remove('animate-in'), 700);
  }
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.nav === name));
  $('#topbarSub').textContent = VIEW_TITLES[name] || '';
  window.scrollTo({ top: 0 });
  applySectionBackground(name);
  if (name === 'adhan') renderPrayerView();
  if (name === 'adhkar') renderAdhkar();
  if (name === 'duas') renderDuas();
  if (name === 'home') renderHome();
  if (name === 'stories') renderStories();
  if (name === 'salawat') renderSalawat();
  if (name === 'audioDuas') renderAudioDuas();
  if (name === 'radio') renderRadios();
}
function initNav() {
  $$('.nav-btn').forEach(b => b.addEventListener('click', () => showView(b.dataset.nav)));
  $$('[data-goto]').forEach(b => b.addEventListener('click', () => showView(b.dataset.goto)));
}

/* ---------- الرئيسية ---------- */
function getProgress() { return store.get('qta_progress', {}); }
function getLast() { return store.get('qta_last', null); }
function renderHome() {
  const last = getLast();
  const prog = getProgress();
  if (last && surahMeta(last.surah)) {
    const meta = surahMeta(last.surah);
    const pct = prog[last.surah] ? prog[last.surah].pct : Math.round((last.ayah / meta.numberOfAyahs) * 100);
    $('#continueText').textContent = `سورة ${meta.name.replace('سُورَةُ ', '')} — الآية ${arDigits(last.ayah)} من ${arDigits(meta.numberOfAyahs)}`;
    $('#continueBar').style.width = pct + '%';
    $('#continueBtn').onclick = () => openReader(last.surah, last.ayah);
  } else {
    $('#continueText').textContent = 'ابدأ رحلتك مع سورة الفاتحة';
    $('#continueBar').style.width = '0%';
    $('#continueBtn').onclick = () => openReader(1, 1);
  }
  // بطاقات القرّاء
  $('#recitersHome').innerHTML = RECITERS.map(r => {
    const img = reciterImg(r.id);
    const media = img ? `<img src="${img}" alt="${r.name}" loading="lazy">` : `<span class="rh-ico">🎙</span>`;
    const tag = r.type === 'ayah'
      ? '<span class="rh-tag">تلاوة آية آية</span>'
      : '<span class="rh-tag surah-only">السورة كاملة</span>';
    return `<button class="reciter-home-card" data-reciter="${r.id}">${media}<span><b>${r.name}</b><small>${r.type === 'ayah' ? 'تكرار الآية متاح للحفظ' : 'تشغيل السورة كاملة فقط'}</small></span>${tag}</button>`;
  }).join('');
  $$('#recitersHome .reciter-home-card').forEach(b => b.addEventListener('click', () => {
    setReciter(b.dataset.reciter);
    showView('tahfiz');
    toast('تم اختيار القارئ: ' + RECITERS.find(r => r.id === b.dataset.reciter).name);
  }));
  renderPrayerMini();
}

/* ---------- مواقيت الصلاة ---------- */
const PRAYER_DEFS = [
  { key: 'Fajr', name: 'الفجر', ico: '🌅' },
  { key: 'Sunrise', name: 'الشروق', ico: '☀️' },
  { key: 'Dhuhr', name: 'الظهر', ico: '🌤️' },
  { key: 'Asr', name: 'العصر', ico: '⛅' },
  { key: 'Maghrib', name: 'المغرب', ico: '🌇' },
  { key: 'Isha', name: 'العشاء', ico: '🌙' },
];
let prayerData = null; // {timings, date, hijri}
let adhanPlayedFor = '';
function todayKey() { return new Date().toISOString().slice(0, 10); }
async function fetchPrayers(force) {
  const cached = store.get('qta_prayer_cache', null);
  if (!force && cached && cached.date === todayKey() && cached.timings) {
    prayerData = cached; return true;
  }
  // مهلة 8 ثوانٍ لكل محاولة — بعض الشبكات تعلّق الطلب بلا رد (Aladhan يعلّق من شبكات معينة)
  const withTimeout = (url, ms) => {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), ms);
    return fetch(url, { signal: c.signal }).finally(() => clearTimeout(t));
  };
  try {
    const r = await withTimeout('https://api.aladhan.org/v1/timingsByCity?city=Alexandria&country=Egypt&method=5', 8000);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    prayerData = {
      date: todayKey(),
      timings: j.data.timings,
      hijri: j.data.date.hijri.day + ' ' + j.data.date.hijri.month.ar + ' ' + j.data.date.hijri.year + 'هـ',
      greg: j.data.date.readable,
    };
    store.set('qta_prayer_cache', prayerData);
    return true;
  } catch (e) { /* جرّب المصدر البديل */ }
  try {
    const r2 = await withTimeout('https://qurangallery.com/prayer/api/times?lat=31.2001&lng=29.9187', 8000);
    if (!r2.ok) throw new Error('HTTP ' + r2.status);
    const j2 = await r2.json();
    const toLocal = iso => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false });
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    const t = {};
    (j2.times || []).forEach(x => { t[cap(x.name)] = toLocal(x.time); });
    if (!t.Fajr || !t.Maghrib) throw new Error('incomplete times');
    let hijri = '';
    try { hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()); } catch (e3) { hijri = ''; }
    prayerData = {
      date: todayKey(),
      timings: t,
      hijri,
      greg: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    };
    store.set('qta_prayer_cache', prayerData);
    return true;
  } catch (e2) {
    if (cached && cached.timings) { prayerData = cached; return true; }
    prayerData = null; return false;
  }
}
function toMinutes(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
function nextPrayer() {
  if (!prayerData) return null;
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const order = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  for (const k of order) {
    const t = prayerData.timings[k];
    if (t && toMinutes(t) > nowMin) return { key: k, time: t };
  }
  return { key: 'Fajr', time: prayerData.timings.Fajr, tomorrow: true };
}
function renderPrayerMini() {
  const el = $('#prayerMiniNext'), box = $('#prayerMiniTimes');
  if (!prayerData) { el.textContent = 'تعذّر تحميل المواقيت — تحقّق من الإنترنت'; box.innerHTML = ''; return; }
  const nx = nextPrayer();
  const def = PRAYER_DEFS.find(p => p.key === nx.key);
  el.innerHTML = `الصلاة القادمة: <b>${def.name}</b> — ${nx.time}${nx.tomorrow ? ' (غدًا)' : ''}`;
  box.innerHTML = PRAYER_DEFS.filter(p => p.key !== 'Sunrise').map(p =>
    `<span>${p.name} <b>${prayerData.timings[p.key] || '—'}</b></span>`).join('');
}
function renderPrayerView() {
  const err = $('#prayerError');
  if (!prayerData) { err.hidden = false; $('#nextPrayerName').textContent = '—'; $('#countdown').textContent = '--:--:--'; $('#prayerList').innerHTML = ''; return; }
  err.hidden = true;
  const nx = nextPrayer();
  const def = PRAYER_DEFS.find(p => p.key === nx.key);
  $('#nextPrayerName').textContent = def.name + (nx.tomorrow ? ' (غدًا)' : '');
  $('#hijriDate').textContent = (prayerData.hijri || '') + (prayerData.greg ? ' — ' + prayerData.greg : '');
  $('#prayerList').innerHTML = PRAYER_DEFS.map(p => {
    const isNext = p.key === nx.key;
    return `<div class="prayer-row${isNext ? ' next' : ''}"><span class="p-ico">${p.ico}</span><b>${p.name}</b>${isNext ? '<span class="p-next-tag">القادمة</span>' : ''}<span class="p-time">${prayerData.timings[p.key] || '—'}</span></div>`;
  }).join('');
  updateCountdown();
}
function updateCountdown() {
  if (!prayerData) return;
  const nx = nextPrayer();
  const now = new Date();
  const [h, m] = nx.time.split(':').map(Number);
  const target = new Date(now); target.setHours(h, m, 0, 0);
  if (nx.tomorrow) target.setDate(target.getDate() + 1);
  let diff = Math.max(0, Math.floor((target - now) / 1000));
  const hh = String(Math.floor(diff / 3600)).padStart(2, '0');
  const mm = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
  const ss = String(diff % 60).padStart(2, '0');
  $('#countdown').textContent = `${hh}:${mm}:${ss}`;
  renderPrayerMini();
}
function checkAutoAdhan() {
  if (!prayerData) return;
  const auto = store.get('qta_autoAdhan', false);
  if (!auto) return;
  const now = new Date();
  const hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  const key = todayKey() + ' ' + hm;
  if (adhanPlayedFor === key) return;
  const hit = PRAYER_DEFS.filter(p => p.key !== 'Sunrise').some(p => (prayerData.timings[p.key] || '').slice(0, 5) === hm);
  if (hit) {
    adhanPlayedFor = key;
    playAdhan(true).catch(() => toast('حان وقت الصلاة — اضغط «استمع للأذان» للتشغيل (المتصفح منع التشغيل التلقائي)'));
  }
}
let adhanFallbackTried = false;
let adhanPromise = null;
extraAudio.addEventListener('error', () => {
  if (extraAudio.dataset.kind !== 'adhan') return;
  if (!adhanFallbackTried) {
    adhanFallbackTried = true;
    extraAudio.src = ADHAN_FALLBACK;
    extraAudio.play().then(() => { if (adhanPromise) adhanPromise.resolve(); }).catch(() => { if (adhanPromise) adhanPromise.reject(new Error('adhan failed')); });
  } else if (adhanPromise) adhanPromise.reject(new Error('adhan failed'));
});
function playAdhan(auto) {
  return new Promise((resolve, reject) => {
    adhanPromise = { resolve, reject };
    adhanFallbackTried = false;
    extraAudio.pause();
    extraAudio.dataset.kind = 'adhan';
    extraAudio.src = ADHAN_PRIMARY;
    const p = extraAudio.play();
    if (p) p.then(() => { toast(auto ? 'حان وقت الصلاة — يُرفع الأذان الآن' : 'يُرفع الأذان الآن'); resolve(); }).catch(reject);
    else resolve();
  });
}

/* ---------- قائمة السور + اختيار القارئ ---------- */
function reciter() { return RECITERS.find(r => r.id === state.reciter) || RECITERS[0]; }
function setReciter(id) {
  state.reciter = id;
  store.set('qta_reciter', id);
  renderReciterRow();
  renderSurahList($('#surahSearch').value || '');
  if (state.player.playing) { audio.pause(); state.player.playing = false; updatePlayUI(); }
}
function renderReciterRow() {
  const row = $('#reciterRow');
  row.innerHTML = RECITERS.map(r =>
    `<button class="reciter-chip${r.id === state.reciter ? ' active' : ''}" data-reciter="${r.id}">${r.name}</button>`).join('');
  row.querySelectorAll('.reciter-chip').forEach(b => b.addEventListener('click', () => setReciter(b.dataset.reciter)));
  const r = reciter();
  $('#reciterNote').textContent = r.type === 'surah' ? ('⚠ ' + SURAH_ONLY_NOTE + ' — ' + r.name + '.') : '';
  const fp = $('#fpReciters');
  fp.innerHTML = RECITERS.map(x =>
    `<button class="reciter-chip${x.id === state.reciter ? ' active' : ''}" data-reciter="${x.id}">${x.short}</button>`).join('');
  fp.querySelectorAll('.reciter-chip').forEach(b => b.addEventListener('click', () => {
    setReciter(b.dataset.reciter);
    if (state.currentSurah) loadCurrentAyah(true);
  }));
}
function renderSurahList(filter) {
  const prog = getProgress();
  const q = (filter || '').trim();
  const list = state.surahs.filter(s =>
    !q || s.name.includes(q) || s.englishName.toLowerCase().includes(q.toLowerCase()) ||
    s.englishNameTranslation.toLowerCase().includes(q.toLowerCase()) || String(s.number) === q);
  $('#surahEmpty').hidden = list.length > 0;
  $('#surahList').innerHTML = list.map(s => {
    const img = surahImg(s.number);
    const p = prog[s.number] ? prog[s.number].pct : 0;
    const badge = s.revelationType === 'Meccan'
      ? '<span class="surah-badge meccan">مكية</span>' : '<span class="surah-badge medinan">مدنية</span>';
    return `<button class="surah-card${img ? '' : ' no-img'}" data-surah="${s.number}"${img ? ` style="background-image:url(${img})"` : ''}>
      <span class="surah-medal">${arDigits(s.number)}</span>
      <span class="surah-info">
        <span class="surah-name">${s.name}</span>
        <span class="surah-meta">${s.englishName} — ${s.englishNameTranslation}${badge}</span>
        <span class="surah-meta">${arDigits(s.numberOfAyahs)} آية</span>
        <span class="surah-progress"><span style="width:${p}%"></span></span>
      </span>
      <span class="surah-pct">${p > 0 ? arDigits(p) + '٪' : ''}</span>
    </button>`;
  }).join('');
  $$('#surahList .surah-card').forEach(b => b.addEventListener('click', () => openReader(+b.dataset.surah, 1)));
}

/* ---------- القارئ (المصحف) ---------- */
/* دعم التجويد: إن وُجد ملف data/tajweed.json يُعرض نص الآية كمقاطع ملوّنة.
   الصيغ المدعومة: {"2:255":[{text,rule|class}]} أو {surah:{ayah:[segments]}}.
   إن لم توجد بيانات: عرض عادي بدون أي تلوين مفتعل. */
/* قواعد التجويد: الأسماء العربية لكل معرّف قاعدة (الـ 17 من بيانات التجويد،
   + 7 أسماء قديمة للتوافق مع أي ملف بصيغة قديمة). */
const TAJWEED_RULES = {
  ghunnah: 'الغُنّة', ikhfa: 'الإخفاء', idgham: 'الإدغام', iqlab: 'الإقلاب',
  madd: 'المدّ', qalqalah: 'القلقلة', lam: 'اللام الشمسية',
  lamShamsiyah: 'اللام الشمسية', droppedLetter: 'حرف غير منطوق', hamzatWaslSilent: 'همزة الوصل',
  idghamBilaGhunnah: 'إدغام بلا غنّة', generalGhunnah: 'الغنّة', idghamGhunnah: 'إدغام بغنّة',
  ikhfaaLight: 'إخفاء مرقّق', ikhfaaHeavy: 'إخفاء مفخّم', iqlaab: 'إقلاب',
  tafkhim: 'تفخيم', maddNatural: 'مدّ طبيعي', maddNaturalMiniature: 'مدّ طبيعي صغير',
  maddSukoon: 'مدّ الوقف', maddNecessary: 'مدّ لازم', maddSeparated: 'مدّ منفصل', maddConnected: 'مدّ متّصل',
};
function tajweedSegments(s, a) {
  if (!state.tajweedLoaded || !state.tajweed) return null;
  const t = state.tajweed;
  // الصيغة القديمة: {"S:A": [{text, rule}]} أو متداخلة {surah:{ayah:[segments]}}
  const key = s + ':' + a;
  if (Array.isArray(t[key])) return t[key];
  if (t[String(s)] && Array.isArray(t[String(s)][String(a)])) return t[String(s)][String(a)];
  if (t.surahs && t.surahs[String(s)] && Array.isArray(t.surahs[String(s)][String(a)])) return t.surahs[String(s)][String(a)];
  // الصيغة الحالية (data/tajweed.json): {rules:[{id,color,ar...}], ayahs:{"<global>": [[start,end,ruleIndex],...]}}
  // المقاطع إزاحات UTF-16 في نص الآية (بدون BOM)؛ الفجوات بينها نص عادي غير ملوّن.
  if (t.ayahs && Array.isArray(t.rules)) {
    const spans = t.ayahs[String(globalAyah(s, a))];
    if (!Array.isArray(spans)) return null;
    const txt = ayahText(s, a);
    const segs = [];
    let pos = 0;
    for (const sp of spans) {
      const st = sp[0], en = sp[1], ri = sp[2];
      if (st > pos) segs.push({ text: txt.slice(pos, st), rule: 'default' });
      const rule = t.rules[ri];
      segs.push({ text: txt.slice(st, en), rule: rule ? rule.id : 'default' });
      pos = en;
    }
    if (pos < txt.length) segs.push({ text: txt.slice(pos), rule: 'default' });
    return segs;
  }
  return null;
}
function renderAyahInner(s, a) {
  const segs = tajweedSegments(s, a);
  if (!segs) return `<span class="ayah-text">${ayahText(s, a)}</span>`;
  return '<span class="ayah-text">' + segs.map(seg => {
    const rule = seg.rule || seg.class || seg.type || 'default';
    const cls = TAJWEED_RULES[rule] ? 'tj-' + rule : 'tj-default';
    const txt = (seg.text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return `<span class="${cls}">${txt}</span>`;
  }).join('') + '</span>';
}
function openReader(surah, ayah) {
  state.currentSurah = surah;
  state.readerSurah = surah;
  state.currentAyah = ayah || 1;
  const meta = surahMeta(surah);
  const ayahs = surahAyahs(surah);
  $('#readerSurahHead').innerHTML = `<div class="rs-frame">
    <h2>${meta.name}</h2>
    <div class="rs-meta">${meta.englishName} • ${meta.englishNameTranslation} • ${arDigits(meta.numberOfAyahs)} آية • ${meta.revelationType === 'Meccan' ? 'مكية' : 'مدنية'}</div>
    ${surah !== 1 && surah !== 9 ? '<div class="rs-basmala">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>' : ''}
  </div>`;
  const mushaf = $('#mushaf');
  mushaf.classList.toggle('test-mode', state.testMode);
  mushaf.innerHTML = ayahs.map((ay, i) => {
    const n = i + 1;
    const sajda = ay.sajda ? ' <span class="sajda-mark">۩</span>' : '';
    return `<span class="ayah" data-ayah="${n}">${renderAyahInner(surah, n)}<span class="num">${arDigits(n)}</span>${sajda}</span> `;
  }).join('');
  mushaf.querySelectorAll('.ayah').forEach(el => el.addEventListener('click', () => onAyahTap(surah, +el.dataset.ayah, el)));
  // مفتاح ألوان التجويد
  let legend = $('#tajweedLegend');
  if (!legend) {
    legend = document.createElement('div');
    legend.id = 'tajweedLegend';
    legend.className = 'tajweed-legend';
    mushaf.after(legend);
  }
  // مفتاح ألوان التجويد — من ملف البيانات نفسه عند توفره (يُخفى ما عدده صفر)،
  // وإلا من القائمة الثابتة. لون الإدغام بلا غنّة بنفسجي مميز بدل الرمادي
  // (تغيير عرضي فقط، لأن الرمادي يُشبه لون الحروف الصامتة).
  let legendItems = '';
  if (state.tajweedLoaded && state.tajweed && Array.isArray(state.tajweed.rules)) {
    legendItems = state.tajweed.rules
      .filter(r => (state.tajweedCounts && state.tajweedCounts[r.id] || 0) > 0)
      .map(r => {
        const c = r.id === 'idghamBilaGhunnah' ? '#8E6BC8' : r.color;
        const name = String(r.ar || r.id).replace(/&/g, '&amp;').replace(/</g, '&lt;');
        return `<span class="legend-item"><span class="dot" style="background:${c}"></span>${name}</span>`;
      }).join('');
  } else {
    legendItems = Object.entries(TAJWEED_RULES).map(([k, v]) => `<span class="legend-item"><span class="dot ${k}"></span>${v}</span>`).join('');
  }
  legend.innerHTML = `<h4>مفتاح ألوان التجويد</h4><div class="legend-items">${legendItems}</div><div class="legend-note">${state.tajweedLoaded ? 'ألوان تعليمية لأشهر أحكام التجويد.' : 'بيانات التجويد لم تصل بعد — تُعرض الآيات حاليًا بالتلوين العادي، وسيُفعَّل التلوين تلقائيًا فور توفر البيانات.'}</div>`;
  updateReaderProgress();
  applyFontSize();
  showView('reader');
  const target = mushaf.querySelector(`.ayah[data-ayah="${state.currentAyah}"]`);
  if (target) setTimeout(() => target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 150);
  markRead(surah, state.currentAyah);
}
function markRead(surah, ayah) {
  const meta = surahMeta(surah);
  const pct = Math.round((ayah / meta.numberOfAyahs) * 100);
  const prog = getProgress();
  const prev = prog[surah];
  prog[surah] = { lastAyah: Math.max(ayah, prev ? prev.lastAyah : 0), pct: Math.max(pct, prev ? prev.pct : 0) };
  store.set('qta_progress', prog);
  store.set('qta_last', { surah, ayah });
  updateReaderProgress();
  renderHome();
}
function updateReaderProgress() {
  const s = state.readerSurah || state.currentSurah;
  const meta = surahMeta(s);
  const prog = getProgress()[s];
  const pct = prog ? prog.pct : 0;
  const last = prog ? prog.lastAyah : (s === state.currentSurah ? state.currentAyah : 0);
  $('#readerProgress').textContent = `تقدّمك في هذه السورة: ${arDigits(pct)}٪ — آخر آية قرأتها: ${arDigits(last)} من ${arDigits(meta.numberOfAyahs)}`;
}
function onAyahTap(surah, ayah, el) {
  state.currentSurah = surah; state.currentAyah = ayah;
  markRead(surah, ayah);
  if (state.testMode && !el.classList.contains('revealed')) { el.classList.add('revealed'); return; }
  openActionSheet(surah, ayah);
}
function applyFontSize() {
  document.documentElement.style.setProperty('--quran-size', state.fontSize + 'px');
  store.set('qta_fontSize', state.fontSize);
}
function applyNight() {
  document.body.classList.toggle('night', state.night);
  store.set('qta_night', state.night);
}

/* ---------- قائمة إجراءات الآية ---------- */
function openActionSheet(surah, ayah) {
  state.actionCtx = { surah, ayah };
  const meta = surahMeta(surah);
  $('#actionAyahRef').textContent = `سورة ${meta.name.replace('سُورَةُ ', '')} — الآية ${arDigits(ayah)}`;
  $('#actionAyahText').textContent = ayahText(surah, ayah);
  $('#actionSheetOverlay').hidden = false;
}
function closeActionSheet() { $('#actionSheetOverlay').hidden = true; }
function initActionSheet() {
  $('#actionSheetOverlay').addEventListener('click', e => { if (e.target.id === 'actionSheetOverlay') closeActionSheet(); });
  $('#actClose').addEventListener('click', closeActionSheet);
  $('#actPlay').addEventListener('click', () => { const c = state.actionCtx; closeActionSheet(); if (c) playAyah(c.surah, c.ayah); });
  $('#actRepeat').addEventListener('click', () => {
    const c = state.actionCtx; closeActionSheet();
    if (!c) return;
    if (reciter().type !== 'ayah') { toast(SURAH_ONLY_NOTE); return; }
    state.player.repeatMode = 'ayah'; state.player.repeatLeft = state.player.repeatCount;
    updateRepeatUI(); playAyah(c.surah, c.ayah);
    toast(`سيتم تكرار الآية ${arDigits(state.player.repeatCount)} مرات`);
  });
  $('#actTafsir').addEventListener('click', () => { const c = state.actionCtx; closeActionSheet(); if (c) openTafsir(c.surah, c.ayah); });
  $('#actCopy').addEventListener('click', async () => {
    const c = state.actionCtx; if (!c) return;
    const text = ayahText(c.surah, c.ayah);
    try { await navigator.clipboard.writeText(text); toast('تم نسخ الآية'); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta);
      ta.select(); try { document.execCommand('copy'); toast('تم نسخ الآية'); } catch (e2) { toast('تعذّر النسخ'); }
      ta.remove();
    }
    closeActionSheet();
  });
}

/* ---------- التفسير ---------- */
const TAFSIR_EDITIONS = {
  'ar.muyassar': 'التفسير الميسر',
  'ar.jalalayn': 'تفسير الجلالين',
};
function tafsirCacheKey(ed, s, a) { return `${ed}|${s}:${a}`; }
function saveTafsirCache() {
  const keys = Object.keys(state.tafsirCache);
  if (keys.length > 200) keys.slice(0, keys.length - 200).forEach(k => delete state.tafsirCache[k]);
  store.set('qta_tafsir_cache', state.tafsirCache);
}
async function fetchTafsir(surah, ayah, edition) {
  const key = tafsirCacheKey(edition, surah, ayah);
  if (state.tafsirCache[key]) return state.tafsirCache[key];
  const r = await fetch(`https://api.alquran.cloud/v1/ayah/${surah}:${ayah}/${edition}`);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  const text = (j.data && j.data.text) || '';
  state.tafsirCache[key] = text;
  saveTafsirCache();
  return text;
}
function openTafsir(surah, ayah) {
  state.actionCtx = { surah, ayah };
  const meta = surahMeta(surah);
  $('#tafsirRef').textContent = `سورة ${meta.name.replace('سُورَةُ ', '')} — الآية ${arDigits(ayah)}`;
  $('#tafsirAyahText').textContent = ayahText(surah, ayah);
  $('#tafsirOverlay').hidden = false;
  loadTafsirIntoSheet();
}
function closeTafsir() { $('#tafsirOverlay').hidden = true; }
async function loadTafsirIntoSheet() {
  const c = state.actionCtx; if (!c) return;
  const ed = state.tafsirEdition;
  $$('.tafsir-tab').forEach(t => t.classList.toggle('active', t.dataset.edition === ed));
  $('#tafsirSource').textContent = 'المصدر: ' + TAFSIR_EDITIONS[ed];
  const body = $('#tafsirBody');
  $('#tafsirRetry').hidden = true;
  body.innerHTML = '<div class="tafsir-loading">جارٍ تحميل التفسير…</div>';
  try {
    const text = await fetchTafsir(c.surah, c.ayah, ed);
    body.innerHTML = text
      ? `<p>${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`
      : '<div class="tafsir-loading">لا يوجد نص تفسير متاح لهذه الآية في هذا المصدر.</div>';
  } catch (e) {
    body.innerHTML = '<div class="tafsir-error">تعذّر تحميل التفسير — تحقّق من الإنترنت وحاول مجددًا.</div>';
    $('#tafsirRetry').hidden = false;
  }
}
function initTafsir() {
  $('#tafsirOverlay').addEventListener('click', e => { if (e.target.id === 'tafsirOverlay') closeTafsir(); });
  $('#tafsirClose').addEventListener('click', closeTafsir);
  $$('.tafsir-tab').forEach(t => t.addEventListener('click', () => { state.tafsirEdition = t.dataset.edition; loadTafsirIntoSheet(); }));
  $('#tafsirRetry').addEventListener('click', loadTafsirIntoSheet);
}

/* ---------- المشغّل ---------- */
const RING_C = 628.3;
function reciterAvailableForSurah(r, surah) {
  if (r.type === 'ayah') return true;
  if (r.id === 'sobhi') return !(r.missing || []).includes(surah);
  if (r.id === 'masad') return (r.only || []).includes(surah);
  return true;
}
function nextAvailableSurah(r, from, dir) {
  let s = from + dir;
  while (s >= 1 && s <= 114) { if (reciterAvailableForSurah(r, s)) return s; s += dir; }
  return null;
}
function highlightAyah() {
  const shown = state.readerSurah || state.currentSurah;
  $$('#mushaf .ayah').forEach(el => el.classList.toggle('playing',
    shown === state.currentSurah && +el.dataset.ayah === state.currentAyah && state.player.mode === 'ayah'));
}
function updatePlayerMeta() {
  const meta = surahMeta(state.currentSurah);
  const r = reciter();
  const surahName = 'سورة ' + meta.name.replace('سُورَةُ ', '');
  $('#fpSurah').textContent = surahName;
  $('#fpReciter').textContent = r.name;
  $('#fpAyahBadge').textContent = state.player.mode === 'ayah' ? 'الآية ' + arDigits(state.currentAyah) : 'السورة كاملة';
  $('#miniSurah').textContent = surahName;
  $('#miniReciter').textContent = r.name + (state.player.mode === 'ayah' ? ' — الآية ' + arDigits(state.currentAyah) : '');
  const img = playerImg();
  const fpImg = $('#fpImg'), miniImg = $('#miniImg');
  if (img) { fpImg.src = img; miniImg.src = img; }
  else { fpImg.removeAttribute('src'); miniImg.removeAttribute('src'); }
  $('#fpBg').style.backgroundImage = img ? `url(${img})` : '';
  const note = $('#fpNote');
  if (r.type === 'surah') { note.hidden = false; note.textContent = '⚠ ' + SURAH_ONLY_NOTE; }
  else note.hidden = true;
  highlightAyah();
}
function showMiniPlayer() { $('#miniPlayer').hidden = false; }
function setAudioSrc(url) {
  audio.src = url;
  audio.playbackRate = state.player.speed;
}
function playAyah(surah, ayah, autoplay = true, keepRepeat = false) {
  // إيقاف بث الإذاعة عند بدء تلاوة السور (حتى لا يتداخل الصوتان)
  if (extraAudio.dataset.kind && extraAudio.dataset.kind.startsWith('radio:')) extraAudio.pause();
  const r = reciter();
  state.currentSurah = surah; state.currentAyah = ayah;
  state.player.mode = r.type;
  state.player.triedBackup = false;
  if (r.type === 'surah') {
    if (!reciterAvailableForSurah(r, surah)) {
      toast('هذه السورة غير متوفرة بصوت ' + r.name + ' — جرّب قارئًا آخر');
      updatePlayerMeta(); return;
    }
    setAudioSrc(r.primary(surah));
  } else {
    if (!keepRepeat) state.player.repeatLeft = state.player.repeatMode === 'ayah' ? state.player.repeatCount : 0;
    setAudioSrc(r.primary(globalAyah(surah, ayah)));
  }
  updatePlayerMeta();
  showMiniPlayer();
  if (autoplay) audio.play().catch(() => toast('اضغط زر التشغيل لبدء الصوت'));
  markRead(surah, ayah);
}
function loadCurrentAyah(autoplay) {
  if (reciter().type === 'surah') playAyah(state.currentSurah, 1, autoplay);
  else playAyah(state.currentSurah, state.currentAyah, autoplay);
}
function playSurahFromStart() {
  const r = reciter();
  if (r.type === 'surah' && !reciterAvailableForSurah(r, state.currentSurah)) {
    toast('هذه السورة غير متوفرة بصوت ' + r.name);
    return;
  }
  if (r.type === 'ayah') { state.player.repeatMode = 'off'; updateRepeatUI(); }
  playAyah(state.currentSurah, 1);
}
function togglePlay() {
  if (!audio.src) { loadCurrentAyah(true); return; }
  if (audio.paused) audio.play().catch(() => toast('تعذّر تشغيل الصوت — تحقّق من الإنترنت'));
  else audio.pause();
}
function updatePlayUI() {
  const playing = !audio.paused && !!audio.src;
  state.player.playing = playing;
  $('#fpPlay').textContent = playing ? '⏸' : '▶';
  $('#miniPlayBtn').textContent = playing ? '⏸' : '▶';
  $('#wave').classList.toggle('playing', playing);
}
function updateRepeatUI() {
  const m = state.player.repeatMode;
  const btn = $('#fpRepeat');
  btn.textContent = m === 'off' ? '↻ إيقاف التكرار' : m === 'ayah' ? '↻ تكرار الآية' : '↻ تكرار السورة';
  btn.classList.toggle('on', m !== 'off');
  const cnt = $('#fpRepeatCount');
  cnt.textContent = 'تكرار الآية: ' + arDigits(state.player.repeatCount) + '×';
  cnt.disabled = reciter().type !== 'ayah';
  $('#fpPrev').classList.toggle('disabled', reciter().type !== 'ayah');
  $('#fpNext').classList.toggle('disabled', reciter().type !== 'ayah');
}
function advanceAfterEnd() {
  const r = reciter();
  const meta = surahMeta(state.currentSurah);
  if (r.type === 'surah') {
    if (state.player.repeatMode === 'surah') { playAyah(state.currentSurah, 1); return; }
    const nx = nextAvailableSurah(r, state.currentSurah, 1);
    if (nx) playAyah(nx, 1); else { audio.pause(); updatePlayUI(); toast('انتهت السور المتاحة بهذا الصوت'); }
    return;
  }
  // per-ayah
  if (state.player.repeatMode === 'ayah' && state.player.repeatLeft > 0) {
    state.player.repeatLeft--;
    playAyah(state.currentSurah, state.currentAyah, true, true);
    return;
  }
  if (state.currentAyah < meta.numberOfAyahs) { playAyah(state.currentSurah, state.currentAyah + 1); return; }
  if (state.player.repeatMode === 'surah') { playAyah(state.currentSurah, 1); return; }
  if (state.currentSurah < 114) playAyah(state.currentSurah + 1, 1);
  else { audio.pause(); updatePlayUI(); toast('تم الانتهاء من السورة'); }
}
function stepAyah(dir) {
  if (reciter().type !== 'ayah') { toast(SURAH_ONLY_NOTE); return; }
  const meta = surahMeta(state.currentSurah);
  let s = state.currentSurah, a = state.currentAyah + dir;
  if (a < 1) { if (s > 1) { s--; a = surahMeta(s).numberOfAyahs; } else return; }
  if (a > meta.numberOfAyahs) { if (s < 114) { s++; a = 1; } else return; }
  playAyah(s, a);
}
function setSleep(mins) {
  clearTimeout(state.player.sleepTimer);
  state.player.sleepMins = mins;
  const btn = $('#fpSleep');
  btn.textContent = mins === 0 ? '⏱ نوم: إيقاف' : `⏱ نوم: ${arDigits(mins)} د`;
  btn.classList.toggle('on', mins > 0);
  if (mins > 0) {
    state.player.sleepTimer = setTimeout(() => {
      audio.pause(); updatePlayUI();
      state.player.sleepMins = 0;
      btn.textContent = '⏱ نوم: إيقاف'; btn.classList.remove('on');
      toast('انتهى مؤقّت النوم — تم إيقاف التشغيل');
    }, mins * 60 * 1000);
    toast(`سيتوقف التشغيل بعد ${arDigits(mins)} دقيقة`);
  }
}
function initPlayer() {
  audio.volume = 0.9;
  audio.addEventListener('play', updatePlayUI);
  audio.addEventListener('pause', updatePlayUI);
  audio.addEventListener('ended', advanceAfterEnd);
  audio.addEventListener('timeupdate', () => {
    if (!isFinite(audio.duration) || audio.duration === 0) return;
    const pct = (audio.currentTime / audio.duration) * 100;
    $('#fpSeek').value = pct;
    $('#fpCur').textContent = fmtTime(audio.currentTime);
    $('#fpDur').textContent = fmtTime(audio.duration);
    $('#fpRing').style.strokeDashoffset = RING_C * (1 - pct / 100);
  });
  audio.addEventListener('loadedmetadata', () => { $('#fpDur').textContent = fmtTime(audio.duration); });
  audio.addEventListener('error', () => {
    const r = reciter();
    if (r.type === 'ayah' && !state.player.triedBackup && r.backup) {
      state.player.triedBackup = true;
      audio.src = r.backup(state.currentSurah, state.currentAyah);
      audio.play().catch(() => toast('تعذّر تشغيل الصوت — تحقّق من الإنترنت'));
      return;
    }
    toast('تعذّر تشغيل الصوت — تحقّق من الإنترنت');
    updatePlayUI();
  });
  $('#fpSeek').addEventListener('input', e => {
    if (isFinite(audio.duration)) audio.currentTime = (e.target.value / 100) * audio.duration;
  });
  $('#fpPlay').addEventListener('click', togglePlay);
  $('#miniPlayBtn').addEventListener('click', e => { e.stopPropagation(); togglePlay(); });
  $('#miniPlayer').addEventListener('click', () => { $('#fullPlayer').hidden = false; });
  $('#fpClose').addEventListener('click', () => { $('#fullPlayer').hidden = true; });
  $('#fpPrev').addEventListener('click', () => stepAyah(-1));
  $('#fpNext').addEventListener('click', () => stepAyah(1));
  $('#fpBack10').addEventListener('click', () => { audio.currentTime = Math.max(0, audio.currentTime - 10); });
  $('#fpFwd10').addEventListener('click', () => { if (isFinite(audio.duration)) audio.currentTime = Math.min(audio.duration, audio.currentTime + 10); });
  const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
  $('#fpSpeed').addEventListener('click', () => {
    const i = (SPEEDS.indexOf(state.player.speed) + 1) % SPEEDS.length;
    state.player.speed = SPEEDS[i];
    audio.playbackRate = SPEEDS[i];
    $('#fpSpeed').textContent = SPEEDS[i] + 'x';
  });
  $('#fpRepeat').addEventListener('click', () => {
    const order = ['off', 'ayah', 'surah'];
    let next = order[(order.indexOf(state.player.repeatMode) + 1) % 3];
    if (next === 'ayah' && reciter().type !== 'ayah') next = 'surah';
    state.player.repeatMode = next;
    state.player.repeatLeft = next === 'ayah' ? state.player.repeatCount : 0;
    updateRepeatUI();
  });
  const COUNTS = [1, 3, 5, 10];
  $('#fpRepeatCount').addEventListener('click', () => {
    const i = (COUNTS.indexOf(state.player.repeatCount) + 1) % COUNTS.length;
    state.player.repeatCount = COUNTS[i];
    store.set('qta_repeatCount', COUNTS[i]);
    updateRepeatUI();
  });
  const SLEEPS = [0, 5, 10, 15, 30];
  $('#fpSleep').addEventListener('click', () => {
    const i = (SLEEPS.indexOf(state.player.sleepMins) + 1) % SLEEPS.length;
    setSleep(SLEEPS[i]);
  });
  $('#fpVol').addEventListener('input', e => { audio.volume = e.target.value / 100; audio.muted = false; $('#fpMute').textContent = '🔊'; });
  $('#fpMute').addEventListener('click', () => {
    audio.muted = !audio.muted;
    $('#fpMute').textContent = audio.muted ? '🔇' : '🔊';
  });
  $('#playSurahBtn').addEventListener('click', playSurahFromStart);
  $('#repeatSurahBtn').addEventListener('click', () => {
    state.player.repeatMode = state.player.repeatMode === 'surah' ? 'off' : 'surah';
    updateRepeatUI(); playSurahFromStart();
    toast(state.player.repeatMode === 'surah' ? 'تكرار السورة مفعّل' : 'تم إيقاف تكرار السورة');
  });
  updateRepeatUI();
}

/* ---------- الأذكار ---------- */
const adhkarState = store.get('qta_adhkar_counts', {}); // key tab:index -> remaining
function adhkarKey(tab, i) { return tab + ':' + i; }
function renderAdhkar() {
  const tab = state.adhkarTab;
  $$('#adhkarTabs .tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  const audioCard = $('#adhkarAudioCard');
  if (tab === 'afterPrayer') audioCard.hidden = true;
  else {
    audioCard.hidden = false;
    $('#adhkarAudioTitle').textContent = (tab === 'morning' ? 'أذكار الصباح' : 'أذكار المساء') + ' — مشاري العفاسي';
    $('#adhkarAudioBtn').textContent = (!extraAudio.paused && extraAudio.dataset.kind === 'adhkar-' + tab) ? '⏸ إيقاف' : '▶ تشغيل';
  }
  if (state.manifest && state.manifest.adhkar && state.manifest.adhkar[tab])
    $('#adhkarHead').style.backgroundImage = `url(${imgUrl(state.manifest.adhkar[tab])})`;
  const items = state.adhkar[tab] || [];
  const C = 2 * Math.PI * 26;
  $('#adhkarList').innerHTML = items.map((it, i) => {
    const total = it.count || 1;
    const rem = adhkarState[adhkarKey(tab, i)] != null ? adhkarState[adhkarKey(tab, i)] : total;
    const done = rem === 0;
    const frac = total ? rem / total : 0;
    return `<div class="adhkar-card${done ? ' done' : ''}" data-tab="${tab}" data-idx="${i}">
      <div class="adhkar-text">${it.text}</div>
      ${it.description ? `<div class="adhkar-desc">${it.description}</div>` : ''}
      ${it.source ? `<div class="adhkar-source">المصدر: ${it.source}</div>` : ''}
      <div class="adhkar-foot">
        <button class="counter-btn${done ? ' done' : ''}" data-count="${i}" aria-label="عدّد">
          <svg viewBox="0 0 58 58" width="58" height="58"><circle class="c-bg" cx="29" cy="29" r="26"></circle>
          <circle class="c-fg" cx="29" cy="29" r="26" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - frac)).toFixed(1)}"></circle></svg>
          <span class="c-num">${arDigits(rem)}</span>
        </button>
        <span class="adhkar-count-label">${done ? '✓ تم — تقبّل الله' : `بقي ${arDigits(rem)} من ${arDigits(total)}`}</span>
        <button class="adhkar-reset" data-reset="${i}">إعادة ↺</button>
      </div>
    </div>`;
  }).join('');
  $$('#adhkarList .counter-btn').forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.count;
    const total = (state.adhkar[state.adhkarTab][i].count || 1);
    let rem = adhkarState[adhkarKey(state.adhkarTab, i)];
    if (rem == null) rem = total;
    if (rem > 0) { rem--; adhkarState[adhkarKey(state.adhkarTab, i)] = rem; store.set('qta_adhkar_counts', adhkarState); renderAdhkar(); }
  }));
  $$('#adhkarList .adhkar-reset').forEach(b => b.addEventListener('click', () => {
    delete adhkarState[adhkarKey(state.adhkarTab, +b.dataset.reset)];
    store.set('qta_adhkar_counts', adhkarState); renderAdhkar();
  }));
}
function initAdhkar() {
  $$('#adhkarTabs .tab').forEach(t => t.addEventListener('click', () => {
    state.adhkarTab = t.dataset.tab; renderAdhkar();
  }));
  $('#adhkarAudioBtn').addEventListener('click', async () => {
    const tab = state.adhkarTab;
    if (tab === 'afterPrayer') return;
    if (!extraAudio.paused && extraAudio.dataset.kind === 'adhkar-' + tab) { extraAudio.pause(); renderAdhkar(); return; }
    audio.pause();
    extraAudio.dataset.kind = 'adhkar-' + tab;
    extraAudio.src = ADHKAR_AUDIO[tab];
    try { await extraAudio.play(); toast('يُشغَّل الآن: أذكار ' + (tab === 'morning' ? 'الصباح' : 'المساء')); }
    catch (e) { toast('تعذّر تشغيل الصوت — تحقّق من الإنترنت'); }
    renderAdhkar();
  });
  extraAudio.addEventListener('pause', () => { if (state.adhkarTab) renderAdhkar(); });
  extraAudio.addEventListener('error', () => { if (extraAudio.dataset.kind && extraAudio.dataset.kind.startsWith('adhkar')) toast('تعذّر تشغيل صوت الأذكار — تحقّق من الإنترنت'); });
}

/* ---------- الأدعية ---------- */
function renderDuas() {
  const q = ($('#duaSearch').value || '').trim();
  const list = state.duas.filter(d => !q || d.title.includes(q) || d.text.includes(q));
  $('#duaList').innerHTML = list.length ? list.map((d, i) => {
    const img = state.manifest && state.manifest.duas && state.manifest.duas.length
      ? imgUrl(state.manifest.duas[state.duas.indexOf(d) % state.manifest.duas.length]) : null;
    const audioBtn = d.category === 'khatm'
      ? `<div class="dua-audio"><button class="btn-gold" data-khatm-audio>▶ استمع لدعاء الختم — الشيخ السديس</button></div>` : '';
    return `<div class="dua-card"${img ? ` style="background-image:url(${img})"` : ''}>
      <div class="dua-body">
        <div class="dua-title">${d.title}</div>
        <div class="dua-text">${d.text}</div>
        <div class="dua-source">${d.source}</div>
        ${audioBtn}
      </div>
    </div>`;
  }).join('') : '<div class="empty-state">لا توجد أدعية مطابقة</div>';
  $$('#duaList [data-khatm-audio]').forEach(b => b.addEventListener('click', async () => {
    audio.pause();
    extraAudio.dataset.kind = 'khatm';
    extraAudio.src = KHATM_AUDIO;
    try { await extraAudio.play(); toast('يُشغَّل الآن: دعاء ختم القرآن'); }
    catch (e) { toast('تعذّر تشغيل الصوت — تحقّق من الإنترنت'); }
  }));
}

/* ---------- قصص الأنبياء (فيديو من يوتيوب — تضمين رسمي فقط، بلا تحميل) ---------- */
function renderStories() {
  const list = state.stories || [];
  $('#storyList').innerHTML = list.length ? list.map((st, i) => {
    const thumb = `https://i.ytimg.com/vi/${st.videoId}/hqdefault.jpg`;
    return `<button class="story-card${state.currentStory === i ? ' active' : ''}" data-story="${i}">
      <span class="story-thumb"><img src="${thumb}" alt="قصة سيدنا ${st.prophet}" loading="lazy"><span class="story-play">▶</span></span>
      <span class="story-info">
        <span class="story-prophet">قصة سيدنا ${st.prophet}</span>
        <span class="story-title">${st.title}</span>
        <span class="story-ep">الحلقة ${arDigits(st.episode)} من 29 — الشيخ نبيل العوضي</span>
      </span>
    </button>`;
  }).join('') : '<div class="empty-state">لا توجد قصص بعد</div>';
  $$('#storyList .story-card').forEach(b => b.addEventListener('click', () => playStory(+b.dataset.story)));
}
function playStory(i) {
  const st = state.stories[i]; if (!st) return;
  state.currentStory = i;
  $('#storyPlayer').hidden = false;
  $('#storyFrame').src = 'https://www.youtube-nocookie.com/embed/' + st.videoId + '?rel=0';
  $('#storyPlayerTitle').textContent = st.title;
  $('#storyWatchLink').href = 'https://www.youtube.com/watch?v=' + st.videoId;
  $('#storyPlayer').scrollIntoView({ behavior: 'smooth', block: 'start' });
  $$('#storyList .story-card').forEach((b, j) => b.classList.toggle('active', j === i));
}
function stopStoryVideo() {
  const f = $('#storyFrame');
  if (f && f.src) f.src = '';
  const p = $('#storyPlayer');
  if (p) p.hidden = true;
}

/* ---------- الصلاة على النبي ﷺ ---------- */
function salawatCount() { return store.get('qta_salawat_count', 0); }
function copyText(text, okMsg) {
  const done = () => toast(okMsg || 'تم النسخ');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else fallbackCopy(text, done);
}
function fallbackCopy(text, done) {
  const ta = document.createElement('textarea');
  ta.value = text; document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); done(); } catch (e) { toast('تعذّر النسخ'); }
  ta.remove();
}
async function shareText(text, title) {
  if (navigator.share) {
    try { await navigator.share({ title: title || 'الصلاة على النبي ﷺ', text }); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  copyText(text, 'تم النسخ — شاركه من أي تطبيق');
}
function renderSalawat() {
  $('#salawatCountNum').textContent = arDigits(salawatCount());
  $('#salawatAudioBtn').textContent = (!extraAudio.paused && extraAudio.dataset.kind === 'salawat') ? '⏸ إيقاف' : '▶ تشغيل';
  const list = state.salawat || [];
  $('#salawatList').innerHTML = list.length ? list.map((s, i) => `
    <div class="salawat-card">
      <div class="salawat-title">${s.title}</div>
      <div class="salawat-text">${s.text}</div>
      <div class="salawat-source">المصدر: ${s.source}</div>
      ${s.use ? `<div class="salawat-use">${s.use}</div>` : ''}
      <div class="salawat-actions">
        <button class="btn-gold salawat-copy" data-copy="${i}">📋 نسخ</button>
        <button class="btn-outline salawat-share" data-share="${i}">↗ مشاركة</button>
      </div>
    </div>`).join('') : '<div class="empty-state">لا توجد صيغ بعد</div>';
  $$('#salawatList [data-copy]').forEach(b => b.addEventListener('click', () => copyText(state.salawat[+b.dataset.copy].text, 'تم نسخ الصيغة')));
  $$('#salawatList [data-share]').forEach(b => b.addEventListener('click', () => shareText(state.salawat[+b.dataset.share].text, state.salawat[+b.dataset.share].title)));
}
function initSalawat() {
  $('#salawatTapBtn').addEventListener('click', () => {
    const n = salawatCount() + 1;
    store.set('qta_salawat_count', n);
    $('#salawatCountNum').textContent = arDigits(n);
  });
  $('#salawatReset').addEventListener('click', () => {
    store.set('qta_salawat_count', 0);
    $('#salawatCountNum').textContent = arDigits(0);
    toast('تمت إعادة العدّ');
  });
  $('#salawatAudioBtn').addEventListener('click', async () => {
    if (!extraAudio.paused && extraAudio.dataset.kind === 'salawat') { extraAudio.pause(); renderSalawat(); return; }
    audio.pause();
    extraAudio.dataset.kind = 'salawat';
    extraAudio.src = SALAWAT_AUDIO;
    try { await extraAudio.play(); toast('يُشغَّل الآن: الصلاة على النبي مكررة'); }
    catch (e) { toast('تعذّر تشغيل الصوت — تحقّق من الإنترنت'); }
    renderSalawat();
  });
  extraAudio.addEventListener('pause', () => { const v = $('#view-salawat'); if (v && v.classList.contains('active')) renderSalawat(); });
}

/* ---------- أدعية صوتية ---------- */
function renderAudioDuas() {
  const list = state.audioDuas || [];
  let html = '', lastGroup = '';
  list.forEach((d, i) => {
    if (d.group !== lastGroup) { html += `<h3 class="section-title adua-group">${d.group}</h3>`; lastGroup = d.group; }
    const playing = !extraAudio.paused && extraAudio.dataset.kind === 'adua:' + i;
    const cur = playing ? fmtTime(extraAudio.currentTime || 0) : '0:00';
    const pct = playing && isFinite(extraAudio.duration) && extraAudio.duration > 0 ? (extraAudio.currentTime / extraAudio.duration) * 100 : 0;
    html += `<div class="adua-card${playing ? ' playing' : ''}">
      <div class="adua-ico">🎧</div>
      <div class="adua-info">
        <div class="adua-title">${d.title}</div>
        <div class="adua-meta">${d.reciter} • المدة ${d.duration}${d.note ? ' • ' + d.note : ''}</div>
      </div>
      <button class="btn-gold adua-play" data-adua="${i}" aria-label="تشغيل">${playing ? '⏸' : '▶'}</button>
      ${playing ? `<div class="adua-progress"><span class="adua-cur">${cur}</span><div class="adua-bar" data-adua-seek="${i}"><div class="adua-fill" style="width:${pct}%"></div></div><span class="adua-dur">${d.duration}</span></div>` : ''}
    </div>`;
  });
  $('#audioDuaList').innerHTML = html || '<div class="empty-state">لا توجد أدعية صوتية بعد</div>';
  $$('#audioDuaList [data-adua]').forEach(b => b.addEventListener('click', () => toggleAudioDua(+b.dataset.adua)));
  $$('#audioDuaList [data-adua-seek]').forEach(bar => bar.addEventListener('click', e => {
    const r = bar.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    if (isFinite(extraAudio.duration) && extraAudio.duration > 0) extraAudio.currentTime = f * extraAudio.duration;
  }));
}
function toggleAudioDua(i) {
  const d = state.audioDuas[i]; if (!d) return;
  const kind = 'adua:' + i;
  if (!extraAudio.paused && extraAudio.dataset.kind === kind) { extraAudio.pause(); renderAudioDuas(); return; }
  audio.pause();
  extraAudio.dataset.kind = kind;
  extraAudio.src = d.url;
  extraAudio.play().then(() => { toast('يُشغَّل الآن: ' + d.title); renderAudioDuas(); })
    .catch(() => toast('تعذّر تشغيل الصوت — تحقّق من الإنترنت'));
}
function initAudioDuas() {
  const rerender = () => { const v = $('#view-audioDuas'); if (v && v.classList.contains('active')) renderAudioDuas(); };
  extraAudio.addEventListener('pause', rerender);
  extraAudio.addEventListener('ended', rerender);
  // شريط تقدّم حي للدعاء الجاري — يحدَّث في مكانه دون إعادة رسم القائمة
  const updateProgress = () => {
    if (!extraAudio.dataset.kind || !extraAudio.dataset.kind.startsWith('adua:')) return;
    const cur = document.querySelector('.adua-cur');
    const fill = document.querySelector('.adua-fill');
    if (!cur || !fill) return;
    cur.textContent = fmtTime(extraAudio.currentTime || 0);
    if (isFinite(extraAudio.duration) && extraAudio.duration > 0) fill.style.width = ((extraAudio.currentTime / extraAudio.duration) * 100) + '%';
  };
  extraAudio.addEventListener('timeupdate', updateProgress);
  extraAudio.addEventListener('loadedmetadata', updateProgress);
  extraAudio.addEventListener('error', () => {
    if (extraAudio.dataset.kind && extraAudio.dataset.kind.startsWith('adua:')) toast('تعذّر تشغيل الصوت — تحقّق من الإنترنت');
  });
}

/* ---------- إذاعات القرآن الكريم (بث مباشر) ---------- */
function currentRadio() {
  if (!extraAudio.dataset.kind || !extraAudio.dataset.kind.startsWith('radio:')) return null;
  const i = +extraAudio.dataset.kind.slice(6);
  return state.radios[i] || null;
}
function renderRadios() {
  const list = state.radios || [];
  const cur = currentRadio();
  const playing = cur && !extraAudio.paused;
  const now = $('#radioNow');
  if (playing && cur) {
    now.hidden = false;
    $('#radioNowImg').src = 'images/' + cur.img;
    $('#radioNowName').textContent = cur.name;
    $('#radioNowDesc').textContent = cur.desc;
  } else now.hidden = true;
  $('#radioList').innerHTML = list.length ? list.map((r, i) => {
    const isPlaying = playing && cur === r;
    return `<div class="radio-card${isPlaying ? ' playing' : ''}">
      <span class="radio-thumb"><img src="images/${r.img}" alt="${r.name}" loading="lazy"><span class="radio-live">● مباشر</span></span>
      <span class="radio-info">
        <span class="radio-name">${r.name}</span>
        <span class="radio-desc">${r.desc}</span>
        <span class="radio-tag">${r.tag}</span>
      </span>
      <span class="wave${isPlaying ? ' playing' : ''}" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></span>
      <button class="btn-gold radio-play" data-radio="${i}" aria-label="تشغيل الإذاعة">${isPlaying ? '⏸' : '▶'}</button>
    </div>`;
  }).join('') : '<div class="empty-state">لا توجد إذاعات بعد — تحقّق من الإنترنت</div>';
  $$('#radioList [data-radio]').forEach(b => b.addEventListener('click', () => toggleRadio(+b.dataset.radio)));
}
function toggleRadio(i) {
  const r = state.radios[i]; if (!r) return;
  const kind = 'radio:' + i;
  if (!extraAudio.paused && extraAudio.dataset.kind === kind) { extraAudio.pause(); renderRadios(); return; }
  audio.pause();
  extraAudio.dataset.kind = kind;
  extraAudio.src = r.url;
  extraAudio.play().then(() => { toast('يُبث الآن مباشرة: ' + r.name); renderRadios(); })
    .catch(() => toast('تعذّر تشغيل الإذاعة — تحقّق من الإنترنت'));
}
function stopRadio() {
  if (extraAudio.dataset.kind && extraAudio.dataset.kind.startsWith('radio:')) {
    extraAudio.pause();
    renderRadios();
  }
}
function initRadio() {
  $('#radioStopBtn').addEventListener('click', () => { stopRadio(); toast('تم إيقاف البث'); });
  const rerender = () => { const v = $('#view-radio'); if (v && v.classList.contains('active')) renderRadios(); };
  extraAudio.addEventListener('pause', rerender);
  extraAudio.addEventListener('error', () => {
    if (extraAudio.dataset.kind && extraAudio.dataset.kind.startsWith('radio:')) {
      toast('تعذّر تشغيل الإذاعة — تحقّق من الإنترنت');
      renderRadios();
    }
  });
}

/* ---------- أدوات القارئ + الأذان ---------- */
function initReaderTools() {
  $('#readerBack').addEventListener('click', () => { showView('tahfiz'); renderSurahList($('#surahSearch').value || ''); });
  $('#fontMinus').addEventListener('click', () => { state.fontSize = Math.max(20, state.fontSize - 2); applyFontSize(); });
  $('#fontPlus').addEventListener('click', () => { state.fontSize = Math.min(44, state.fontSize + 2); applyFontSize(); });
  $('#testToggle').addEventListener('click', () => {
    state.testMode = !state.testMode;
    $('#testToggle').classList.toggle('active', state.testMode);
    $('#mushaf').classList.toggle('test-mode', state.testMode);
    $$('#mushaf .ayah').forEach(el => el.classList.remove('revealed'));
    toast(state.testMode ? 'وضع «اختبر نفسك»: اضغط على الآية لإظهارها' : 'تم إظهار الآيات');
  });
  const toggleNight = () => { state.night = !state.night; applyNight(); };
  $('#nightToggleTop').addEventListener('click', toggleNight);
  $('#nightToggleReader').addEventListener('click', toggleNight);
  $('#surahSearch').addEventListener('input', e => renderSurahList(e.target.value));
  $('#duaSearch').addEventListener('input', () => renderDuas());
}
function initAdhanUI() {
  $('#playAdhanBtn').addEventListener('click', () => playAdhan(false).catch(() => toast('تعذّر تشغيل الأذان — تحقّق من الإنترنت')));
  $('#stopAdhanBtn').addEventListener('click', () => { extraAudio.pause(); toast('تم إيقاف الأذان'); });
  const tgl = $('#autoAdhanToggle');
  tgl.checked = store.get('qta_autoAdhan', false);
  tgl.addEventListener('change', () => {
    store.set('qta_autoAdhan', tgl.checked);
    toast(tgl.checked ? 'الأذان التلقائي مفعّل (قد يمنعه المتصفح قبل تفاعلك مع الصفحة)' : 'تم إيقاف الأذان التلقائي');
  });
  $('#prayerRetry').addEventListener('click', async () => {
    $('#prayerError').hidden = true;
    const ok = await fetchPrayers(true);
    if (ok) { renderPrayerView(); renderHome(); } else $('#prayerError').hidden = false;
  });
}

/* ---------- التشغيل ---------- */
async function init() {
  await loadAll();
  applyManifestImages();
  applySectionBackground('home');
  applyFontSize();
  applyNight();
  initSplash();
  initNav();
  initPlayer();
  initReaderTools();
  initActionSheet();
  initTafsir();
  initAdhkar();
  initAdhanUI();
  initSalawat();
  initAudioDuas();
  initRadio();
  renderReciterRow();
  renderSurahList('');
  renderHome();
  const ok = await fetchPrayers(false);
  if (ok) { renderPrayerMini(); }
  setInterval(updateCountdown, 1000);
  setInterval(checkAutoAdhan, 20000);
  setInterval(() => { if (prayerData) renderPrayerView(); }, 60000);
}
document.addEventListener('DOMContentLoaded', () => {
  init().catch(e => console.error(e));
});
