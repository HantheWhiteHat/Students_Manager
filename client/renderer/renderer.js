/* ─── Renderer Process Script ───────────────────────────────────────────── */
(() => {
  const SERVER_URL = 'http://localhost:3000';

  // ── State ─────────────────────────────────────────────────────────────
  let studentId = null;
  let studentName = '';
  let className = '';
  let blurSince = null;
  let blurTimerInterval = null;
  let socket = null;

  // ── DOM refs ──────────────────────────────────────────────────────────
  const loginScreen    = document.getElementById('loginScreen');
  const sessionScreen  = document.getElementById('sessionScreen');
  const inputName      = document.getElementById('inputName');
  const inputClass     = document.getElementById('inputClass');
  const enterBtn       = document.getElementById('enterBtn');
  const loginStatus    = document.getElementById('loginStatus');
  const headerName     = document.getElementById('headerName');
  const statusIndicator = document.getElementById('statusIndicator');
  const statusLabel    = document.getElementById('statusLabel');
  const blurOverlay    = document.getElementById('blurOverlay');
  const blurTimerDisplay = document.getElementById('blurTimerDisplay');
  const meetView       = document.getElementById('meetView');

  // ── Generate persistent student ID ───────────────────────────────────
  function getOrCreateStudentId() {
    let id = localStorage.getItem('sm_student_id');
    if (!id) {
      id = 'stu_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      localStorage.setItem('sm_student_id', id);
    }
    return id;
  }

  // ── Load socket.io dynamically ────────────────────────────────────────
  function loadSocketIO(callback) {
    if (window.io) { callback(); return; }
    const s = document.createElement('script');
    s.src = `${SERVER_URL}/socket.io/socket.io.js`;
    s.onload = callback;
    s.onerror = () => {
      setStatus('Không thể kết nối đến server. Server có đang chạy không?', 'error');
      enterBtn.disabled = false;
    };
    document.head.appendChild(s);
  }

  // ── Connect to server ─────────────────────────────────────────────────
  function connectSocket() {
    socket = window.io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });

    socket.on('connect', () => {
      console.log('[Socket] Connected:', socket.id);
      socket.emit('student:join', { studentId, name: studentName, className });

      // Show session screen
      loginScreen.style.display = 'none';
      sessionScreen.style.display = 'flex';
      headerName.textContent = studentName;
      setStatus('', '');
      enterBtn.disabled = false;
    });

    socket.on('connect_error', (err) => {
      console.error('[Socket] Connect error:', err.message);
    });

    socket.on('disconnect', () => {
      console.warn('[Socket] Disconnected from server');
    });

    // Listen to focus/blur from main process via preload
    if (window.electronAPI) {
      window.electronAPI.onFocusChange((state) => {
        if (state === 'blur') handleBlur();
        else handleFocus();
      });
    }

    // Heartbeat every 30s
    setInterval(() => {
      if (socket.connected) {
        socket.emit('student:heartbeat', { studentId });
      }
    }, 30000);
  }

  // ── Blur handler ──────────────────────────────────────────────────────
  function handleBlur() {
    blurSince = Date.now();
    statusIndicator.classList.add('blur');
    statusLabel.textContent = 'Mất tập trung!';
    blurOverlay.classList.add('show');

    blurTimerInterval = setInterval(() => {
      const elapsed = Date.now() - blurSince;
      const s = Math.floor(elapsed / 1000);
      const m = Math.floor(s / 60);
      blurTimerDisplay.textContent = `${m}:${String(s % 60).padStart(2, '0')}`;
    }, 1000);

    socket?.emit('student:blur', {
      studentId,
      timestamp: new Date().toISOString(),
    });
  }

  // ── Focus handler ─────────────────────────────────────────────────────
  function handleFocus() {
    const blurDurationMs = blurSince ? Date.now() - blurSince : null;
    blurSince = null;
    clearInterval(blurTimerInterval);

    statusIndicator.classList.remove('blur');
    statusLabel.textContent = 'Đang học';
    blurOverlay.classList.remove('show');
    blurTimerDisplay.textContent = '0:00';

    socket?.emit('student:focus', {
      studentId,
      timestamp: new Date().toISOString(),
      blurDurationMs,
    });
  }

  // ── Login submit ──────────────────────────────────────────────────────
  enterBtn.addEventListener('click', handleEnter);
  inputName.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleEnter(); });
  inputClass.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleEnter(); });

  function handleEnter() {
    const name = inputName.value.trim();
    const cls  = inputClass.value.trim();

    if (!name) {
      setStatus('Vui lòng nhập họ và tên của bạn!', 'error');
      inputName.focus();
      return;
    }

    studentName = name;
    className   = cls;
    studentId   = getOrCreateStudentId();

    enterBtn.disabled = true;
    setStatus('Đang kết nối đến server...', '');

    loadSocketIO(connectSocket);
  }

  // ── Prevent navigation inside webview ────────────────────────────────
  meetView.addEventListener('will-navigate', (e) => {
    const url = e.url || '';
    // Allow Meet and Google Auth URLs only
    if (!url.includes('meet.google.com') && !url.includes('accounts.google.com')) {
      e.preventDefault();
    }
  });

  meetView.addEventListener('new-window', (e) => {
    e.preventDefault(); // Block all popups
  });

  // ── Helpers ───────────────────────────────────────────────────────────
  function setStatus(msg, type) {
    loginStatus.textContent = msg;
    loginStatus.className = 'login-status ' + (type || '');
  }

  // Focus first input on load
  inputName.focus();
})();
