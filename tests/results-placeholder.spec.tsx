import { render, screen } from '@testing-library/react';
import { ResultsPlaceholder } from '@/components/results/results-placeholder';
import type { TestCaseCard } from '@/lib/models/client';

describe('ResultsPlaceholder', () => {
  const baseCard: TestCaseCard = {
    id: 'card-1',
    title: 'Verify upload',
    priority: 'P0',
    risk: 'High',
    steps: ['one'],
    expected: 'done',
    citations: ['doc.pdf'],
  };

  it('renders empty state when no cards exist', () => {
    render(
      <ResultsPlaceholder
        isGenerating={false}
        cards={[]}
        statusMessage="Waiting"
        livePreview={JSON.stringify({ cards: [] })}
      />
    );

    expect(screen.getByText('Waiting')).toBeInTheDocument();
    expect(screen.getByText(/upload docs/i)).toBeInTheDocument();
    expect(screen.getByText('{"cards":[]}')).toBeInTheDocument();
  });

  it('shows cards when provided', () => {
    render(
      <ResultsPlaceholder isGenerating cards={[baseCard]} statusMessage={null} livePreview="" />
    );

    expect(screen.getByText(baseCard.title)).toBeInTheDocument();
    expect(screen.getByText('P0')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText(baseCard.expected)).toBeInTheDocument();
  });

  it('renders error message when provided', () => {
    render(
      <ResultsPlaceholder
        isGenerating={false}
        cards={[]}
        statusMessage={null}
        livePreview=""
        error="Something went wrong"
      />
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
  });
});
