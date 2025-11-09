#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

TMP_DIR="${TMP_DIR:-$ROOT_DIR/.tmp}"
export TMP_DIR

MIN_COVERAGE="${MIN_COVERAGE:-80}"
COVERAGE_FILE="$ROOT_DIR/coverage/coverage-final.json"

rm -rf "$ROOT_DIR/coverage"

echo "==> Running lint"
npm run lint

echo "==> Running tests with coverage"
npx vitest run --coverage

if [[ ! -f "$COVERAGE_FILE" ]]; then
  echo "Coverage file not found at $COVERAGE_FILE"
  exit 1
fi

echo "==> Verifying coverage >= ${MIN_COVERAGE}%"
COVERAGE_FILE="$COVERAGE_FILE" MIN_COVERAGE="$MIN_COVERAGE" node <<'NODE'
const fs = require('node:fs');
const path = require('node:path');

const coverageFile = process.env.COVERAGE_FILE;
const minCoverage = Number(process.env.MIN_COVERAGE ?? '80');
const data = JSON.parse(fs.readFileSync(coverageFile, 'utf8'));

let covered = 0;
let total = 0;

for (const file of Object.values(data)) {
  for (const hits of Object.values(file.s)) {
    total += 1;
    if (hits > 0) {
      covered += 1;
    }
  }
}

const pct = total === 0 ? 100 : (covered / total) * 100;
console.log(`Statement coverage: ${pct.toFixed(2)}%`);

if (!Number.isFinite(pct) || pct < minCoverage) {
  console.error(`Coverage below required threshold (${minCoverage}%).`);
  process.exit(1);
}
NODE

echo "==> Running Playwright end-to-end tests"
npm run test:e2e

echo "==> Regression suite passed"
