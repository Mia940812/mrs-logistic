// config.js — KMS Logistics 全站核心（4帳號登入一次記住、Firebase、安全儲存、導航、備份）
const FIREBASE_DB_URL = "https://kms-logistics-default-rtdb.asia-southeast1.firebasedatabase.app";
let FIREBASE_ONLINE = null;

// 4 個帳號（CC001 已剔除）
const FALLBACK_ACCOUNTS = [
  { username: 'mia',   password: '88880', role: 'boss',   displayName: 'Mia 專屬管理員' },
  { username: 'SY001', password: '88880', role: 'boss',   displayName: 'Sam 專屬管理員' },
  { username: 'AA001', password: '888',   role: 'leader', displayName: '黃景鴻 A組長' },
  { username: 'BB001', password: '888',   role: 'leader', displayName: '許俊華 B組長' }
];

function saveLoginSession(u) {
  const s = JSON.stringify(u);
  try { localStorage.setItem('kms_login', s); } catch(e){}
  try { sessionStorage.setItem('kms_login', s); } catch(e){}
  document.cookie = 'kms_login=' + encodeURIComponent(s) + '; path=/; max-age=2592000; SameSite=Lax';
}

function getCurrentUser() {
  try {
    let raw = localStorage.getItem('kms_login') || sessionStorage.getItem('kms_login');
    if (!raw) {
      const m = document.cookie.match(/(?:^|; )kms_login=([^;]*)/);
      if (m) raw = decodeURIComponent(m[1]);
    }
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function logoutAndSwitch() {
  try { localStorage.removeItem('kms_login'); } catch(e){}
  try { sessionStorage.removeItem('kms_login'); } catch(e){}
  document.cookie = 'kms_login=; path=/; max-age=0';
  location.reload();
}

function isBossUser(u) {
  if (!u) return false;
  const un = String(u.username || '').toLowerCase();
  return un === 'mia' || un === 'sy001' || u.role === 'boss';
}

function isSettlementAdmin(u) {
  if (!u) return false;
  const un = String(u.username || '').toLowerCase();
  return un === 'mia' || un === 'sy001';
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

async function dbGet(path) {
  try {
    const res = await fetch(`${FIREBASE_DB_URL}/${path}.json`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    FIREBASE_ONLINE = true; updateSyncBadge();
    return await res.json();
  } catch (e) {
    FIREBASE_ONLINE = false; updateSyncBadge();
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
    FIREBASE_ONLINE = true; updateSyncBadge();
    return true;
  } catch (e) {
    FIREBASE_ONLINE = false; updateSyncBadge();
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
    FIREBASE_ONLINE = true; updateSyncBadge();
    return true;
  } catch (e) {
    FIREBASE_ONLINE = false; updateSyncBadge();
    return false;
  }
}

async function dbDelete(path) {
  try {
    const res = await fetch(`${FIREBASE_DB_URL}/${path}.json`, { method: 'DELETE' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    FIREBASE_ONLINE = true; updateSyncBadge();
    return true;
  } catch (e) {
    FIREBASE_ONLINE = false; updateSyncBadge();
    return false;
  }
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

function toast(msg, ok = true) {
  let t = document.getElementById('kmsToast');
  if (!t) { t = document.createElement('div'); t.id = 'kmsToast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.className = ok ? 'show ok' : 'show err';
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.className = '', 2600);
}

function staffToMap(raw) {
  const map = {};
  normList(raw).forEach((s, idx) => {
    if (!s || typeof s !== 'object') return;
    const id = s.id || s.username || ('staff_' + idx);
    map[id] = { ...s, id };
  });
  return map;
}

async function auditLog(module, action) {
  try {
    const u = getCurrentUser() || {};
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const timeStr = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const key = 'log_' + Date.now() + '_' + Math.floor(Math.random()*999);
    await dbUpdate('auditLogs/' + key, {
      module: module || '系統',
      action,
      role: u.role || 'guest',
      who: (u.displayName || u.username || '操作人員') + (u.username ? ` (${u.username})` : ''),
      ts: Date.now(),
      timeStr
    });
  } catch (e) {}
}

async function downloadFullBackup() {
  toast('正在整理完整備份…');
  const paths = ['accounts','staff','roster','report','progress','dailyReports','courierReports','claimRecords','workOps','settlementSlips','payrollRecords','new_hires','auditLogs'];
  const backup = { exportedAt: new Date().toISOString(), db: FIREBASE_DB_URL, data: {} };
  for (const p of paths) backup.data[p] = await dbGet(p);
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `KMS_Backup_${new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')}.json`;
  link.click();
  toast('✅ 已下載完整備份 JSON');
}

// ===== 登入彈窗（唔顯示任何密碼提示） =====
function showLoginOverlay(msg = '') {
  const old = document.getElementById('loginOverlay');
  if (old) old.remove();
  const ov = document.createElement('div');
  ov.id = 'loginOverlay';
  ov.innerHTML = `
    <div class="login-box">
      <div class="login-brand">KMS LOGISTICS</div>
      <h3>請先登入</h3>
      <p class="login-sub">${msg || '選擇帳號並輸入密碼'}</p>
      <div class="login-cards">
        ${FALLBACK_ACCOUNTS.map(a => `
          <button type="button" class="login-card" onclick="pickAccount('${a.username}')">
            <span class="lc-name">${a.displayName}</span>
            <span class="lc-role">${a.username} · ${a.role === 'boss' ? '管理員' : '組長'}</span>
          </button>
        `).join('')}
      </div>
      <div class="login-form">
        <label>帳號</label>
        <input id="loginUser" placeholder="輸入帳號" autocomplete="username">
        <label style="margin-top:8px;">密碼</label>
        <input id="loginPwd" type="password" placeholder="輸入密碼" autocomplete="current-password">
        <button class="success" style="width:100%;margin-top:12px;" onclick="submitLogin()">登入</button>
      </div>
      <div id="loginErr" style="color:#dc2626;font-size:.8rem;margin-top:8px;text-align:center;"></div>
    </div>
  `;
  document.body.appendChild(ov);
}

function pickAccount(username) {
  document.getElementById('loginUser').value = username;
  document.getElementById('loginPwd').value = '';
  document.getElementById('loginPwd').focus();
}

async function submitLogin() {
  const u = document.getElementById('loginUser').value.trim();
  const p = document.getElementById('loginPwd').value;
  const err = document.getElementById('loginErr');
  if (!u || !p) { err.textContent = '請輸入帳號及密碼'; return; }
  err.textContent = '驗證中…';
  const accounts = FALLBACK_ACCOUNTS;
  const acc = accounts.find(a =>
    String(a.username || '').toLowerCase() === u.toLowerCase() &&
    String(a.password || '') === p
  );
  if (!acc) { err.textContent = '帳號或密碼錯誤'; return; }
  saveLoginSession(acc);
  const ov = document.getElementById('loginOverlay');
  if (ov) ov.remove();
  location.reload();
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
  const u = getCurrentUser();
  const userChip = u
    ? `<div class="user-chip"><span>👤 ${u.displayName || u.username}</span><button type="button" class="secondary sm" onclick="logoutAndSwitch()">切換</button></div>`
    : `<div class="user-chip"><button type="button" class="success sm" onclick="showLoginOverlay()">登入</button></div>`;
  return `<div class="topbar">
    <div class="brand">
      <div class="brand-logo">KMS</div>
      <div>
        <div class="brand-name">Ming Yeung Logistics</div>
        <div class="brand-sub">KMS Logistics 管理平台</div>
      </div>
    </div>
    <div class="nav-links">` +
    links.map(([href, label]) =>
      `<a href="${href}" class="${href === active ? 'active' : ''}">${label}</a>`
    ).join('') + `</div>${userChip}</div>`;
}

const RECOVERY_STAFF = [
  { id:'w1', name:'Wong King Hung David 黃景鴻(組長A)', ename:'Wong King Hung David', cname:'黃景鴻(組長A)', group:'AA組', area:'PDD-東區', phone:'92066435', acctNo:'92066435', hkid:'Y144615(9)', idNo:'Y144615(9)', payCycle:'星期糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'FPS:92066435 開荒牛牛.', note:'開荒牛牛' },
  { id:'w2', name:'Hui Chun Wa 許俊華(組長B)', ename:'Hui Chun Wa', cname:'許俊華(組長B)', group:'BB組', area:'PDD-東區', phone:'54270091', acctNo:'54270091', hkid:'Y261735(6)', idNo:'Y261735(6)', payCycle:'星期糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'FPS:54270091', note:'大隻oppa' },
  { id:'wongchinho黄展豪', name:'Wong Chin Ho 黃展豪(C組長)', ename:'Wong Chin Ho', cname:'黃展豪(C組長)', group:'CC組', area:'SF-柴灣', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'星期糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'Maybe' },
  { id:'w_kg_01', name:'Koon Ting Hong 官廷康(C組)', ename:'Koon Ting Hong', cname:'官廷康(C組)', group:'CC組', area:'SF-柴灣', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'月薪糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_nkw_01', name:'Ng Ka Wing 吳嘉榮（A組）', ename:'Ng Ka Wing', cname:'吳嘉榮（A組）', group:'AA組', area:'SF-柴灣', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'星期糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_cfk_01', name:'Chan Fu Keung 陳富强（A組）', ename:'Chan Fu Keung', cname:'陳富强（A組）', group:'AA組', area:'PDD-東區', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'星期糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_cwh_01', name:'Chiu Wang Him Erwin 趙弘謙(C組)', ename:'Chiu Wang Him Erwin', cname:'趙弘謙(C組)', group:'CC組', area:'SF-柴灣', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'星期糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_nwy_01', name:'Ng Wai Yu 吳瑋儒(C組)', ename:'Ng Wai Yu', cname:'吳瑋儒(C組)', group:'CC組', area:'SF-柴灣', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'星期糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_lwh_01', name:'Leung Wai Hung 梁偉雄(B組)', ename:'Leung Wai Hung', cname:'梁偉雄(B組)', group:'BB組', area:'PDD-東區', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'月薪糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_akf_01', name:'Au Kim Fung 區劍鋒(B組)', ename:'Au Kim Fung', cname:'區劍鋒(B組)', group:'BB組', area:'PDD-東區', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'月薪糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_cks_01', name:'Chan Kin San 陳建新(B組)', ename:'Chan Kin San', cname:'陳建新(B組)', group:'BB組', area:'SF-柴灣', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'月薪糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_fpt_01', name:'Fung Pak Tik 馮柏迪(B組)', ename:'Fung Pak Tik', cname:'馮柏迪(B組)', group:'BB組', area:'SF-柴灣', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'月薪糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_ckh_01', name:'Chan Kwan Ho Kevin 陳堃豪(A組)', ename:'Chan Kwan Ho Kevin', cname:'陳堃豪(A組)', group:'AA組', area:'SF-柴灣', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'星期糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_ljc_01', name:'Leung Jennifer Chang Yee 梁靖兒(A組)', ename:'Leung Jennifer Chang Yee', cname:'梁靖兒(A組)', group:'AA組', area:'SF-柴灣', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'月薪糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_fqs_01', name:'Fan Qisheng 范啟升(A組)', ename:'Fan Qisheng', cname:'范啟升(A組)', group:'AA組', area:'PDD-東區', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'星期糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_ymh_01', name:'Yeung Man Ho 楊文皓(A組)', ename:'Yeung Man Ho', cname:'楊文皓(A組)', group:'AA組', area:'SF-柴灣', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'星期糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_cth_01', name:'Cai Tsang Ho 蔡增浩(C組)', ename:'Cai Tsang Ho', cname:'蔡增浩(C組)', group:'CC組', area:'SF-柴灣', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'星期糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_lch_01', name:'Lo Chun Hong 盧春慶(B組)', ename:'Lo Chun Hong', cname:'盧春慶(B組)', group:'BB組', area:'PDD-東區', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'月薪糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_hcm_01', name:'Ho Chun Ming 何仲明(B組)', ename:'Ho Chun Ming', cname:'何仲明(B組)', group:'BB組', area:'SF-柴灣', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'月薪糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_ckh_02', name:'Cheuk Ka Hing 卓珈慶(C組)', ename:'Cheuk Ka Hing', cname:'卓珈慶(C組)', group:'CC組', area:'PDD-東區', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'月薪糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_lch_02', name:'Li Chenhao 李晨昊(B組)', ename:'Li Chenhao', cname:'李晨昊(B組)', group:'BB組', area:'SF-柴灣', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'月薪糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_nzk_01', name:'倪志康(A組)', ename:'', cname:'倪志康(A組)', group:'AA組', area:'SF-柴灣', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'星期糧', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_1797623295446', name:'Lau Ka Chun 劉嘉俊', ename:'Lau Ka Chun', cname:'劉嘉俊', group:'AA組', area:'PDD-東區', phone:'60717539', acctNo:'', hkid:'', idNo:'', payCycle:'星期糧', payoutMethod:'現金', type:'FT', roleType:'步兵', remark:'', note:'' },
  { id:'w_1797623364462', name:'Lee man wai 李文偉', ename:'Lee man wai', cname:'李文偉', group:'BB組', area:'PDD-東區', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'月薪糧', payoutMethod:'現金', type:'替更', roleType:'步兵', remark:'', note:'只返左一日。已離職' },
  { id:'w_lwh_02', name:'李文皓（新人）', ename:'Li Man Ho', cname:'李文皓', group:'BB組', area:'PDD-東區', phone:'', acctNo:'', hkid:'', idNo:'', payCycle:'日薪', payoutMethod:'FPS', type:'FT', roleType:'步兵', remark:'新人', note:'2026-12-17 返工，跟進：許俊華 B組' }
];

const COMMON_CSS = `
:root{--primary:#1e3a8a;--primary-light:#3b82f6;--primary-soft:#eff6ff;--bg:#f1f5f9;--card:#fff;--text:#0f172a;--muted:#64748b;--border:#e2e8f0;--success:#16a34a;--warning:#d97706;--danger:#dc2626;--radius:14px;--shadow:0 6px 24px rgba(15,23,42,.06);}
*{box-sizing:border-box;} html,body{margin:0;padding:0;}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang HK","Microsoft JhengHei",sans-serif;background:linear-gradient(180deg,#f8fafc 0%,#eef2f7 100%);color:var(--text);line-height:1.5;min-height:100vh;}
.topbar{background:linear-gradient(135deg,#1e3a8a 0%,#1d4ed8 60%,#2563eb 100%);color:#fff;padding:14px 20px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;box-shadow:0 4px 18px rgba(30,58,138,.25);position:sticky;top:0;z-index:50;}
.brand{display:flex;align-items:center;gap:10px;}
.brand-logo{width:38px;height:38px;border-radius:10px;background:#fff;color:#1e3a8a;font-weight:900;font-size:.95rem;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.15);}
.brand-name{font-size:1rem;font-weight:800;letter-spacing:.3px;}
.brand-sub{font-size:.72rem;opacity:.8;}
.nav-links{display:flex;flex-wrap:wrap;gap:6px;}
.nav-links a{color:#e0e7ff;text-decoration:none;font-size:.82rem;padding:6px 11px;border-radius:8px;background:rgba(255,255,255,.12);transition:all .15s;font-weight:600;}
.nav-links a:hover{background:rgba(255,255,255,.25);}
.nav-links a.active{background:#fff;color:var(--primary);box-shadow:0 2px 8px rgba(0,0,0,.12);}
.user-chip{display:flex;align-items:center;gap:6px;font-size:.78rem;background:rgba(255,255,255,.16);padding:5px 10px;border-radius:999px;}
.container{max-width:1240px;margin:20px auto;padding:0 14px 60px;}
.card{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:20px;margin-bottom:18px;box-shadow:var(--shadow);}
.card h2{margin:0 0 14px;font-size:1.05rem;color:var(--primary);font-weight:800;border-bottom:2px solid var(--primary-soft);padding-bottom:10px;}
.grid-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;}
.grid-3{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;}
label{display:block;font-size:.8rem;font-weight:700;color:var(--muted);margin-bottom:5px;}
input,select,textarea{width:100%;padding:9px 11px;border:1px solid var(--border);border-radius:8px;font-size:.9rem;background:#fff;transition:border .15s,box-shadow .15s;}
input:focus,select:focus,textarea:focus{outline:none;border-color:var(--primary-light);box-shadow:0 0 0 3px rgba(59,130,246,.15);}
button{padding:9px 15px;border:none;border-radius:8px;font-size:.88rem;font-weight:700;cursor:pointer;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#fff;transition:transform .1s,box-shadow .15s;box-shadow:0 2px 8px rgba(37,99,235,.25);}
button:hover{transform:translateY(-1px);}
button.secondary{background:#e2e8f0;color:#334155;box-shadow:none;}
button.success{background:linear-gradient(135deg,#16a34a,#22c55e);box-shadow:0 2px 8px rgba(22,163,74,.25);}
button.danger{background:linear-gradient(135deg,#dc2626,#ef4444);box-shadow:0 2px 8px rgba(220,38,38,.25);}
button.warning{background:linear-gradient(135deg,#d97706,#f59e0b);box-shadow:0 2px 8px rgba(217,119,6,.25);}
button.sm{padding:5px 10px;font-size:.78rem;border-radius:6px;}
table{width:100%;border-collapse:collapse;font-size:.85rem;}
th,td{border-bottom:1px solid var(--border);padding:10px 8px;text-align:left;vertical-align:middle;}
th{background:#f1f5f9;font-weight:800;color:#1e3a8a;white-space:nowrap;border-bottom:2px solid #cbd5e1;position:sticky;top:0;}
tbody tr:hover{background:#f8fafc;}
.table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:10px;border:1px solid var(--border);}
.badge{display:inline-block;padding:3px 10px;border-radius:999px;font-size:.74rem;font-weight:700;background:#e0e7ff;color:#3730a3;}
.badge.green{background:#dcfce7;color:#166534;}
.badge.amber{background:#fef3c7;color:#92400e;}
.badge.red{background:#fee2e2;color:#991b1b;}
.status-bar{font-size:.8rem;color:var(--muted);margin-top:8px;}
.tabs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;}
.tab-btn{background:#e2e8f0;color:#334155;box-shadow:none;}
.tab-btn.active{background:linear-gradient(135deg,#1e3a8a,#2563eb);color:#fff;box-shadow:0 2px 8px rgba(30,58,138,.25);}
.hidden{display:none!important;}
#syncBadge{position:fixed;bottom:14px;right:14px;z-index:999;padding:7px 14px;border-radius:999px;font-size:.78rem;font-weight:800;color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.25);background:#64748b;transition:background .3s;}
#kmsToast{position:fixed;left:50%;bottom:70px;transform:translateX(-50%) translateY(20px);opacity:0;pointer-events:none;z-index:1000;padding:10px 18px;border-radius:999px;font-weight:700;font-size:.85rem;transition:all .25s;color:#fff;}
#kmsToast.show{opacity:1;transform:translateX(-50%) translateY(0);}
#kmsToast.ok{background:#16a34a;} #kmsToast.err{background:#dc2626;}
#loginOverlay{position:fixed;inset:0;z-index:2000;background:rgba(15,23,42,.65);display:flex;align-items:center;justify-content:center;padding:16px;}
.login-box{background:#fff;border-radius:16px;padding:22px 20px;max-width:420px;width:100%;box-shadow:0 20px 50px rgba(0,0,0,.35);}
.login-brand{font-size:.78rem;font-weight:900;color:#1e3a8a;letter-spacing:1px;}
.login-box h3{margin:6px 0 4px;color:#0f172a;font-size:1.15rem;}
.login-sub{font-size:.8rem;color:#64748b;margin:0 0 12px;}
.login-cards{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;}
.login-card{border:1px solid #e2e8f0;background:#f8fafc;border-radius:10px;padding:10px;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:2px;box-shadow:none;color:#0f172a;}
.login-card:hover{border-color:#3b82f6;background:#eff6ff;}
.lc-name{font-weight:800;font-size:.84rem;color:#1e3a8a;}
.lc-role{font-size:.72rem;color:#64748b;}
.login-form label{font-size:.75rem;font-weight:700;color:#64748b;margin-bottom:3px;}
@media print{.topbar,.no-print,#syncBadge,#kmsToast,#loginOverlay{display:none!important;}body{background:#fff;}.card{box-shadow:none;border:1px solid #000;}}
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
      if (FIREBASE_ONLINE === null) { FIREBASE_ONLINE = false; updateSyncBadge(); }
    }, 3000);
  }
  // 非結算單頁面，未登入先自動彈登入（登入一次後所有頁共用）
  if (!location.pathname.includes('settlement-v5') && !getCurrentUser()) {
    showLoginOverlay();
  }
});