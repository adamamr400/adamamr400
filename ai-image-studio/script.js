// استوديو صور AI — Pollinations.ai (مجاني، من غير مفتاح API)
(function () {
  'use strict';

  var STYLES = {
    realistic: { label: 'واقعي', suffix: ', photorealistic, highly detailed, sharp focus, 8k' },
    anime: { label: 'أنمي', suffix: ', anime style, vibrant colors, detailed anime illustration' },
    cinematic: { label: 'سينمائي', suffix: ', cinematic lighting, dramatic, film still, epic composition' },
    render3d: { label: 'ثري دي', suffix: ', 3d render, octane render, soft studio lighting, high quality' },
    digital: { label: 'رسم رقمي', suffix: ', digital art, concept art, painterly, detailed' },
    islamic: { label: 'زخرفة إسلامية', suffix: ', islamic geometric art, intricate arabesque patterns, gold and teal, ornate' },
    fantasy: { label: 'فانتازيا', suffix: ', fantasy art, magical, epic, dreamlike, detailed' },
    cyberpunk: { label: 'سايبربانك', suffix: ', cyberpunk, neon lights, futuristic city, high tech, moody' }
  };

  var SIZES = {
    square: { label: 'مربع', width: 512, height: 512 },
    portrait: { label: 'طولي', width: 512, height: 768 },
    landscape: { label: 'عرضي', width: 768, height: 512 }
  };

  var HISTORY_KEY = 'aiStudioHistory';
  var LAST_KEY = 'aiStudioLast';
  var HISTORY_MAX = 12;

  /* ===== نانو بنانا (Google Gemini) — محرك ثاني بجودة أعلى ===== */
  /* المفتاح بيتحفظ في localStorage في متصفح المستخدم بس،
     ومش بيتبعت لأي حد غير واجهة جوجل البرمجية (generativelanguage.googleapis.com). */
  var NANO_KEY = 'amrNanoBananaKey';
  var NANO_ENGINE_KEY = 'amrImageEngine';
  var NANO_MODEL_KEY = 'amrNanoBananaModel';
  var NANO_MODELS = [
    { id: 'gemini-2.5-flash-image', label: 'Nano Banana — الأصلي (1K)' },
    { id: 'gemini-3.1-flash-image-preview', label: 'Nano Banana 2 — الأحدث' }
  ];
  var NANO_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
  var NANO_NO_KEY_MSG = '🍌 عشان تستخدم نانو بنانا، احفظ مفتاح Google AI Studio الأول — افتح Google AI Studio واضغط «Get API key» والصق المفتاح هنا. المفتاح بيتحفظ في متصفحك بس، ومش بيتبعت لأي حد غير جوجل.';

  function getSavedNanoKey() {
    try { return (localStorage.getItem(NANO_KEY) || '').trim(); } catch (e) { return ''; }
  }
  function saveNanoKey(key) {
    try { localStorage.setItem(NANO_KEY, (key || '').trim()); return true; } catch (e) { return false; }
  }
  /* ===== SDXL مجاني (OVHcloud) — محرك ثالث، بدون مفتاح خالص ===== */
  /* OVHcloud بيقدّم Stable Diffusion XL مجاناً من غير حساب ولا مفتاح،
     بحدّ صورتين في الدقيقة من نفس الشبكة (per IP)، وبيتقفل 10 فبراير 2027.
     من غير Authorization header، وCORS مفتوح (*). جرّبناه من هنا: النقطة
     شغالة وبترد 429 لما الـ IP المشترك يعدّي الحدّ — يعني على تليفون
     المستخدم (IP خاص بيه) المفروض يشتغل. أي فشل بيرجع لـ Pollinations. */
  var OVH_API_URL = 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/images/generations';
  var OVH_MODEL = 'stable-diffusion-xl-base-v10';
  var OVH_NO_KEY_MSG = '';
  function ovhSizeForSize(sizeKey) {
    if (sizeKey === 'portrait') return '768x1024';
    if (sizeKey === 'landscape') return '1024x768';
    return '1024x1024';
  }
  /* بناء طلب OVH SDXL — منطق نقي قابل للاختبار */
  function buildOvhRequest(prompt, sizeKey) {
    return {
      url: OVH_API_URL,
      body: { model: OVH_MODEL, prompt: prompt, size: ovhSizeForSize(sizeKey), n: 1, response_format: 'b64_json' }
    };
  }
  /* استخراج الصورة من رد OVH — منطق نقي قابل للاختبار */
  function parseOvhImage(json) {
    if (!json || !json.data || !json.data.length) return null;
    var d = json.data[0];
    if (d && d.b64_json) return { mime: 'image/png', base64: d.b64_json };
    if (d && d.url) return { url: d.url };
    return null;
  }
  /* رسالة عربية ودودة لخطأ OVH — منطق نقي قابل للاختبار */
  function friendlyOvhError(json, status) {
    var raw = (json && (json.message || json.error)) || '';
    if (status === 429) {
      return { message: 'وصلت لحدّ SDXL المجاني (صورتين في الدقيقة من نفس الشبكة) — استنى دقيقة وجرّب تاني، أو اضغط «جرّب المحرك المجاني» وكمّل بـ Pollinations دلوقتي.', raw: String(raw) };
    }
    return { message: 'حصلت مشكلة في محرك SDXL المجاني — جرّب تاني، أو استخدم المحرك المجاني.', raw: String(raw) };
  }
  function getNanoEngine() {
    try {
      var e = localStorage.getItem(NANO_ENGINE_KEY);
      return (e === 'nanobanana' || e === 'ovh' || e === 'pollinations') ? e : 'pollinations';
    }
    catch (e) { return 'pollinations'; }
  }
  function setNanoEngine(engine) {
    try { localStorage.setItem(NANO_ENGINE_KEY, (engine === 'nanobanana' || engine === 'ovh') ? engine : 'pollinations'); } catch (e) {}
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
  function nanoAspectForSize(sizeKey) {
    if (sizeKey === 'portrait') return '9:16';
    if (sizeKey === 'landscape') return '16:9';
    return '1:1';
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
  /* خطاف اختبار فقط — عشان الاختبارات الآلية توصل للدوال النقية */
  if (typeof globalThis !== 'undefined') {
    globalThis.__nanoBanana = {
      buildNanoBananaRequest: buildNanoBananaRequest,
      parseNanoBananaImage: parseNanoBananaImage,
      friendlyNanoBananaError: friendlyNanoBananaError,
      nanoAspectForSize: nanoAspectForSize,
      getSavedNanoKey: getSavedNanoKey,
      saveNanoKey: saveNanoKey,
      getNanoEngine: getNanoEngine,
      setNanoEngine: setNanoEngine,
      getNanoModel: getNanoModel,
      setNanoModel: setNanoModel,
      NANO_MODELS: NANO_MODELS,
      NANO_NO_KEY_MSG: NANO_NO_KEY_MSG,
      buildOvhRequest: buildOvhRequest,
      parseOvhImage: parseOvhImage,
      friendlyOvhError: friendlyOvhError,
      ovhSizeForSize: ovhSizeForSize,
      OVH_MODEL: OVH_MODEL
    };
  }

  var promptEl = document.getElementById('prompt');
  var generateBtn = document.getElementById('generateBtn');
  var resultCard = document.getElementById('resultCard');
  var loadingEl = document.getElementById('loading');
  var elapsedEl = document.getElementById('elapsed');
  var errorBox = document.getElementById('errorBox');
  var errorText = document.getElementById('errorText');
  var errorCountdown = document.getElementById('errorCountdown');
  var retryBtn = document.getElementById('retryBtn');
  var resultEl = document.getElementById('result');
  var resultImg = document.getElementById('resultImg');
  var metaPrompt = document.getElementById('metaPrompt');
  var metaStyle = document.getElementById('metaStyle');
  var metaSize = document.getElementById('metaSize');
  var metaSeed = document.getElementById('metaSeed');
  var downloadBtn = document.getElementById('downloadBtn');
  var variationBtn = document.getElementById('variationBtn');
  var historyGrid = document.getElementById('historyGrid');
  var emptyHistory = document.getElementById('emptyHistory');
  var clearHistoryBtn = document.getElementById('clearHistoryBtn');
  var enginesEl = document.getElementById('engines');
  var nanoBox = document.getElementById('nanoBox');
  var nanoKeyInput = document.getElementById('nanoKeyInput');
  var saveKeyBtn = document.getElementById('saveKeyBtn');
  var clearKeyBtn = document.getElementById('clearKeyBtn');
  var keyStatus = document.getElementById('keyStatus');
  var nanoModelEl = document.getElementById('nanoModel');
  var fallbackBtn = document.getElementById('fallbackBtn');
  var errorRaw = document.getElementById('errorRaw');
  var metaEngine = document.getElementById('metaEngine');
  var rateNote = document.getElementById('rateNote');

  var currentStyle = 'realistic';
  var currentSize = 'square';
  var currentEngine = getNanoEngine();
  var currentNanoModel = getNanoModel();
  var current = null; // {url, prompt, styleKey, sizeKey, seed, blob}
  var generating = false;
  var elapsedTimer = null;
  var countdownTimer = null;

  function randomSeed() { return Math.floor(Math.random() * 1000000); }

  function buildUrl(prompt, styleKey, sizeKey, seed) {
    var size = SIZES[sizeKey];
    var full = prompt + (STYLES[styleKey] ? STYLES[styleKey].suffix : '');
    return 'https://image.pollinations.ai/prompt/' + encodeURIComponent(full) +
      '?width=' + size.width + '&height=' + size.height +
      '&model=flux&seed=' + seed + '&nologo=true';
  }

  function show(el) { el.hidden = false; }
  function hide(el) { el.hidden = true; }

  function stopTimers() {
    if (elapsedTimer) { clearInterval(elapsedTimer); elapsedTimer = null; }
    if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
  }

  function loadHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); }
    catch (e) { return []; }
  }

  function saveHistory(list) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, HISTORY_MAX))); }
    catch (e) { /* storage full or unavailable — history is best-effort */ }
  }

  function renderHistory() {
    var list = loadHistory();
    historyGrid.innerHTML = '';
    emptyHistory.hidden = list.length > 0;
    list.forEach(function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'history-item';
      btn.title = item.prompt;
      var img = document.createElement('img');
      img.src = item.url;
      img.alt = item.prompt;
      img.loading = 'lazy';
      var p = document.createElement('p');
      p.textContent = item.prompt;
      btn.appendChild(img);
      btn.appendChild(p);
      btn.addEventListener('click', function () { showResult(item, null); });
      historyGrid.appendChild(btn);
    });
  }

  function addToHistory(item) {
    var list = loadHistory().filter(function (h) { return h.url !== item.url; });
    list.unshift(item);
    saveHistory(list);
    renderHistory();
  }

  function showResult(item, blob) {
    current = {
      url: item.url,
      prompt: item.prompt,
      styleKey: item.styleKey,
      sizeKey: item.sizeKey,
      seed: item.seed,
      blob: blob || null
    };
    try { localStorage.setItem(LAST_KEY, JSON.stringify(item)); } catch (e) {}
    hide(loadingEl);
    hide(errorBox);
    resultImg.src = item.url;
    resultImg.alt = item.prompt;
    metaPrompt.textContent = item.prompt;
    metaStyle.textContent = STYLES[item.styleKey] ? STYLES[item.styleKey].label : item.styleKey;
    metaSize.textContent = SIZES[item.sizeKey] ? SIZES[item.sizeKey].label : item.sizeKey;
    metaSeed.textContent = item.seed;
    metaEngine.textContent = item.engine === 'nanobanana' ? '🍌 نانو بنانا' : (item.engine === 'ovh' ? '🖼️ SDXL مجاني (OVH)' : '⚡ مجاني (Pollinations)');
    if (item.engine) {
      currentEngine = item.engine;
      setNanoEngine(item.engine);
      syncEngineUI();
    }
    show(resultEl);
    show(resultCard);
    resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function showError(message, retryAfter, rawText, showFallback) {
    hide(loadingEl);
    hide(resultEl);
    errorText.textContent = message;
    if (rawText) {
      errorRaw.textContent = 'رسالة جوجل الأصلية: ' + rawText;
      errorRaw.hidden = false;
    } else {
      errorRaw.textContent = '';
      errorRaw.hidden = true;
    }
    fallbackBtn.hidden = !showFallback;
    show(errorBox);
    show(resultCard);
    if (retryAfter && retryAfter > 0) {
      retryBtn.disabled = true;
      var left = retryAfter;
      errorCountdown.hidden = false;
      errorCountdown.textContent = 'تقدر تجرّب تاني بعد ' + left + ' ثانية';
      countdownTimer = setInterval(function () {
        left -= 1;
        if (left <= 0) {
          clearInterval(countdownTimer);
          countdownTimer = null;
          errorCountdown.hidden = true;
          retryBtn.disabled = false;
          retryBtn.textContent = '🔄 جرّب تاني دلوقتي';
        } else {
          errorCountdown.textContent = 'تقدر تجرّب تاني بعد ' + left + ' ثانية';
        }
      }, 1000);
    } else {
      errorCountdown.hidden = true;
      retryBtn.disabled = false;
      retryBtn.textContent = '🔄 جرّب تاني';
    }
  }

  function parseRetrySeconds(text) {
    if (!text) return 0;
    var m = text.match(/retry after\s*(\d+)\s*s/i);
    return m ? parseInt(m[1], 10) : 0;
  }

  /* موزّع التوليد: حسب المحرك المختار */
  function generate(promptText, seedOverride) {
    if (currentEngine === 'nanobanana') { generateNanoBanana(promptText, seedOverride); return; }
    if (currentEngine === 'ovh') { generateOvh(promptText, seedOverride); return; }
    generatePollinations(promptText, seedOverride);
  }

  function generateOvh(promptText, seedOverride) {
    if (generating) return;
    var prompt = (promptText || '').trim();
    if (!prompt) {
      promptEl.classList.remove('shake');
      void promptEl.offsetWidth;
      promptEl.classList.add('shake');
      promptEl.focus();
      return;
    }
    var seed = (typeof seedOverride === 'number') ? seedOverride : randomSeed();
    var fullPrompt = prompt + (STYLES[currentStyle] ? STYLES[currentStyle].suffix : '');
    var req = buildOvhRequest(fullPrompt, currentSize);

    generating = true;
    generateBtn.disabled = true;
    generateBtn.textContent = '⏳ جارٍ التوليد...';
    stopTimers();
    hide(errorBox);
    hide(resultEl);
    show(resultCard);
    show(loadingEl);
    var seconds = 0;
    elapsedEl.textContent = '0';
    elapsedTimer = setInterval(function () {
      seconds += 1;
      elapsedEl.textContent = String(seconds);
    }, 1000);

    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 120000);

    fetch(req.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
      signal: controller.signal
    })
      .then(function (resp) {
        clearTimeout(timeout);
        return resp.text().then(function (txt) {
          var data = null;
          try { data = JSON.parse(txt); } catch (e) {}
          if (!resp.ok) {
            var friendly = friendlyOvhError(data, resp.status);
            var err = new Error('ovh-error');
            err.userMessage = friendly.message;
            err.rawText = friendly.raw;
            err.showFallback = true;
            throw err;
          }
          var img = parseOvhImage(data);
          if (!img) {
            var err2 = new Error('ovh-no-image');
            err2.userMessage = 'محرك SDXL رجّع رد من غير صورة — جرّب وصف تاني أو استخدم المحرك المجاني.';
            err2.rawText = '';
            err2.showFallback = true;
            throw err2;
          }
          return img;
        });
      })
      .then(function (img) {
        stopTimers();
        generating = false;
        generateBtn.disabled = false;
        generateBtn.textContent = '✨ ولّد الصورة';
        if (img.url) {
          var itemUrl = { url: img.url, prompt: prompt, styleKey: currentStyle, sizeKey: currentSize, seed: seed, engine: 'ovh' };
          showResult(itemUrl, null);
          addToHistory(itemUrl);
          return;
        }
        var byteChars = atob(img.base64);
        var bytes = new Uint8Array(byteChars.length);
        for (var i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i);
        var blob = new Blob([bytes], { type: img.mime });
        var dataUrl = 'data:' + img.mime + ';base64,' + img.base64;
        var item = { url: dataUrl, prompt: prompt, styleKey: currentStyle, sizeKey: currentSize, seed: seed, engine: 'ovh' };
        showResult(item, blob);
        if (dataUrl.length <= 700000) addToHistory(item);
      })
      .catch(function (err) {
        clearTimeout(timeout);
        stopTimers();
        generating = false;
        generateBtn.disabled = false;
        generateBtn.textContent = '✨ ولّد الصورة';
        if (err && err.name === 'AbortError') {
          showError('التوليد خد وقت أطول من اللازم. جرّب تاني.', 0, '', true);
        } else if (err && err.userMessage) {
          showError(err.userMessage, 0, err.rawText || '', !!err.showFallback);
        } else {
          showError('مشكلة في الاتصال بالإنترنت أو بالخدمة. اتأكد من النت وجرّب تاني.', 0, '', true);
        }
      });
  }

  function generateNanoBanana(promptText, seedOverride) {
    if (generating) return;
    var prompt = (promptText || '').trim();
    if (!prompt) {
      promptEl.classList.remove('shake');
      void promptEl.offsetWidth;
      promptEl.classList.add('shake');
      promptEl.focus();
      return;
    }
    var apiKey = getSavedNanoKey();
    if (!apiKey) {
      showError(NANO_NO_KEY_MSG, 0, '', false);
      if (nanoKeyInput) nanoKeyInput.focus();
      return;
    }
    var seed = (typeof seedOverride === 'number') ? seedOverride : randomSeed();
    var fullPrompt = prompt + (STYLES[currentStyle] ? STYLES[currentStyle].suffix : '');
    var req = buildNanoBananaRequest(fullPrompt, currentNanoModel, apiKey, nanoAspectForSize(currentSize));

    generating = true;
    generateBtn.disabled = true;
    generateBtn.textContent = '⏳ جارٍ التوليد...';
    stopTimers();
    hide(errorBox);
    hide(resultEl);
    show(resultCard);
    show(loadingEl);
    var seconds = 0;
    elapsedEl.textContent = '0';
    elapsedTimer = setInterval(function () {
      seconds += 1;
      elapsedEl.textContent = String(seconds);
    }, 1000);

    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 120000);

    fetch(req.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
      signal: controller.signal
    })
      .then(function (resp) {
        clearTimeout(timeout);
        return resp.text().then(function (txt) {
          var data = null;
          try { data = JSON.parse(txt); } catch (e) {}
          if (!resp.ok) {
            var friendly = friendlyNanoBananaError(data, resp.status);
            var err = new Error('nano-error');
            err.userMessage = friendly.message;
            err.rawText = friendly.raw;
            err.showFallback = true;
            throw err;
          }
          var img = parseNanoBananaImage(data);
          if (!img) {
            var err2 = new Error('nano-no-image');
            err2.userMessage = 'نانو بنانا رجّع رد من غير صورة — جرّب وصف تاني أو استخدم المحرك المجاني.';
            err2.rawText = (data && data.candidates && data.candidates[0] && data.candidates[0].finishReason)
              ? ('finishReason: ' + data.candidates[0].finishReason) : '';
            err2.showFallback = true;
            throw err2;
          }
          return img;
        });
      })
      .then(function (img) {
        stopTimers();
        generating = false;
        generateBtn.disabled = false;
        generateBtn.textContent = '✨ ولّد الصورة';
        var byteChars = atob(img.base64);
        var bytes = new Uint8Array(byteChars.length);
        for (var i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i);
        var blob = new Blob([bytes], { type: img.mime });
        var dataUrl = 'data:' + img.mime + ';base64,' + img.base64;
        var item = { url: dataUrl, prompt: prompt, styleKey: currentStyle, sizeKey: currentSize, seed: seed, engine: 'nanobanana' };
        showResult(item, blob);
        /* الصور الكبيرة مش بتدخل السجل عشان سعة localStorage — النتيجة نفسها لسه قابلة للتحميل في الجلسة دي */
        if (dataUrl.length <= 700000) addToHistory(item);
      })
      .catch(function (err) {
        clearTimeout(timeout);
        stopTimers();
        generating = false;
        generateBtn.disabled = false;
        generateBtn.textContent = '✨ ولّد الصورة';
        if (err && err.name === 'AbortError') {
          showError('التوليد خد وقت أطول من اللازم. جرّب تاني.', 0, '', true);
        } else if (err && err.userMessage) {
          showError(err.userMessage, 0, err.rawText || '', !!err.showFallback);
        } else {
          showError('مشكلة في الاتصال بالإنترنت أو بالخدمة. اتأكد من النت وجرّب تاني.', 0, '', true);
        }
      });
  }

  function generatePollinations(promptText, seedOverride) {
    if (generating) return;
    var prompt = (promptText || '').trim();
    if (!prompt) {
      promptEl.classList.remove('shake');
      void promptEl.offsetWidth;
      promptEl.classList.add('shake');
      promptEl.focus();
      return;
    }
    var seed = (typeof seedOverride === 'number') ? seedOverride : randomSeed();
    var url = buildUrl(prompt, currentStyle, currentSize, seed);

    generating = true;
    generateBtn.disabled = true;
    generateBtn.textContent = '⏳ جاري التوليد...';
    stopTimers();
    hide(errorBox);
    hide(resultEl);
    show(resultCard);
    show(loadingEl);
    var seconds = 0;
    elapsedEl.textContent = '0';
    elapsedTimer = setInterval(function () {
      seconds += 1;
      elapsedEl.textContent = String(seconds);
    }, 1000);

    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 120000);

    fetch(url, { signal: controller.signal })
      .then(function (resp) {
        clearTimeout(timeout);
        var type = resp.headers.get('content-type') || '';
        if (!resp.ok || type.indexOf('image/') !== 0) {
          return resp.text().then(function (txt) {
            var msg = '';
            var retry = 0;
            try {
              var data = JSON.parse(txt);
              msg = (data.error && data.error.message) || data.message || '';
            } catch (e) { msg = txt; }
            retry = parseRetrySeconds(msg);
            var err = new Error('bad-response');
            if (resp.status === 402 || /free limit/i.test(msg)) {
              err.userMessage = 'الخدمة المجانية وصلت لحدّها دلوقتي (صورة كل 45 ثانية). استنى شوية وجرّب تاني.';
              err.retryAfter = retry || 45;
            } else if (resp.status === 503 || /limit/i.test(msg)) {
              err.userMessage = 'الخدمة مشغولة دلوقتي من كتر الطلبات. استنى شوية وجرّب تاني.';
              err.retryAfter = retry || 15;
            } else {
              err.userMessage = 'حصلت مشكلة أثناء توليد الصورة. جرّب تاني.';
              err.retryAfter = 0;
            }
            throw err;
          });
        }
        return resp.blob();
      })
      .then(function (blob) {
        stopTimers();
        generating = false;
        generateBtn.disabled = false;
        generateBtn.textContent = '✨ ولّد الصورة';
        var objectUrl = URL.createObjectURL(blob);
        var item = { url: url, prompt: prompt, styleKey: currentStyle, sizeKey: currentSize, seed: seed };
        showResult(item, blob);
        // keep the object URL for instant display; the canonical URL stays in history
        resultImg.src = objectUrl;
        addToHistory(item);
      })
      .catch(function (err) {
        clearTimeout(timeout);
        stopTimers();
        generating = false;
        generateBtn.disabled = false;
        generateBtn.textContent = '✨ ولّد الصورة';
        if (err && err.name === 'AbortError') {
          showError('التوليد خد وقت أطول من اللازم. جرّب تاني.', 0);
        } else if (err && err.userMessage) {
          showError(err.userMessage, err.retryAfter || 0);
        } else {
          showError('مشكلة في الاتصال بالإنترنت أو بالخدمة. اتأكد من النت وجرّب تاني.', 0);
        }
      });
  }

  // style + size pickers
  document.getElementById('styles').addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-style]');
    if (!btn) return;
    currentStyle = btn.getAttribute('data-style');
    Array.prototype.forEach.call(this.querySelectorAll('button'), function (b) {
      b.classList.toggle('active', b === btn);
    });
  });

  document.getElementById('sizes').addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-size]');
    if (!btn) return;
    currentSize = btn.getAttribute('data-size');
    Array.prototype.forEach.call(this.querySelectorAll('button'), function (b) {
      b.classList.toggle('active', b === btn);
    });
  });

  // example prompts
  document.getElementById('examples').addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-prompt]');
    if (!btn) return;
    promptEl.value = btn.getAttribute('data-prompt');
    promptEl.focus();
  });

  generateBtn.addEventListener('click', function () { generate(promptEl.value); });
  retryBtn.addEventListener('click', function () { generate(promptEl.value); });

  variationBtn.addEventListener('click', function () {
    if (!current) return;
    promptEl.value = current.prompt;
    currentStyle = current.styleKey;
    currentSize = current.sizeKey;
    syncPickers();
    generate(current.prompt);
  });

  function syncPickers() {
    Array.prototype.forEach.call(document.querySelectorAll('#styles button'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-style') === currentStyle);
    });
    Array.prototype.forEach.call(document.querySelectorAll('#sizes button'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-size') === currentSize);
    });
  }

  downloadBtn.addEventListener('click', function () {
    if (!current) return;
    function saveBlob(blob) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      var ext = (blob && blob.type && blob.type.indexOf('png') !== -1) ? 'png' : 'jpg';
      a.download = 'ai-image-' + current.seed + '.' + ext;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    }
    if (current.blob) { saveBlob(current.blob); return; }
    downloadBtn.disabled = true;
    downloadBtn.textContent = '⏳ جاري التحميل...';
    fetch(current.url)
      .then(function (resp) { return resp.blob(); })
      .then(function (blob) {
        current.blob = blob;
        saveBlob(blob);
      })
      .catch(function () { window.open(current.url, '_blank'); })
      .finally(function () {
        downloadBtn.disabled = false;
        downloadBtn.textContent = '⬇️ نزّل الصورة';
      });
  });

  clearHistoryBtn.addEventListener('click', function () {
    if (!confirm('تمسح كل الصور المحفوظة؟')) return;
    saveHistory([]);
    renderHistory();
  });

  /* ===== محرك التوليد + مفتاح نانو بنانا ===== */
  function syncEngineUI() {
    if (enginesEl) {
      Array.prototype.forEach.call(enginesEl.querySelectorAll('button'), function (b) {
        b.classList.toggle('active', b.getAttribute('data-engine') === currentEngine);
      });
    }
    if (nanoBox) nanoBox.hidden = currentEngine !== 'nanobanana';
    if (rateNote) {
      if (currentEngine === 'ovh') {
        rateNote.hidden = false;
        rateNote.textContent = '🖼️ SDXL مجاني بدون مفتاح — صورتين في الدقيقة من نفس الشبكة، ولو الشبكة زحمة استنى دقيقة. الخدمة دي هتتقفل 10 فبراير 2027.';
      } else if (currentEngine === 'pollinations') {
        rateNote.hidden = false;
        rateNote.textContent = 'الخدمة المجانية بتسمح بصورة كل 45 ثانية تقريبًا — لو ظهرت رسالة انتظار، استنى شوية وجرّب تاني.';
      } else {
        rateNote.hidden = true;
      }
    }
  }
  function refreshKeyStatus() {
    if (!keyStatus) return;
    if (getSavedNanoKey()) {
      keyStatus.textContent = '✅ فيه مفتاح محفوظ في متصفحك — مش بيتبعت لأي حد غير جوجل.';
      keyStatus.classList.remove('error');
    } else {
      keyStatus.textContent = 'لسه محفظتش مفتاح — من غيره نانو بنانا مش هيشتغل.';
      keyStatus.classList.remove('error');
    }
  }
  if (enginesEl) {
    enginesEl.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-engine]');
      if (!btn) return;
      var picked = btn.getAttribute('data-engine');
      currentEngine = (picked === 'nanobanana' || picked === 'ovh') ? picked : 'pollinations';
      setNanoEngine(currentEngine);
      syncEngineUI();
    });
  }
  if (saveKeyBtn) {
    saveKeyBtn.addEventListener('click', function () {
      var k = (nanoKeyInput.value || '').trim();
      if (!k) {
        keyStatus.textContent = '⚠️ الصق المفتاح الأول.';
        keyStatus.classList.add('error');
        return;
      }
      if (saveNanoKey(k)) {
        keyStatus.textContent = '✅ المفتاح اتحفظ في متصفحك — مش بيتبعت لأي حد غير جوجل.';
        keyStatus.classList.remove('error');
      } else {
        keyStatus.textContent = '⚠️ تعذّر حفظ المفتاح في المتصفح ده.';
        keyStatus.classList.add('error');
      }
    });
  }
  if (clearKeyBtn) {
    clearKeyBtn.addEventListener('click', function () {
      try { localStorage.removeItem(NANO_KEY); } catch (e) {}
      if (nanoKeyInput) nanoKeyInput.value = '';
      refreshKeyStatus();
    });
  }
  if (nanoModelEl) {
    nanoModelEl.value = currentNanoModel;
    nanoModelEl.addEventListener('change', function () {
      currentNanoModel = NANO_MODELS.some(function (x) { return x.id === nanoModelEl.value; })
        ? nanoModelEl.value : NANO_MODELS[0].id;
      nanoModelEl.value = currentNanoModel;
      setNanoModel(currentNanoModel);
    });
  }
  if (fallbackBtn) {
    fallbackBtn.addEventListener('click', function () {
      currentEngine = 'pollinations';
      setNanoEngine('pollinations');
      syncEngineUI();
      generate(promptEl.value);
    });
  }
  if (nanoKeyInput) nanoKeyInput.value = getSavedNanoKey();
  syncEngineUI();
  refreshKeyStatus();

  // restore last result + history on load
  renderHistory();
  try {
    var last = JSON.parse(localStorage.getItem(LAST_KEY) || 'null');
    if (last && last.url) {
      promptEl.value = last.prompt || '';
      currentStyle = last.styleKey || 'realistic';
      currentSize = last.sizeKey || 'square';
      syncPickers();
      showResult(last, null);
    }
  } catch (e) {}
})();
