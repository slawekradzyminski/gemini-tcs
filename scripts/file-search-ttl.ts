#!/usr/bin/env tsx
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI, type FileSearchStore } from '@google/genai';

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

type CliOptions = {
  ttlHours: number;
  maxStores: number;
  dryRun: boolean;
  protectedDisplayNames: string[];
};

const DEFAULT_TTL_HOURS = Number(process.env.FILE_SEARCH_STORE_TTL_HOURS ?? '168');
const DEFAULT_MAX_STORES = Number(process.env.FILE_SEARCH_STORE_MAX ?? '8');

const parseCliOptions = (argv: string[]): CliOptions => {
  const options: CliOptions = {
    ttlHours: DEFAULT_TTL_HOURS,
    maxStores: DEFAULT_MAX_STORES,
    dryRun: false,
    protectedDisplayNames: [],
  };

  for (const arg of argv) {
    if (arg === '--dry-run') {
      options.dryRun = true;
      continue;
    }
    if (arg.startsWith('--ttlHours=')) {
      options.ttlHours = Number(arg.split('=')[1]);
      continue;
    }
    if (arg.startsWith('--maxStores=')) {
      options.maxStores = Number(arg.split('=')[1]);
      continue;
    }
    if (arg.startsWith('--protect=')) {
      const values = arg.split('=')[1];
      if (values) {
        options.protectedDisplayNames.push(...values.split(',').map((value) => value.trim()).filter(Boolean));
      }
    }
  }

  if (!Number.isFinite(options.ttlHours) || options.ttlHours <= 0) {
    throw new Error('ttlHours must be a positive number.');
  }
  if (!Number.isFinite(options.maxStores) || options.maxStores <= 0) {
    throw new Error('maxStores must be a positive number.');
  }

  const defaultDisplayName = process.env.GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME;
  if (defaultDisplayName) {
    options.protectedDisplayNames.push(defaultDisplayName);
  }

  return options;
};

type SelectionOptions = {
  ttlMs: number;
  maxStores: number;
  protectedDisplayNames: Set<string>;
  now?: number;
};

export const selectStoresForDeletion = (
  stores: FileSearchStore[],
  options: SelectionOptions
) => {
  const now = options.now ?? Date.now();
  const deletable = stores.filter(
    (store) => store.name && !options.protectedDisplayNames.has((store.displayName ?? '').trim())
  );
  const threshold = now - options.ttlMs;

  const expired = deletable.filter((store) => {
    const createdAt = Date.parse(store.createTime ?? '');
    if (Number.isNaN(createdAt)) {
      return false;
    }
    return createdAt <= threshold;
  });

  const remaining = deletable.filter((store) => !expired.includes(store));
  const overflowCount = Math.max(0, deletable.length - options.maxStores);
  const orderedByAge = [...remaining].sort((a, b) => {
    const aTime = Date.parse(a.createTime ?? '') || Infinity;
    const bTime = Date.parse(b.createTime ?? '') || Infinity;
    return aTime - bTime;
  });
  const overflow = overflowCount > 0 ? orderedByAge.slice(0, overflowCount) : [];

  const unique = new Map<string, FileSearchStore>();
  for (const store of [...expired, ...overflow]) {
    if (store.name) {
      unique.set(store.name, store);
    }
  }

  return {
    expired,
    overflow,
    candidates: Array.from(unique.values()),
  };
};

const collectStores = async (client: GoogleGenAI) => {
  const stores: FileSearchStore[] = [];
  let pager = await client.fileSearchStores.list({ config: { pageSize: 20 } });
  stores.push(...(pager.page ?? []));

  while (pager.hasNextPage()) {
    const page = await pager.nextPage();
    stores.push(...page);
  }
  return stores;
};

const logPlan = (plan: ReturnType<typeof selectStoresForDeletion>) => {
  if (!plan.candidates.length) {
    console.log('No stores qualify for deletion based on TTL/maxStores constraints.');
    return;
  }

  const describeStore = (store: FileSearchStore) =>
    `${store.name} | displayName=${store.displayName ?? 'n/a'} | created=${store.createTime ?? 'unknown'}`;

  if (plan.expired.length) {
    console.log('Expired stores:');
    for (const store of plan.expired) {
      console.log(`  - ${describeStore(store)}`);
    }
  }
  if (plan.overflow.length) {
    console.log('Overflow stores (oldest first):');
    for (const store of plan.overflow) {
      console.log(`  - ${describeStore(store)}`);
    }
  }
};

const main = async () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('GEMINI_API_KEY is not configured. Run scripts/validate-env.js.');
    process.exit(1);
  }

  const cliOptions = parseCliOptions(process.argv.slice(2));
  const client = new GoogleGenAI({ apiKey });
  const stores = await collectStores(client);
  const plan = selectStoresForDeletion(stores, {
    ttlMs: cliOptions.ttlHours * 60 * 60 * 1000,
    maxStores: cliOptions.maxStores,
    protectedDisplayNames: new Set(cliOptions.protectedDisplayNames.map((name) => name.trim()).filter(Boolean)),
  });

  logPlan(plan);

  if (!plan.candidates.length) {
    return;
  }

  if (cliOptions.dryRun) {
    console.log(`Dry run enabled. ${plan.candidates.length} stores would have been deleted.`);
    return;
  }

  for (const store of plan.candidates) {
    if (!store.name) {
      continue;
    }
    await client.fileSearchStores.delete({
      name: store.name,
      config: { force: true },
    });
    console.log(`Deleted ${store.name}`);
  }
};

const isCli = () => {
  const current = pathToFileURL(process.argv[1] ?? '').toString();
  return import.meta.url === current;
};

if (isCli()) {
  void main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
