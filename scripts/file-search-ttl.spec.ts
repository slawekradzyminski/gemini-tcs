import { describe, expect, it } from 'vitest';
import type { FileSearchStore } from '@google/genai';
import { selectStoresForDeletion } from './file-search-ttl';

const buildStore = (overrides: Partial<FileSearchStore>): FileSearchStore => ({
  name: overrides.name ?? 'fileSearchStores/store',
  displayName: overrides.displayName ?? 'Store',
  createTime: overrides.createTime ?? new Date().toISOString(),
});

describe('selectStoresForDeletion', () => {
  it('marks stores older than the TTL for deletion', () => {
    const now = Date.now();
    const stores = [
      buildStore({ name: 'fileSearchStores/new', createTime: new Date(now - 1000).toISOString() }),
      buildStore({
        name: 'fileSearchStores/old',
        createTime: new Date(now - 10 * 24 * 60 * 60 * 1000).toISOString(),
      }),
    ];

    const plan = selectStoresForDeletion(stores, {
      ttlMs: 7 * 24 * 60 * 60 * 1000,
      maxStores: 10,
      protectedDisplayNames: new Set(),
      now,
    });

    expect(plan.expired.map((store) => store.name)).toEqual(['fileSearchStores/old']);
    expect(plan.candidates.map((store) => store.name)).toEqual(['fileSearchStores/old']);
  });

  it('respects maxStores by trimming the oldest non-expired stores', () => {
    const now = Date.now();
    const stores = [
      buildStore({ name: 'fileSearchStores/a', createTime: new Date(now - 1000).toISOString() }),
      buildStore({ name: 'fileSearchStores/b', createTime: new Date(now - 2000).toISOString() }),
      buildStore({ name: 'fileSearchStores/c', createTime: new Date(now - 3000).toISOString() }),
    ];

    const plan = selectStoresForDeletion(stores, {
      ttlMs: 24 * 60 * 60 * 1000,
      maxStores: 2,
      protectedDisplayNames: new Set(),
      now,
    });

    expect(plan.overflow.map((store) => store.name)).toEqual(['fileSearchStores/c']);
    expect(plan.candidates.map((store) => store.name)).toEqual(['fileSearchStores/c']);
  });

  it('skips protected display names', () => {
    const now = Date.now();
    const stores = [
      buildStore({ name: 'fileSearchStores/protected', displayName: 'Protected', createTime: new Date(now - 1e7).toISOString() }),
      buildStore({ name: 'fileSearchStores/old', createTime: new Date(now - 1e7).toISOString() }),
    ];

    const plan = selectStoresForDeletion(stores, {
      ttlMs: 1000,
      maxStores: 1,
      protectedDisplayNames: new Set(['Protected']),
      now,
    });

    expect(plan.candidates.map((store) => store.name)).toEqual(['fileSearchStores/old']);
  });
});
