import { describe, expect, it, vi, beforeEach } from 'vitest';

const listFileSearchStoresMock = vi.fn();
const createFileSearchStoreMock = vi.fn();

vi.mock('@/lib/gemini', () => ({
  listFileSearchStores: (...args: unknown[]) => listFileSearchStoresMock(...args),
  createFileSearchStore: (...args: unknown[]) => createFileSearchStoreMock(...args),
}));

const buildStore = (overrides: Partial<{ name: string; displayName: string }>) => ({
  name: overrides.name ?? 'fileSearchStores/store-default',
  displayName: overrides.displayName ?? 'Default Store',
});

describe('store lifecycle helpers', () => {
  beforeEach(() => {
    vi.resetModules();
    listFileSearchStoresMock.mockReset();
    createFileSearchStoreMock.mockReset();
  });

  it('returns the first store that matches the provided display name', async () => {
    listFileSearchStoresMock.mockResolvedValue([
      buildStore({ name: 'fileSearchStores/one', displayName: 'Store A' }),
      buildStore({ name: 'fileSearchStores/two', displayName: 'Store B' }),
    ]);

    const { findStoreByDisplayName } = await import('@/lib/server/store-lifecycle');
    const result = await findStoreByDisplayName('Store B');

    expect(result?.name).toBe('fileSearchStores/two');
  });

  it('creates a new store when none match the display name', async () => {
    listFileSearchStoresMock.mockResolvedValue([]);
    createFileSearchStoreMock.mockResolvedValue(buildStore({ name: 'fileSearchStores/new' }));

    const { ensureFileSearchStore } = await import('@/lib/server/store-lifecycle');
    const result = await ensureFileSearchStore('Fresh Store');

    expect(createFileSearchStoreMock).toHaveBeenCalledWith('Fresh Store');
    expect(result.name).toBe('fileSearchStores/new');
  });

  it('returns existing store without creating duplicates', async () => {
    listFileSearchStoresMock.mockResolvedValue([buildStore({ displayName: 'Existing' })]);

    const { ensureFileSearchStore } = await import('@/lib/server/store-lifecycle');
    const result = await ensureFileSearchStore('Existing');

    expect(result.displayName).toBe('Existing');
    expect(createFileSearchStoreMock).not.toHaveBeenCalled();
  });

  it('trims display names before searching', async () => {
    listFileSearchStoresMock.mockResolvedValue([buildStore({ displayName: 'Trimmed' })]);

    const { findStoreByDisplayName } = await import('@/lib/server/store-lifecycle');
    await findStoreByDisplayName('  Trimmed  ');

    expect(listFileSearchStoresMock).toHaveBeenCalled();
  });

  it('throws when display name is empty', async () => {
    const { findStoreByDisplayName } = await import('@/lib/server/store-lifecycle');
    await expect(findStoreByDisplayName('   ')).rejects.toThrow('Display name is required.');
  });
});
