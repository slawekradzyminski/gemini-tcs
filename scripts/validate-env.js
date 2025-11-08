#!/usr/bin/env node
/**
 * Simple environment validator for local development.
 * Loads .env.local (if present) before falling back to .env.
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

const requiredVars = [
  'GEMINI_API_KEY',
  'GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME',
  'UPLOAD_BUCKET',
  'TMP_DIR',
];

const missing = requiredVars.filter((key) => !process.env[key]);

if (missing.length > 0) {
  console.error(
    `Missing required environment variables: ${missing.join(', ')}.\n` +
      'Populate them in .env.local (see .env.example).'
  );
  process.exit(1);
}

console.log('All required environment variables are set.');
