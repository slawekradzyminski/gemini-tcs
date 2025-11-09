#!/usr/bin/env tsx
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI, type Document } from '@google/genai';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(currentDir, '..');
const envFiles = ['.env.local', '.env'];
for (const fileName of envFiles) {
  const filePath = path.join(projectRoot, fileName);
  if (fs.existsSync(filePath)) {
    dotenv.config({ path: filePath });
    break;
  }
}

type Command = 'list' | 'delete';
type Options = {
  storeName?: string;
  displayName?: string;
  contains?: string;
  documentName?: string;
  limit?: number;
  dryRun?: boolean;
};

const parseArgs = (): { command: Command; options: Options } => {
  const [command, ...args] = process.argv.slice(2);
  if (!command || (command !== 'list' && command !== 'delete')) {
    throw new Error('Usage: tsx scripts/file-search-documents.ts <list|delete> [--store=NAME] [--displayName=...] [--contains=...] [--document=...] [--limit=N] [--dry-run]');
  }
  const options: Options = {};
  for (const arg of args) {
    if (arg === '--dry-run') {
      options.dryRun = true;
      continue;
    }
    const [key, value] = arg.replace(/^--/, '').split('=');
    if (!value) continue;
    switch (key) {
      case 'store':
        options.storeName = value;
        break;
      case 'displayName':
        options.displayName = value;
        break;
      case 'contains':
        options.contains = value;
        break;
      case 'document':
        options.documentName = value;
        break;
      case 'limit':
        options.limit = Number(value);
        break;
      default:
        break;
    }
  }
  return { command, options };
};

const requireStoreName = (options: Options) => {
  const name = options.storeName?.trim();
  if (!name) {
    throw new Error('Pass --store=<fileSearchStoreName>. You can discover names via npm run file-store:list.');
  }
  return name;
};

const loadClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Run scripts/validate-env.js.');
  }
  return new GoogleGenAI({ apiKey });
};

const listDocuments = async (client: GoogleGenAI, storeName: string, options: Options) => {
  const documents: Document[] = [];
  let pager = await client.fileSearchStores.documents.list({ parent: storeName, config: { pageSize: 20 } });
  documents.push(...(pager.page ?? []));
  while (pager.hasNextPage()) {
    const page = await pager.nextPage();
    documents.push(...page);
  }
  let filtered = documents;
  if (options.displayName) {
    filtered = filtered.filter((doc) => doc.displayName === options.displayName);
  } else if (options.contains) {
    const lower = options.contains.toLowerCase();
    filtered = filtered.filter((doc) => doc.displayName?.toLowerCase().includes(lower));
  }
  if (options.limit != null && Number.isFinite(options.limit)) {
    filtered = filtered.slice(0, options.limit);
  }
  if (filtered.length === 0) {
    console.log('No documents match the provided filters.');
    return;
  }
  filtered.forEach((doc) => {
    console.log(
      `${doc.name} | displayName=${doc.displayName ?? 'n/a'} | state=${doc.state ?? 'unknown'} | updated=${doc.updateTime ?? 'n/a'}`
    );
  });
};

const deleteDocuments = async (client: GoogleGenAI, storeName: string, options: Options) => {
  let documentNames: string[] = [];
  if (options.documentName) {
    documentNames = [options.documentName];
  } else {
    let documents: Document[] = [];
    let pager = await client.fileSearchStores.documents.list({ parent: storeName, config: { pageSize: 50 } });
    documents.push(...(pager.page ?? []));
    while (pager.hasNextPage()) {
      const page = await pager.nextPage();
      documents.push(...page);
    }
    if (options.displayName) {
      documents = documents.filter((doc) => doc.displayName === options.displayName);
    } else if (options.contains) {
      const lower = options.contains.toLowerCase();
      documents = documents.filter((doc) => doc.displayName?.toLowerCase().includes(lower));
    }
    documentNames = documents.map((doc) => doc.name).filter((name): name is string => Boolean(name));
  }
  if (documentNames.length === 0) {
    console.log('No documents selected for deletion.');
    return;
  }
  documentNames.forEach((name) => console.log(`DELETE ${name}`));
  if (options.dryRun) {
    console.log(`Dry run enabled. ${documentNames.length} documents would have been deleted.`);
    return;
  }
  for (const name of documentNames) {
    await client.fileSearchStores.documents.delete({
      name,
      config: { force: true },
    });
  }
  console.log(`Deleted ${documentNames.length} documents.`);
};

const main = async () => {
  const { command, options } = parseArgs();
  const storeName = requireStoreName(options);
  const client = loadClient();
  if (command === 'list') {
    await listDocuments(client, storeName, options);
    return;
  }
  await deleteDocuments(client, storeName, options);
};

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
