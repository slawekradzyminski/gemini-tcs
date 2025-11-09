import { describe, expect, it, beforeEach, vi } from 'vitest';

const listStoreDocumentsMock = vi.fn();
const deleteStoreDocumentMock = vi.fn();

vi.mock('@/lib/gemini', () => ({
  listStoreDocuments: (...args: unknown[]) => listStoreDocumentsMock(...args),
  deleteStoreDocument: (...args: unknown[]) => deleteStoreDocumentMock(...args),
}));

const buildDocument = (overrides: Partial<{ name: string; displayName: string }>) => ({
  name: overrides.name ?? 'fileSearchStores/store/documents/doc-1',
  displayName: overrides.displayName ?? 'Spec',
});

describe('store document helpers', () => {
  beforeEach(() => {
    vi.resetModules();
    listStoreDocumentsMock.mockReset();
    deleteStoreDocumentMock.mockReset();
  });

  it('fetches documents for a store', async () => {
    listStoreDocumentsMock.mockResolvedValue([buildDocument({ displayName: 'Doc' })]);

    const { fetchStoreDocuments } = await import('@/lib/server/store-documents');
    const documents = await fetchStoreDocuments('fileSearchStores/store');

    expect(documents).toHaveLength(1);
    expect(listStoreDocumentsMock).toHaveBeenCalledWith('fileSearchStores/store');
  });

  it('finds documents by display name', async () => {
    listStoreDocumentsMock.mockResolvedValue([
      buildDocument({ name: 'fileSearchStores/store/documents/keep', displayName: 'Keep' }),
      buildDocument({ name: 'fileSearchStores/store/documents/delete', displayName: 'Delete Me' }),
    ]);

    const { findDocumentsByDisplayName } = await import('@/lib/server/store-documents');
    const matches = await findDocumentsByDisplayName('fileSearchStores/store', 'Delete Me');

    expect(matches).toHaveLength(1);
    expect(matches[0]?.name).toContain('delete');
  });

  it('deletes documents by name', async () => {
    deleteStoreDocumentMock.mockResolvedValue(undefined);

    const { deleteDocuments } = await import('@/lib/server/store-documents');
    const result = await deleteDocuments(['fileSearchStores/store/documents/doc-1', '', 'doc-2']);

    expect(result.deleted).toBe(2);
    expect(deleteStoreDocumentMock).toHaveBeenCalledTimes(2);
  });

  it('deletes all documents matching display name', async () => {
    listStoreDocumentsMock.mockResolvedValue([
      buildDocument({ name: 'doc-1', displayName: 'Old Doc' }),
      buildDocument({ name: 'doc-2', displayName: 'Old Doc' }),
      buildDocument({ name: 'doc-3', displayName: 'Keep' }),
    ]);

    const { deleteDocumentsByDisplayName } = await import('@/lib/server/store-documents');
    const result = await deleteDocumentsByDisplayName('fileSearchStores/store', 'Old Doc');

    expect(result).toEqual({ deleted: 2, matched: 2 });
    expect(deleteStoreDocumentMock).toHaveBeenCalledTimes(2);
  });

  it('deletes by predicate', async () => {
    listStoreDocumentsMock.mockResolvedValue([
      buildDocument({ name: 'doc-1', displayName: 'Alpha' }),
      buildDocument({ name: 'doc-2', displayName: 'Beta' }),
    ]);

    const { deleteDocumentsByPredicate } = await import('@/lib/server/store-documents');
    const result = await deleteDocumentsByPredicate('fileSearchStores/store', (doc) =>
      Boolean(doc.displayName?.startsWith('A'))
    );

    expect(result).toEqual({ deleted: 1, matched: 1 });
    expect(deleteStoreDocumentMock).toHaveBeenCalledWith('doc-1');
  });

  it('throws when store name missing', async () => {
    const { fetchStoreDocuments } = await import('@/lib/server/store-documents');
    await expect(fetchStoreDocuments('')).rejects.toThrow('File Search store name is required.');
  });
});
