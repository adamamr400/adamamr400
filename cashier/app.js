// نظام كاشير ومخزون للمحلات — كل البيانات محفوظة في متصفحك (localStorage)
const DB_KEY = 'cashier_db_v1';

const DEMO_PRODUCTS = [
  { id: 1,  name: 'أرز 5 كجم',        price: 180, stock: 24, barcode: '6221001', category: 'بقالة' },
  { id: 2,  name: 'سكر 1 كجم',        price: 35,  stock: 40, barcode: '6221002', category: 'بقالة' },
  { id: 3,  name: 'زيت 1 لتر',        price: 95,  stock: 18, barcode: '6221003', category: 'بقالة' },
  { id: 4,  name: 'شاي 250 جم',       price: 45,  stock: 30, barcode: '6221004', category: 'بقالة' },
  { id: 5,  name: 'مكرونة 500 جم',    price: 18,  stock: 55, barcode: '6221005', category: 'بقالة' },
  { id: 6,  name: 'دقيق 1 كجم',       price: 25,  stock: 8,  barcode: '6221006', category: 'بقالة' },
  { id: 7,  name: 'عدس 1 كجم',        price: 55,  stock: 12, barcode: '6221007', category: 'بقالة' },
  { id: 8,  name: 'جبنة رومي 1 كجم',  price: 320, stock: 6,  barcode: '6221008', category: 'أجبان' },
  { id: 9,  name: 'بيض (كرتونة)',     price: 150, stock: 15, barcode: '6221009', category: 'بقالة' },
  { id: 10, name: 'لبن 1 لتر',        price: 30,  stock: 4,  barcode: '6221010', category: 'ألبان' },
  { id: 11, name: 'صابون غسيل',       price: 40,  stock: 22, barcode: '6221011', category: 'منظفات' },
  { id: 12, name: 'مياه 1.5 لتر',     price: 10,  stock: 60, barcode: '6221012', category: 'مشروبات' },
];

let db = loadDB();
let cart = [];           // [{id, qty}]
let payMethod = 'نقدي';
let editingId = null;
let lastSale = null;

function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) { const d = JSON.parse(raw); if (d.products && d.sales) return d; }
  } catch (e) {}
  return { products: JSON.parse(JSON.stringify(DEMO_PRODUCTS)), sales: [] };
}
function saveDB() { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
function fmt(n) { return Number(n).toLocaleString('en-EG') + ' ج.م'; }
function todayStr() { return new Date().toISOString().slice(0, 10); }
function $(id) { return document.getElementById(id); }

// ---------- القفل الخاص ----------
// الرقم السري بيعيّنه صاحب النظام أول مرة يتفتح، وبيتحفظ مشفر على جهازه بس.
// ده قفل عملي يمنع أي حد يفتح النظام من غير الرقم — مش حماية بنكية.
const PIN_KEY = 'cashier_pin_hash';
function hashPin(pin) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < pin.length; i++) {
    const ch = pin.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16) + (h1 >>> 0).toString(16);
}
function lockErr(msg) { const el = $('lockError'); el.textContent = msg; el.style.display = 'block'; }
function initLock() {
  const saved = localStorage.getItem(PIN_KEY);
  const screen = $('lockScreen');
  screen.style.display = 'flex';
  if (!saved) {
    $('lockTitle').textContent = 'نظام خاص 🔒';
    $('lockText').textContent = 'عيّن رقم سري من 4 أرقام أو أكثر — هيتطلب كل مرة تفتح النظام';
    $('lockPin2').style.display = 'block';
    $('lockBtn').textContent = 'تعيين الرقم السري';
    $('lockBtn').onclick = () => {
      const a = $('lockPin').value.trim(), b = $('lockPin2').value.trim();
      if (a.length < 4) return lockErr('الرقم السري لازم 4 أرقام على الأقل');
      if (a !== b) return lockErr('الرقمين مش زي بعض — اكتبهم تاني');
      localStorage.setItem(PIN_KEY, hashPin(a));
      screen.style.display = 'none';
    };
  } else {
    $('lockTitle').textContent = 'النظام مقفول 🔒';
    $('lockText').textContent = 'اكتب الرقم السري عشان تفتح النظام';
    $('lockBtn').textContent = 'فتح النظام';
    $('lockResetBtn').style.display = 'block';
    $('lockBtn').onclick = () => {
      if (hashPin($('lockPin').value.trim()) === saved) screen.style.display = 'none';
      else lockErr('الرقم غلط — حاول تاني');
    };
    $('lockResetBtn').onclick = () => {
      if (confirm('هتمسح كل بيانات النظام (المنتجات والمبيعات والرقم السري) وتبدأ من جديد؟')) {
        localStorage.clear(); location.reload();
      }
    };
  }
  $('lockPin').addEventListener('keydown', e => { if (e.key === 'Enter') $('lockBtn').click(); });
}
initLock();

// ---------- التبويبات ----------
document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    $('tab-' + btn.dataset.tab).classList.add('active');
    renderAll();
  });
});

// ---------- الكاشير ----------
function renderProductGrid() {
  const q = $('posSearch').value.trim();
  const list = db.products.filter(p =>
    !q || p.name.includes(q) || (p.barcode && p.barcode.includes(q)));
  $('productGrid').innerHTML = list.length ? list.map(p => `
    <div class="product-card ${p.stock <= 0 ? 'out' : ''}" onclick="addToCart(${p.id})">
      <div class="p-name">${p.name}</div>
      <div class="p-price">${fmt(p.price)}</div>
      <div class="p-stock">${p.stock <= 0 ? '❌ خلص' : 'المخزون: ' + p.stock}</div>
    </div>`).join('') : '<p class="hint">مفيش منتجات مطابقة للبحث</p>';
}
function addToCart(id) {
  const p = db.products.find(x => x.id === id);
  if (!p || p.stock <= 0) return;
  const line = cart.find(c => c.id === id);
  if (line) {
    if (line.qty >= p.stock) { alert('الكمية المتاحة من "' + p.name + '" هي ' + p.stock + ' بس'); return; }
    line.qty++;
  } else cart.push({ id, qty: 1 });
  renderCart();
}
function changeQty(id, d) {
  const line = cart.find(c => c.id === id);
  const p = db.products.find(x => x.id === id);
  if (!line || !p) return;
  line.qty += d;
  if (line.qty >= p.stock && d > 0) { line.qty = p.stock; alert('وصلت لأقصى كمية متاحة (' + p.stock + ')'); }
  if (line.qty <= 0) cart = cart.filter(c => c.id !== id);
  renderCart();
}
function removeLine(id) { cart = cart.filter(c => c.id !== id); renderCart(); }
function cartTotals() {
  const sub = cart.reduce((s, c) => {
    const p = db.products.find(x => x.id === c.id);
    return s + (p ? p.price * c.qty : 0);
  }, 0);
  const disc = Math.max(0, Math.min(Number($('discount').value) || 0, sub));
  return { sub, disc, total: sub - disc };
}
function renderCart() {
  $('cartItems').innerHTML = cart.map(c => {
    const p = db.products.find(x => x.id === c.id);
    if (!p) return '';
    return `<div class="cart-item">
      <span class="ci-name">${p.name}<br><span class="ci-price">${fmt(p.price)} × ${c.qty}</span></span>
      <button class="qty-btn" onclick="changeQty(${p.id},1)">+</button>
      <span class="qty-num">${c.qty}</span>
      <button class="qty-btn" onclick="changeQty(${p.id},-1)">−</button>
      <span class="ci-total">${fmt(p.price * c.qty)}</span>
      <button class="ci-del" onclick="removeLine(${p.id})">🗑️</button>
    </div>`;
  }).join('');
  $('cartEmpty').style.display = cart.length ? 'none' : 'block';
  const t = cartTotals();
  $('subTotal').textContent = fmt(t.sub);
  $('grandTotal').textContent = fmt(t.total);
}
$('posSearch').addEventListener('input', renderProductGrid);
$('discount').addEventListener('input', renderCart);
$('clearCartBtn').addEventListener('click', () => { cart = []; $('discount').value = 0; renderCart(); });
document.querySelectorAll('.pay').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.pay').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  payMethod = b.dataset.pay;
}));

$('checkoutBtn').addEventListener('click', () => {
  if (!cart.length) { alert('السلة فاضية — ضيف منتج الأول'); return; }
  const t = cartTotals();
  const items = cart.map(c => {
    const p = db.products.find(x => x.id === c.id);
    return { id: p.id, name: p.name, price: p.price, qty: c.qty };
  });
  // نقص المخزون
  items.forEach(it => { const p = db.products.find(x => x.id === it.id); if (p) p.stock -= it.qty; });
  const sale = {
    id: Date.now(),
    date: new Date().toISOString(),
    items, subtotal: t.sub, discount: t.disc, total: t.total, payment: payMethod
  };
  db.sales.unshift(sale);
  saveDB();
  lastSale = sale;
  cart = []; $('discount').value = 0;
  renderAll();
  showReceipt(sale);
});

function showReceipt(sale) {
  const d = new Date(sale.date);
  const lines = sale.items.map(it =>
    `<div class="r-row"><span>${it.name} × ${it.qty}</span><span>${fmt(it.price * it.qty)}</span></div>`).join('');
  $('receiptBody').innerHTML = `
    <div class="r-head">🏪 محلّي<br><small>${d.toLocaleDateString('ar-EG')} — ${d.toLocaleTimeString('ar-EG', {hour:'2-digit', minute:'2-digit'})}</small></div>
    ${lines}
    <div class="r-row"><span>المجموع الفرعي</span><span>${fmt(sale.subtotal)}</span></div>
    <div class="r-row"><span>الخصم</span><span>${fmt(sale.discount)}</span></div>
    <div class="r-row"><span>طريقة الدفع</span><span>${sale.payment}</span></div>
    <div class="r-row r-total"><span>الإجمالي</span><span>${fmt(sale.total)}</span></div>
    <div class="r-head" style="margin-top:8px">شكرًا لزيارتك 🙏</div>`;
  $('receiptModal').style.display = 'flex';
}
$('closeReceiptBtn').addEventListener('click', () => { $('receiptModal').style.display = 'none'; });
$('printReceiptBtn').addEventListener('click', () => window.print());
$('waReceiptBtn').addEventListener('click', () => {
  if (!lastSale) return;
  const s = lastSale;
  const lines = s.items.map(it => `• ${it.name} × ${it.qty} = ${fmt(it.price * it.qty)}`).join('\n');
  const text = `🧾 فاتورة — محلّي\n${lines}\nالخصم: ${fmt(s.discount)}\nالإجمالي: ${fmt(s.total)}\nالدفع: ${s.payment}\nشكرًا لزيارتك 🙏`;
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
});

// ---------- المنتجات ----------
function renderProducts() {
  const q = $('productsSearch').value.trim();
  const list = db.products.filter(p => !q || p.name.includes(q) || (p.barcode && p.barcode.includes(q)) || (p.category && p.category.includes(q)));
  $('productsCount').textContent = db.products.length;
  $('productsList').innerHTML = list.length ? list.map(p => `
    <div class="prod-row">
      <span class="pr-name">${p.name}</span>
      <span class="pr-meta">${fmt(p.price)} • مخزون: ${p.stock}${p.barcode ? ' • باركود: ' + p.barcode : ''}${p.category ? ' • ' + p.category : ''}</span>
      <span class="badge ${p.stock <= 0 ? 'red' : p.stock < 5 ? 'red' : p.stock < 10 ? 'orange' : 'green'}">${p.stock <= 0 ? 'خلص' : p.stock < 5 ? 'هيخلص' : p.stock < 10 ? 'قرب يخلص' : 'متوفر'}</span>
      <button class="icon-btn" onclick="startEdit(${p.id})">✏️ تعديل</button>
      <button class="icon-btn" onclick="deleteProduct(${p.id})">🗑️ حذف</button>
    </div>`).join('') : '<p class="hint">مفيش منتجات مطابقة</p>';
}
$('productsSearch').addEventListener('input', renderProducts);
$('addProductBtn').addEventListener('click', () => {
  const name = $('pName').value.trim();
  const price = Number($('pPrice').value);
  const stock = Number($('pStock').value);
  if (!name || !(price >= 0) || $('pPrice').value === '' || !(stock >= 0) || $('pStock').value === '') {
    alert('اكتب اسم المنتج والسعر والكمية صح'); return;
  }
  const data = { name, price, stock, barcode: $('pBarcode').value.trim(), category: $('pCategory').value.trim() || 'عام' };
  if (editingId) {
    Object.assign(db.products.find(p => p.id === editingId), data);
    editingId = null; $('addProductBtn').textContent = 'إضافة المنتج'; $('editHint').style.display = 'none';
  } else {
    db.products.push({ id: Date.now(), ...data });
  }
  ['pName','pPrice','pStock','pBarcode','pCategory'].forEach(id => $(id).value = '');
  saveDB(); renderAll();
});
function startEdit(id) {
  const p = db.products.find(x => x.id === id);
  if (!p) return;
  editingId = id;
  $('pName').value = p.name; $('pPrice').value = p.price; $('pStock').value = p.stock;
  $('pBarcode').value = p.barcode || ''; $('pCategory').value = p.category || '';
  $('addProductBtn').textContent = '💾 حفظ التعديل'; $('editHint').style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
$('cancelEditBtn').addEventListener('click', () => {
  editingId = null; ['pName','pPrice','pStock','pBarcode','pCategory'].forEach(id => $(id).value = '');
  $('addProductBtn').textContent = 'إضافة المنتج'; $('editHint').style.display = 'none';
});
function deleteProduct(id) {
  const p = db.products.find(x => x.id === id);
  if (!p) return;
  if (!confirm('تحذف "' + p.name + '" نهائيًا؟')) return;
  db.products = db.products.filter(x => x.id !== id);
  cart = cart.filter(c => c.id !== id);
  saveDB(); renderAll();
}

// ---------- المخزون ----------
function renderInventory() {
  const sorted = [...db.products].sort((a, b) => a.stock - b.stock);
  $('inventoryList').innerHTML = sorted.length ? sorted.map(p => `
    <div class="inv-row">
      <span class="iv-name">${p.name}</span>
      <span class="badge ${p.stock <= 0 ? 'red' : p.stock < 5 ? 'red' : p.stock < 10 ? 'orange' : 'green'}">${p.stock <= 0 ? 'خلص' : p.stock < 5 ? 'هيخلص' : p.stock < 10 ? 'قرب يخلص' : 'متوفر'}</span>
      <span class="iv-stock">${p.stock}</span>
      <button class="icon-btn" onclick="restock(${p.id}, 10)">➕ 10</button>
      <button class="icon-btn" onclick="restock(${p.id}, 50)">➕ 50</button>
    </div>`).join('') : '<p class="hint">مفيش منتجات</p>';
}
function restock(id, n) {
  const p = db.products.find(x => x.id === id);
  if (!p) return;
  p.stock += n; saveDB(); renderAll();
}

// ---------- المبيعات ----------
function renderSales() {
  const day = $('salesDate').value || todayStr();
  const list = db.sales.filter(s => s.date.slice(0, 10) === day);
  const total = list.reduce((s, x) => s + x.total, 0);
  $('dayTotal').textContent = fmt(total);
  $('dayCount').textContent = list.length;
  $('salesList').innerHTML = list.length ? list.map(s => {
    const d = new Date(s.date);
    const items = s.items.map(it => `${it.name} × ${it.qty}`).join('، ');
    return `<div class="sale-row">
      <div class="sr-head"><span>فاتورة #${String(s.id).slice(-6)}</span><span>${d.toLocaleTimeString('ar-EG', {hour:'2-digit', minute:'2-digit'})} • ${s.payment}</span></div>
      <div class="sr-items">${items}</div>
      <div class="sr-total">الإجمالي: ${fmt(s.total)}${s.discount ? ' (خصم ' + fmt(s.discount) + ')' : ''}</div>
    </div>`;
  }).join('') : '<p class="hint">مفيش مبيعات في اليوم ده</p>';
}
$('salesDate').addEventListener('change', renderSales);

// ---------- الإحصائيات ----------
function renderStats() {
  const today = db.sales.filter(s => s.date.slice(0, 10) === todayStr());
  $('todayTotal').textContent = fmt(today.reduce((s, x) => s + x.total, 0));
  $('todayCount').textContent = today.length;
  $('lowStockCount').textContent = db.products.filter(p => p.stock < 5).length;
}

// ---------- بيانات النظام ----------
$('resetDemoBtn').addEventListener('click', () => {
  if (!confirm('هترجع البيانات التجريبية الأصلية وتمسح أي تعديل؟')) return;
  db = { products: JSON.parse(JSON.stringify(DEMO_PRODUCTS)), sales: [] };
  cart = []; saveDB(); renderAll();
});
$('clearAllBtn').addEventListener('click', () => {
  if (!confirm('هتمسح كل المنتجات والمبيعات نهائيًا؟')) return;
  db = { products: [], sales: [] };
  cart = []; saveDB(); renderAll();
});

// ---------- رسم الكل ----------
function renderAll() {
  renderStats(); renderProductGrid(); renderCart(); renderProducts(); renderInventory(); renderSales();
}
$('salesDate').value = todayStr();
renderAll();
