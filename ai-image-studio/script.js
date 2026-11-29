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

  var currentStyle = 'realistic';
  var currentSize = 'square';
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
    show(resultEl);
    show(resultCard);
    resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function showError(message, retryAfter) {
    hide(loadingEl);
    hide(resultEl);
    errorText.textContent = message;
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

  function generate(promptText, seedOverride) {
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
      a.download = 'ai-image-' + current.seed + '.jpg';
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
