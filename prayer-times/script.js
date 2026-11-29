'use strict';

/* ================= Prayer times ================= */

var API_BASE = 'https://api.aladhan.com/v1/timingsByCity';
var METHOD = 5; // Egyptian General Authority of Survey

var PRAYERS = [
  { key: 'Fajr',    name: 'الفجر',   isPrayer: true },
  { key: 'Sunrise', name: 'الشروق',  isPrayer: false },
  { key: 'Dhuhr',   name: 'الظهر',   isPrayer: true },
  { key: 'Asr',     name: 'العصر',   isPrayer: true },
  { key: 'Maghrib', name: 'المغرب',  isPrayer: true },
  { key: 'Isha',    name: 'العشاء',  isPrayer: true }
];

var CITY_LABELS = {
  'Cairo': 'القاهرة',
  'Alexandria': 'الإسكندرية',
  'Giza': 'الجيزة',
  'Luxor': 'الأقصر',
  'Aswan': 'أسوان',
  'Mansoura': 'المنصورة',
  'Tanta': 'طنطا',
  'Zagazig': 'الزقازيق',
  'Port Said': 'بورسعيد',
  'Suez': 'السويس',
  'Minya': 'المنيا',
  'Asyut': 'أسيوط',
  'Sohag': 'سوهاج',
  'Qena': 'قنا',
  'Hurghada': 'الغردقة',
  'Sharm El Sheikh': 'شرم الشيخ'
};

var GREG_MONTHS = {
  'January': 'يناير', 'February': 'فبراير', 'March': 'مارس',
  'April': 'أبريل', 'May': 'مايو', 'June': 'يونيو',
  'July': 'يوليو', 'August': 'أغسطس', 'September': 'سبتمبر',
  'October': 'أكتوبر', 'November': 'نوفمبر', 'December': 'ديسمبر'
};

var state = {
  city: 'Cairo',
  cityLabel: 'القاهرة',
  timings: null,      // { Fajr: '05:12', ... }
  nextKey: null,      // key of next prayer
  nextDate: null      // Date object of next prayer
};

var $ = function (id) { return document.getElementById(id); };

function todayKey() {
  var d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

/* "05:12" -> minutes since midnight. Strips any trailing " (EET)" suffix. */
function toMinutes(t) {
  if (!t) return null;
  var clean = String(t).split(' ')[0];
  var parts = clean.split(':');
  return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
}

/* "05:12" -> "5:12 ص" ; "13:05" -> "1:05 م" */
function formatTime12(t) {
  var mins = toMinutes(t);
  if (mins === null || isNaN(mins)) return '—';
  var h = Math.floor(mins / 60) % 24;
  var m = mins % 60;
  var period = h < 12 ? 'ص' : 'م';
  var h12 = h % 12;
  if (h12 === 0) h12 = 12;
  return h12 + ':' + (m < 10 ? '0' + m : m) + ' ' + period;
}

function pad(n) { return (n < 10 ? '0' : '') + n; }

/* ---------- Fetch ---------- */

function loadCityFromStorage() {
  try {
    var saved = JSON.parse(localStorage.getItem('pt-city') || 'null');
    if (saved && saved.value) {
      state.city = saved.value;
      state.cityLabel = saved.label || saved.value;
      var sel = $('citySelect');
      if (CITY_LABELS[saved.value]) {
        sel.value = saved.value;
      } else {
        sel.value = '__custom';
        $('customCity').hidden = false;
        $('customCity').value = saved.value;
      }
    }
  } catch (e) { /* ignore */ }
}

function saveCity() {
  try {
    localStorage.setItem('pt-city', JSON.stringify({ value: state.city, label: state.cityLabel }));
  } catch (e) { /* ignore */ }
}

function fetchTimings(city, label) {
  state.city = city;
  state.cityLabel = label;
  $('currentCity').textContent = label;
  $('errorBox').hidden = true;
  renderPrayerGrid(); // placeholder dashes while loading

  var url = API_BASE + '?city=' + encodeURIComponent(city) +
    '&country=Egypt&method=' + METHOD;

  fetch(url)
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (json) {
      if (!json || json.code !== 200 || !json.data || !json.data.timings) {
        throw new Error('bad response');
      }
      applyTimings(json.data);
      saveCity();
      // cache for offline fallback
      try {
        localStorage.setItem('pt-cache', JSON.stringify({
          date: todayKey(), city: city, label: label, data: json.data
        }));
      } catch (e) { /* ignore */ }
    })
    .catch(function () {
      // Try today's cached timings for the same city
      var cached = null;
      try { cached = JSON.parse(localStorage.getItem('pt-cache') || 'null'); } catch (e) {}
      if (cached && cached.date === todayKey() && cached.city === city && cached.data) {
        applyTimings(cached.data);
        showError('تعذّر تحديث المواقيت الآن، ويتم عرض مواقيت محفوظة من اليوم. تأكد من اتصالك بالإنترنت وحاول لاحقاً.');
      } else {
        state.timings = null;
        renderPrayerGrid();
        updateNextPrayer();
        showError('تعذّر تحميل مواقيت الصلاة الآن. تأكد من اتصالك بالإنترنت ثم اضغط «إعادة المحاولة».');
      }
    });
}

function applyTimings(data) {
  state.timings = data.timings;
  $('errorBox').hidden = true;
  renderDates(data);
  renderPrayerGrid();
  updateNextPrayer();
}

function showError(msg) {
  $('errorText').textContent = msg;
  $('errorBox').hidden = false;
}

function renderDates(data) {
  try {
    var g = data.date.gregorian;
    var gregMonth = GREG_MONTHS[g.month.en] || g.month.en;
    $('gregDate').textContent = g.day + ' ' + gregMonth + ' ' + g.year;
  } catch (e) {
    var now = new Date();
    $('gregDate').textContent = now.toLocaleDateString('ar-EG', {
      day: 'numeric', month: 'long', year: 'numeric'
    });
  }
  try {
    var h = data.date.hijri;
    $('hijriDate').textContent = h.day + ' ' + h.month.ar + ' ' + h.year + ' هـ';
    $('weekday').textContent = h.weekday.ar;
  } catch (e) {
    $('hijriDate').textContent = '—';
    $('weekday').textContent = new Date().toLocaleDateString('ar-EG', { weekday: 'long' });
  }
}

/* ---------- Prayer grid & next prayer ---------- */

function renderPrayerGrid() {
  var grid = $('prayersGrid');
  grid.innerHTML = '';
  PRAYERS.forEach(function (p) {
    var card = document.createElement('div');
    card.className = 'prayer-card' + (state.nextKey === p.key ? ' next' : '');
    card.id = 'prayer-' + p.key;
    var time = state.timings ? formatTime12(state.timings[p.key]) : '—';
    card.innerHTML =
      (state.nextKey === p.key ? '<span class="next-badge">القادمة</span>' : '') +
      '<div class="prayer-name">' + p.name + '</div>' +
      '<div class="prayer-time">' + time + '</div>';
    grid.appendChild(card);
  });
}

function computeNext() {
  if (!state.timings) {
    state.nextKey = null;
    state.nextDate = null;
    return;
  }
  var now = new Date();
  var nowMins = now.getHours() * 60 + now.getMinutes();
  var best = null;

  PRAYERS.forEach(function (p) {
    if (!p.isPrayer) return;
    var mins = toMinutes(state.timings[p.key]);
    if (mins === null || isNaN(mins)) return;
    if (mins > nowMins && (!best || mins < best.mins)) {
      best = { key: p.key, name: p.name, mins: mins, dayOffset: 0 };
    }
  });

  if (!best) {
    // All prayers passed: next is Fajr tomorrow
    var fajrMins = toMinutes(state.timings.Fajr);
    best = { key: 'Fajr', name: 'الفجر', mins: fajrMins, dayOffset: 1 };
  }

  state.nextKey = best.key;
  var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + best.dayOffset,
    Math.floor(best.mins / 60), best.mins % 60, 0);
  state.nextDate = d;
}

function updateNextPrayer() {
  computeNext();
  var nameEl = $('nextPrayerName');
  var timeEl = $('nextPrayerTime');
  var cdEl = $('countdown');

  if (!state.nextKey || !state.nextDate) {
    nameEl.textContent = '—';
    timeEl.textContent = '—';
    cdEl.textContent = '--:--:--';
    return;
  }

  var p = null;
  PRAYERS.forEach(function (x) { if (x.key === state.nextKey) p = x; });
  nameEl.textContent = 'صلاة ' + p.name;
  timeEl.textContent = 'الأذان ' + formatTime12(state.timings[state.nextKey]);

  var diff = Math.max(0, Math.floor((state.nextDate - new Date()) / 1000));
  var h = Math.floor(diff / 3600);
  var m = Math.floor((diff % 3600) / 60);
  var s = diff % 60;
  cdEl.textContent = pad(h) + ':' + pad(m) + ':' + pad(s);

  // Re-render highlight only when the next prayer changed
  var cards = document.querySelectorAll('.prayer-card');
  var changed = false;
  cards.forEach(function (card) {
    var isNext = card.id === 'prayer-' + state.nextKey;
    if (isNext !== card.classList.contains('next')) changed = true;
  });
  if (changed) renderPrayerGrid();
}

/* ================= Azkar ================= */

var AZKAR = {
  morning: [
    {
      id: 'm-kursi', title: 'آية الكرسي', count: 1,
      text: 'اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ وَلَا يَئُودُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيمُ',
      fadl: 'من قالها حين يصبح أُجير من الجن حتى يمسي — سورة البقرة، الآية 255'
    },
    {
      id: 'm-ikhlas', title: 'سورة الإخلاص', count: 3,
      text: 'قُلْ هُوَ اللَّهُ أَحَدٌ، اللَّهُ الصَّمَدُ، لَمْ يَلِدْ وَلَمْ يُولَدْ، وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ',
      fadl: 'من قالها ثلاثاً حين يصبح وحين يمسي كفته من كل شيء'
    },
    {
      id: 'm-falaq', title: 'سورة الفلق', count: 3,
      text: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ، مِن شَرِّ مَا خَلَقَ، وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ، وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ، وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ',
      fadl: 'من قالها ثلاثاً حين يصبح وحين يمسي كفته من كل شيء'
    },
    {
      id: 'm-nas', title: 'سورة الناس', count: 3,
      text: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ، مَلِكِ النَّاسِ، إِلَهِ النَّاسِ، مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ، الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ، مِنَ الْجِنَّةِ وَالنَّاسِ',
      fadl: 'من قالها ثلاثاً حين يصبح وحين يمسي كفته من كل شيء'
    },
    {
      id: 'm-asbahna', title: 'دعاء الصباح', count: 1,
      text: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ',
      fadl: 'دعاء الصباح من أذكار الصباح'
    },
    {
      id: 'm-bika', title: 'اللهم بك أصبحنا', count: 1,
      text: 'اللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ',
      fadl: 'دعاء الصباح'
    },
    {
      id: 'm-sayyid', title: 'سيد الاستغفار', count: 1,
      text: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
      fadl: 'من قالها موقناً بها حين يصبح فمات من يومه دخل الجنة'
    },
    {
      id: 'm-raditu', title: 'رضيت بالله رباً', count: 3,
      text: 'رَضِيتُ بِاللَّهِ رَبًّا وَبِالْإِسْلَامِ دِينًا وَبِمُحَمَّدٍ ﷺ نَبِيًّا',
      fadl: 'من قالها حين يصبح وحين يمسي كان حقاً على الله أن يرضيه'
    },
    {
      id: 'm-bismillah', title: 'بسم الله الذي لا يضر', count: 3,
      text: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
      fadl: 'من قالها ثلاثاً لم تصبه فجأة بلاء'
    },
    {
      id: 'm-aouthu', title: 'أعوذ بكلمات الله التامات', count: 3,
      text: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
      fadl: 'لم تضره شيء'
    },
    {
      id: 'm-subhan', title: 'سبحان الله وبحمده', count: 100,
      text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
      fadl: 'من قالها مئة مرة حُطت خطاياه وإن كانت مثل زبد البحر'
    },
    {
      id: 'm-tahlil', title: 'لا إله إلا الله وحده', count: 100,
      text: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
      fadl: 'كانت له عدل عشر رقاب وكُتبت له مئة حسنة ومُحيت عنه مئة سيئة'
    }
  ],
  evening: [
    {
      id: 'e-kursi', title: 'آية الكرسي', count: 1,
      text: 'اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ وَلَا يَئُودُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيمُ',
      fadl: 'من قالها حين يمسي أُجير من الجن حتى يصبح — سورة البقرة، الآية 255'
    },
    {
      id: 'e-ikhlas', title: 'سورة الإخلاص', count: 3,
      text: 'قُلْ هُوَ اللَّهُ أَحَدٌ، اللَّهُ الصَّمَدُ، لَمْ يَلِدْ وَلَمْ يُولَدْ، وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ',
      fadl: 'من قالها ثلاثاً حين يصبح وحين يمسي كفته من كل شيء'
    },
    {
      id: 'e-falaq', title: 'سورة الفلق', count: 3,
      text: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ، مِن شَرِّ مَا خَلَقَ، وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ، وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ، وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ',
      fadl: 'من قالها ثلاثاً حين يصبح وحين يمسي كفته من كل شيء'
    },
    {
      id: 'e-nas', title: 'سورة الناس', count: 3,
      text: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ، مَلِكِ النَّاسِ، إِلَهِ النَّاسِ، مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ، الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ، مِنَ الْجِنَّةِ وَالنَّاسِ',
      fadl: 'من قالها ثلاثاً حين يصبح وحين يمسي كفته من كل شيء'
    },
    {
      id: 'e-amsayna', title: 'دعاء المساء', count: 1,
      text: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ',
      fadl: 'دعاء المساء من أذكار المساء'
    },
    {
      id: 'e-bika', title: 'اللهم بك أمسينا', count: 1,
      text: 'اللَّهُمَّ بِكَ أَمْسَيْنَا وَبِكَ أَصْبَحْنَا وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ الْمَصِيرُ',
      fadl: 'دعاء المساء'
    },
    {
      id: 'e-sayyid', title: 'سيد الاستغفار', count: 1,
      text: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
      fadl: 'من قالها موقناً بها حين يمسي فمات من ليلته دخل الجنة'
    },
    {
      id: 'e-raditu', title: 'رضيت بالله رباً', count: 3,
      text: 'رَضِيتُ بِاللَّهِ رَبًّا وَبِالْإِسْلَامِ دِينًا وَبِمُحَمَّدٍ ﷺ نَبِيًّا',
      fadl: 'من قالها حين يصبح وحين يمسي كان حقاً على الله أن يرضيه'
    },
    {
      id: 'e-bismillah', title: 'بسم الله الذي لا يضر', count: 3,
      text: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
      fadl: 'من قالها ثلاثاً لم تصبه فجأة بلاء'
    },
    {
      id: 'e-aouthu', title: 'أعوذ بكلمات الله التامات', count: 3,
      text: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
      fadl: 'لم تضره شيء'
    },
    {
      id: 'e-subhan', title: 'سبحان الله وبحمده', count: 100,
      text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
      fadl: 'من قالها مئة مرة حُطت خطاياه وإن كانت مثل زبد البحر'
    },
    {
      id: 'e-tahlil', title: 'لا إله إلا الله وحده', count: 100,
      text: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
      fadl: 'كانت له عدل عشر رقاب وكُتبت له مئة حسنة ومُحيت عنه مئة سيئة'
    }
  ]
};

var activeTab = 'morning';
var COUNTS_KEY = 'azkar-counts-v1';

/* Counts are stored per day: { date: 'YYYY-M-D', counts: { id: n } } */
function loadCounts() {
  try {
    var saved = JSON.parse(localStorage.getItem(COUNTS_KEY) || 'null');
    if (saved && saved.date === todayKey() && saved.counts) return saved.counts;
  } catch (e) { /* ignore */ }
  return {};
}

function saveCounts(counts) {
  try {
    localStorage.setItem(COUNTS_KEY, JSON.stringify({ date: todayKey(), counts: counts }));
  } catch (e) { /* ignore */ }
}

var counts = loadCounts();

function renderAzkar() {
  var list = $('azkarList');
  list.innerHTML = '';
  AZKAR[activeTab].forEach(function (d) {
    var done = (counts[d.id] || 0) >= d.count;

    var card = document.createElement('div');
    card.className = 'dhikr' + (done ? ' done' : '');
    card.id = 'dhikr-' + d.id;

    var head = document.createElement('div');
    head.className = 'dhikr-head';

    var title = document.createElement('span');
    title.className = 'dhikr-title';
    title.textContent = d.title + (done ? ' ✓' : '');
    head.appendChild(title);

    var reset = document.createElement('button');
    reset.className = 'dhikr-reset';
    reset.type = 'button';
    reset.textContent = 'إعادة';
    reset.addEventListener('click', function (ev) {
      ev.stopPropagation();
      counts[d.id] = 0;
      saveCounts(counts);
      renderAzkar();
    });
    head.appendChild(reset);
    card.appendChild(head);

    var text = document.createElement('p');
    text.className = 'dhikr-text';
    text.textContent = d.text;
    card.appendChild(text);

    if (d.fadl) {
      var fadl = document.createElement('p');
      fadl.className = 'dhikr-fadl';
      fadl.textContent = d.fadl;
      card.appendChild(fadl);
    }

    var foot = document.createElement('div');
    foot.className = 'dhikr-foot';

    var btn = document.createElement('button');
    btn.className = 'count-btn' + (done ? ' done-state' : '');
    btn.type = 'button';
    btn.textContent = (counts[d.id] || 0) + ' / ' + d.count;
    btn.setAttribute('aria-label', 'اضغط للعد: ' + d.title);
    btn.addEventListener('click', function () {
      var cur = counts[d.id] || 0;
      if (cur < d.count) {
        counts[d.id] = cur + 1;
        saveCounts(counts);
        renderAzkar();
      }
    });
    foot.appendChild(btn);

    var progWrap = document.createElement('div');
    progWrap.className = 'progress-wrap';
    var pct = Math.min(100, Math.round(((counts[d.id] || 0) / d.count) * 100));
    progWrap.innerHTML =
      '<div class="progress-bar"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="progress-text">' +
      (done ? 'تم بحمد الله ✓' : 'اضغط على الدائرة للعد — تبقّى ' + (d.count - (counts[d.id] || 0)) + ' من ' + d.count) +
      '</div>';
    foot.appendChild(progWrap);

    card.appendChild(foot);
    list.appendChild(card);
  });
}

function setTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.tab').forEach(function (t) {
    t.classList.toggle('active', t.getAttribute('data-tab') === tab);
  });
  renderAzkar();
}

/* ================= Init ================= */

document.addEventListener('DOMContentLoaded', function () {
  loadCityFromStorage();

  $('citySelect').addEventListener('change', function () {
    $('customCity').hidden = this.value !== '__custom';
    if (this.value !== '__custom') $('customCity').value = '';
  });

  function currentSelection() {
    var sel = $('citySelect');
    if (sel.value === '__custom') {
      var custom = $('customCity').value.trim();
      return custom ? { value: custom, label: custom } : null;
    }
    return { value: sel.value, label: CITY_LABELS[sel.value] || sel.value };
  }

  $('loadBtn').addEventListener('click', function () {
    var c = currentSelection();
    if (!c) {
      showError('اكتب اسم المدينة بالإنجليزية أولاً، مثل: Tanta');
      return;
    }
    fetchTimings(c.value, c.label);
  });

  $('retryBtn').addEventListener('click', function () {
    fetchTimings(state.city, state.cityLabel);
  });

  document.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () { setTab(t.getAttribute('data-tab')); });
  });

  $('resetAllBtn').addEventListener('click', function () {
    counts = {};
    saveCounts(counts);
    renderAzkar();
  });

  renderAzkar();
  fetchTimings(state.city, state.cityLabel);
  setInterval(updateNextPrayer, 1000);
});
