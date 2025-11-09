import type { FileSearchStore } from '@google/genai';
import { createFileSearchStore, listFileSearchStores } from '@/lib/gemini';

const normalizeDisplayName = (value: string) => value.trim();

export const findStoresByDisplayName = async (displayName: string) => {
  const normalized = normalizeDisplayName(displayName);
  if (!normalized) {
    throw new Error('Display name is required.');
  }
  const stores = await listFileSearchStores();
  return stores.filter((store) => store.displayName === normalized);
};

export const findStoreByDisplayName = async (displayName: string): Promise<FileSearchStore | null> => {
  const stores = await findStoresByDisplayName(displayName);
  return stores[0] ?? null;
};

export const ensureFileSearchStore = async (displayName: string): Promise<FileSearchStore> => {
  const existing = await findStoreByDisplayName(displayName);
  if (existing?.name) {
    return existing;
  }
  return createFileSearchStore(displayName);
};
