import { describe, expect, it } from 'vitest';
import { buildCsvPayload, escapeCsv } from './csv';
import type { TestCaseCard } from '@/types/client';

describe('buildCsvPayload', () => {
  it('builds CSV with headers and rows', () => {
    const cards: TestCaseCard[] = [
      {
        id: 'card-1',
        title: 'Test Login',
        priority: 'P0',
        risk: 'High',
        steps: ['Navigate to login', 'Enter credentials'],
        expected: 'User is logged in',
        citations: ['requirements.pdf'],
      },
    ];

    const result = buildCsvPayload(cards);

    expect(result).toContain('Title,Priority,Risk,Expected,Citations,Steps');
    expect(result).toContain('Test Login,P0,High,User is logged in,requirements.pdf,Navigate to login | Enter credentials');
  });

  it('handles empty citations array', () => {
    const cards: TestCaseCard[] = [
      {
        id: 'card-1',
        title: 'Test Login',
        priority: 'P0',
        risk: 'High',
        steps: ['Step 1'],
        expected: 'Result',
        citations: [],
      },
    ];

    const result = buildCsvPayload(cards);
    expect(result).toContain(',,');
  });

  it('handles undefined citations', () => {
    const cards: TestCaseCard[] = [
      {
        id: 'card-1',
        title: 'Test Login',
        priority: 'P0',
        risk: 'High',
        steps: ['Step 1'],
        expected: 'Result',
      },
    ];

    const result = buildCsvPayload(cards);
    expect(result).toContain(',,');
  });
});

describe('escapeCsv', () => {
  it('escapes values containing commas', () => {
    expect(escapeCsv('Hello, World')).toBe('"Hello, World"');
  });

  it('escapes values containing quotes', () => {
    expect(escapeCsv('Say "Hello"')).toBe('"Say ""Hello"""');
  });

  it('escapes values containing newlines', () => {
    expect(escapeCsv('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');
  });

  it('returns unquoted value when no special characters', () => {
    expect(escapeCsv('Simple text')).toBe('Simple text');
  });

  it('handles empty string', () => {
    expect(escapeCsv('')).toBe('');
  });
});
