import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';

async function start() {
  await connectDatabase();

  if (env.authDevMode) {
    console.warn(
      '[auth] AUTH_DEV_MODE is enabled: "dev_" bearer tokens are accepted. Never use this outside local development.'
    );
  }

  const server = app.listen(env.port, () => {
    console.log(`[server] listening on http://localhost:${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`[server] ${signal} received, shutting down`);
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('[server] failed to start:', err);
  process.exit(1);
});
