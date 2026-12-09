import { createMasarServer } from './app';
import { getDefaultDatabase } from './db';
import { seedDatabase } from './db/seed';

const PORT = Number.parseInt(process.env.PORT ?? '3010', 10);
const HOST = process.env.HOST ?? '127.0.0.1';

async function bootstrap() {
  const { db } = getDefaultDatabase();
  await seedDatabase(db);

  const app = createMasarServer({
    db,
    baseURL: process.env.BETTER_AUTH_URL ?? `http://localhost:${PORT}`,
    logger: process.env.NODE_ENV !== 'test',
  });

  await app.listen({ port: PORT, host: HOST });
  console.log(`[MASAR API] Fastify + Drizzle SQLite + Better Auth running on http://${HOST}:${PORT}`);
}

bootstrap().catch((err) => {
  console.error('[MASAR API] Failed to start:', err);
  process.exit(1);
});
