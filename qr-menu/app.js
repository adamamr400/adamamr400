/* مطعم وكافيه الدار — منيو QR + طلبات + لوحة المطعم
   كل البيانات على جهاز المستخدم (localStorage) — مفيش سيرفر ولا باسورد */
"use strict";

const U = (id) => "https://images.unsplash.com/photo-" + id + "?auto=format&fit=crop&w=800&q=80";

const CATS = ["الكل", "فطار", "مشويات", "بيتزا وباستا", "مشروبات ساخنة", "مشروبات باردة", "حلويات"];

const DEFAULT_MENU = [
  // فطار
  {id:"b1", name:"فطار الدار الكامل", desc:"فول، طعمية، جبنة قريش، بيض بلدي، عسل وقشطة — يكفي اتنين", price:95, cat:"فطار", emoji:"🍳", img:U("1493770348161-369560ae357d"), available:true},
  {id:"b2", name:"فول بالزيت الحار", desc:"فول بلدي بالزيت الحار والليمون والكمون، مع عيش بلدي", price:45, cat:"فطار", emoji:"🫘", img:U("1490645935967-10de6ba17061"), available:true},
  {id:"b3", name:"طعمية وبطاطس", desc:"طعمية سخنة، بطاطس محمرة، سلطة بلدي ومخلل", price:55, cat:"فطار", emoji:"🧆", img:U("1482049016688-2d3e1b311543"), available:true},
  // مشويات
  {id:"g1", name:"كفتة مشوية على الفحم", desc:"كفتة بلدي على الفحم مع رز بسمتي وسلطة وطحينة", price:180, cat:"مشويات", emoji:"🍢", img:U("1555939594-58d7cb561ad1"), available:true},
  {id:"g2", name:"ريش ضاني مشوية", desc:"ريش ضاني متبلة ومشوية على الفحم، مع خضار سوتيه", price:240, cat:"مشويات", emoji:"🍖", img:U("1544025162-d76694265947"), available:true},
  {id:"g3", name:"فراخ مشوية", desc:"نص فرخة مشوية على الفحم مع رز وعيش وطحينة", price:170, cat:"مشويات", emoji:"🍗", img:U("1504674900247-0877df9cc836"), available:true},
  // بيتزا وباستا
  {id:"p1", name:"بيتزا مارجريتا", desc:"صلصة طماطم، موتزاريلا طازة، ريحان — عجينة إيطالي", price:140, cat:"بيتزا وباستا", emoji:"🍕", img:U("1574071318508-1cdbab80d002"), available:true},
  {id:"p2", name:"بيتزا فراخ باربكيو", desc:"فراخ بصوص الباربكيو، موتزاريلا، بصل وفلفل ألوان", price:175, cat:"بيتزا وباستا", emoji:"🍕", img:U("1565299624946-b28f40a0ae38"), available:true},
  {id:"p3", name:"باستا ألفريدو بالفراخ", desc:"باستا بصوص كريمة الألفريدو وشرايح فراخ وجبنة بارميزان", price:150, cat:"بيتزا وباستا", emoji:"🍝", img:U("1621996346565-e3dbc646d9a9"), available:true},
  // مشروبات ساخنة
  {id:"h1", name:"قهوة تركي", desc:"قهوة تركي على الرمل — سادة، مظبوط أو زيادة", price:35, cat:"مشروبات ساخنة", emoji:"☕", img:U("1509042239860-f550ce710b93"), available:true},
  {id:"h2", name:"لاتيه", desc:"إسبريسو مع حليب مبخر ورغوة ناعمة", price:55, cat:"مشروبات ساخنة", emoji:"🥛", img:U("1541167760496-1628856ab772"), available:true},
  {id:"h3", name:"شاي بالنعناع", desc:"شاي أحمر بالنعناع الفريش على الطريقة المصرية", price:25, cat:"مشروبات ساخنة", emoji:"🍵", img:U("1556679343-c7306c1976bc"), available:true},
  // مشروبات باردة
  {id:"c1", name:"عصير مانجو فريش", desc:"مانجو طبيعي 100% من غير سكر مضاف", price:60, cat:"مشروبات باردة", emoji:"🥭", img:U("1551024709-8f23befc6f87"), available:true},
  {id:"c2", name:"ميلك شيك أوريو", desc:"آيس كريم فانيليا مع بسكوت أوريو وصوص شوكولاتة", price:75, cat:"مشروبات باردة", emoji:"🥤", img:U("1572490122747-3968b75cc699"), available:true},
  {id:"c3", name:"ليموناضة بالنعناع", desc:"ليمون فريش بالنعناع والثلج — منعشة في عز الحر", price:40, cat:"مشروبات باردة", emoji:"🍋", img:U("1437418747212-8d9709afab22"), available:true},
  // حلويات
  {id:"d1", name:"أم علي بالقشطة", desc:"أم علي سخنة بالقشطة والمكسرات على الطريقة الأصلية", price:65, cat:"حلويات", emoji:"🍮", img:U("1488477181946-6428a0291777"), available:true},
  {id:"d2", name:"تشيز كيك فراولة", desc:"تشيز كيك كريمي مع صوص فراولة طازة", price:85, cat:"حلويات", emoji:"🍰", img:U("1565958011703-44f9829ba187"), available:true},
  {id:"d3", name:"آيس كريم صنداي", desc:"3 سكوب آيس كريم مع صوص كراميل ومكسرات", price:70, cat:"حلويات", emoji:"🍨", img:U("1563805042-7684c019e1cb"), available:true}
];

const STATUS = {
  "new":       {label:"🆕 جديد",        cls:"new",       next:"preparing", nextLabel:"▶️ بدء التحضير"},
  "preparing": {label:"👨‍🍳 قيد التحضير", cls:"preparing", next:"ready",     nextLabel:"✅ جاهز"},
  "ready":     {label:"🔔 جاهز",        cls:"ready",     next:"done",      nextLabel:"✔️ تم التسليم"},
  "done":      {label:"✔️ تم التسليم",   cls:"done",      next:null,        nextLabel:null}
};

const LS = {menu:"qrmenu_menu_v1", orders:"qrmenu_orders_v1", cart:"qrmenu_cart_v1", table:"qrmenu_table_v1", whatsapp:"qrmenu_whatsapp_v1"};

let restaurantWhatsApp = load(LS.whatsapp, ""); // رقم واتساب المطعم لاستقبال الطلبات (بصيغة دولية من غير +، مثال: 201xxxxxxxxx)

let menu = load(LS.menu, null) || structuredClone(DEFAULT_MENU);
// أعد بناء أزرار التصنيفات من الأصناف المحفوظة، عشان التصنيفات اللي جت من الاستيراد تفضل ظاهرة بعد إعادة تحميل الصفحة
menu.forEach(m => { if (m.category && !CATS.includes(m.category)) CATS.push(m.category); });
let orders = load(LS.orders, []);
let cart = load(LS.cart, {}); // {itemId: qty}
let activeCat = "الكل";
let searchTerm = "";

function load(key, fallback){
  try { const v = JSON.parse(localStorage.getItem(key)); return v === null || v === undefined ? fallback : v; }
  catch(e){ return fallback; }
}
function save(key, val){ try { localStorage.setItem(key, JSON.stringify(val)); } catch(e){} }
function saveAll(){ save(LS.menu, menu); save(LS.orders, orders); save(LS.cart, cart); }

const $ = (s) => document.querySelector(s);
const fmt = (n) => n.toLocaleString("ar-EG") + " ج.م";
const todayStr = () => new Date().toISOString().slice(0,10);

/* ---------- واتساب المطعم ---------- */
function normalizeWhatsApp(raw){
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = "20" + d.slice(1); // رقم مصري يبدأ بـ 01 → 201
  return d;
}
function buildOrderWhatsAppText(order){
  const lines = [`طلب جديد 🍽️ مطعم وكافيه الدار`, `ترابيزة ${order.table} • طلب #${order.num}`, ``];
  order.items.forEach(i => lines.push(`• ${i.name} × ${i.qty} — ${i.price * i.qty} ج.م`));
  lines.push(``, `الإجمالي: ${order.total} ج.م`);
  if (order.notes) lines.push(`ملاحظات: ${order.notes}`);
  return lines.join("\n");
}
function sendOrderWhatsApp(order){
  const num = normalizeWhatsApp(restaurantWhatsApp);
  if (!num) return false;
  const url = "https://wa.me/" + num + "?text=" + encodeURIComponent(buildOrderWhatsAppText(order));
  window.open(url, "_blank");
  return true;
}
function saveWhatsAppNumber(){
  const v = normalizeWhatsApp($("#whatsappInput").value);
  restaurantWhatsApp = v;
  save(LS.whatsapp, v);
  $("#whatsappStatus").textContent = v ? `✅ متسجل: ${v} — الطلبات هتوصل للمطعم على واتساب` : "⚠️ الرقم فاضي — الطلبات هتتسجل على الجهاز بس";
  toast(v ? "✅ رقم واتساب المطعم اتسجل" : "رقم واتساب المطعم اتمسح");
}

/* ---------- QR ---------- */
function initQR(){
  const url = location.href.startsWith("http") ? location.href : "https://adamamr400.github.io/adamamr400/qr-menu/";
  $("#qrUrl").textContent = url;
  $("#qrImg").src = "https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=6&color=0E1B33&data=" + encodeURIComponent(url);
  $("#qrImg").onerror = () => { $("#qrImg").style.display = "none"; };
}

/* ---------- الترابيزات ---------- */
function fillTables(){
  const opts = ['<option value="">🪑 اختار ترابيزتك</option>'];
  for (let i = 1; i <= 20; i++) opts.push(`<option value="${i}">ترابيزة ${i}</option>`);
  $("#tableSelect").innerHTML = opts.join("");
  $("#drawerTable").innerHTML = opts.join("");
  const saved = load(LS.table, "");
  if (saved){ $("#tableSelect").value = saved; $("#drawerTable").value = saved; }
}
function currentTable(){ return $("#tableSelect").value || $("#drawerTable").value || ""; }
function setTable(v){
  $("#tableSelect").value = v; $("#drawerTable").value = v;
  save(LS.table, v);
}

/* ---------- المنيو (عرض العميل) ---------- */
function renderCats(){
  $("#catTabs").innerHTML = CATS.map(c =>
    `<button class="cat-btn ${c === activeCat ? "active" : ""}" data-cat="${c}">${c === "الكل" ? "🍽️ الكل" : c}</button>`
  ).join("");
  document.querySelectorAll(".cat-btn").forEach(b => b.onclick = () => { activeCat = b.dataset.cat; renderCats(); renderMenu(); });
}

function filteredMenu(){
  return menu.filter(m => {
    const okCat = activeCat === "الكل" || m.cat === activeCat;
    const q = searchTerm.trim();
    const okQ = !q || (m.name + " " + m.desc + " " + m.cat).includes(q);
    return okCat && okQ;
  });
}

function renderMenu(){
  const list = filteredMenu();
  $("#noResults").style.display = list.length ? "none" : "block";
  $("#menuGrid").innerHTML = list.map(m => {
    const q = cart[m.id] || 0;
    return `<article class="card">
      <div class="thumb">
        <span class="thumb-emoji">${m.emoji || "🍽️"}</span>
        ${m.img ? `<img src="${m.img}" alt="${m.name}" loading="lazy" onerror="this.remove()">` : ""}
        <span class="badge ${m.available ? "" : "off"}">${m.available ? m.cat : "غير متوفر حالياً"}</span>
      </div>
      <div class="card-body">
        <h3>${m.name}</h3>
        <p>${m.desc || ""}</p>
        <div class="price-row">
          <span class="price">${m.price} <small>ج.م</small></span>
          ${q > 0 ? `<span class="qty-ctl">
            <button onclick="changeQty('${m.id}',1)" aria-label="زيادة">+</button>
            <span>${q}</span>
            <button onclick="changeQty('${m.id}',-1)" aria-label="تقليل">−</button>
          </span>` : ""}
        </div>
        <button class="add-btn" ${m.available ? "" : "disabled"} onclick="addToCart('${m.id}')">
          ${m.available ? (q > 0 ? "➕ أضف كمان" : "🛒 أضف للسلة") : "غير متوفر"}
        </button>
      </div>
    </article>`;
  }).join("");
}

/* ---------- السلة ---------- */
function cartCount(){ return Object.values(cart).reduce((a,b) => a+b, 0); }
function cartTotal(){
  return Object.entries(cart).reduce((sum, [id, q]) => {
    const m = menu.find(x => x.id === id); return sum + (m ? m.price * q : 0);
  }, 0);
}
function addToCart(id){
  const m = menu.find(x => x.id === id);
  if (!m || !m.available) return;
  cart[id] = (cart[id] || 0) + 1;
  save(LS.cart, cart); renderMenu(); renderCart(); toast(`✅ ${m.name} اتضافت للسلة`);
}
function changeQty(id, d){
  cart[id] = (cart[id] || 0) + d;
  if (cart[id] <= 0) delete cart[id];
  save(LS.cart, cart); renderMenu(); renderCart();
}
function renderCart(){
  $("#cartCount").textContent = cartCount();
  $("#cartTotal").textContent = cartTotal();
  $("#drawerTotal").textContent = fmt(cartTotal());
  const entries = Object.entries(cart);
  $("#cartEmpty").style.display = entries.length ? "none" : "block";
  $("#cartItems").innerHTML = entries.map(([id, q]) => {
    const m = menu.find(x => x.id === id); if (!m) return "";
    return `<div class="cart-item">
      <span class="ci-emoji">${m.emoji || "🍽️"}</span>
      <div class="ci-info"><b>${m.name}</b><span>${m.price} ج.م × ${q} = ${m.price * q} ج.م</span></div>
      <span class="qty-ctl">
        <button onclick="changeQty('${id}',1)">+</button><span>${q}</span><button onclick="changeQty('${id}',-1)">−</button>
      </span>
    </div>`;
  }).join("");
}
function openDrawer(){ renderCart(); $("#cartDrawer").classList.add("open"); $("#drawerBackdrop").classList.add("open"); }
function closeDrawer(){ $("#cartDrawer").classList.remove("open"); $("#drawerBackdrop").classList.remove("open"); }

function placeOrder(){
  const entries = Object.entries(cart);
  if (!entries.length){ toast("سلتك فاضية — ضيف حاجة الأول"); return; }
  const table = currentTable();
  if (!table){ toast("اختار رقم الترابيزة الأول 🪑"); $("#drawerTable").focus(); return; }
  const items = entries.map(([id, q]) => {
    const m = menu.find(x => x.id === id);
    return {id, name:m.name, price:m.price, qty:q};
  });
  const order = {
    id: "ord-" + Date.now(),
    num: orders.length + 1,
    table, items,
    total: items.reduce((s,i) => s + i.price * i.qty, 0),
    notes: $("#orderNotes").value.trim(),
    status: "new",
    time: new Date().toISOString()
  };
  orders.unshift(order);
  cart = {};
  $("#orderNotes").value = "";
  saveAll(); renderMenu(); renderCart(); renderAdmin(); closeDrawer();
  if (sendOrderWhatsApp(order)){
    toast(`🎉 طلبك اتبعت للمطعم على واتساب — ترابيزة ${table} • ${fmt(order.total)}`);
  } else {
    toast(`🎉 طلبك اتسجل — حط رقم واتساب المطعم من لوحة المطعم عشان الطلبات توصله`);
  }
}

/* ---------- لوحة المطعم ---------- */
function todayOrders(){
  const t = todayStr();
  return orders.filter(o => o.time.slice(0,10) === t);
}
function renderAdmin(){
  const todays = todayOrders();
  $("#todaySales").textContent = fmt(todays.filter(o => o.status !== "done" || true).reduce((s,o) => s + o.total, 0));
  $("#todayOrders").textContent = todays.length;
  $("#activeOrders").textContent = orders.filter(o => o.status !== "done").length;

  $("#noOrders").style.display = orders.length ? "none" : "block";
  $("#ordersList").innerHTML = orders.map(o => {
    const st = STATUS[o.status];
    const time = new Date(o.time).toLocaleTimeString("ar-EG", {hour:"2-digit", minute:"2-digit"});
    return `<div class="order-card s-${st.cls}">
      <div class="order-top">
        <b>طلب #${o.num} • ترابيزة ${o.table} • ${time}</b>
        <span class="status-pill ${st.cls}">${st.label}</span>
      </div>
      <ul class="order-items">
        ${o.items.map(i => `<li>• ${i.name} × ${i.qty} — ${i.price * i.qty} ج.م</li>`).join("")}
      </ul>
      ${o.notes ? `<p class="order-meta">📝 ملاحظات: ${o.notes}</p>` : ""}
      <p class="order-meta">الإجمالي: <b>${fmt(o.total)}</b></p>
      <div class="order-actions">
        ${st.next ? `<button class="btn btn-gold" onclick="advanceOrder('${o.id}')">${st.nextLabel}</button>` : ""}
        <button class="btn btn-danger" onclick="deleteOrder('${o.id}')">🗑️ حذف</button>
      </div>
    </div>`;
  }).join("");

  // إدارة المنيو
  $("#menuManage").innerHTML = menu.map(m => `
    <div class="mrow">
      <span class="m-emoji">${m.emoji || "🍽️"}</span>
      <div class="m-info"><b>${m.name}</b><span>${m.cat} • ${m.desc || ""}</span></div>
      <label>السعر <input type="number" min="1" value="${m.price}" onchange="editPrice('${m.id}', this.value)"> ج.م</label>
      <label class="switch" title="متوفر / غير متوفر">
        <input type="checkbox" ${m.available ? "checked" : ""} onchange="toggleAvailable('${m.id}', this.checked)">
        <span class="slider"></span>
      </label>
      <button class="btn btn-danger" onclick="deleteItem('${m.id}')">🗑️ حذف</button>
    </div>`).join("");
}
function advanceOrder(id){
  const o = orders.find(x => x.id === id); if (!o) return;
  o.status = STATUS[o.status].next;
  save(LS.orders, orders); renderAdmin();
  toast(`طلب #${o.num} → ${STATUS[o.status].label}`);
}
function deleteOrder(id){
  if (!confirm("تحذف الطلب ده؟")) return;
  orders = orders.filter(x => x.id !== id);
  save(LS.orders, orders); renderAdmin();
}
function editPrice(id, v){
  const m = menu.find(x => x.id === id); const p = parseInt(v, 10);
  if (!m || !p || p < 1){ toast("سعر غير صحيح"); renderAdmin(); return; }
  m.price = p; save(LS.menu, menu); renderMenu();
}
function toggleAvailable(id, on){
  const m = menu.find(x => x.id === id); if (!m) return;
  m.available = on; save(LS.menu, menu); renderMenu(); renderAdmin();
}
function deleteItem(id){
  if (!confirm("تحذف الصنف ده من المنيو؟")) return;
  menu = menu.filter(x => x.id !== id);
  delete cart[id];
  saveAll(); renderMenu(); renderCart(); renderAdmin();
}

/* ---------- التبديل بين العرضين ---------- */
function showAdmin(){
  $("#customerView").style.display = "none";
  $("#adminView").style.display = "block";
  $("#whatsappInput").value = restaurantWhatsApp;
  $("#whatsappStatus").textContent = restaurantWhatsApp
    ? `✅ متسجل: ${restaurantWhatsApp} — الطلبات هتوصل للمطعم على واتساب`
    : "⚠️ لسه متسجلش رقم — الطلبات بتتسجل على الجهاز بس";
  renderAdmin();
  window.scrollTo({top:0, behavior:"smooth"});
}
function showCustomer(){
  $("#adminView").style.display = "none";
  $("#customerView").style.display = "block";
  renderMenu();
  window.scrollTo({top:0, behavior:"smooth"});
}

/* ---------- إعادة تعيين العرض ---------- */
function resetDemo(){
  if (!confirm("ترجع بيانات العرض الأصلية؟ (المنيو والطلبات هترجع زي الأول)")) return;
  menu = structuredClone(DEFAULT_MENU);
  orders = []; cart = {};
  saveAll(); activeCat = "الكل"; searchTerm = ""; $("#searchInput").value = "";
  renderCats(); renderMenu(); renderCart(); renderAdmin();
  toast("↺ بيانات العرض رجعت زي الأول");
}

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg){
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}

/* ---------- استيراد من إكسيل / CSV ---------- */
// بيقرأ ملف .xlsx (عن طريق SheetJS من CDN) أو .csv، ويدخّل أصناف المنيو من غير ما يمسح الموجود.
// الأعمدة بتتكتشف لوحدها بالعربي أو الإنجليزي. المعاينة قبل الحفظ إجبارية.
const IMPORT_ALIASES = {
  name:     ["الاسم", "اسم الصنف", "اسم المنتج", "الصنف", "المنتج", "name", "product", "item"],
  price:    ["السعر", "سعر", "price"],
  qty:      ["الكمية", "quantity", "المخزون", "stock", "qty"],
  category: ["التصنيف", "الفئة", "category", "القسم", "cat"],
  desc:     ["الوصف", "وصف", "description"],
  barcode:  ["الباركود", "باركود", "barcode"]
};
function normHeader(h){ return String(h || "").replace(/\uFEFF/g, "").trim().toLowerCase().replace(/\s+/g, " "); }
function toNum(v){
  if (v === null || v === undefined) return NaN;
  let s = String(v).trim()
    .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/[٬,]/g, "").replace(/ج\.?م|جنيه/g, "").trim();
  if (s === "") return NaN;
  const n = Number(s);
  return isFinite(n) ? n : NaN;
}
function parseCSV(text){
  text = String(text || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [], cur = "", inQ = false;
  for (let i = 0; i < text.length; i++){
    const ch = text[i];
    if (inQ){
      if (ch === '"'){ if (text[i+1] === '"'){ cur += '"'; i++; } else inQ = false; }
      else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ","){ row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r"){
      if (ch === "\r" && text[i+1] === "\n") i++;
      row.push(cur); cur = ""; rows.push(row); row = [];
    } else cur += ch;
  }
  if (cur !== "" || row.length){ row.push(cur); rows.push(row); }
  return rows;
}
function mapColumns(headers){
  const map = {};
  (headers || []).forEach((h, i) => {
    const n = normHeader(h);
    for (const field in IMPORT_ALIASES){
      if (IMPORT_ALIASES[field].includes(n) && !(field in map)) map[field] = i;
    }
  });
  return map;
}
function rowsToItems(rows){
  const headers = rows[0] || [];
  const map = mapColumns(headers);
  if (!("name" in map) || !("price" in map)) return { error: "missing-columns", map };
  const valid = [];
  let skipped = 0;
  for (let r = 1; r < rows.length; r++){
    const row = rows[r];
    if (!row || row.every(c => String(c == null ? "" : c).trim() === "")) continue;
    const name = String(row[map.name] == null ? "" : row[map.name]).trim();
    const price = toNum(row[map.price]);
    if (!name || !(price >= 0)){ skipped++; continue; }
    const item = { name, price };
    if ("category" in map){ const c = String(row[map.category] == null ? "" : row[map.category]).trim(); if (c) item.category = c; }
    if ("desc" in map){ const d = String(row[map.desc] == null ? "" : row[map.desc]).trim(); if (d) item.desc = d; }
    valid.push(item);
  }
  return { valid, skipped, map };
}
function loadXLSX(){
  return new Promise((resolve, reject) => {
    if (window.XLSX) return resolve(window.XLSX);
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
    s.onload = () => resolve(window.XLSX);
    s.onerror = () => reject(new Error("cdn"));
    document.head.appendChild(s);
    setTimeout(() => { if (!window.XLSX) reject(new Error("timeout")); }, 15000);
  });
}
async function readImportFile(file){
  const name = (file.name || "").toLowerCase();
  if (name.endsWith(".csv")) return parseCSV(await file.text());
  if (name.endsWith(".xlsx") || name.endsWith(".xls")){
    const XLSX = await loadXLSX();
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
  }
  throw new Error("نوع الملف غير مدعوم — اختار ملف .xlsx أو .csv");
}
function escHtml(s){ return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function previewHTML(items){
  const rows = items.slice(0, 10).map(it =>
    `<tr><td>${escHtml(it.name)}</td><td>${it.price}</td><td>${escHtml(it.category || "—")}</td></tr>`).join("");
  return `<table><thead><tr><th>الاسم</th><th>السعر</th><th>التصنيف</th></tr></thead><tbody>${rows}</tbody></table>` +
    (items.length > 10 ? `<p class="import-hint">…و ${items.length - 10} صنف كمان</p>` : "");
}
let pendingImport = null;
function showImportError(msg){
  $("#importSummary").textContent = "";
  $("#importPreview").innerHTML = "";
  const el = $("#importError");
  el.textContent = "❌ " + msg;
  el.style.display = "block";
  $("#confirmImportBtn").style.display = "none";
  $("#importModal").style.display = "flex";
}
function applyImport(items){
  let added = 0, updated = 0;
  items.forEach(it => {
    const ex = menu.find(m => m.name.trim().toLowerCase() === it.name.toLowerCase());
    if (ex){
      ex.price = it.price;
      if (it.category){
        if (!CATS.includes(it.category)) CATS.push(it.category);
        ex.cat = it.category;
      }
      if (it.desc !== undefined) ex.desc = it.desc;
      updated++;
    } else {
      const cat = it.category || "فطار";
      if (!CATS.includes(cat)) CATS.push(cat);
      menu.push({ id: "m-" + Date.now() + "-" + added, name: it.name, desc: it.desc || "", price: it.price, cat, emoji: "🍽️", img: "", available: true });
      added++;
    }
  });
  $("#newCat").innerHTML = CATS.filter(c => c !== "الكل").map(c => `<option>${c}</option>`).join("");
  save(LS.menu, menu); renderCats(); renderMenu(); renderAdmin();
  return { added, updated };
}
function downloadTemplate(){
  const csv = "\uFEFF" + "الاسم,السعر,التصنيف,الوصف\nبيتزا مارجريتا,140,بيتزا وباستا,صلصة طماطم وموتزاريلا\nقهوة تركي,35,مشروبات ساخنة,قهوة على الرمل\n";
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "نموذج-منيو.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function wireImport(){
  $("#importFileBtn").onclick = () => $("#importFileInput").click();
  $("#downloadTemplateBtn").onclick = downloadTemplate;
  $("#importFileInput").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const rows = await readImportFile(file);
      const res = rowsToItems(rows);
      if (res.error === "missing-columns"){
        showImportError('الأعمدة مش واضحة — الملف لازم يحتوي على عمود "الاسم" وعمود "السعر". الأعمدة المتاحة: الاسم / name، السعر / price، التصنيف / category، الوصف / description.');
        return;
      }
      if (!res.valid.length){
        showImportError("مفيش صفوف صالحة في الملف — تأكد إن كل صف فيه اسم وسعر صحيح.");
        return;
      }
      pendingImport = res.valid;
      $("#importSummary").textContent = `✅ ${res.valid.length} صف صالح` + (res.skipped ? ` • ⏭️ ${res.skipped} صف اتخطى (من غير اسم أو سعر)` : "");
      $("#importPreview").innerHTML = previewHTML(res.valid);
      $("#importError").style.display = "none";
      $("#confirmImportBtn").style.display = "";
      $("#importModal").style.display = "flex";
    } catch (err){
      showImportError(err.message === "cdn" || err.message === "timeout"
        ? "تعذر تحميل مكتبة الإكسيل — تحقق من الإنترنت وحاول تاني، أو جرّب ملف CSV."
        : (err.message || "حصل خطأ أثناء قراءة الملف"));
    }
  });
  $("#confirmImportBtn").onclick = () => {
    if (!pendingImport) return;
    const r = applyImport(pendingImport);
    pendingImport = null;
    $("#importModal").style.display = "none";
    toast(`✅ تم الاستيراد: ${r.added} صنف جديد • ${r.updated} صنف اتحدث`);
  };
  $("#cancelImportBtn").onclick = () => { pendingImport = null; $("#importModal").style.display = "none"; };
}

/* ---------- init ---------- */
function init(){
  initQR();
  fillTables();
  // فئات الإضافة في لوحة المطعم
  $("#newCat").innerHTML = CATS.filter(c => c !== "الكل").map(c => `<option>${c}</option>`).join("");
  renderCats(); renderMenu(); renderCart(); renderAdmin();

  $("#searchInput").addEventListener("input", e => { searchTerm = e.target.value; renderMenu(); });
  $("#tableSelect").addEventListener("change", e => setTable(e.target.value));
  $("#drawerTable").addEventListener("change", e => setTable(e.target.value));
  $("#cartFab").onclick = openDrawer;
  $("#closeDrawerBtn").onclick = closeDrawer;
  $("#drawerBackdrop").onclick = closeDrawer;
  $("#placeOrderBtn").onclick = placeOrder;
  $("#adminToggleBtn").onclick = showAdmin;
  $("#backToMenuBtn").onclick = showCustomer;
  $("#resetBtn").onclick = resetDemo;
  $("#saveWhatsAppBtn").onclick = saveWhatsAppNumber;
  wireImport();

  $("#addItemForm").addEventListener("submit", e => {
    e.preventDefault();
    const name = $("#newName").value.trim();
    const price = parseInt($("#newPrice").value, 10);
    if (!name || !price || price < 1) return;
    menu.push({
      id: "m-" + Date.now(),
      name,
      desc: $("#newDesc").value.trim(),
      price,
      cat: $("#newCat").value,
      emoji: $("#newEmoji").value.trim() || "🍽️",
      img: $("#newImg").value.trim() || "",
      available: true
    });
    e.target.reset();
    save(LS.menu, menu); renderMenu(); renderAdmin();
    toast(`✅ ${name} اتضافت للمنيو`);
  });
}
document.addEventListener("DOMContentLoaded", init);
