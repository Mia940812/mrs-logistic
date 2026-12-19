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

  // 自動登入檢查（結算單除外）
  if (!location.pathname.includes('settlement-v5') && !currentUser()) {
    renderLoginScreen();
  }
});