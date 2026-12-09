import { createMasarServer } from './app';
import { getDefaultDatabase } from './db';
import { seedDatabase } from './db/seed';

const PORT = Number.parseInt(process.env.PORT ?? '3010', 10);
const HOST = process.env.HOST ?? '127.0.0.1';

async function bootstrap() {
  const { db, sqlite } = getDefaultDatabase();
  await seedDatabase(db, sqlite);

  const app = createMasarServer({
    db,
    baseURL: process.env.BETTER_AUTH_URL ?? `http://localhost:${PORT}`,
    logger: process.env.NODE_ENV !== 'test',
  });

  const shutdown = async (signal: string) => {
    console.log(`[MASAR API] Received ${signal}, closing HTTP server & SQLite WAL...`);
    try {
      await app.close();
    } catch (err) {
      console.error('[MASAR API] Error closing Fastify:', err);
    }
    try {
      sqlite.close();
    } catch {
      // ignore if already closed
    }
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  await app.listen({ port: PORT, host: HOST });
  console.log(`[MASAR API] Fastify + Drizzle SQLite running on http://${HOST}:${PORT}`);
}

bootstrap().catch((err) => {
  console.error('[MASAR API] Failed to start:', err);
  process.exit(1);
});
