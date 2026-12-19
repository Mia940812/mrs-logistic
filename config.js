// config.js — 共用 Firebase、導航、登入、同步狀態、統一靚 CSS
const FIREBASE_DB_URL = "https://kms-logistics-default-rtdb.asia-southeast1.firebasedatabase.app";

let FIREBASE_ONLINE = null;

async function dbGet(path) {
  try {
    const res = await fetch(`${FIREBASE_DB_URL}/${path}.json`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    FIREBASE_ONLINE = true;
    updateSyncBadge();
    return await res.json();
  } catch (e) {
    FIREBASE_ONLINE = false;
    updateSyncBadge();
    const local = localStorage.getItem('kms_' + path);
    return local ? JSON.parse(local) : null;
  }
}

async function dbSet(path, data) {
  localStorage.setItem('kms_' + path, JSON.stringify(data));
  try {
    const res = await fetch(`${FIREBASE_DB_URL}/${path}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    FIREBASE_ONLINE = true;
    updateSyncBadge();
    return true;
  } catch (e) {
    FIREBASE_ONLINE = false;
    updateSyncBadge();
    return false;
  }
}

async function dbUpdate(path, data) {
  localStorage.setItem('kms_' + path, JSON.stringify(data));
  try {
    const res = await fetch(`${FIREBASE_DB_URL}/${path}.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    FIREBASE_ONLINE = true;
    updateSyncBadge();
    return true;
  } catch (e) {
    FIREBASE_ONLINE = false;
    updateSyncBadge();
    return false;
  }
}

function normList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (typeof raw === 'object') return Object.values(raw).filter(Boolean);
  return [];
}

function normObj(raw) {
  if (!raw || typeof raw !== 'object') return {};
  return raw;
}

function updateSyncBadge() {
  const el = document.getElementById('syncBadge');
  if (!el) return;
  if (FIREBASE_ONLINE === true) {
    el.textContent = '✅ 已同步 Firebase';
    el.style.background = 'linear-gradient(135deg,#16a34a,#22c55e)';
  } else if (FIREBASE_ONLINE === false) {
    el.textContent = '⚠️ 只存本機，未同步';
    el.style.background = 'linear-gradient(135deg,#dc2626,#ef4444)';
  }
}

// ===== 登入 =====
function currentUser() {
  const raw = localStorage.getItem('kms_login');
  return raw ? JSON.parse(raw) : null;
}

async function loginCheck(username, password) {
  const raw = await dbGet('accounts');
  const list = normList(raw);
  const acc = list.find(a =>
    String(a.username || '').toLowerCase() === String(username || '').toLowerCase() &&
    String(a.password || '') === String(password || '')
  );
  if (!acc) return null;
  localStorage.setItem('kms_login', JSON.stringify(acc));
  return acc;
}

function logout() {
  localStorage.removeItem('kms_login');
  location.reload();
}

function renderLoginScreen() {
  const wrap = document.createElement('div');
  wrap.id = 'loginScreen';
  wrap.innerHTML = `
    <div class="card" style="max-width:400px;margin:80px auto;text-align:center;">
      <h2>KMS Logistics 登入</h2>
      <p style="font-size:.85rem;color:#64748b;margin-bottom:14px;">請輸入帳號及密碼</p>
      <input id="loginUser" placeholder="帳號（例如 mia / AA001）" style="margin-bottom:10px;">
      <input id="loginPwd" type="password" placeholder="密碼" style="margin-bottom:14px;">
      <button onclick="doLogin()" class="success" style="width:100%;">登入</button>
      <div class="status-bar" id="loginMsg" style="color:#dc2626;"></div>
    </div>
  `;
  document.body.innerHTML = '';
  document.body.appendChild(wrap);
}

async function doLogin() {
  const u = document.getElementById('loginUser').value.trim();
  const p = document.getElementById('loginPwd').value;
  const msg = document.getElementById('loginMsg');
  msg.textContent = '登入中…';
  const acc = await loginCheck(u, p);
  if (!acc) {
    msg.textContent = '帳號或密碼錯誤';
    return;
  }
  location.reload();
}

function requireLogin() {
  const u = currentUser();
  if (!u) {
    renderLoginScreen();
    return false;
  }
  return true;
}

function renderNav(active) {
  const links = [
    ['index.html', '主頁'],
    ['roster.html', '更表'],
    ['new-hire.html', '新人資料'],
    ['daily-report.html', '每日報數'],
    ['work-progress.html', '工作進度'],
    ['work_orders_violations.html', '工單/違規'],
    ['Claim.html', '開支報銷'],
    ['settlement-v5.html', '結算單']
  ];
  const u = currentUser();
  const userHtml = u
    ? `<div class="user-chip">👤 ${u.displayName || u.username} <button class="secondary sm" onclick="logout()">登出</button></div>`
    : '';
  return `<div class="topbar">
    <div class="brand">
      <div class="brand-logo">KMS</div>
      <div>
        <div class="brand-name">Ming Yeung Logistics</div>
        <div class="brand-sub">KMS Logistics 管理系統</div>
      </div>
    </div>
    <div class="nav-links">` +
    links.map(([href, label]) =>
      `<a href="${href}" class="${href === active ? 'active' : ''}">${label}</a>`
    ).join('') + `</div>${userHtml}</div>`;
}

const COMMON_CSS = `
:root{
  --primary:#1e3a8a;--primary-light:#3b82f6;--primary-soft:#eff6ff;
  --bg:#f1f5f9;--card:#ffffff;--text:#0f172a;--muted:#64748b;
  --border:#e2e8f0;--success:#16a34a;--warning:#d97706;--danger:#dc2626;
  --radius:14px;--shadow:0 6px 24px rgba(15,23,42,.06);
}
*{box-sizing:border-box;}
html,body{margin:0;padding:0;}
body{
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang HK","Microsoft JhengHei",sans-serif;
  background:linear-gradient(180deg,#f8fafc 0%,#eef2f7 100%);
  color:var(--text);line-height:1.5;min-height:100vh;
}
.topbar{
  background:linear-gradient(135deg,#1e3a8a 0%,#1d4ed8 60%,#2563eb 100%);
  color:#fff;padding:14px 20px;display:flex;flex-wrap:wrap;align-items:center;
  justify-content:space-between;gap:12px;box-shadow:0 4px 18px rgba(30,58,138,.25);
  position:sticky;top:0;z-index:50;
}
.brand{display:flex;align-items:center;gap:10px;}
.brand-logo{
  width:38px;height:38px;border-radius:10px;background:#fff;color:#1e3a8a;
  font-weight:900;font-size:.95rem;display:flex;align-items:center;justify-content:center;
  box-shadow:0 2px 8px rgba(0,0,0,.15);
}
.brand-name{font-size:1rem;font-weight:800;letter-spacing:.3px;}
.brand-sub{font-size:.72rem;opacity:.8;}
.nav-links{display:flex;flex-wrap:wrap;gap:6px;}
.nav-links a{
  color:#e0e7ff;text-decoration:none;font-size:.82rem;padding:6px 11px;border-radius:8px;
  background:rgba(255,255,255,.12);transition:all .15s;font-weight:600;
}
.nav-links a:hover{background:rgba(255,255,255,.25);}
.nav-links a.active{background:#fff;color:var(--primary);box-shadow:0 2px 8px rgba(0,0,0,.12);}
.user-chip{display:flex;align-items:center;gap:8px;font-size:.8rem;background:rgba(255,255,255,.15);padding:6px 10px;border-radius:999px;}
.container{max-width:1240px;margin:20px auto;padding:0 14px 50px;}
.card{
  background:var(--card);border:1px solid var(--border);border-radius:var(--radius);
  padding:20px;margin-bottom:18px;box-shadow:var(--shadow);
}
.card h2{
  margin:0 0 14px;font-size:1.05rem;color:var(--primary);font-weight:800;
  border-bottom:2px solid var(--primary-soft);padding-bottom:10px;
}
.grid-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;}
.grid-3{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;}
label{display:block;font-size:.8rem;font-weight:700;color:var(--muted);margin-bottom:5px;}
input,select,textarea{
  width:100%;padding:9px 11px;border:1px solid var(--border);border-radius:8px;
  font-size:.9rem;background:#fff;transition:border .15s,box-shadow .15s;
}
input:focus,select:focus,textarea:focus{
  outline:none;border-color:var(--primary-light);box-shadow:0 0 0 3px rgba(59,130,246,.15);
}
button{
  padding:9px 15px;border:none;border-radius:8px;font-size:.88rem;font-weight:700;
  cursor:pointer;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#fff;
  transition:transform .1s,box-shadow .15s;box-shadow:0 2px 8px rgba(37,99,235,.25);
}
button:hover{transform:translateY(-1px);}
button.secondary{background:#e2e8f0;color:#334155;box-shadow:none;}
button.success{background:linear-gradient(135deg,#16a34a,#22c55e);box-shadow:0 2px 8px rgba(22,163,74,.25);}
button.danger{background:linear-gradient(135deg,#dc2626,#ef4444);box-shadow:0 2px 8px rgba(220,38,38,.25);}
button.warning{background:linear-gradient(135deg,#d97706,#f59e0b);box-shadow:0 2px 8px rgba(217,119,6,.25);}
button.sm{padding:5px 10px;font-size:.78rem;border-radius:6px;}
table{width:100%;border-collapse:collapse;font-size:.85rem;}
th,td{border-bottom:1px solid var(--border);padding:10px 8px;text-align:left;vertical-align:middle;}
th{
  background:#f1f5f9;font-weight:800;color:#1e3a8a;white-space:nowrap;
  border-bottom:2px solid #cbd5e1;position:sticky;top:0;
}
tbody tr:hover{background:#f8fafc;}
.table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:10px;border:1px solid var(--border);}
.badge{
  display:inline-block;padding:3px 10px;border-radius:999px;font-size:.74rem;font-weight:700;
  background:#e0e7ff;color:#3730a3;
}
.badge.green{background:#dcfce7;color:#166534;}
.badge.amber{background:#fef3c7;color:#92400e;}
.badge.red{background:#fee2e2;color:#991b1b;}
.status-bar{font-size:.8rem;color:var(--muted);margin-top:8px;}
.tabs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;}
.tab-btn{background:#e2e8f0;color:#334155;box-shadow:none;}
.tab-btn.active{background:linear-gradient(135deg,#1e3a8a,#2563eb);color:#fff;box-shadow:0 2px 8px rgba(30,58,138,.25);}
.hidden{display:none!important;}
#syncBadge{
  position:fixed;bottom:14px;right:14px;z-index:999;padding:7px 14px;border-radius:999px;
  font-size:.78rem;font-weight:800;color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.25);
  background:#64748b;transition:background .3s;
}
@media print{
  .topbar,.no-print,#syncBadge{display:none!important;}
  body{background:#fff;}
  .card{box-shadow:none;border:1px solid #000;}
}
`;

document.addEventListener('DOMContentLoaded', () => {
  if (!document.getElementById('commonStyle')) {
    const s = document.createElement('style');
    s.id = 'commonStyle';
    s.textContent = COMMON_CSS;
    document.head.appendChild(s);
  }
  if (!document.getElementById('syncBadge')) {
    const b = document.createElement('div');
    b.id = 'syncBadge';
    b.textContent = '連線中…';
    document.body.appendChild(b);
    setTimeout(() => {
      if (FIREBASE_ONLINE === null) {
        FIREBASE_ONLINE = false;
        updateSyncBadge();
      }
    }, 3000);
  }
});