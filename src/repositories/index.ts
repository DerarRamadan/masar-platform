import { MockMasarRepository } from './mock.repository';
import type { IMasarRepository } from './types';

export type { IMasarRepository } from './types';
export * from './types';
export { MockMasarRepository, MASAR_STORAGE_KEY } from './mock.repository';

/**
 * Single swappable repository export.
 * Replacing MockMasarRepository with DrizzleMasarRepository requires changing only this line.
 */
export const masarRepository: IMasarRepository = new MockMasarRepository();
