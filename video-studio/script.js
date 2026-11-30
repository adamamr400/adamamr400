'use strict';

/* ================= البيانات ================= */

const SCENE_ROLES = ['الافتتاحية / الخطاف', 'المشكلة', 'الرسالة', 'الحل / العبرة', 'الختام'];
const DEFAULT_DURATIONS = [5, 6, 5, 6, 5];
const DEFAULT_STYLES = ['cinematic', 'dramatic', 'islamic', 'emerald', 'sunset'];
const DEFAULT_EFFECTS = ['typewriter', 'slide', 'fade', 'kenburns', 'fade'];
const DEFAULT_IDEA = 'الصبر على الابتلاء — الابتلاء مش نهاية الطريق، ده اختبار من ربنا، وبعد كل عسر فيه يسر.';
const STORAGE_KEY = 'amr-video-studio-project-v1';

const STYLES = [
  { id: 'cinematic', name: 'سينمائي ذهبي',    bg: ['#0d1117', '#1a1207', '#3a2a08'], accent: '#e3b341', text: '#f5e9c8' },
  { id: 'neon',      name: 'نيون ليلي',       bg: ['#050510', '#0d0d2b', '#1b0f3b'], accent: '#00f0ff', text: '#eaf6ff' },
  { id: 'islamic',   name: 'إسلامي أخضر ذهبي', bg: ['#04160f', '#0b3d2e', '#14532d'], accent: '#e3b341', text: '#fdf6d8' },
  { id: 'retro',     name: 'ريترو',           bg: ['#2b1a12', '#5b3a1e', '#8a5a2b'], accent: '#ffcf5c', text: '#ffeec2' },
  { id: 'clean',     name: 'أبيض نظيف',       bg: ['#f8f9fa', '#e9ecef', '#dee2e6'], accent: '#2bb3a3', text: '#111827' },
  { id: 'sunset',    name: 'غروب',            bg: ['#1a0b2e', '#7b2d8b', '#ff7e5f'], accent: '#ffd166', text: '#fff3e0' },
  { id: 'ocean',     name: 'محيط',            bg: ['#02141f', '#0a4d68', '#088f8f'], accent: '#7dd3fc', text: '#e0f7ff' },
  { id: 'desert',    name: 'صحراء',           bg: ['#2a1a08', '#8a5a2b', '#d9a441'], accent: '#fff1a8', text: '#fff8e1' },
  { id: 'sky',       name: 'سماوي',           bg: ['#0b2545', '#13315c', '#3e92cc'], accent: '#a8d8ff', text: '#f0f8ff' },
  { id: 'pink',      name: 'وردي',            bg: ['#2b0a1e', '#7b2d5e', '#e75480'], accent: '#ffc2d4', text: '#fff0f5' },
  { id: 'dramatic',  name: 'أحمر درامي',      bg: ['#160404', '#4a0e0e', '#8b1a1a'], accent: '#ff6b6b', text: '#ffe8e8' },
  { id: 'emerald',   name: 'أخضر زمردي',      bg: ['#02120c', '#064e3b', '#10b981'], accent: '#a7f3d0', text: '#ecfdf5' }
];

const EFFECTS = [
  { id: 'fade',      name: 'تلاشي' },
  { id: 'slide',     name: 'انزلاق' },
  { id: 'kenburns',  name: 'تكبير بطيء' },
  { id: 'typewriter',name: 'طابعة' },
  { id: 'glitch',    name: 'جليتش' },
  { id: 'pixel',     name: 'بكسل' }
];

/* كل مؤثر بيرجع باراميترات الرسم من تقدّم المشهد t (من 0 لـ 1) */
const EFFECT_HANDLERS = {
  fade:       function (t) { return { alpha: smoothstep(0, 0.2, t) * (1 - smoothstep(0.85, 1, t)), dy: 0, zoom: 1, reveal: 1, glitch: false, pixel: 1 }; },
  slide:      function (t) { var p = easeOutCubic(Math.min(1, t * 2.2)); return { alpha: smoothstep(0, 0.3, t) * (1 - smoothstep(0.85, 1, t)), dy: (1 - p) * 110, zoom: 1, reveal: 1, glitch: false, pixel: 1 }; },
  kenburns:   function (t) { return { alpha: smoothstep(0, 0.25, t), dy: 0, zoom: 1 + 0.14 * t, reveal: 1, glitch: false, pixel: 1 }; },
  typewriter: function (t) { return { alpha: 1, dy: 0, zoom: 1, reveal: Math.min(1, t * 1.15), glitch: false, pixel: 1 }; },
  glitch:     function (t) { return { alpha: 1, dy: 0, zoom: 1, reveal: 1, glitch: true, pixel: 1 }; },
  pixel:      function (t) { var px = Math.round(26 - 25 * easeOutCubic(Math.min(1, t * 1.1))); return { alpha: 1, dy: 0, zoom: 1, reveal: 1, glitch: false, pixel: Math.max(1, px) }; }
};

const PROMPT_CATEGORIES = ['ديني', 'تحفيزي', 'قصة', 'إعلان', 'تعليمي', 'عاطفي'];

const PROMPTS = [
  { cat: 'ديني', title: 'الصبر على الابتلاء', text: 'الصبر على الابتلاء — الابتلاء مش نهاية الطريق، ده اختبار من ربنا بيختبر بيه صبرك وإيمانك، وبعد كل عسر فيه يسر.' },
  { cat: 'ديني', title: 'بر الوالدين', text: 'بر الوالدين طريقك للجنة ورضا الله — لا تقل لهما أف ولا تنهرهما، وقل لهما قولًا كريمًا.' },
  { cat: 'ديني', title: 'الرضا بقضاء الله', text: 'الرضا بقضاء الله — وعسى أن تكرهوا شيئًا وهو خير لكم، والله يعلم وأنتم لا تعلمون.' },
  { cat: 'ديني', title: 'الدنيا ليست دارنا', text: 'الدنيا ليست دارنا — لماذا أنت حزين؟ هل مُنعت الجنة؟ أم وُعدت بالنار؟ هوّن عليك، إنها الدنيا، أيام تمر.' },
  { cat: 'ديني', title: 'قيام الليل', text: 'قيام الليل شرف المؤمن — ركعتان في جوف الليل تفتح لك أبوابًا لا تفتحها ألف ركعة في النهار.' },
  { cat: 'ديني', title: 'التوبة والرجوع', text: 'التوبة والرجوع إلى الله — مهما بعدت، باب ربنا مفتوح، والتائب من الذنب كمن لا ذنب له.' },
  { cat: 'تحفيزي', title: 'لا تستسلم', text: 'لا تستسلم — كل اللي وصلوا كانوا في يوم مكانك، الفرق الوحيد إنهم كمّلوا وانت لسه واقف.' },
  { cat: 'تحفيزي', title: 'ابدأ من الصفر', text: 'ابدأ من الصفر — الصفر مش عيب، العيب إنك تفضل واقف مكانه وتتفرج على غيرك بيكبر.' },
  { cat: 'تحفيزي', title: 'النجاح عادة يومية', text: 'النجاح عادة يومية — مش خطوة كبيرة مرة واحدة، خطوات صغيرة كل يوم بتعمل الفرق الكبير.' },
  { cat: 'تحفيزي', title: 'ثق بنفسك', text: 'ثق بنفسك — لو انت مش مصدق في نفسك، محدش هيصدق فيك. انت أقوى من اللي انت فاكره.' },
  { cat: 'تحفيزي', title: 'الوقت أغلى ما تملك', text: 'الوقت أغلى ما تملك — الفلوس بترجع، والوقت اللي بيعدي مش بيرجع. استثمر وقتك صح.' },
  { cat: 'تحفيزي', title: 'الفشل بداية النجاح', text: 'الفشل بداية النجاح — كل فشل هو درس مدفوع تمنه، واللي بيتعلم من غلطه بيوصل أسرع.' },
  { cat: 'قصة', title: 'الأمانة بتكسب', text: 'الأمانة بتكسب — لقيت محفظة واقعة في الشارع، فيها فلوس كتير. أخدها ولا أرجّعها؟ الأمانة أحسن، صاحبها أكيد بيدوّر عليها.' },
  { cat: 'قصة', title: 'الوقت مع أهلك', text: 'الوقت مع أهلك أهم من الشغل — الشغل بيخلص، بس اللحظات مع اللي بتحبهم لو راحت مش بترجع.' },
  { cat: 'قصة', title: 'الصدق ينجي', text: 'الصدق ينجي — كذبة صغيرة ممكن تكبر وتدمر كل حاجة، والصدق حتى لو صعب، آخره نجاة.' },
  { cat: 'قصة', title: 'جارك أولى بالمعروف', text: 'جارك أولى بالمعروف — طبق صغير من أكلك لجيرانك ممكن يفتح قلوب ويبني محبة سنين.' },
  { cat: 'قصة', title: 'الصبر مفتاح الفرج', text: 'الصبر مفتاح الفرج — ما ضاقت إلا لتُفرج، واصبر فإن الفرج قريب، وإن الله مع الصابرين.' },
  { cat: 'قصة', title: 'الكلمة الطيبة', text: 'الكلمة الطيبة صدقة — كلمة حلوة في وقتها ممكن تغيّر يوم إنسان كامل، وممكن تنقذ حياة.' },
  { cat: 'إعلان', title: 'اشتراك IPTV لافا ووينك', text: 'اشترك في لافا أو وينك — آلاف القنوات والأفلام بجودة 4K، أسعار تبدأ من 200 جنيه، تواصل واتساب للاشتراك.' },
  { cat: 'إعلان', title: 'تخفيضات نهاية الأسبوع', text: 'تخفيضات نهاية الأسبوع — خصومات كبيرة لفترة محدودة، والكمية محدودة. اطلب دلوقتي قبل ما العرض يخلص.' },
  { cat: 'إعلان', title: 'منتج جديد وصل', text: 'منتج جديد وصل — جودة أعلى، سعر أقل، وتجربة مختلفة تمامًا. جرّبه بنفسك واحكم.' },
  { cat: 'إعلان', title: 'عرض لفترة محدودة', text: 'عرض لفترة محدودة — اشترك سنة واحصل على شهر هدية، العرض ساري لحد نهاية الشهر فقط.' },
  { cat: 'إعلان', title: 'خدمة التوصيل السريع', text: 'خدمة التوصيل السريع — طلبك يوصلك لباب البيت في نفس اليوم، والدفع عند الاستلام.' },
  { cat: 'إعلان', title: 'ضمان سنتين', text: 'ضمان سنتين — اشتري وانت مطمن، لو حصل أي عطل بنصلحه أو نبدله مجانًا خلال سنتين.' },
  { cat: 'تعليمي', title: 'كيف تتعلم البرمجة', text: 'كيف تتعلم البرمجة — مش لازم تكون عبقري، لازم بس تبدأ. ساعة واحدة في اليوم لمدة 3 شهور تغيّر حياتك.' },
  { cat: 'تعليمي', title: 'التصوير بالموبايل', text: 'أساسيات التصوير بالموبايل — الإضاءة أهم من الكاميرا، ونظّف العدسة، وصوّر من زاوية منخفضة.' },
  { cat: 'تعليمي', title: 'إدارة وقتك بذكاء', text: 'إدارة وقتك بذكاء — اكتب أهم 3 حاجات كل صبح، وخلصهم قبل أي حاجة تانية، وسيب الباقي لبكرة.' },
  { cat: 'تعليمي', title: 'ابدأ قناة يوتيوب', text: 'كيف تبدأ قناة يوتيوب — موبايلك كفاية، فكرة واضحة، واستمرارية. أول 10 فيديوهات للتعلم مش للشهرة.' },
  { cat: 'تعليمي', title: 'تعلم الإنجليزية', text: 'تعلم اللغة الإنجليزية — 10 كلمات كل يوم، وفيلم بترجمة إنجليزية، وبعد 6 شهور هتتفاجئ بنفسك.' },
  { cat: 'تعليمي', title: 'أسرار الإكسل', text: 'أسرار الإكسل — 5 معادلات بس بتوفر عليك ساعات شغل كل أسبوع: SUM و VLOOKUP و IF و COUNTIF و PivotTable.' },
  { cat: 'عاطفي', title: 'حب الأم', text: 'حب الأم — مفيش حب في الدنيا زي حب الأم، دعوة منها بتفتح أبواب السما، ورضاها طريق الجنة.' },
  { cat: 'عاطفي', title: 'فراق الأحبة', text: 'فراق الأحبة — اللي بيروح مش بينتهي من قلوبنا، بيعيش في ذكرياتنا ودعواتنا.' },
  { cat: 'عاطفي', title: 'الصداقة الحقيقية', text: 'الصداقة الحقيقية — الصديق الحقيقي مش اللي يضحك معاك، اللي يقف جنبك وانت واقع.' },
  { cat: 'عاطفي', title: 'الشوق للوطن', text: 'الشوق للوطن — الغربة بتعلّمك إن الوطن مش مكان، الوطن ريحة وناس وذكريات.' },
  { cat: 'عاطفي', title: 'لحظة فرح', text: 'لحظة فرح — الفرح الحقيقي مش في الفلوس، في لحظة بسيطة مع اللي بتحبهم من غير هم.' },
  { cat: 'عاطفي', title: 'دعاء ليلة الجمعة', text: 'دعاء ليلة الجمعة — اللهم في ليلة الجمعة ارزقنا فرحة تنسينا كل هم، وراحة تطمن قلوبنا.' }
];

/* ================= أدوات مساعدة (منطق نقي) ================= */

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function easeOutCubic(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
function smoothstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function hexOk(c) { return typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c); }
function formatTime(sec) {
  sec = Math.max(0, Math.round(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
function getStyle(id) {
  for (var i = 0; i < STYLES.length; i++) { if (STYLES[i].id === id) return STYLES[i]; }
  return STYLES[0];
}
function getEffect(id) {
  for (var i = 0; i < EFFECTS.length; i++) { if (EFFECTS[i].id === id) return EFFECTS[i]; }
  return EFFECTS[0];
}

/* ================= نانو بنانا (Google Gemini) — محرك ثاني للخلفيات ================= */
/* المفتاح بيتحفظ في localStorage في متصفح المستخدم بس،
   ومش بيتبعت لأي حد غير واجهة جوجل البرمجية (generativelanguage.googleapis.com).
   نفس أسماء مفاتيح التخزين في استوديو الصور، فالمفتاح المحفوظ هناك يشتغل هنا. */
var NANO_KEY = 'amrNanoBananaKey';
var NANO_ENGINE_KEY = 'amrImageEngine';
var NANO_MODEL_KEY = 'amrNanoBananaModel';
var NANO_MODELS = [
  { id: 'gemini-2.5-flash-image', label: 'Nano Banana — الأصلي (1K)' },
  { id: 'gemini-3.1-flash-image-preview', label: 'Nano Banana 2 — الأحدث' }
];
var NANO_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
var NANO_BG_ASPECT = '9:16';
var NANO_NO_KEY_MSG = '🍌 عشان تستخدم نانو بنانا، احفظ مفتاح Google AI Studio الأول — افتح Google AI Studio واضغط «Get API key» والصق المفتاح هنا. المفتاح بيتحفظ في متصفحك بس، ومش بيتبعت لأي حد غير جوجل.';

function getSavedNanoKey() {
  try { return (localStorage.getItem(NANO_KEY) || '').trim(); } catch (e) { return ''; }
}
function saveNanoKey(key) {
  try { localStorage.setItem(NANO_KEY, (key || '').trim()); return true; } catch (e) { return false; }
}
function getNanoEngine() {
  try { return localStorage.getItem(NANO_ENGINE_KEY) === 'nanobanana' ? 'nanobanana' : 'pollinations'; }
  catch (e) { return 'pollinations'; }
}
function setNanoEngine(engine) {
  try { localStorage.setItem(NANO_ENGINE_KEY, engine === 'nanobanana' ? 'nanobanana' : 'pollinations'); } catch (e) {}
}
function getNanoModel() {
  try {
    var m = localStorage.getItem(NANO_MODEL_KEY) || '';
    return NANO_MODELS.some(function (x) { return x.id === m; }) ? m : NANO_MODELS[0].id;
  } catch (e) { return NANO_MODELS[0].id; }
}
function setNanoModel(model) {
  try { localStorage.setItem(NANO_MODEL_KEY, model); } catch (e) {}
}
/* بناء طلب نانو بنانا — منطق نقي قابل للاختبار */
function buildNanoBananaRequest(prompt, model, apiKey, aspectRatio) {
  return {
    url: NANO_API_BASE + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(apiKey),
    body: {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: aspectRatio } }
    }
  };
}
/* استخراج الصورة من رد جوجل — منطق نقي قابل للاختبار */
function parseNanoBananaImage(json) {
  if (!json || !json.candidates || !json.candidates.length) return null;
  var parts = (json.candidates[0].content && json.candidates[0].content.parts) || [];
  for (var i = 0; i < parts.length; i++) {
    var d = parts[i] && parts[i].inlineData;
    if (d && d.data) return { mime: d.mimeType || 'image/png', base64: d.data };
  }
  return null;
}
/* رسالة عربية ودودة + نص جوجل الأصلي — منطق نقي قابل للاختبار */
function friendlyNanoBananaError(json, status) {
  var raw = (json && json.error && json.error.message) || '';
  var msg = '';
  if (/API key not valid|API_KEY_INVALID/i.test(raw)) {
    msg = 'المفتاح اللي حفظته مش صحيح — اتأكد إنك نسخت المفتاح كامل من Google AI Studio، أو اعمل مفتاح جديد.';
  } else if (status === 429 || /quota|RESOURCE_EXHAUSTED|rate limit/i.test(raw)) {
    msg = 'وصلت لحدّ الاستخدام المجاني في نانو بنانا — استنى شوية وجرّب تاني، أو فعّل الفوترة في Google AI Studio لو عايز حدّ أعلى. ولو مستعجل، اضغط «جرّب المحرك المجاني».';
  } else if (/billing/i.test(raw)) {
    msg = 'الطلب ده محتاج تفعيل الفوترة في حساب Google — من غير فوترة، جرّب المحرك المجاني.';
  } else if (/safety|blocked|SAFETY/i.test(raw)) {
    msg = 'جوجل رفضت الوصف ده بسبب فلتر الأمان — جرّب وصف تاني بصياغة مختلفة.';
  } else {
    msg = 'حصلت مشكلة في نانو بنانا — جرّب تاني، أو استخدم المحرك المجاني.';
  }
  return { message: msg, raw: raw };
}
var bgEngine = getNanoEngine();
var bgNanoModel = getNanoModel();
/* خطاف اختبار فقط — عشان الاختبارات الآلية توصل للدوال النقية */
if (typeof globalThis !== 'undefined') {
  globalThis.__nanoBanana = {
    buildNanoBananaRequest: buildNanoBananaRequest,
    parseNanoBananaImage: parseNanoBananaImage,
    friendlyNanoBananaError: friendlyNanoBananaError,
    getSavedNanoKey: getSavedNanoKey,
    saveNanoKey: saveNanoKey,
    getNanoEngine: getNanoEngine,
    setNanoEngine: setNanoEngine,
    getNanoModel: getNanoModel,
    setNanoModel: setNanoModel,
    NANO_MODELS: NANO_MODELS,
    NANO_NO_KEY_MSG: NANO_NO_KEY_MSG,
    NANO_BG_ASPECT: NANO_BG_ASPECT
  };
}

var sceneSeq = 0;
function newSceneId() { sceneSeq++; return 'scene-' + sceneSeq + '-' + Date.now().toString(36); }

function makeScene(role, text, index) {
  return {
    id: newSceneId(),
    role: role,
    text: String(text || '').trim(),
    duration: DEFAULT_DURATIONS[index] || 5,
    style: DEFAULT_STYLES[index] || 'cinematic',
    effect: DEFAULT_EFFECTS[index] || 'fade',
    bgMode: 'gradient',
    bgPrompt: '',
    bgUrl: '',
    bgImage: null
  };
}

function splitIdeaSegments(idea) {
  var parts = String(idea).split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
  parts = parts.reduce(function (acc, p) {
    return acc.concat(p.split(/[.!؟!]+/).map(function (s) { return s.trim(); }).filter(Boolean));
  }, []);
  if (parts.length < 3) {
    parts = parts.reduce(function (acc, p) {
      return acc.concat(p.split(/،/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 1; }));
    }, []);
  }
  return parts.filter(Boolean);
}

function chunkArray(arr, n) {
  var groups = [];
  for (var i = 0; i < n; i++) groups.push([]);
  arr.forEach(function (item, i) {
    groups[Math.min(n - 1, Math.floor(i / arr.length * n))].push(item);
  });
  return groups;
}

function templateLine(role, idea) {
  var short = String(idea || '').slice(0, 60);
  if (role === 'الافتتاحية / الخطاف') return 'اسمع الكلام ده كويس… ممكن يغيّر يومك كله.';
  if (role === 'المشكلة') return 'المشكلة إننا بنعيش في دوّامة… وبننسى اللي يهم فعلًا.';
  if (role === 'الرسالة') return 'الرسالة واضحة: ' + short;
  if (role === 'الحل / العبرة') return 'الحل يبدأ بخطوة واحدة… خدها النهاردة.';
  return 'شارك الفيديو ده… يمكن يفرّج همّ حد.';
}

/* تقسيم الفكرة لمشاهد (1–5) — منطق نقي قابل للاختبار */
function breakdownIdea(idea) {
  var clean = String(idea || '').trim();
  if (!clean) return defaultScenes();
  var segments = splitIdeaSegments(clean);
  var scenes = [];
  if (segments.length >= 5) {
    var groups = chunkArray(segments, 5);
    groups.forEach(function (g, i) {
      scenes.push(makeScene(SCENE_ROLES[i], g.join(' '), i));
    });
  } else {
    segments.forEach(function (seg, i) {
      scenes.push(makeScene(SCENE_ROLES[i], seg, i));
    });
    for (var i = segments.length; i < 5; i++) {
      scenes.push(makeScene(SCENE_ROLES[i], templateLine(SCENE_ROLES[i], clean), i));
    }
  }
  return scenes.slice(0, 5).filter(function (s) { return s.text.length > 0; });
}

function defaultScenes() { return breakdownIdea(DEFAULT_IDEA); }

function totalDuration(scenes) {
  return scenes.reduce(function (sum, s) { return sum + (Number(s.duration) || 0); }, 0);
}

/* تقسيم النص لسطور حسب عرض الكانفس — التشكيل العربي بيتم داخل الكانفس نفسه */
function wrapText(ctx, text, maxWidth) {
  var words = String(text || '').split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  var lines = [];
  var line = '';
  words.forEach(function (w) {
    var test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  });
  if (line) lines.push(line);
  return lines;
}

/* ================= الحالة ================= */

var state = { idea: DEFAULT_IDEA, scenes: defaultScenes() };
var playState = { playing: false, elapsed: 0, rafId: 0, lastTs: 0 };
var exportState = { recording: false, recorder: null, chunks: [], mime: '' };
var bgImages = new Map(); /* sceneId -> HTMLImageElement */
var stageEl = null;
var stageCtx = null;
var pixelCanvas = null;
var pixelSmall = null;
var saveTimer = 0;

/* ================= التعليق الصوتي (من الميكروفون) ================= */

/* التسجيلات بتتحفظ في الذاكرة بس (blob URLs) — مش في localStorage،
   لأنها كبيرة وبتعدّي سعته. لو اتقفلت الصفحة، التسجيلات بتتمسح. */
var narrations = new Map(); /* sceneId -> { blob, url, duration, mime } */
var recSession = { status: 'idle', sceneId: null, startedAt: 0, recorder: null, stream: null, chunks: [], timerId: 0 };
var voiceMuted = false;
var previewAudio = null;
var previewAudioSceneId = null;
var soloNarrAudio = null;
var soloNarrSceneId = null;
var speakingSceneId = null;
var exportAudio = { ctx: null, dest: null, el: null, sceneId: null };

/* إزاحة الصوت داخل المشهد: فين المفروض يكون الصوت عند لحظة elapsed — منطق نقي */
function audioOffsetForScene(elapsed, sceneStart, duration) {
  return clamp(elapsed - sceneStart, 0, Math.max(0, duration || 0));
}
function recordingElapsed() {
  if (recSession.status !== 'recording') return 0;
  return Math.max(0, (Date.now() - recSession.startedAt) / 1000);
}
function narrationStatusText(scene) {
  if (recSession.status === 'recording' && recSession.sceneId === scene.id) {
    return '🔴 جارٍ التسجيل… ' + formatTime(recordingElapsed());
  }
  var n = narrations.get(scene.id);
  if (n) return '✅ تم تسجيل تعليق (' + formatTime(n.duration) + ') — هيتضاف للفيديو عند التصدير';
  return 'مفيش تعليق مسجّل للمشهد ده بعد';
}
function pickAudioMime() {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
  var cands = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  for (var i = 0; i < cands.length; i++) {
    try { if (MediaRecorder.isTypeSupported(cands[i])) return cands[i]; } catch (e) {}
  }
  return '';
}
function getAudioContextCtor() {
  if (typeof AudioContext !== 'undefined') return AudioContext;
  if (typeof window !== 'undefined' && window.AudioContext) return window.AudioContext;
  if (typeof window !== 'undefined' && window.webkitAudioContext) return window.webkitAudioContext;
  return null;
}
function ensureExportAudioGraph() {
  if (exportAudio.ctx && exportAudio.dest) return exportAudio.dest;
  var Ctor = getAudioContextCtor();
  if (!Ctor) return null;
  try {
    exportAudio.ctx = new Ctor();
    exportAudio.dest = exportAudio.ctx.createMediaStreamDestination();
    if (exportAudio.ctx.resume) exportAudio.ctx.resume().catch(function () {});
    return exportAudio.dest;
  } catch (e) { return null; }
}
/* دمج تراكات الفيديو من الكانفس مع تراكات الصوت — منطق نقي قابل للاختبار */
function buildExportStream(canvasStream, audioStream) {
  var tracks = [];
  if (canvasStream && canvasStream.getVideoTracks) tracks = tracks.concat(canvasStream.getVideoTracks());
  if (audioStream && audioStream.getAudioTracks) tracks = tracks.concat(audioStream.getAudioTracks());
  return new MediaStream(tracks);
}

/* ================= الحفظ والتحميل ================= */

function saveProject() {
  try {
    var data = JSON.stringify({ idea: state.idea, scenes: state.scenes });
    localStorage.setItem(STORAGE_KEY, data);
    setSaveStatus('💾 تم الحفظ');
  } catch (e) {
    /* الصور المرفوعة كبيرة وتعدّي سعة localStorage — احفظ من غيرها */
    try {
      var light = state.scenes.map(function (s) {
        var c = Object.assign({}, s);
        c.bgImage = null;
        return c;
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ idea: state.idea, scenes: light }));
      setSaveStatus('💾 تم الحفظ (من غير الصور المرفوعة)');
    } catch (e2) {
      setSaveStatus('⚠️ تعذّر الحفظ التلقائي');
    }
  }
}
function saveProjectSoon() {
  setSaveStatus('💾 جارٍ الحفظ…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveProject, 600);
}
function setSaveStatus(msg) {
  if (typeof document === 'undefined') return;
  var el = document.getElementById('saveStatus');
  if (el) el.textContent = msg;
}
function loadProject() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    var data = JSON.parse(raw);
    if (!data || !Array.isArray(data.scenes) || !data.scenes.length) return false;
    state.idea = data.idea || '';
    state.scenes = data.scenes.slice(0, 5).map(function (s, i) {
      return {
        id: s.id || newSceneId(),
        role: s.role || SCENE_ROLES[i] || 'مشهد',
        text: String(s.text || ''),
        duration: clamp(Number(s.duration) || 5, 3, 8),
        style: getStyle(s.style).id,
        effect: getEffect(s.effect).id,
        bgMode: s.bgMode || 'gradient',
        bgPrompt: s.bgPrompt || '',
        bgUrl: s.bgUrl || '',
        bgImage: s.bgImage || null
      };
    });
    /* إعادة تحميل صور الخلفيات المحفوظة */
    state.scenes.forEach(function (s) {
      var src = s.bgImage || s.bgUrl;
      if (src) {
        loadImage(src).then(function (img) { bgImages.set(s.id, img); drawFrame(playState.elapsed); }).catch(function () {});
      }
    });
    return true;
  } catch (e) { return false; }
}
function resetProject() {
  if (!window.confirm('هتمسح المشروع الحالي وتبدأ من جديد؟')) return;
  try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
  state.idea = DEFAULT_IDEA;
  state.scenes = defaultScenes();
  bgImages.clear();
  clearNarrations();
  playState.elapsed = 0;
  playState.playing = false;
  var ideaEl = document.getElementById('ideaInput');
  if (ideaEl) ideaEl.value = state.idea;
  renderScenes();
  drawFrame(0);
  updatePlayerUI();
  saveProject();
}

/* ================= الرسم على الكانفس ================= */

function loadImage(src) {
  return new Promise(function (resolve, reject) {
    if (typeof Image === 'undefined') { reject(new Error('no Image')); return; }
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () { resolve(img); };
    img.onerror = function () { reject(new Error('load failed')); };
    img.src = src;
  });
}

function drawCover(ctx, img, W, H, zoom) {
  var s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * (zoom || 1);
  var dw = img.naturalWidth * s, dh = img.naturalHeight * s;
  ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
}

function drawGlitchText(ctx, lines, startY, lineHeight, style, t) {
  var W = 1080;
  var seed = Math.floor(t * 24);
  var jx = ((Math.sin(seed * 12.9898) * 43758.5453) % 1) * 10 - 5;
  ctx.save();
  ctx.fillStyle = '#ff2d55'; ctx.globalAlpha = 0.4;
  lines.forEach(function (ln, i) { ctx.fillText(ln, W / 2 + jx + 9, startY + i * lineHeight); });
  ctx.fillStyle = '#00e5ff'; ctx.globalAlpha = 0.4;
  lines.forEach(function (ln, i) { ctx.fillText(ln, W / 2 + jx - 9, startY + i * lineHeight); });
  ctx.fillStyle = style.text; ctx.globalAlpha = 1;
  lines.forEach(function (ln, i) { ctx.fillText(ln, W / 2 + jx, startY + i * lineHeight); });
  ctx.globalAlpha = 0.18; ctx.fillStyle = style.accent;
  for (var b = 0; b < 3; b++) {
    var y = ((seed * 137 + b * 311) % 1800) + 60;
    ctx.fillRect(60, y, W - 120, 6 + b * 4);
  }
  ctx.restore();
}

function drawPixelatedText(ctx, lines, startY, lineHeight, style, px) {
  if (!pixelCanvas || !pixelSmall) return;
  var W = 1080, H = 1920;
  var pctx = pixelCanvas.getContext('2d');
  pctx.clearRect(0, 0, W, H);
  pctx.direction = 'rtl'; pctx.textAlign = 'center';
  pctx.font = ctx.font;
  pctx.fillStyle = style.text;
  lines.forEach(function (ln, i) { pctx.fillText(ln, W / 2, startY + i * lineHeight); });
  var sw = Math.max(2, Math.floor(W / px)), sh = Math.max(2, Math.floor(H / px));
  var sctx = pixelSmall.getContext('2d');
  pixelSmall.width = sw; pixelSmall.height = sh;
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(pixelCanvas, 0, 0, sw, sh);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pixelSmall, 0, 0, W, H);
  ctx.restore();
}

function drawScene(ctx, scene, t) {
  var W = 1080, H = 1920;
  var style = getStyle(scene.style);
  var handler = EFFECT_HANDLERS[scene.effect] || EFFECT_HANDLERS.fade;
  var p = handler(t);
  ctx.save();
  ctx.clearRect(0, 0, W, H);

  /* الخلفية */
  var img = bgImages.get(scene.id);
  if (scene.bgMode !== 'gradient' && img && img.complete && img.naturalWidth) {
    drawCover(ctx, img, W, H, p.zoom || 1);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, W, H);
  } else {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    style.bg.forEach(function (c, i) { g.addColorStop(i / (style.bg.length - 1), c); });
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    var rg = ctx.createRadialGradient(W / 2, H * 0.32, 40, W / 2, H * 0.32, 720);
    rg.addColorStop(0, style.accent + '2e');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  }

  /* إطار ذهبي */
  ctx.strokeStyle = style.accent;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.globalAlpha = 1;

  /* عنوان المشهد */
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.font = '600 44px "Noto Kufi Arabic", sans-serif';
  ctx.fillStyle = style.accent;
  ctx.globalAlpha = 0.9;
  ctx.fillText(scene.role, W / 2, 160);
  ctx.globalAlpha = 1;

  /* نص المشهد */
  var fontSize = 76;
  ctx.font = '700 ' + fontSize + 'px "Noto Kufi Arabic", "Noto Naskh Arabic", sans-serif';
  var displayLines;
  if (scene.effect === 'typewriter') {
    var words = String(scene.text).split(/\s+/).filter(Boolean);
    var n = Math.max(1, Math.ceil((p.reveal || 0) * words.length));
    displayLines = wrapText(ctx, words.slice(0, n).join(' '), 880);
  } else {
    displayLines = wrapText(ctx, scene.text, 880);
  }
  var lineHeight = 108;
  var blockH = displayLines.length * lineHeight;
  var startY = H / 2 - blockH / 2 + fontSize * 0.35 + (p.dy || 0);

  if (scene.effect === 'pixel' && p.pixel > 1) {
    drawPixelatedText(ctx, displayLines, startY, lineHeight, style, p.pixel);
  } else if (scene.effect === 'glitch' && p.glitch) {
    drawGlitchText(ctx, displayLines, startY, lineHeight, style, t);
  } else {
    ctx.globalAlpha = (p.alpha == null ? 1 : p.alpha);
    ctx.fillStyle = style.text;
    displayLines.forEach(function (ln, i) { ctx.fillText(ln, W / 2, startY + i * lineHeight); });
    ctx.globalAlpha = 1;
    /* مؤشر الطابعة */
    if (scene.effect === 'typewriter' && (p.reveal || 0) < 1 && Math.floor(t * 10) % 2 === 0) {
      var lastLine = displayLines[displayLines.length - 1] || '';
      var lw = ctx.measureText(lastLine).width;
      ctx.fillStyle = style.accent;
      ctx.fillRect(W / 2 + lw / 2 + 12, startY + (displayLines.length - 1) * lineHeight - fontSize * 0.6, 10, fontSize * 0.7);
    }
  }

  /* شريط تقدّم المشهد */
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(90, H - 130, W - 180, 10);
  ctx.fillStyle = style.accent;
  ctx.fillRect(90, H - 130, (W - 180) * clamp(t, 0, 1), 10);

  ctx.restore();
}

function sceneAt(elapsed) {
  var acc = 0;
  for (var i = 0; i < state.scenes.length; i++) {
    var d = Number(state.scenes[i].duration) || 5;
    if (elapsed < acc + d || i === state.scenes.length - 1) {
      return { index: i, scene: state.scenes[i], t: clamp((elapsed - acc) / d, 0, 1), start: acc };
    }
    acc += d;
  }
  return { index: 0, scene: state.scenes[0], t: 0, start: 0 };
}

function drawFrame(elapsed) {
  if (!stageCtx || !state.scenes.length) return;
  var info = sceneAt(elapsed);
  drawScene(stageCtx, info.scene, info.t);
}

/* ================= التشغيل ================= */

function nowMs() {
  return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
}
function raf(cb) {
  if (typeof requestAnimationFrame !== 'undefined') return requestAnimationFrame(cb);
  return 0;
}
function caf(id) {
  if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(id);
}

function tick(ts) {
  if (!playState.playing) return;
  var dt = (ts - playState.lastTs) / 1000;
  playState.lastTs = ts;
  playState.elapsed += dt;
  var total = totalDuration(state.scenes);
  if (playState.elapsed >= total) {
    playState.elapsed = total;
    drawFrame(total);
    updatePlayerUI();
    stopPlayback(true);
    return;
  }
  drawFrame(playState.elapsed);
  updatePlayerUI();
  if (exportState.recording) syncExportAudio();
  playState.rafId = raf(tick);
}

function play() {
  var total = totalDuration(state.scenes);
  if (playState.elapsed >= total) playState.elapsed = 0;
  /* صوت الجهاز للمعاينة مينفعش يشتغل مع المعاينة — وقّفه */
  if (typeof speechSynthesis !== 'undefined') { try { speechSynthesis.cancel(); } catch (e) {} }
  if (speakingSceneId) { var sid = speakingSceneId; speakingSceneId = null; refreshNarrationBlock(sid); }
  playState.playing = true;
  playState.lastTs = nowMs();
  playState.rafId = raf(tick);
  updatePlayerUI();
}
function pause() {
  playState.playing = false;
  caf(playState.rafId);
  stopExportAudio();
  updatePlayerUI();
}
function stopPlayback(finished) {
  playState.playing = false;
  caf(playState.rafId);
  stopExportAudio();
  if (exportState.recording && exportState.recorder) {
    var rec = exportState.recorder;
    setTimeout(function () { try { rec.stop(); } catch (e) {} }, 300);
  }
  updatePlayerUI();
  if (finished) setPlayBtn('▶️ تشغيل');
}
function setPlayBtn(label) {
  var b = document.getElementById('playBtn');
  if (b) b.textContent = label;
}
function updatePlayerUI() {
  var total = totalDuration(state.scenes);
  var bar = document.getElementById('progressBar');
  if (bar && document.activeElement !== bar) bar.value = String(Math.round(total ? (playState.elapsed / total) * 1000 : 0));
  var tl = document.getElementById('timeLabel');
  if (tl) tl.textContent = formatTime(playState.elapsed);
  var tot = document.getElementById('totalLabel');
  if (tot) tot.textContent = '/ ' + formatTime(total);
  var info = sceneAt(playState.elapsed);
  var sl = document.getElementById('sceneLabel');
  if (sl) sl.textContent = '• المشهد ' + (info.index + 1) + ' من ' + state.scenes.length + ' — ' + info.scene.role;
  setPlayBtn(playState.playing ? '⏸ إيقاف مؤقت' : '▶️ تشغيل');
  if (exportState.recording) {
    setExportStatus('🎬 جارٍ التسجيل… ' + formatTime(playState.elapsed) + ' / ' + formatTime(total));
  }
  syncSceneAudio();
}

/* ================= التصدير ================= */

function pickMimeType() {
  if (typeof MediaRecorder === 'undefined') return '';
  var candidates = [
    'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm'
  ];
  for (var i = 0; i < candidates.length; i++) {
    try { if (MediaRecorder.isTypeSupported(candidates[i])) return candidates[i]; } catch (e) {}
  }
  return '';
}
function setExportStatus(msg, isError) {
  var el = document.getElementById('exportStatus');
  if (el) {
    el.textContent = msg;
    el.classList.toggle('error', !!isError);
  }
}
function exportVideo() {
  if (exportState.recording) return;
  if (!stageEl || !stageEl.captureStream) {
    setExportStatus('⚠️ المتصفح ده مش بيدعم تصدير الفيديو من الكانفس. جرّب جوجل كروم.', true);
    return;
  }
  if (typeof MediaRecorder === 'undefined') {
    setExportStatus('⚠️ المتصفح ده مش بيدعم تسجيل الفيديو. جرّب جوجل كروم.', true);
    return;
  }
  var mime = pickMimeType();
  var stream = stageEl.captureStream(30);
  /* لو فيه تعليقات مسجّلة، ادمج تراك صوت مع تراك الفيديو عشان الصوت يدخل في الملف */
  if (narrations.size > 0) {
    var dest = ensureExportAudioGraph();
    if (dest && dest.stream) {
      try { stream = buildExportStream(stream, dest.stream); } catch (e) {}
    }
  }
  var rec;
  try {
    rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 8000000 } : { videoBitsPerSecond: 8000000 });
  } catch (e) {
    setExportStatus('⚠️ تعذّر بدء التسجيل في المتصفح ده.', true);
    return;
  }
  exportState.chunks = [];
  exportState.recorder = rec;
  exportState.mime = mime;
  exportState.recording = true;
  var dl = document.getElementById('downloadLink');
  if (dl) dl.hidden = true;
  var btn = document.getElementById('exportBtn');
  if (btn) btn.disabled = true;
  rec.ondataavailable = function (e) { if (e.data && e.data.size) exportState.chunks.push(e.data); };
  rec.onstop = function () { finishExport(); };
  rec.start(250);
  playState.elapsed = 0;
  setExportStatus('🎬 جارٍ التسجيل…');
  play();
}
function finishExport() {
  exportState.recording = false;
  stopExportAudio();
  var btn = document.getElementById('exportBtn');
  if (btn) btn.disabled = false;
  var mime = exportState.mime || 'video/webm';
  var ext = mime.indexOf('mp4') !== -1 ? 'mp4' : 'webm';
  try {
    var blob = new Blob(exportState.chunks, { type: mime });
    var url = URL.createObjectURL(blob);
    var dl = document.getElementById('downloadLink');
    if (dl) {
      dl.href = url;
      dl.download = 'amr-studio-01.' + ext;
      dl.hidden = false;
    }
    var mb = (blob.size / 1024 / 1024).toFixed(1);
    setExportStatus('✅ الفيديو جاهز! اضغط «تحميل الفيديو» — ' + ext.toUpperCase() + ' • ' + mb + ' MB');
  } catch (e) {
    setExportStatus('⚠️ التسجيل خلص بس تعذّر تجهيز ملف التحميل.', true);
  }
}

/* ================= تسجيل التعليق الصوتي ================= */

function setNarrStatus(sceneId, msg, isError) {
  if (typeof document === 'undefined') return;
  var card = document.querySelector('[data-scene="' + sceneId + '"]');
  if (!card) return;
  var elx = card.querySelector('.narr-status');
  if (elx) {
    elx.textContent = msg;
    elx.classList.toggle('error', !!isError);
  }
}
function setTtsStatus(sceneId, msg, isError) {
  if (typeof document === 'undefined') return;
  var card = document.querySelector('[data-scene="' + sceneId + '"]');
  if (!card) return;
  var elx = card.querySelector('.tts-status');
  if (elx) {
    elx.textContent = msg;
    elx.classList.toggle('error', !!isError);
  }
}
function refreshNarrationBlock(sceneId) {
  if (typeof document === 'undefined') return;
  var card = document.querySelector('[data-scene="' + sceneId + '"]');
  if (!card) return;
  var scene = null;
  state.scenes.forEach(function (s) { if (s.id === sceneId) scene = s; });
  if (!scene) return;
  renderNarrationBlock(card, scene);
}

async function beginNarrationRecording(sceneId) {
  if (recSession.status === 'recording') {
    setNarrStatus(sceneId, '⏺️ فيه تسجيل شغّال في مشهد تاني — وقّفه الأول', true);
    return false;
  }
  if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setNarrStatus(sceneId, '⚠️ المتصفح ده مش بيدعم التسجيل من الميكروفون. جرّب جوجل كروم.', true);
    return false;
  }
  var stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    var msg = '⚠️ لازم تسمح بالميكروفون عشان تسجّل التعليق — فعّله من إعدادات المتصفح وحاول تاني.';
    if (e && e.name === 'NotFoundError') msg = '⚠️ مفيش ميكروفون متوفر على الجهاز ده.';
    setNarrStatus(sceneId, msg, true);
    return false;
  }
  var mime = pickAudioMime();
  var recorder;
  try {
    recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
  } catch (e) {
    try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e2) {}
    setNarrStatus(sceneId, '⚠️ تعذّر بدء التسجيل في المتصفح ده.', true);
    return false;
  }
  recSession = { status: 'recording', sceneId: sceneId, startedAt: Date.now(), recorder: recorder, stream: stream, chunks: [], timerId: 0 };
  recorder.ondataavailable = function (ev) { if (ev.data && ev.data.size) recSession.chunks.push(ev.data); };
  recorder.onstop = function () { finishNarrationRecording(); };
  try {
    recorder.start(250);
  } catch (e) {
    cancelNarrationRecording();
    return false;
  }
  recSession.timerId = setInterval(function () { refreshNarrationBlock(sceneId); }, 500);
  refreshNarrationBlock(sceneId);
  return true;
}
function stopNarrationRecording() {
  if (recSession.status !== 'recording' || !recSession.recorder) return;
  clearInterval(recSession.timerId);
  try { recSession.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
  try { recSession.recorder.stop(); } catch (e) { cancelNarrationRecording(); }
}
function finishNarrationRecording() {
  var s = recSession;
  clearInterval(s.timerId);
  var sceneId = s.sceneId;
  var duration = Math.max(0.5, (Date.now() - s.startedAt) / 1000);
  var blob = null, url = '';
  try {
    var mime = (s.recorder && s.recorder.mimeType) || pickAudioMime() || 'audio/webm';
    blob = new Blob(s.chunks, { type: mime });
    url = (typeof URL !== 'undefined' && URL.createObjectURL) ? URL.createObjectURL(blob) : '';
  } catch (e) {}
  if (blob && url) {
    var old = narrations.get(sceneId);
    if (old && old.url && typeof URL !== 'undefined' && URL.revokeObjectURL) {
      try { URL.revokeObjectURL(old.url); } catch (e) {}
    }
    narrations.set(sceneId, { blob: blob, url: url, duration: duration, mime: blob.type || 'audio/webm' });
  }
  recSession = { status: 'idle', sceneId: null, startedAt: 0, recorder: null, stream: null, chunks: [], timerId: 0 };
  refreshNarrationBlock(sceneId);
}
function cancelNarrationRecording() {
  var s = recSession;
  clearInterval(s.timerId);
  try { if (s.recorder && s.recorder.state !== 'inactive') s.recorder.stop(); } catch (e) {}
  try { if (s.stream) s.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
  var sceneId = s.sceneId;
  recSession = { status: 'idle', sceneId: null, startedAt: 0, recorder: null, stream: null, chunks: [], timerId: 0 };
  if (sceneId) refreshNarrationBlock(sceneId);
}
function deleteNarration(sceneId) {
  var n = narrations.get(sceneId);
  if (n && n.url && typeof URL !== 'undefined' && URL.revokeObjectURL) {
    try { URL.revokeObjectURL(n.url); } catch (e) {}
  }
  narrations.delete(sceneId);
  if (previewAudioSceneId === sceneId) stopPreviewAudio();
  if (exportAudio.sceneId === sceneId) stopExportAudio();
  refreshNarrationBlock(sceneId);
}
function clearNarrations() {
  narrations.forEach(function (n) {
    if (n.url && typeof URL !== 'undefined' && URL.revokeObjectURL) {
      try { URL.revokeObjectURL(n.url); } catch (e) {}
    }
  });
  narrations.clear();
  stopPreviewAudio();
  stopExportAudio();
  if (recSession.status === 'recording') cancelNarrationRecording();
}

/* تشغيل تعليق مشهد واحد منفردًا (زر «اسمع التعليق») */
function toggleSoloNarration(sceneId) {
  if (soloNarrAudio && !soloNarrAudio.paused && soloNarrSceneId === sceneId) {
    try { soloNarrAudio.pause(); } catch (e) {}
    soloNarrAudio = null;
    soloNarrSceneId = null;
    refreshNarrationBlock(sceneId);
    return;
  }
  var n = narrations.get(sceneId);
  if (!n || typeof Audio === 'undefined') return;
  stopPreviewAudio();
  if (typeof speechSynthesis !== 'undefined') { try { speechSynthesis.cancel(); } catch (e) {} }
  speakingSceneId = null;
  soloNarrAudio = new Audio(n.url);
  soloNarrSceneId = sceneId;
  soloNarrAudio.onended = function () {
    soloNarrAudio = null;
    soloNarrSceneId = null;
    refreshNarrationBlock(sceneId);
  };
  soloNarrAudio.play().catch(function () {
    soloNarrAudio = null;
    soloNarrSceneId = null;
  });
  refreshNarrationBlock(sceneId);
}

/* ================= مزامنة صوت المعاينة مع المشاهد ================= */

function stopPreviewAudio() {
  if (previewAudio) { try { previewAudio.pause(); } catch (e) {} previewAudio = null; }
  previewAudioSceneId = null;
}
function syncSceneAudio() {
  if (!state.scenes.length) { stopPreviewAudio(); return; }
  var info = sceneAt(playState.elapsed);
  var n = narrations.get(info.scene.id);
  if (!playState.playing || voiceMuted || !n) { stopPreviewAudio(); return; }
  if (previewAudio && previewAudioSceneId === info.scene.id) {
    var target = audioOffsetForScene(playState.elapsed, info.start, n.duration);
    if (Math.abs((previewAudio.currentTime || 0) - target) > 0.6) {
      try { previewAudio.currentTime = target; } catch (e) {}
    }
    if (previewAudio.paused) previewAudio.play().catch(function () {});
    return;
  }
  stopPreviewAudio();
  if (typeof Audio === 'undefined') return;
  var a = new Audio(n.url);
  a.currentTime = audioOffsetForScene(playState.elapsed, info.start, n.duration);
  previewAudio = a;
  previewAudioSceneId = info.scene.id;
  a.onended = function () {
    if (previewAudio === a) { previewAudio = null; previewAudioSceneId = null; }
  };
  a.play().catch(function () { previewAudio = null; previewAudioSceneId = null; });
}
function toggleMute() {
  voiceMuted = !voiceMuted;
  if (voiceMuted) stopPreviewAudio();
  if (typeof document === 'undefined') return;
  var b = document.getElementById('muteBtn');
  if (b) b.textContent = voiceMuted ? '🔇 التعليق مكتوم' : '🔊 صوت التعليق';
}

/* ================= مزامنة صوت التصدير (يدخل في ملف الفيديو) ================= */

function stopExportAudio() {
  if (exportAudio.el) { try { exportAudio.el.pause(); } catch (e) {} exportAudio.el = null; }
  exportAudio.sceneId = null;
}
function syncExportAudio() {
  if (!exportState.recording) { stopExportAudio(); return; }
  var info = sceneAt(playState.elapsed);
  var n = narrations.get(info.scene.id);
  if (!playState.playing || !n || !exportAudio.dest) { stopExportAudio(); return; }
  if (exportAudio.el && exportAudio.sceneId === info.scene.id) {
    var target = audioOffsetForScene(playState.elapsed, info.start, n.duration);
    if (Math.abs((exportAudio.el.currentTime || 0) - target) > 0.6) {
      try { exportAudio.el.currentTime = target; } catch (e) {}
    }
    if (exportAudio.el.paused) exportAudio.el.play().catch(function () {});
    return;
  }
  stopExportAudio();
  if (typeof Audio === 'undefined' || !exportAudio.ctx) return;
  var a = new Audio(n.url);
  try {
    var src = exportAudio.ctx.createMediaElementSource(a);
    src.connect(exportAudio.dest);
  } catch (e) { return; }
  a.currentTime = audioOffsetForScene(playState.elapsed, info.start, n.duration);
  exportAudio.el = a;
  exportAudio.sceneId = info.scene.id;
  a.play().catch(function () { exportAudio.el = null; exportAudio.sceneId = null; });
}

/* ================= صوت الجهاز للمعاينة فقط (مش بيتسجّل في الفيديو) ================= */

function findArabicVoice() {
  if (typeof speechSynthesis === 'undefined') return null;
  var voices = [];
  try { voices = speechSynthesis.getVoices() || []; } catch (e) {}
  for (var i = 0; i < voices.length; i++) {
    if (voices[i] && voices[i].lang && String(voices[i].lang).toLowerCase().indexOf('ar') === 0) return voices[i];
  }
  return null;
}
function toggleSpeakScene(scene) {
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') {
    setTtsStatus(scene.id, '⚠️ المتصفح ده مش بيدعم صوت الجهاز.', true);
    return;
  }
  if (speakingSceneId === scene.id) {
    try { speechSynthesis.cancel(); } catch (e) {}
    speakingSceneId = null;
    refreshNarrationBlock(scene.id);
    return;
  }
  var voice = findArabicVoice();
  if (!voice) {
    setTtsStatus(scene.id, '⚠️ جهازك مفيهوش صوت عربي — جرّب تسجّل بصوتك 🎙️', true);
    return;
  }
  try { speechSynthesis.cancel(); } catch (e) {}
  stopPreviewAudio();
  if (soloNarrAudio) { try { soloNarrAudio.pause(); } catch (e) {} soloNarrAudio = null; soloNarrSceneId = null; }
  var u = new SpeechSynthesisUtterance(scene.text);
  u.lang = voice.lang || 'ar-SA';
  u.voice = voice;
  u.rate = 0.95;
  u.onend = function () {
    if (speakingSceneId === scene.id) { speakingSceneId = null; refreshNarrationBlock(scene.id); }
  };
  u.onerror = function () {
    speakingSceneId = null;
    refreshNarrationBlock(scene.id);
  };
  speakingSceneId = scene.id;
  try { speechSynthesis.speak(u); } catch (e) { speakingSceneId = null; }
  refreshNarrationBlock(scene.id);
}

/* ================= صور الخلفيات ================= */

function setBgStatus(sceneId, msg, isError) {
  var card = document.querySelector('[data-scene="' + sceneId + '"]');
  if (!card) return;
  var el = card.querySelector('.bg-status');
  if (el) {
    el.textContent = msg;
    el.classList.toggle('error', !!isError);
  }
}
function updateBgThumb(sceneId, src) {
  var card = document.querySelector('[data-scene="' + sceneId + '"]');
  if (!card) return;
  var wrap = card.querySelector('.bg-thumb');
  var img = card.querySelector('.bg-thumb img');
  if (wrap && img && src) {
    img.src = src;
    wrap.hidden = false;
  }
}
function startRetryCountdown(sceneId, seconds) {
  var left = seconds;
  setBgStatus(sceneId, '⏳ الخدمة المجانية مشغولة — جرّب تاني بعد ' + left + ' ثانية');
  var timer = setInterval(function () {
    left--;
    if (left <= 0) {
      clearInterval(timer);
      setBgStatus(sceneId, '✅ جرّب دلوقتي — اضغط «توليد الصورة» تاني');
    } else {
      setBgStatus(sceneId, '⏳ الخدمة المجانية مشغولة — جرّب تاني بعد ' + left + ' ثانية');
    }
  }, 1000);
}
function generateBgImage(sceneId) {
  if (bgEngine === 'nanobanana') { generateBgImageNano(sceneId); return; }
  var scene = null;
  state.scenes.forEach(function (s) { if (s.id === sceneId) scene = s; });
  if (!scene) return;
  if (typeof fetch === 'undefined') {
    setBgStatus(sceneId, '⚠️ المتصفح ده مش بيدعم توليد الصور.', true);
    return;
  }
  var prompt = (scene.bgPrompt || '').trim() || scene.text;
  var seed = Math.floor(Math.random() * 100000);
  var url = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt) +
    '?width=1080&height=1920&nologo=true&model=flux&seed=' + seed;
  setBgStatus(sceneId, '⏳ جارٍ توليد الصورة… ممكن تاخد ثواني');
  fetch(url).then(function (res) {
    if (!res.ok) {
      if (res.status === 402) {
        var ra = 45;
        try { ra = parseInt(res.headers.get('Retry-After') || '45', 10) || 45; } catch (e) {}
        startRetryCountdown(sceneId, ra);
        return null;
      }
      throw new Error('HTTP ' + res.status);
    }
    return res.blob();
  }).then(function (blob) {
    if (!blob) return;
    var objUrl = URL.createObjectURL(blob);
    return loadImage(objUrl).then(function (img) {
      bgImages.set(sceneId, img);
      scene.bgUrl = url;
      scene.bgImage = null;
      updateBgThumb(sceneId, objUrl);
      setBgStatus(sceneId, '✅ الصورة جاهزة');
      saveProject();
      drawFrame(playState.elapsed);
    });
  }).catch(function () {
    setBgStatus(sceneId, '⚠️ حصلت مشكلة في التوليد — اتأكد من النت وحاول تاني', true);
  });
}
/* توليد خلفية بنانو بنانا (9:16) */
function generateBgImageNano(sceneId) {
  var scene = null;
  state.scenes.forEach(function (s) { if (s.id === sceneId) scene = s; });
  if (!scene) return;
  var apiKey = getSavedNanoKey();
  if (!apiKey) {
    setBgStatus(sceneId, NANO_NO_KEY_MSG, true);
    showBgFallback(true);
    return;
  }
  if (typeof fetch === 'undefined') {
    setBgStatus(sceneId, '⚠️ المتصفح ده مش بيدعم توليد الصور.', true);
    return;
  }
  var prompt = (scene.bgPrompt || '').trim() || scene.text;
  var req = buildNanoBananaRequest(prompt, bgNanoModel, apiKey, NANO_BG_ASPECT);
  setBgStatus(sceneId, '⏳ جارٍ توليد الصورة بنانو بنانا… ممكن تاخد ثواني');
  fetch(req.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req.body)
  })
    .then(function (res) {
      return res.text().then(function (txt) {
        var data = null;
        try { data = JSON.parse(txt); } catch (e) {}
        if (!res.ok) {
          var f = friendlyNanoBananaError(data, res.status);
          var err = new Error('nano-error');
          err.userMessage = f.message;
          err.rawText = f.raw;
          throw err;
        }
        var img = parseNanoBananaImage(data);
        if (!img) throw new Error('nano-no-image');
        return img;
      });
    })
    .then(function (img) {
      var byteChars = atob(img.base64);
      var bytes = new Uint8Array(byteChars.length);
      for (var i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i);
      var blob = new Blob([bytes], { type: img.mime });
      var objUrl = URL.createObjectURL(blob);
      return loadImage(objUrl).then(function (loaded) {
        bgImages.set(sceneId, loaded);
        scene.bgUrl = objUrl;
        scene.bgImage = null;
        updateBgThumb(sceneId, objUrl);
        setBgStatus(sceneId, '✅ الصورة جاهزة (نانو بنانا)');
        showBgFallback(false);
        saveProject();
        drawFrame(playState.elapsed);
      });
    })
    .catch(function (err) {
      if (err && err.userMessage) {
        setBgStatus(sceneId, err.userMessage + (err.rawText ? ' — رسالة جوجل: ' + err.rawText : ''), true);
      } else if (err && err.message === 'nano-no-image') {
        setBgStatus(sceneId, 'نانو بنانا رجّع رد من غير صورة — جرّب وصف تاني أو استخدم المحرك المجاني.', true);
      } else {
        setBgStatus(sceneId, '⚠️ حصلت مشكلة في التوليد — اتأكد من النت وحاول تاني', true);
      }
      showBgFallback(true);
    });
}
function showBgFallback(show) {
  if (typeof document === 'undefined') return;
  var b = document.getElementById('bgFallbackBtn');
  if (b) b.hidden = !show;
}
function handleBgUpload(sceneId, file) {
  if (!file) return;
  if (typeof FileReader === 'undefined') return;
  var reader = new FileReader();
  reader.onload = function () {
    var dataUrl = reader.result;
    loadImage(dataUrl).then(function (img) {
      var scene = null;
      state.scenes.forEach(function (s) { if (s.id === sceneId) scene = s; });
      if (!scene) return;
      bgImages.set(sceneId, img);
      scene.bgImage = dataUrl;
      scene.bgUrl = '';
      updateBgThumb(sceneId, dataUrl);
      setBgStatus(sceneId, '✅ الصورة اترفعت');
      saveProject();
      drawFrame(playState.elapsed);
    }).catch(function () {
      setBgStatus(sceneId, '⚠️ الصورة دي مش صالحة', true);
    });
  };
  reader.readAsDataURL(file);
}

/* ================= واجهة المشاهد ================= */

function el(tag, cls, text) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function optionEl(value, label) {
  var o = document.createElement('option');
  o.value = value;
  o.textContent = label;
  return o;
}

function renderScenes() {
  var list = document.getElementById('scenesList');
  if (!list) return;
  list.innerHTML = '';
  state.scenes.forEach(function (scene, index) {
    list.appendChild(sceneCard(scene, index));
  });
  var count = document.getElementById('sceneCount');
  if (count) count.textContent = '— ' + state.scenes.length + ' مشاهد • المدة الكلية ' + formatTime(totalDuration(state.scenes));
  var addBtn = document.getElementById('addSceneBtn');
  if (addBtn) addBtn.disabled = state.scenes.length >= 5;
}

function sceneCard(scene, index) {
  var card = el('div', 'scene-card');
  card.setAttribute('data-scene', scene.id);

  var head = el('div', 'scene-head');
  head.appendChild(el('span', 'scene-num', 'المشهد ' + (index + 1) + ' • ' + scene.role));
  var del = el('button', 'icon-btn', '✕');
  del.type = 'button';
  del.title = 'حذف المشهد';
  del.addEventListener('click', function () {
    if (state.scenes.length <= 1) return;
    deleteNarration(scene.id);
    state.scenes = state.scenes.filter(function (s) { return s.id !== scene.id; });
    bgImages.delete(scene.id);
    renderScenes();
    drawFrame(playState.elapsed);
    updatePlayerUI();
    saveProjectSoon();
  });
  head.appendChild(del);
  card.appendChild(head);

  var ta = el('textarea', 'scene-text');
  ta.rows = 2;
  ta.value = scene.text;
  ta.placeholder = 'نص المشهد…';
  ta.addEventListener('input', function () {
    scene.text = ta.value;
    drawFrame(playState.elapsed);
    saveProjectSoon();
  });
  card.appendChild(ta);

  var row = el('div', 'scene-row');
  var labDur = el('label', null, 'المدة');
  var selDur = document.createElement('select');
  selDur.className = 'scene-duration';
  for (var d = 3; d <= 8; d++) selDur.appendChild(optionEl(String(d), d + ' ثواني'));
  selDur.value = String(scene.duration);
  selDur.addEventListener('change', function () {
    scene.duration = clamp(Number(selDur.value) || 5, 3, 8);
    renderScenes();
    updatePlayerUI();
    saveProjectSoon();
  });
  labDur.appendChild(selDur);
  row.appendChild(labDur);

  var labStyle = el('label', null, 'الستايل');
  var selStyle = document.createElement('select');
  selStyle.className = 'scene-style';
  STYLES.forEach(function (st) { selStyle.appendChild(optionEl(st.id, st.name)); });
  selStyle.value = scene.style;
  selStyle.addEventListener('change', function () {
    scene.style = getStyle(selStyle.value).id;
    drawFrame(playState.elapsed);
    saveProjectSoon();
  });
  labStyle.appendChild(selStyle);
  row.appendChild(labStyle);

  var labFx = el('label', null, 'المؤثر');
  var selFx = document.createElement('select');
  selFx.className = 'scene-effect';
  EFFECTS.forEach(function (ef) { selFx.appendChild(optionEl(ef.id, ef.name)); });
  selFx.value = scene.effect;
  selFx.addEventListener('change', function () {
    scene.effect = getEffect(selFx.value).id;
    drawFrame(playState.elapsed);
    saveProjectSoon();
  });
  labFx.appendChild(selFx);
  row.appendChild(labFx);
  card.appendChild(row);

  /* نمط الخلفية */
  var bgMode = el('div', 'bg-mode');
  [['gradient', 'تدرج'], ['ai', 'صورة AI'], ['upload', 'رفع صورة']].forEach(function (pair) {
    var lab = el('label');
    var radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'bg-' + scene.id;
    radio.value = pair[0];
    radio.checked = scene.bgMode === pair[0];
    radio.addEventListener('change', function () {
      scene.bgMode = pair[0];
      syncBgPanels(card, scene);
      drawFrame(playState.elapsed);
      saveProjectSoon();
    });
    lab.appendChild(radio);
    lab.appendChild(document.createTextNode(' ' + pair[1]));
    bgMode.appendChild(lab);
  });
  card.appendChild(bgMode);

  var aiBox = el('div', 'bg-ai');
  var aiInput = el('input');
  aiInput.type = 'text';
  aiInput.className = 'bg-prompt';
  aiInput.placeholder = 'اوصف خلفية المشهد… (اختياري، لو فاضي هنستخدم نص المشهد)';
  aiInput.value = scene.bgPrompt || '';
  aiInput.addEventListener('input', function () { scene.bgPrompt = aiInput.value; saveProjectSoon(); });
  aiBox.appendChild(aiInput);
  var genBtn = el('button', 'btn small teal gen-bg', '🎨 توليد الصورة');
  genBtn.type = 'button';
  genBtn.addEventListener('click', function () { generateBgImage(scene.id); });
  aiBox.appendChild(genBtn);
  aiBox.appendChild(el('span', 'bg-status'));
  card.appendChild(aiBox);

  var upBox = el('div', 'bg-upload');
  var fileInput = el('input');
  fileInput.type = 'file';
  fileInput.className = 'bg-file';
  fileInput.accept = 'image/*';
  fileInput.addEventListener('change', function () {
    if (fileInput.files && fileInput.files[0]) handleBgUpload(scene.id, fileInput.files[0]);
  });
  upBox.appendChild(fileInput);
  card.appendChild(upBox);

  var thumb = el('div', 'bg-thumb');
  var thumbImg = el('img');
  thumbImg.alt = 'خلفية المشهد';
  thumb.appendChild(thumbImg);
  var thumbSrc = bgImages.get(scene.id) ? (bgImages.get(scene.id).src || '') : (scene.bgImage || '');
  if (thumbSrc) { thumbImg.src = thumbSrc; } else { thumb.hidden = true; }
  card.appendChild(thumb);

  /* التعليق الصوتي */
  renderNarrationBlock(card, scene);

  syncBgPanels(card, scene);
  return card;
}
function renderNarrationBlock(card, scene) {
  var old = card.querySelector('.narration');
  if (old) {
    if (typeof old.remove === 'function') old.remove();
    else if (old.parentNode) old.parentNode.removeChild(old);
  }
  var box = el('div', 'narration');
  var n = narrations.get(scene.id);
  var isRec = recSession.status === 'recording' && recSession.sceneId === scene.id;
  var isSpeaking = speakingSceneId === scene.id;
  var isSoloPlaying = soloNarrAudio && !soloNarrAudio.paused && soloNarrSceneId === scene.id;

  var row1 = el('div', 'narr-row');
  var recBtn = el('button', 'btn small ' + (isRec ? 'danger rec-btn recording' : 'gold rec-btn'), isRec ? '⏹️ إيقاف التسجيل' : '🎙️ سجّل التعليق');
  recBtn.type = 'button';
  recBtn.addEventListener('click', function () {
    if (recSession.status === 'recording' && recSession.sceneId === scene.id) stopNarrationRecording();
    else beginNarrationRecording(scene.id);
  });
  row1.appendChild(recBtn);
  if (n) {
    var playBtn = el('button', 'btn small ghost', isSoloPlaying ? '⏸ إيقاف الصوت' : '▶️ اسمع التعليق');
    playBtn.type = 'button';
    playBtn.addEventListener('click', function () { toggleSoloNarration(scene.id); });
    row1.appendChild(playBtn);
    var delNarr = el('button', 'btn small ghost', '🗑️ حذف التعليق');
    delNarr.type = 'button';
    delNarr.addEventListener('click', function () { deleteNarration(scene.id); });
    row1.appendChild(delNarr);
  }
  var status = el('span', 'narr-status', narrationStatusText(scene));
  if (isRec) status.classList.add('recording');
  row1.appendChild(status);
  box.appendChild(row1);

  var row2 = el('div', 'narr-row');
  var ttsBtn = el('button', 'btn small ghost', isSpeaking ? '⏹ إيقاف صوت الجهاز' : '🔊 اسمع بصوت الجهاز');
  ttsBtn.type = 'button';
  ttsBtn.addEventListener('click', function () { toggleSpeakScene(scene); });
  row2.appendChild(ttsBtn);
  row2.appendChild(el('span', 'tts-status', 'للمعاينة فقط — مش بيتسجّل في الفيديو'));
  box.appendChild(row2);

  card.appendChild(box);
}
function syncBgPanels(card, scene) {
  var ai = card.querySelector('.bg-ai');
  var up = card.querySelector('.bg-upload');
  if (ai) ai.hidden = scene.bgMode !== 'ai';
  if (up) up.hidden = scene.bgMode !== 'upload';
}

/* ================= مكتبة الأفكار ================= */

function renderPrompts(filter) {
  var catsEl = document.getElementById('promptCats');
  var grid = document.getElementById('promptGrid');
  if (!catsEl || !grid) return;
  catsEl.innerHTML = '';
  grid.innerHTML = '';
  var cats = ['الكل'].concat(PROMPT_CATEGORIES);
  cats.forEach(function (c) {
    var chip = el('button', 'chip' + ((filter || 'الكل') === c ? ' active' : ''), c);
    chip.type = 'button';
    chip.addEventListener('click', function () { renderPrompts(c); });
    catsEl.appendChild(chip);
  });
  var f = filter || 'الكل';
  PROMPTS.filter(function (p) { return f === 'الكل' || p.cat === f; }).forEach(function (p) {
    var card = el('div', 'prompt-card');
    card.appendChild(el('div', 'cat', p.cat));
    card.appendChild(el('div', 'title', p.title));
    card.addEventListener('click', function () {
      var ideaEl = document.getElementById('ideaInput');
      if (ideaEl) ideaEl.value = p.text;
      state.idea = p.text;
      saveProjectSoon();
      if (ideaEl && ideaEl.scrollIntoView) ideaEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (ideaEl) ideaEl.focus();
    });
    grid.appendChild(card);
  });
}

/* ================= التهيئة ================= */

function init() {
  stageEl = document.getElementById('stage');
  if (stageEl) stageCtx = stageEl.getContext('2d');
  if (typeof document !== 'undefined' && document.createElement) {
    pixelCanvas = document.createElement('canvas');
    pixelCanvas.width = 1080; pixelCanvas.height = 1920;
    pixelSmall = document.createElement('canvas');
  }
  var loaded = loadProject();
  var ideaEl = document.getElementById('ideaInput');
  if (ideaEl) {
    ideaEl.value = state.idea;
    ideaEl.addEventListener('input', function () {
      state.idea = ideaEl.value;
      saveProjectSoon();
    });
  }
  var bd = document.getElementById('breakdownBtn');
  if (bd) bd.addEventListener('click', function () {
    pause();
    state.idea = ideaEl ? ideaEl.value : state.idea;
    state.scenes = breakdownIdea(state.idea);
    bgImages.clear();
    clearNarrations();
    playState.elapsed = 0;
    renderScenes();
    drawFrame(0);
    updatePlayerUI();
    saveProject();
  });
  var np = document.getElementById('newProjectBtn');
  if (np) np.addEventListener('click', resetProject);
  var add = document.getElementById('addSceneBtn');
  if (add) add.addEventListener('click', function () {
    if (state.scenes.length >= 5) return;
    var i = state.scenes.length;
    state.scenes.push(makeScene(SCENE_ROLES[i] || 'مشهد', '', i));
    renderScenes();
    updatePlayerUI();
    saveProjectSoon();
  });
  var playBtn = document.getElementById('playBtn');
  if (playBtn) playBtn.addEventListener('click', function () {
    if (playState.playing) pause(); else play();
  });
  var muteBtn = document.getElementById('muteBtn');
  if (muteBtn) muteBtn.addEventListener('click', toggleMute);
  if (typeof speechSynthesis !== 'undefined' && speechSynthesis) {
    try { speechSynthesis.getVoices(); } catch (e) {}
    if ('onvoiceschanged' in speechSynthesis) {
      speechSynthesis.onvoiceschanged = function () { try { speechSynthesis.getVoices(); } catch (e) {} };
    }
  }
  var bar = document.getElementById('progressBar');
  if (bar) bar.addEventListener('input', function () {
    var total = totalDuration(state.scenes);
    playState.elapsed = (Number(bar.value) / 1000) * total;
    drawFrame(playState.elapsed);
    updatePlayerUI();
  });
  var ex = document.getElementById('exportBtn');
  if (ex) ex.addEventListener('click', exportVideo);

  /* محرك خلفيات AI: Pollinations أو نانو بنانا */
  var bgEnginesEl = document.getElementById('bgEngines');
  var bgNanoBox = document.getElementById('bgNanoBox');
  var bgNanoKeyInput = document.getElementById('bgNanoKeyInput');
  var bgSaveKeyBtn = document.getElementById('bgSaveKeyBtn');
  var bgClearKeyBtn = document.getElementById('bgClearKeyBtn');
  var bgKeyStatus = document.getElementById('bgKeyStatus');
  var bgNanoModelEl = document.getElementById('bgNanoModel');
  var bgFallbackBtn = document.getElementById('bgFallbackBtn');
  var bgEngineHint = document.getElementById('bgEngineHint');
  function syncBgEngineUI() {
    if (bgEnginesEl) {
      Array.prototype.forEach.call(bgEnginesEl.querySelectorAll('button'), function (b) {
        b.classList.toggle('active', b.getAttribute('data-bg-engine') === bgEngine);
      });
    }
    if (bgNanoBox) bgNanoBox.hidden = bgEngine !== 'nanobanana';
    if (bgEngineHint) {
      bgEngineHint.innerHTML = bgEngine === 'nanobanana'
        ? 'الصور بتتولد بنانو بنانا (Google Gemini) — جودة أعلى، بمفتاح مجاني من Google AI Studio بيتحفظ في متصفحك بس. لو المفتاح مش شغال أو وصلت للحدّ المجاني، هتظهر رسالة جوجل الأصلية وتقدر ترجع للمحرك المجاني بضغطة واحدة.'
        : 'الصور بتتولد من خدمة Pollinations المجانية — من غير حساب ولا مفتاح. الخدمة المجانية محدودة: حوالي <b>صورة كل ٤٥ ثانية</b>، ولو كانت مشغولة هتظهر لك رسالة وعدّاد انتظار قبل ما تحاول تاني.';
    }
  }
  function refreshBgKeyStatus() {
    if (!bgKeyStatus) return;
    bgKeyStatus.textContent = getSavedNanoKey()
      ? '✅ فيه مفتاح محفوظ في متصفحك — مش بيتبعت لأي حد غير جوجل.'
      : 'لسه محفظتش مفتاح — من غيره نانو بنانا مش هيشتغل.';
    bgKeyStatus.classList.remove('error');
  }
  if (bgEnginesEl) {
    bgEnginesEl.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-bg-engine]');
      if (!btn) return;
      bgEngine = btn.getAttribute('data-bg-engine') === 'nanobanana' ? 'nanobanana' : 'pollinations';
      setNanoEngine(bgEngine);
      syncBgEngineUI();
    });
  }
  if (bgSaveKeyBtn) {
    bgSaveKeyBtn.addEventListener('click', function () {
      var k = (bgNanoKeyInput.value || '').trim();
      if (!k) { bgKeyStatus.textContent = '⚠️ الصق المفتاح الأول.'; bgKeyStatus.classList.add('error'); return; }
      if (saveNanoKey(k)) { bgKeyStatus.textContent = '✅ المفتاح اتحفظ في متصفحك — مش بيتبعت لأي حد غير جوجل.'; bgKeyStatus.classList.remove('error'); }
      else { bgKeyStatus.textContent = '⚠️ تعذّر حفظ المفتاح في المتصفح ده.'; bgKeyStatus.classList.add('error'); }
    });
  }
  if (bgClearKeyBtn) {
    bgClearKeyBtn.addEventListener('click', function () {
      try { localStorage.removeItem(NANO_KEY); } catch (e) {}
      if (bgNanoKeyInput) bgNanoKeyInput.value = '';
      refreshBgKeyStatus();
    });
  }
  if (bgNanoModelEl) {
    bgNanoModelEl.value = bgNanoModel;
    bgNanoModelEl.addEventListener('change', function () {
      bgNanoModel = NANO_MODELS.some(function (x) { return x.id === bgNanoModelEl.value; })
        ? bgNanoModelEl.value : NANO_MODELS[0].id;
      bgNanoModelEl.value = bgNanoModel;
      setNanoModel(bgNanoModel);
    });
  }
  if (bgFallbackBtn) {
    bgFallbackBtn.addEventListener('click', function () {
      bgEngine = 'pollinations';
      setNanoEngine('pollinations');
      syncBgEngineUI();
      showBgFallback(false);
    });
  }
  if (bgNanoKeyInput) bgNanoKeyInput.value = getSavedNanoKey();
  syncBgEngineUI();
  refreshBgKeyStatus();

  renderPrompts('الكل');
  renderScenes();
  drawFrame(0);
  updatePlayerUI();
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { drawFrame(playState.elapsed); }).catch(function () {});
  }
  if (!loaded) saveProject();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}
