import { createApp } from './app.js';
import { config } from './config.js';
import { closePool } from './db/pool.js';

const app = createApp();
const server = app.listen(config.PORT, () => {
  console.log(
    `Urban Cart API listening on http://localhost:${config.PORT} ` +
      `(${config.NODE_ENV}, AI: ${config.geminiEnabled ? config.GEMINI_MODEL : 'disabled — set GEMINI_API_KEY'})`,
  );
});

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${signal} received, shutting down…`);
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
  // Force-exit if connections refuse to drain.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
