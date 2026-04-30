require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');

const { initDb } = require('./config/db');

async function bootstrap() {
  // Initialize DB first (async with sql.js)
  await initDb();
  console.log('[Boot] Database ready');

  const authRoutes = require('./routes/auth');
  const studentRoutes = require('./routes/students');
  const { registerHandlers } = require('./sockets/handlers');

  const app = express();
  const httpServer = http.createServer(app);

  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  app.use(cors());
  app.use(express.json());

  // Serve Dashboard static files
  app.use('/dashboard', express.static(path.join(__dirname, '..', 'dashboard')));

  // Routes
  app.use('/api', authRoutes);
  app.use('/api/students', studentRoutes);

  app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  registerHandlers(io);

  const PORT = process.env.PORT || 3000;
  httpServer.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════╗
║     Students Manager Server v1.0.0       ║
║──────────────────────────────────────────║
║  HTTP  : http://localhost:${PORT}           ║
║  WS    : ws://localhost:${PORT}             ║
║  Admin : http://localhost:${PORT}/dashboard ║
╚══════════════════════════════════════════╝
    `);
  });
}

bootstrap().catch((err) => {
  console.error('[Boot] Fatal error:', err);
  process.exit(1);
});
