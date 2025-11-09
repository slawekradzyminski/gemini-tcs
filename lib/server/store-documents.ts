import type { Document } from '@google/genai';
import { listStoreDocuments, deleteStoreDocument } from '@/lib/gemini';

const ensureStoreName = (storeName: string) => {
  if (!storeName?.trim()) {
    throw new Error('File Search store name is required.');
  }
  return storeName.trim();
};

const ensureDisplayName = (displayName: string) => {
  if (!displayName?.trim()) {
    throw new Error('Document display name is required.');
  }
  return displayName.trim();
};

export const fetchStoreDocuments = async (storeName: string) => {
  const normalized = ensureStoreName(storeName);
  return listStoreDocuments(normalized);
};

export const findDocumentsByDisplayName = async (storeName: string, displayName: string) => {
  const documents = await fetchStoreDocuments(storeName);
  const target = ensureDisplayName(displayName);
  return documents.filter((doc) => doc.displayName === target);
};

export const deleteDocuments = async (documentNames: string[]) => {
  const names = documentNames.filter(Boolean);
  if (names.length === 0) {
    return { deleted: 0 };
  }
  for (const documentName of names) {
    await deleteStoreDocument(documentName);
  }
  return { deleted: names.length };
};

export const deleteDocumentsByDisplayName = async (storeName: string, displayName: string) => {
  const matches = await findDocumentsByDisplayName(storeName, displayName);
  const names = matches.map((doc) => doc.name).filter((name): name is string => Boolean(name));
  const { deleted } = await deleteDocuments(names);
  return { deleted, matched: matches.length };
};

export const deleteDocumentsByPredicate = async (
  storeName: string,
  predicate: (document: Document) => boolean
) => {
  const documents = await fetchStoreDocuments(storeName);
  const names = documents.filter(predicate).map((doc) => doc.name).filter(Boolean) as string[];
  const { deleted } = await deleteDocuments(names);
  return { deleted, matched: names.length };
};
