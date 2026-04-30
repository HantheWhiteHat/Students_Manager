/**
 * In-memory session store for live student tracking.
 * Each entry: { studentId, name, className, socketId, status, connectedAt, blurSince, blurCount }
 * status: 'focus' | 'blur' | 'offline'
 */

const sessions = new Map(); // key: studentId, value: session object

function addStudent({ studentId, name, className, socketId }) {
  sessions.set(studentId, {
    studentId,
    name,
    className: className || '',
    socketId,
    status: 'focus',
    connectedAt: new Date().toISOString(),
    blurSince: null,
    blurCount: 0,
    lastHeartbeat: Date.now(),
  });
}

function removeStudent(studentId) {
  sessions.delete(studentId);
}

function findBySocketId(socketId) {
  for (const [, student] of sessions) {
    if (student.socketId === socketId) return student;
  }
  return null;
}

function setBlur(studentId) {
  const s = sessions.get(studentId);
  if (s && s.status !== 'blur') {
    s.status = 'blur';
    s.blurSince = new Date().toISOString();
    s.blurCount += 1;
  }
}

function setFocus(studentId) {
  const s = sessions.get(studentId);
  if (s) {
    s.status = 'focus';
    s.blurSince = null;
  }
}

function updateHeartbeat(studentId) {
  const s = sessions.get(studentId);
  if (s) s.lastHeartbeat = Date.now();
}

function getLiveStudents() {
  return Array.from(sessions.values());
}

function getStudent(studentId) {
  return sessions.get(studentId) || null;
}

module.exports = {
  addStudent,
  removeStudent,
  findBySocketId,
  setBlur,
  setFocus,
  updateHeartbeat,
  getLiveStudents,
  getStudent,
};
