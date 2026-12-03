import 'dotenv/config';
import http from 'node:http';
import app from './app.js';
import pool from './config/db.js';
import { initSocket } from './config/socket.js';
import { startExpireHoldsJob } from './jobs/expireHolds.js';

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);
initSocket(server);
const stopExpireJob = startExpireHoldsJob();

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});

async function shutdown(signal) {
  console.log(`Received ${signal}. Closing HTTP server and DB pool...`);
  stopExpireJob();
  server.close(async () => {
    try {
      await pool.end();
      process.exit(0);
    } catch (err) {
      console.error('Error closing DB pool:', err);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
