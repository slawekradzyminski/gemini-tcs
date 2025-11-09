#!/usr/bin/env node
/**
 * Removes stale upload directories from TMP_DIR based on UPLOAD_TMP_TTL_HOURS.
 */
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

const projectRoot = path.resolve(__dirname, '..');
const envFiles = ['.env.local', '.env'];
for (const fileName of envFiles) {
  const filePath = path.join(projectRoot, fileName);
  if (fs.existsSync(filePath)) {
    dotenv.config({ path: filePath });
    break;
  }
}

const tmpDir = process.env.TMP_DIR;
if (!tmpDir) {
  console.error('TMP_DIR is not set. Run scripts/validate-env.js first.');
  process.exit(1);
}

const ttlHours = Number(process.env.UPLOAD_TMP_TTL_HOURS || '24');
if (!Number.isFinite(ttlHours) || ttlHours <= 0) {
  console.error('UPLOAD_TMP_TTL_HOURS must be a positive number of hours.');
  process.exit(1);
}

const TTL_MS = ttlHours * 60 * 60 * 1000;
const METADATA_FILE = 'metadata.json';

const removeDir = async (dirPath) => {
  await fs.promises.rm(dirPath, { recursive: true, force: true });
}

const loadCreatedAt = async (dirPath) => {
  const metadataPath = path.join(dirPath, METADATA_FILE);
  if (fs.existsSync(metadataPath)) {
    try {
      const metadata = JSON.parse(await fs.promises.readFile(metadataPath, 'utf8'));
      if (metadata?.createdAt) {
        const parsed = Date.parse(metadata.createdAt);
        if (!Number.isNaN(parsed)) {
          return parsed;
        }
      }
      if (metadata?.ingestion?.updatedAt) {
        const parsed = Date.parse(metadata.ingestion.updatedAt);
        if (!Number.isNaN(parsed)) {
          return parsed;
        }
      }
    } catch (error) {
      console.warn(`Unable to parse metadata for ${dirPath}:`, error.message);
    }
  }

  const stats = await fs.promises.stat(dirPath);
  return stats.mtimeMs;
}

const main = async () => {
  const entries = await fs.promises.readdir(tmpDir, { withFileTypes: true });
  const now = Date.now();
  let removed = 0;

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const dirPath = path.join(tmpDir, entry.name);
    const createdAt = await loadCreatedAt(dirPath);
    if (now - createdAt >= TTL_MS) {
      await removeDir(dirPath);
      removed += 1;
      console.log(`Removed stale upload directory: ${dirPath}`);
    }
  }

  console.log(`Cleanup complete. Removed ${removed} director${removed === 1 ? 'y' : 'ies'}.`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
