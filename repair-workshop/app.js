/* ورشة النور لصيانة الموبايلات — إدارة الصيانة
   كل البيانات على جهاز المستخدم (localStorage) — مفيش سيرفر ولا باسورد */
"use strict";

const STATUS = [
  {key:"new",          label:"🆕 جديد",            cls:"s-new",          next:"checking",     nextLabel:"▶️ بدء الفحص"},
  {key:"checking",     label:"🔍 قيد الفحص",       cls:"s-checking",     next:"waiting_part", nextLabel:"🧩 بانتظار قطعة غيار"},
  {key:"waiting_part", label:"🧩 بانتظار قطعة غيار", cls:"s-waiting_part", next:"repairing",    nextLabel:"🛠️ بدء الإصلاح"},
  {key:"repairing",    label:"🛠️ قيد الإصلاح",    cls:"s-repairing",    next:"ready",        nextLabel:"✅ الجهاز جاهز"},
  {key:"ready",        label:"✅ جاهز للاستلام",   cls:"s-ready",        next:"delivered",    nextLabel:"📦 تسليم للعميل"},
  {key:"delivered",    label:"✔️ تم التسليم",      cls:"s-delivered",    next:null,           nextLabel:null}
];
const STATUS_BY_KEY = Object.fromEntries(STATUS.map(s => [s.key, s]));
const ACTIVE_KEYS = ["checking", "waiting_part", "repairing"];
const OPEN_KEYS = ["new", "checking", "waiting_part", "repairing"]; // متأخرة لو ميعادها عدّى ولسه مخلصتش

const LS = {jobs:"repair_jobs_v1", parts:"repair_parts_v1"};

const DEFAULT_JOBS = [
  {num:101, name:"أحمد محمد", phone:"01012345678", device:"موبايل", brand:"سامسونج", model:"A54", problem:"شاشة مكسورة", problemNote:"الشاشة مكسورة من الجنب اليمين والتاتش شغال", accessories:"جراب، شاحن", price:850, expected:"2026-12-03", created:"2026-12-02", status:"repairing", deliveredDate:null},
  {num:102, name:"سارة علي", phone:"01123456789", device:"موبايل", brand:"آيفون", model:"13", problem:"بطارية ضعيفة / منتفخة", problemNote:"البطارية بتنفذ في ساعتين", accessories:"—", price:600, expected:"2026-12-04", created:"2026-12-03", status:"checking", deliveredDate:null},
  {num:103, name:"محمد حسن", phone:"01234567890", device:"موبايل", brand:"شاومي", model:"Redmi Note 12", problem:"سوكت شحن مش شغال", problemNote:"لازم يتحرك السلك عشان يشحن", accessories:"شاحن", price:250, expected:"2026-12-03", created:"2026-12-03", status:"new", deliveredDate:null},
  {num:104, name:"فاطمة أحمد", phone:"01567891234", device:"موبايل", brand:"أوبو", model:"Reno 8", problem:"الجهاز مش بيفتح", problemNote:"بيطفي لوحده كل شوية", accessories:"جراب", price:400, expected:"2026-12-05", created:"2026-12-03", status:"waiting_part", deliveredDate:null},
  {num:105, name:"كريم إبراهيم", phone:"01098765432", device:"موبايل", brand:"آيفون", model:"12", problem:"كاميرا مش شغالة", problemNote:"الكاميرا الخلفية الصورة ضبابية", accessories:"—", price:700, expected:"2026-12-02", created:"2026-12-02", status:"ready", deliveredDate:null},
  {num:106, name:"منى سعيد", phone:"01111222333", device:"موبايل", brand:"سامسونج", model:"S21", problem:"شاشة مكسورة", problemNote:"خطوط في الشاشة بعد ما وقع", accessories:"جراب، سماعة", price:1200, expected:"2026-12-01", created:"2026-12-02", status:"repairing", deliveredDate:null},
  {num:107, name:"عمر خالد", phone:"01222334455", device:"موبايل", brand:"ريلمي", model:"11", problem:"زرار مش شغال", problemNote:"زرار الباور مش بيستجيب", accessories:"—", price:180, expected:"2026-12-04", created:"2026-12-03", status:"new", deliveredDate:null},
  {num:108, name:"هدى محمود", phone:"", device:"موبايل", brand:"آيفون", model:"11", problem:"بطارية ضعيفة / منتفخة", problemNote:"البطارية منتفخة والضهر مرفوع", accessories:"—", price:550, expected:"2026-12-03", created:"2026-12-02", status:"ready", deliveredDate:null},
  {num:109, name:"يوسف أحمد", phone:"01599887766", device:"موبايل", brand:"هواوي", model:"Y9", problem:"الجهاز مش بيفتح", problemNote:"مش بيفتح خالص بعد التحديث", accessories:"شاحن", price:350, expected:"2026-12-06", created:"2026-12-03", status:"checking", deliveredDate:null},
  {num:110, name:"نور الدين", phone:"01133445566", device:"موبايل", brand:"سامسونج", model:"A34", problem:"سماعة / مايك ضعيف", problemNote:"سماعة المكالمات صوتها واطي", accessories:"—", price:150, expected:"2026-12-03", created:"2026-12-02", status:"delivered", deliveredDate:"2026-12-03"}
];

const DEFAULT_PARTS = [
  {id:"p1", name:"شاشة سامسونج A54", qty:5, min:2},
  {id:"p2", name:"شاشة آيفون 13", qty:2, min:2},
  {id:"p3", name:"شاشة آيفون 12", qty:3, min:2},
  {id:"p4", name:"بطارية آيفون 13", qty:4, min:2},
  {id:"p5", name:"بطارية سامسونج A54", qty:1, min:2},
  {id:"p6", name:"سوكت شحن Type-C", qty:6, min:2},
  {id:"p7", name:"سوكت شحن Lightning", qty:2, min:2},
  {id:"p8", name:"كاميرا خلفية آيفون 12", qty:0, min:1}
];

/* ---------- تخزين ---------- */
function load(key, fallback){
  try { const v = JSON.parse(localStorage.getItem(key)); return v === null || v === undefined ? fallback : v; }
  catch(e){ return fallback; }
}
function save(key, val){ try { localStorage.setItem(key, JSON.stringify(val)); } catch(e){} }

let jobs = load(LS.jobs, null) || structuredClone(DEFAULT_JOBS);
let parts = load(LS.parts, null) || structuredClone(DEFAULT_PARTS);
let searchTerm = "";
let activeStatus = "all";

function saveAll(){ save(LS.jobs, jobs); save(LS.parts, parts); }

/* ---------- أدوات ---------- */
const fmt = (n) => (Number(n) || 0).toLocaleString("ar-EG") + " ج.م";
function todayStr(d){
  const t = d || new Date();
  return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
}
function normalizePhone(raw){
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = "20" + d.slice(1); // رقم مصري يبدأ بـ 01 → 201
  return d;
}

/* ---------- منطق الطلبات ---------- */
function createJob(data){
  if (!data.name || !data.brand || !data.model || !data.problem) return null;
  const num = jobs.reduce((m, j) => Math.max(m, j.num), 100) + 1;
  const job = {
    num, name:data.name.trim(), phone:(data.phone || "").trim(),
    device:data.device || "موبايل", brand:data.brand.trim(), model:data.model.trim(),
    problem:data.problem, problemNote:(data.problemNote || "").trim(),
    accessories:(data.accessories || "").trim(), price:Number(data.price) || 0,
    expected:data.expected || "", created:todayStr(), status:"new", deliveredDate:null
  };
  jobs.unshift(job);
  saveAll();
  return job;
}

function advanceJob(num){
  const job = jobs.find(j => j.num === num);
  if (!job) return null;
  const st = STATUS_BY_KEY[job.status];
  if (!st || !st.next) return job;
  job.status = st.next;
  if (job.status === "delivered") job.deliveredDate = todayStr();
  saveAll();
  return job;
}

function deleteJob(num){
  jobs = jobs.filter(j => j.num !== num);
  saveAll();
}

function searchJobs(q, status){
  const term = String(q || "").trim();
  const digits = term.replace(/\D/g, "");
  const numTerm = term.replace(/^#/, "");
  return jobs.filter(j => {
    if (status && status !== "all" && j.status !== status) return false;
    if (!term) return true;
    if (numTerm && String(j.num).includes(numTerm)) return true;
    if (j.name.includes(term)) return true;
    if (digits && j.phone.replace(/\D/g, "").includes(digits)) return true;
    if ((j.brand + " " + j.model).includes(term)) return true;
    return false;
  });
}

function overdueJobs(){
  const t = todayStr();
  return jobs.filter(j => OPEN_KEYS.includes(j.status) && j.expected && j.expected < t);
}

function getStats(){
  const t = todayStr();
  return {
    today: jobs.filter(j => j.created === t).length,
    active: jobs.filter(j => ACTIVE_KEYS.includes(j.status)).length,
    ready: jobs.filter(j => j.status === "ready").length,
    revenue: jobs.filter(j => j.status === "delivered" && j.deliveredDate === t)
                 .reduce((s, j) => s + (Number(j.price) || 0), 0),
    overdue: overdueJobs().length
  };
}

/* ---------- واتساب «جهازك جاهز» ---------- */
function buildReadyText(job){
  const lines = [
    "السلام عليكم " + job.name + "، ورشة النور لصيانة الموبايلات 📱",
    "جهازك جاهز للاستلام! ✅",
    "طلب صيانة #" + job.num + " — " + job.brand + " " + job.model
  ];
  if (Number(job.price)) lines.push("التكلفة: " + Number(job.price) + " ج.م");
  lines.push("في انتظارك في الورشة 😊");
  return lines.join("\n");
}

function readyWhatsAppUrl(job){
  const num = normalizePhone(job.phone);
  if (!num || num.length < 10) return null; // مفيش رقم عميل صالح — منبعتش حاجة وهمية
  return "https://wa.me/" + num + "?text=" + encodeURIComponent(buildReadyText(job));
}

function sendReadyWhatsApp(num){
  const job = jobs.find(j => j.num === num);
  if (!job) return false;
  const url = readyWhatsAppUrl(job);
  if (!url) return false;
  window.open(url, "_blank");
  return true;
}

/* ---------- قطع الغيار ---------- */
function usePart(id){
  const p = parts.find(x => x.id === id);
  if (!p || p.qty <= 0) return false;
  p.qty -= 1;
  saveAll();
  return true;
}
function addPart(name, qty, min){
  if (!name || Number(qty) < 0) return null;
  const p = {id:"p" + Date.now(), name:name.trim(), qty:Number(qty), min:Number(min) || 2};
  parts.push(p);
  saveAll();
  return p;
}
function deletePart(id){
  parts = parts.filter(x => x.id !== id);
  saveAll();
}

/* ---------- عرض ---------- */
const $ = (s) => (typeof document !== "undefined" ? document.querySelector(s) : null);
const el = (id) => (typeof document !== "undefined" ? document.getElementById(id) : null);
function on(id, ev, fn){ const n = el(id); if (n) n.addEventListener(ev, fn); }

let toastTimer = null;
function toast(msg){
  const t = el("toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
}

function renderStats(){
  const s = getStats();
  const set = (id, v) => { const n = el(id); if (n) n.textContent = v; };
  set("statToday", s.today); set("statActive", s.active); set("statReady", s.ready);
  set("statRevenue", fmt(s.revenue)); set("statOverdue", s.overdue);
  set("heroActive", s.active); set("heroReady", s.ready); set("heroRevenue", fmt(s.revenue));
}

function renderTabs(){
  const nav = el("statusTabs");
  if (!nav) return;
  const counts = {all: jobs.length};
  STATUS.forEach(s => counts[s.key] = jobs.filter(j => j.status === s.key).length);
  const tabs = [{key:"all", label:"📋 الكل"}, ...STATUS.map(s => ({key:s.key, label:s.label}))];
  nav.innerHTML = tabs.map(t =>
    `<button class="cat-btn${activeStatus === t.key ? " active" : ""}" data-status="${t.key}">${t.label} (${counts[t.key] || 0})</button>`
  ).join("");
  nav.querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    activeStatus = b.dataset.status;
    renderTabs(); renderJobs();
  }));
}

function jobCard(j){
  const st = STATUS_BY_KEY[j.status];
  const isOverdue = OPEN_KEYS.includes(j.status) && j.expected && j.expected < todayStr();
  const waUrl = j.status === "ready" ? readyWhatsAppUrl(j) : null;
  return `<article class="job-card${isOverdue ? " overdue" : ""}">
    <div class="job-head">
      <div>
        <span class="job-num">طلب صيانة #${j.num} • ${j.created}</span>
        <h3>${esc(j.name)}</h3>
        ${j.phone ? `<div class="job-phone">📱 ${esc(j.phone)}</div>` : `<div class="job-phone">⚠️ مفيش رقم موبايل مسجّل</div>`}
      </div>
      <span class="status-badge ${st.cls}">${st.label}</span>
    </div>
    <div class="job-body">
      <div><span class="lbl">الجهاز</span>${esc(j.device)} — ${esc(j.brand)} ${esc(j.model)}</div>
      <div><span class="lbl">المشكلة</span>${esc(j.problem)}${j.problemNote ? " — " + esc(j.problemNote) : ""}</div>
      <div><span class="lbl">المتعلقات</span>${esc(j.accessories || "—")}</div>
      <div><span class="lbl">التكلفة التقديرية</span><span class="job-price">${fmt(j.price)}</span></div>
      <div><span class="lbl">ميعاد التسليم المتوقع</span>${j.expected || "—"} ${isOverdue ? `<span class="overdue-tag">⚠️ متأخر ${daysLate(j.expected)} يوم</span>` : ""}</div>
    </div>
    <div class="job-actions">
      ${st.next ? `<button class="btn btn-navy" data-advance="${j.num}">${st.nextLabel}</button>` : ""}
      ${j.status === "ready" && waUrl ? `<button class="btn btn-wa" data-wa="${j.num}">📲 ابعت «جهازك جاهز» واتساب</button>` : ""}
      ${j.status === "ready" && !waUrl ? `<span class="wa-note">⚠️ مفيش رقم موبايل للعميل — مش هنقدر نبعت رسالة واتساب</span>` : ""}
      <button class="btn btn-danger" data-del="${j.num}">🗑️ حذف</button>
    </div>
  </article>`;
}

function daysLate(expected){
  const ms = new Date(todayStr()) - new Date(expected);
  return Math.max(0, Math.round(ms / 86400000));
}

function esc(s){
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

function renderJobs(){
  const list = el("jobsList");
  if (!list) return;
  const found = searchJobs(searchTerm, activeStatus);
  list.innerHTML = found.map(jobCard).join("");
  const empty = el("noJobs");
  if (empty) empty.style.display = found.length ? "none" : "block";
  list.querySelectorAll("[data-advance]").forEach(b => b.addEventListener("click", () => {
    const job = advanceJob(Number(b.dataset.advance));
    renderAll();
    toast(job.status === "delivered" ? `✔️ تم تسليم طلب #${job.num} — ${fmt(job.price)}` : `طلب #${job.num} بقى «${STATUS_BY_KEY[job.status].label}»`);
  }));
  list.querySelectorAll("[data-wa]").forEach(b => b.addEventListener("click", () => {
    const ok = sendReadyWhatsApp(Number(b.dataset.wa));
    toast(ok ? "📲 فتح واتساب — ابعت رسالة «جهازك جاهز» للعميل" : "⚠️ مفيش رقم موبايل مسجّل للعميل ده");
  }));
  list.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", () => {
    if (confirm("تحذف طلب الصيانة ده نهائي؟")) { deleteJob(Number(b.dataset.del)); renderAll(); toast("🗑️ الطلب اتحذف"); }
  }));
}

function renderParts(){
  const grid = el("partsGrid");
  if (!grid) return;
  grid.innerHTML = parts.map(p => {
    const badge = p.qty === 0 ? `<span class="out-badge">⛔ خلصت</span>`
      : p.qty <= p.min ? `<span class="low-badge">⚠️ قربت تخلص</span>` : "";
    return `<div class="part-card${p.qty <= p.min ? " low" : ""}">
      <h4>${esc(p.name)}</h4>
      <div class="part-qty">${p.qty} <small>قطعة</small></div>
      ${badge}
      <div class="part-actions">
        <button class="btn btn-navy" data-use="${p.id}" ${p.qty <= 0 ? "disabled" : ""}>🔧 استخدام قطعة</button>
        <button class="btn btn-danger" data-delpart="${p.id}">حذف</button>
      </div>
    </div>`;
  }).join("");
  grid.querySelectorAll("[data-use]").forEach(b => b.addEventListener("click", () => {
    if (usePart(b.dataset.use)) { renderParts(); toast("🔧 اتخصمت قطعة من المخزون"); }
  }));
  grid.querySelectorAll("[data-delpart]").forEach(b => b.addEventListener("click", () => {
    if (confirm("تحذف قطعة الغيار دي من المخزون؟")) { deletePart(b.dataset.delpart); renderParts(); }
  }));
}

function renderAll(){ renderStats(); renderTabs(); renderJobs(); renderParts(); }

function init(){
  on("newJobBtn", "click", () => { const f = el("intakeSection"); if (f) f.scrollIntoView({behavior:"smooth"}); });
  on("resetBtn", "click", () => {
    if (confirm("ترجع بيانات العرض الأصلية؟ كل الطلبات والتعديلات الحالية هتتمسح.")) {
      jobs = structuredClone(DEFAULT_JOBS);
      parts = structuredClone(DEFAULT_PARTS);
      searchTerm = ""; activeStatus = "all";
      const s = el("searchInput"); if (s) s.value = "";
      saveAll(); renderAll(); toast("↺ بيانات العرض رجعت زي ما كانت");
    }
  });
  const form = el("intakeForm");
  if (form) form.addEventListener("submit", (e) => {
    e.preventDefault();
    const job = createJob({
      name: el("fName").value, phone: el("fPhone").value, device: el("fDevice").value,
      brand: el("fBrand").value, model: el("fModel").value, problem: el("fProblem").value,
      problemNote: el("fProblemNote").value, accessories: el("fAccessories").value,
      price: el("fPrice").value, expected: el("fExpected").value
    });
    if (!job){ toast("⚠️ املى البيانات المطلوبة الأول"); return; }
    form.reset();
    activeStatus = "all";
    renderAll();
    toast(`✅ اتسجل الجهاز — طلب صيانة #${job.num} لـ ${job.name}`);
  });
  on("searchInput", "input", (e) => { searchTerm = e.target.value; renderJobs(); });
  const pf = el("addPartForm");
  if (pf) pf.addEventListener("submit", (e) => {
    e.preventDefault();
    const p = addPart(el("pName").value, el("pQty").value, el("pMin").value);
    if (p){ pf.reset(); el("pMin").value = 2; renderParts(); toast(`✅ اتضافت قطعة «${p.name}» للمخزون`); }
  });
  renderAll();
}

if (typeof document !== "undefined" && document.getElementById) { init(); }
