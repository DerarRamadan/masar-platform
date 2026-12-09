import { ApiMasarRepository } from './api.repository';
import type { IMasarRepository } from './types';

export type { IMasarRepository } from './types';
export * from './types';
export { ApiMasarRepository, masarAuthApi, type AuthUserDTO } from './api.repository';
export { MockMasarRepository, MASAR_STORAGE_KEY } from './mock.repository';

/**
 * Single swappable repository export — now wired live to Fastify + Drizzle SQLite + Better Auth API.
 */
export const masarRepository: IMasarRepository = new ApiMasarRepository();
