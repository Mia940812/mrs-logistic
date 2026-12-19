// config.js — 共用 Firebase 設定、讀寫、導航列、同步狀態
const FIREBASE_DB_URL = "https://kms-logistics-default-rtdb.asia-southeast1.firebasedatabase.app";

let FIREBASE_ONLINE = null; // null=未知, true=通, false=斷

async function dbGet(path) {
  try {
    const res = await fetch(`${FIREBASE_DB_URL}/${path}.json`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    FIREBASE_ONLINE = true;
    updateSyncBadge();
    return await res.json();
  } catch (e) {
    console.warn('Firebase 讀取失敗，改用本機緩存:', e);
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
    console.warn('Firebase 寫入失敗，已暫存本機:', e);
    FIREBASE_ONLINE = false;
    updateSyncBadge();
    return false;
  }
}

function updateSyncBadge() {
  const el = document.getElementById('syncBadge');
  if (!el) return;
  if (FIREBASE_ONLINE === true) {
    el.textContent = '✅ 已同步 Firebase';
    el.style.background = '#dcfce7';
    el.style.color = '#166534';
  } else if (FIREBASE_ONLINE === false) {
    el.textContent = '⚠️ 只存本機，未同步 Firebase';
    el.style.background = '#fee2e2';
    el.style.color = '#991b1b';
  }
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
  return `<div class="topbar"><h1>Ming Yeung / KMS Logistics</h1><div class="nav-links">` +
    links.map(([href, label]) =>
      `<a href="${href}" class="${href === active ? 'active' : ''}">${label}</a>`
    ).join('') + `</div></div>`;
}

const COMMON_CSS = `
:root{--primary:#1e3a8a;--primary-light:#3b82f6;--bg:#f8fafc;--card:#fff;--text:#0f172a;--muted:#64748b;--border:#e2e8f0;--success:#16a34a;--warning:#d97706;--danger:#dc2626;}
*{box-sizing:border-box;}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang HK","Microsoft JhengHei",sans-serif;background:var(--bg);color:var(--text);margin:0;padding:0;line-height:1.5;}
.topbar{background:var(--primary);color:#fff;padding:12px 16px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;}
.topbar h1{margin:0;font-size:1.1rem;font-weight:700;}
.nav-links{display:flex;flex-wrap:wrap;gap:6px;}
.nav-links a{color:#e2e8f0;text-decoration:none;font-size:.85rem;padding:5px 10px;border-radius:6px;background:rgba(255,255,255,.12);}
.nav-links a.active,.nav-links a:hover{background:#fff;color:var(--primary);font-weight:600;}
.container{max-width:1200px;margin:16px auto;padding:0 12px 40px;}
.card{background:var(--card);border:1px solid var(--border);border-radius:10px;padding:16px;margin-bottom:16px;box-shadow:0 1px 2px rgba(0,0,0,.03);}
.card h2{margin:0 0 12px;font-size:1rem;color:var(--primary);border-bottom:1px solid var(--border);padding-bottom:8px;}
.grid-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;}
.grid-3{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;}
label{display:block;font-size:.82rem;font-weight:600;color:var(--muted);margin-bottom:4px;}
input,select,textarea{width:100%;padding:8px 10px;border:1px solid var(--border);border-radius:6px;font-size:.9rem;background:#fff;}
button{padding:8px 14px;border:none;border-radius:6px;font-size:.88rem;font-weight:600;cursor:pointer;background:var(--primary-light);color:#fff;}
button.secondary{background:#e2e8f0;color:var(--text);}
button.success{background:var(--success);}
button.danger{background:var(--danger);}
button.warning{background:var(--warning);}
button.sm{padding:5px 9px;font-size:.8rem;}
table{width:100%;border-collapse:collapse;font-size:.85rem;}
th,td{border:1px solid var(--border);padding:8px 6px;text-align:left;vertical-align:middle;}
th{background:#f1f5f9;font-weight:700;white-space:nowrap;}
.table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;}
.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:.75rem;font-weight:600;background:#e0e7ff;color:#3730a3;}
.badge.green{background:#dcfce7;color:#166534;}
.badge.amber{background:#fef3c7;color:#92400e;}
.badge.red{background:#fee2e2;color:#991b1b;}
.status-bar{font-size:.8rem;color:var(--muted);margin-top:6px;}
.tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;}
.tab-btn{background:#e2e8f0;color:var(--text);}
.tab-btn.active{background:var(--primary);color:#fff;}
.hidden{display:none!important;}
#syncBadge{position:fixed;bottom:12px;right:12px;z-index:999;padding:6px 12px;border-radius:999px;font-size:.78rem;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,.15);}
@media print{.topbar,.no-print,#syncBadge{display:none!important;}body{background:#fff;}.card{box-shadow:none;border:1px solid #000;}}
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
  }
});