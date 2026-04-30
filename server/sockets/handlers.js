const { getDb } = require('../config/db');
const {
  addStudent,
  removeStudent,
  findBySocketId,
  setBlur,
  setFocus,
  updateHeartbeat,
  getLiveStudents,
} = require('../models/session');

function broadcastDashboard(io) {
  io.to('dashboard').emit('dashboard:update', { students: getLiveStudents() });
}

function registerHandlers(io) {
  io.on('connection', (socket) => {
    console.log(`[Socket] New connection: ${socket.id}`);

    // ── Dashboard join ────────────────────────────────────────────────────
    socket.on('dashboard:join', ({ token }) => {
      const jwt = require('jsonwebtoken');
      try {
        jwt.verify(token, process.env.JWT_SECRET);
        socket.join('dashboard');
        console.log(`[Socket] Dashboard joined: ${socket.id}`);
        socket.emit('dashboard:update', { students: getLiveStudents() });
      } catch {
        socket.emit('error', { message: 'Invalid token' });
        socket.disconnect();
      }
    });

    // ── Student join ──────────────────────────────────────────────────────
    socket.on('student:join', ({ studentId, name, className }) => {
      if (!studentId || !name) return;
      addStudent({ studentId, name, className, socketId: socket.id });

      const db = getDb();
      db.prepare(`INSERT INTO sessions (student_id, name, class_name) VALUES (?, ?, ?)`)
        .run(studentId, name, className || '');
      db.prepare(`INSERT INTO events (student_id, event_type) VALUES (?, 'connect')`)
        .run(studentId);

      console.log(`[Socket] Student joined: ${name} (${studentId})`);
      broadcastDashboard(io);
    });

    // ── Student blur ──────────────────────────────────────────────────────
    socket.on('student:blur', ({ studentId, timestamp }) => {
      setBlur(studentId);
      const db = getDb();
      db.prepare(`INSERT INTO events (student_id, event_type, timestamp) VALUES (?, 'blur', ?)`)
        .run(studentId, timestamp || new Date().toISOString());

      const student = getLiveStudents().find(s => s.studentId === studentId);
      console.log(`[Socket] Student blur: ${student?.name || studentId}`);
      broadcastDashboard(io);

      io.to('dashboard').emit('dashboard:alert', {
        studentId,
        name: student?.name || 'Unknown',
        type: 'blur',
        message: `${student?.name || 'Học sinh'} vừa rời khỏi màn hình học!`,
      });
    });

    // ── Student focus ─────────────────────────────────────────────────────
    socket.on('student:focus', ({ studentId, timestamp, blurDurationMs }) => {
      setFocus(studentId);
      const db = getDb();
      db.prepare(`INSERT INTO events (student_id, event_type, timestamp, duration_ms) VALUES (?, 'focus', ?, ?)`)
        .run(studentId, timestamp || new Date().toISOString(), blurDurationMs || null);

      broadcastDashboard(io);
    });

    // ── Heartbeat ─────────────────────────────────────────────────────────
    socket.on('student:heartbeat', ({ studentId }) => {
      updateHeartbeat(studentId);
    });

    // ── Disconnect ────────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      const student = findBySocketId(socket.id);
      if (student) {
        console.log(`[Socket] Student disconnected: ${student.name}`);
        const db = getDb();
        db.prepare(`
          UPDATE sessions SET disconnected_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
          WHERE student_id = ? AND disconnected_at IS NULL
        `).run(student.studentId);
        db.prepare(`INSERT INTO events (student_id, event_type) VALUES (?, 'disconnect')`)
          .run(student.studentId);

        removeStudent(student.studentId);
        broadcastDashboard(io);

        io.to('dashboard').emit('dashboard:alert', {
          studentId: student.studentId,
          name: student.name,
          type: 'disconnect',
          message: `${student.name} đã thoát khỏi ứng dụng!`,
        });
      }
    });
  });
}

module.exports = { registerHandlers };
