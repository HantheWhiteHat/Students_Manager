const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { getDb } = require('../config/db');
const { getLiveStudents } = require('../models/session');

router.get('/live', authMiddleware, (req, res) => {
  const liveStudents = getLiveStudents();
  res.json({ success: true, students: liveStudents });
});

router.get('/history', authMiddleware, (req, res) => {
  const db = getDb();
  const rows = db.prepare(`
    SELECT * FROM sessions
    WHERE DATE(connected_at) = DATE('now')
    ORDER BY connected_at DESC
    LIMIT 100
  `).all();
  res.json({ success: true, sessions: rows });
});

router.get('/events/:studentId', authMiddleware, (req, res) => {
  const db = getDb();
  const events = db.prepare(`
    SELECT * FROM events
    WHERE student_id = ?
    ORDER BY timestamp DESC
    LIMIT 50
  `).all(req.params.studentId);
  res.json({ success: true, events });
});

module.exports = router;
