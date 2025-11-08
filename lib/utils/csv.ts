import type { TestCaseCard } from '@/types/client';

export const buildCsvPayload = (cards: TestCaseCard[]) => {
  const headers = ['Title', 'Priority', 'Risk', 'Expected', 'Citations', 'Steps'];
  const rows = cards.map((card) => [
    escapeCsv(card.title),
    card.priority,
    card.risk,
    escapeCsv(card.expected),
    escapeCsv(card.citations?.join('; ') ?? ''),
    escapeCsv(card.steps.join(' | ')),
  ]);
  return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
};

export const escapeCsv = (value: string) => {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
};
