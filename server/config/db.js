const path = require('path');
const fs = require('fs');

const DB_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DB_DIR, 'students.db');

let db = null; // sql.js Database instance

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS sessions (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id      TEXT NOT NULL,
    name            TEXT NOT NULL,
    class_name      TEXT DEFAULT '',
    connected_at    TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
    disconnected_at TEXT,
    total_focus_time INTEGER DEFAULT 0,
    blur_count      INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS events (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id  TEXT NOT NULL,
    event_type  TEXT NOT NULL,
    timestamp   TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
    duration_ms INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_student_id ON sessions(student_id);
  CREATE INDEX IF NOT EXISTS idx_events_student_id ON events(student_id);
`;

/**
 * Initialize sql.js database and load persisted data if exists.
 * Returns a db-like proxy with .prepare(), .run(), .exec() interface.
 */
async function initDb() {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

  const initSqlJs = require('sql.js');
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
    console.log('[DB] Loaded existing database from', DB_PATH);
  } else {
    db = new SQL.Database();
    console.log('[DB] Created new in-memory database');
  }

  db.run(SCHEMA);
  persist();
  console.log('[DB] Schema applied');
  return db;
}

/** Save DB to disk (call after every write) */
function persist() {
  if (!db) return;
  try {
    const data = db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  } catch (e) {
    console.error('[DB] Persist error:', e.message);
  }
}

/**
 * Thin wrapper exposing a synchronous-style API similar to better-sqlite3.
 * .prepare(sql).run(...params)     → { changes }
 * .prepare(sql).all(...params)     → array of row objects
 * .prepare(sql).get(...params)     → first row object or undefined
 * .exec(sql)                       → void
 */
function getDb() {
  if (!db) throw new Error('Database not initialized. Call initDb() first.');

  return {
    /** Execute a statement with no results (INSERT/UPDATE/DELETE) */
    prepare(sql) {
      return {
        run(...params) {
          db.run(sql, params);
          persist();
          return { changes: db.getRowsModified() };
        },
        all(...params) {
          const stmt = db.prepare(sql);
          stmt.bind(params);
          const rows = [];
          while (stmt.step()) rows.push(stmt.getAsObject());
          stmt.free();
          return rows;
        },
        get(...params) {
          const stmt = db.prepare(sql);
          stmt.bind(params);
          const row = stmt.step() ? stmt.getAsObject() : undefined;
          stmt.free();
          return row;
        },
      };
    },
    exec(sql) {
      db.run(sql);
      persist();
    },
    raw: db, // expose raw sql.js db if needed
  };
}

module.exports = { initDb, getDb, persist };
