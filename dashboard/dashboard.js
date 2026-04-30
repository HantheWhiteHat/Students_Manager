/* ─── Dashboard JS ──────────────────────────────────────────────────────── */
(() => {
  // Auth check
  const token = localStorage.getItem('sm_token');
  if (!token) {
    window.location.href = 'index.html';
    return;
  }

  // ── State ────────────────────────────────────────────────────────────────
  let students = [];
  let alertCount = 0;
  let logItems = [];
  const blurTimers = {}; // studentId -> interval id

  // ── Socket.io connection ─────────────────────────────────────────────────
  const socket = io({ transports: ['websocket', 'polling'] });

  socket.on('connect', () => {
    socket.emit('dashboard:join', { token });
    updateConnBadge(true);
  });

  socket.on('disconnect', () => {
    updateConnBadge(false);
  });

  socket.on('dashboard:update', ({ students: newStudents }) => {
    students = newStudents || [];
    renderStudents();
    updateStats();
  });

  socket.on('dashboard:alert', ({ studentId, name, type, message }) => {
    alertCount++;
    document.getElementById('statAlert').textContent = alertCount;
    showToast(type, name, message);
    playAlertSound(type);
    addLogItem(type, message);
  });

  socket.on('error', () => {
    localStorage.removeItem('sm_token');
    window.location.href = 'index.html';
  });

  // ── Render helpers ────────────────────────────────────────────────────────
  function renderStudents() {
    const grid = document.getElementById('studentGrid');
    const empty = document.getElementById('emptyState');

    if (students.length === 0) {
      grid.innerHTML = '';
      grid.appendChild(empty);
      return;
    }

    // Clear blur timers for gone students
    const currentIds = new Set(students.map(s => s.studentId));
    for (const id in blurTimers) {
      if (!currentIds.has(id)) {
        clearInterval(blurTimers[id]);
        delete blurTimers[id];
      }
    }

    grid.innerHTML = students.map(s => buildCard(s)).join('');

    // Start blur timers
    students.forEach(s => {
      if (s.status === 'blur' && s.blurSince) {
        if (!blurTimers[s.studentId]) {
          blurTimers[s.studentId] = setInterval(() => {
            const el = document.getElementById(`blur-timer-${s.studentId}`);
            if (el) el.textContent = formatDuration(s.blurSince);
          }, 1000);
        }
      } else {
        if (blurTimers[s.studentId]) {
          clearInterval(blurTimers[s.studentId]);
          delete blurTimers[s.studentId];
        }
      }
    });
  }

  function buildCard(s) {
    const initial = (s.name || '?').charAt(0).toUpperCase();
    const statusLabel = { focus: 'Tập trung', blur: 'Mất focus', offline: 'Offline' }[s.status] || s.status;
    const connectedAgo = s.connectedAt ? formatDuration(s.connectedAt) : '—';
    const blurTimerHtml = s.status === 'blur' && s.blurSince
      ? `<span class="blur-timer" id="blur-timer-${s.studentId}">${formatDuration(s.blurSince)}</span>`
      : `<span>${connectedAgo} online</span>`;

    return `
      <div class="student-card ${s.status}" id="card-${s.studentId}">
        <div class="student-top">
          <div class="student-avatar">${initial}</div>
          <span class="status-badge ${s.status}">${statusLabel}</span>
        </div>
        <div class="student-name">${escHtml(s.name)}</div>
        <div class="student-class">${escHtml(s.className || 'Chưa có lớp')}</div>
        <div class="student-meta">
          <span>Blur: ${s.blurCount || 0} lần</span>
          ${blurTimerHtml}
        </div>
      </div>
    `;
  }

  function updateStats() {
    document.getElementById('statTotal').textContent = students.length;
    document.getElementById('statFocus').textContent = students.filter(s => s.status === 'focus').length;
    document.getElementById('statBlur').textContent  = students.filter(s => s.status === 'blur').length;
  }

  function updateConnBadge(connected) {
    const badge = document.getElementById('connBadge');
    const text  = document.getElementById('connText');
    if (connected) {
      badge.classList.remove('disconnected');
      text.textContent = 'Đã kết nối';
    } else {
      badge.classList.add('disconnected');
      text.textContent = 'Mất kết nối';
    }
  }

  // ── Log ──────────────────────────────────────────────────────────────────
  function addLogItem(type, message) {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('vi-VN');
    logItems.unshift({ type, message, time: timeStr });
    if (logItems.length > 100) logItems.pop();
    renderLog();
  }

  function renderLog() {
    const list = document.getElementById('logList');
    if (logItems.length === 0) {
      list.innerHTML = `<div style="padding:20px;text-align:center;font-size:13px;color:var(--text-muted)">Chưa có sự kiện nào</div>`;
      return;
    }
    list.innerHTML = logItems.map(item => `
      <div class="log-item">
        <span class="log-dot ${item.type}"></span>
        <span class="log-time">${item.time}</span>
        <span class="log-msg">${escHtml(item.message)}</span>
      </div>
    `).join('');
  }

  // ── Toast ────────────────────────────────────────────────────────────────
  function showToast(type, name, message) {
    const container = document.getElementById('toastContainer');
    const icon = type === 'blur' ? '⚠️' : type === 'disconnect' ? '🔴' : 'ℹ️';
    const title = type === 'blur' ? 'Mất tập trung' : type === 'disconnect' ? 'Thoát ứng dụng' : 'Thông báo';

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icon}</span>
      <div class="toast-body">
        <div class="toast-title">${title}: ${escHtml(name)}</div>
        <div class="toast-msg">${escHtml(message)}</div>
      </div>
    `;

    container.appendChild(toast);

    // Auto remove after 5s
    setTimeout(() => {
      toast.classList.add('fade-out');
      setTimeout(() => toast.remove(), 300);
    }, 5000);
  }

  // ── Alert sound ──────────────────────────────────────────────────────────
  function playAlertSound(type) {
    try {
      // Create oscillator-based alert sound (no external file needed)
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = type === 'disconnect' ? 350 : 520;
      osc.type = 'sine';
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.6);
    } catch (_) {}
  }

  // ── Utilities ────────────────────────────────────────────────────────────
  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDuration(isoStart) {
    const diffMs = Date.now() - new Date(isoStart).getTime();
    const s = Math.floor(diffMs / 1000);
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m ${s % 60}s`;
    return `${Math.floor(m / 60)}h ${m % 60}m`;
  }

  // ── Controls ─────────────────────────────────────────────────────────────
  document.getElementById('logoutBtn').addEventListener('click', () => {
    localStorage.removeItem('sm_token');
    window.location.href = 'index.html';
  });

  document.getElementById('clearLogBtn').addEventListener('click', () => {
    logItems = [];
    renderLog();
  });

  // Refresh stats timer every 5s
  setInterval(renderStudents, 5000);
})();
