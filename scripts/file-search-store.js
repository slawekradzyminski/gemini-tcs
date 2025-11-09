#!/usr/bin/env node
/**
 * Utility to manage Gemini File Search Stores.
 *
 * Usage examples:
 *   node scripts/file-search-store.js list
 *   node scripts/file-search-store.js ensure --displayName=qa-testcases-store
 *   node scripts/file-search-store.js delete --displayName=qa-testcases-store
 *   node scripts/file-search-store.js delete --name=fileSearchStores/123
 */
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { GoogleGenAI } = require('@google/genai');

const projectRoot = path.resolve(__dirname, '..');
const envFiles = ['.env.local', '.env'];
for (const fileName of envFiles) {
  const filePath = path.join(projectRoot, fileName);
  if (fs.existsSync(filePath)) {
    dotenv.config({ path: filePath });
    break;
  }
}

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('GEMINI_API_KEY is not set. Run scripts/validate-env.js first.');
  process.exit(1);
}

const client = new GoogleGenAI({ apiKey });

const [command, ...args] = process.argv.slice(2);
const options = args.reduce((acc, arg) => {
  if (arg.startsWith('--')) {
    const [key, value] = arg.replace(/^--/, '').split('=');
    acc[key] = value ?? true;
  }
  return acc;
}, {});

const PAGE_SIZE = 20;

const listStores = async () => {
  const stores = [];
  let pager = await client.fileSearchStores.list({ config: { pageSize: PAGE_SIZE } });
  let page = pager.page || [];

  stores.push(...page);
  while (pager.hasNextPage && (await pager.hasNextPage())) {
    pager = await pager.nextPage();
    page = pager.page || [];
    stores.push(...page);
  }

  if (stores.length === 0) {
    console.log('No File Search stores found.');
    return;
  }

  stores.forEach((store) => {
    console.log(`${store.name} | displayName=${store.displayName} | createTime=${store.createTime}`);
  });
}

const findStoreByDisplayName = async (displayName) => {
  let pager = await client.fileSearchStores.list({ config: { pageSize: PAGE_SIZE } });
  let page = pager.page || [];

  while (true) {
    for (const store of page) {
      if (store.displayName === displayName) {
        return store;
      }
    }
    if (!(pager.hasNextPage && (await pager.hasNextPage()))) {
      break;
    }
    pager = await pager.nextPage();
    page = pager.page || [];
  }
  return null;
}

const ensureStore = async () => {
  const displayName =
    options.displayName || process.env.GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME;
  if (!displayName) {
    console.error(
      'Missing display name. Pass --displayName or set GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME.'
    );
    process.exit(1);
  }

  const existing = await findStoreByDisplayName(displayName);
  if (existing) {
    console.log(
      `Store already exists: ${existing.name} (displayName=${existing.displayName})`
    );
    return;
  }

  const operation = await client.fileSearchStores.create({
    config: { displayName },
  });

  console.log(`Creation started: operation=${operation.name}`);
  let details = operation;
  while (!details.done) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    details = await client.operations.get({ name: details.name });
  }

  console.log(`Store ready: ${details.response.name || details.result?.name || details.name}`);
}

const deleteStore = async () => {
  const name = options.name;
  let targetName = name;

  if (!targetName && options.displayName) {
    const found = await findStoreByDisplayName(options.displayName);
    if (!found) {
      console.error(
        `No store found with displayName=${options.displayName}`
      );
      process.exit(1);
    }
    targetName = found.name;
  }

  if (!targetName) {
    console.error('Provide --name or --displayName to delete a store.');
    process.exit(1);
  }

  await client.fileSearchStores.delete({
    name: targetName,
    config: { force: true },
  });

  console.log(`Deleted store ${targetName}`);
}

const main = async () => {
  try {
    switch (command) {
      case 'list':
        await listStores();
        break;
      case 'ensure':
        await ensureStore();
        break;
      case 'delete':
        await deleteStore();
        break;
      default:
        console.log('Usage: node scripts/file-search-store.js [list|ensure|delete] [--displayName=NAME]');
        process.exit(command ? 1 : 0);
    }
  } catch (err) {
    console.error(err.message || err);
    process.exit(1);
  }
}

main();
