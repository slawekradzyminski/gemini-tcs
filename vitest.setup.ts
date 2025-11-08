import '@testing-library/jest-dom/vitest';

process.env.TMP_DIR ??= '/tmp/gemini-tc-tests';
process.env.LLM_OBSERVABILITY_ENABLED = 'false';
