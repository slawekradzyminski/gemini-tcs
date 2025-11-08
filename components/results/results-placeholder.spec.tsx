import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { ResultsPlaceholder } from '@/components/results/results-placeholder';
import type { TestCaseCard } from '@/lib/models/client';

describe('ResultsPlaceholder', () => {
  const baseCard: TestCaseCard = {
    id: 'card-1',
    title: 'Verify upload',
    priority: 'P0',
    risk: 'High',
    steps: ['one'],
    expected: 'done (api-docs.json#page=1)',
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

  it('shows feature summary and objectives when provided', () => {
    render(
      <ResultsPlaceholder
        isGenerating={false}
        cards={[]}
        statusMessage={null}
        livePreview=""
        summary="Platform billing touches checkout and invoices."
        objectives={['Protect checkout availability', 'Validate pro-rated invoices']}
      />
    );

    expect(screen.getByText(/Feature summary/i)).toBeInTheDocument();
    expect(screen.getByText(/Platform billing/)).toBeInTheDocument();
    expect(screen.getByText(/Test objectives/i)).toBeInTheDocument();
    expect(screen.queryByText(/Upload docs/i)).not.toBeInTheDocument();
  });

  it('surfaces a warning when the summary contains a not documented marker', () => {
    render(
      <ResultsPlaceholder
        isGenerating={false}
        cards={[]}
        statusMessage={null}
        livePreview=""
        summary="Not documented in prompt — pricing rules unspecified."
      />
    );

    expect(screen.getByText(/missing context/i)).toBeInTheDocument();
  });

  it('shows cards, filters, and citation indicators when provided', () => {
    render(
      <ResultsPlaceholder isGenerating cards={[baseCard]} statusMessage={null} livePreview="" />
    );

    expect(screen.getByLabelText(/priority filter/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/risk filter/i)).toBeInTheDocument();
    expect(screen.getByText(baseCard.title)).toBeInTheDocument();
    expect(screen.getAllByText('P0')[0]).toBeInTheDocument();
    expect(screen.getAllByText('High')[0]).toBeInTheDocument();
    expect(screen.getByText('done')).toBeInTheDocument();
    expect(screen.getByText('doc.pdf')).toBeInTheDocument();
  });

  it('surfaces warning when any card contains a not documented marker', () => {
    render(
      <ResultsPlaceholder
        isGenerating={false}
        statusMessage={null}
        livePreview=""
        summary={null}
        cards={[
          {
            ...baseCard,
            expected: 'Not documented in uploaded materials: confirm limit',
          },
        ]}
      />
    );

    expect(screen.getByText(/missing context/i)).toBeInTheDocument();
  });

  it('filters cards by priority', async () => {
    const user = userEvent.setup();
    const cards: TestCaseCard[] = [
      baseCard,
      { ...baseCard, id: 'card-2', title: 'Secondary', priority: 'P2', risk: 'Low' },
    ];
    render(
      <ResultsPlaceholder isGenerating={false} cards={cards} statusMessage={null} livePreview="" />
    );

    const prioritySelect = screen.getByLabelText(/priority filter/i);
    await user.selectOptions(prioritySelect, 'P0');

    expect(screen.getByText('Verify upload')).toBeInTheDocument();
    expect(screen.queryByText('Secondary')).not.toBeInTheDocument();
  });

  it('collapses live preview once cards are available', async () => {
    render(
      <ResultsPlaceholder
        isGenerating={false}
        cards={[baseCard]}
        statusMessage={null}
        livePreview="{}"
      />
    );

    expect(await screen.findByText(/Live preview hidden/i)).toBeInTheDocument();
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

  it('shows empty filtered state when no cards match filters', async () => {
    const user = userEvent.setup();
    render(
      <ResultsPlaceholder
        isGenerating={false}
        cards={[{ ...baseCard, priority: 'P0', risk: 'High' }]}
        statusMessage={null}
        livePreview=""
      />
    );

    await user.selectOptions(screen.getByLabelText(/priority filter/i), 'P2');
    await user.selectOptions(screen.getByLabelText(/risk filter/i), 'Low');

    expect(screen.getByText(/No cards match/i)).toBeInTheDocument();
  });

  it('copies cards into Jira-friendly text', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(
      <ResultsPlaceholder
        isGenerating={false}
        cards={[{ ...baseCard, steps: ['step one', 'step two'] }]}
        statusMessage={null}
        livePreview=""
      />
    );

    await user.click(screen.getByText(/Copy for Jira/i));

    expect(writeText).toHaveBeenCalled();
    expect(screen.getByText('Copied!')).toBeInTheDocument();
    // cleanup clipboard mock
    delete (navigator as { clipboard?: unknown }).clipboard;
  });

  it('exports cards as JSON', async () => {
    const user = userEvent.setup();
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clickMock = vi.fn();
    const originalCreateElement = document.createElement.bind(document);
    const createElementSpy = vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const element = originalCreateElement(tagName);
      if (tagName === 'a') {
        Object.defineProperty(element, 'click', {
          value: clickMock,
          configurable: true,
        });
      }
      return element;
    });

    render(
      <ResultsPlaceholder
        isGenerating={false}
        cards={[baseCard]}
        statusMessage={null}
        livePreview=""
      />
    );

    await user.click(screen.getByText(/Export JSON/i));

    expect(createSpy).toHaveBeenCalled();
    expect(clickMock).toHaveBeenCalled();
    expect(revokeSpy).toHaveBeenCalled();

    createSpy.mockRestore();
    revokeSpy.mockRestore();
    createElementSpy.mockRestore();
  });
});
