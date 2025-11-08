import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { FollowUpComposer } from '@/components/follow-up/follow-up-composer';

describe('FollowUpComposer', () => {
  const history = [
    {
      id: 'turn-1',
      prompt: 'Initial run asking for smoke tests.',
      createdAt: new Date().toISOString(),
      citations: ['README.md', 'doc.pdf#page=2'],
    },
  ];

  it('renders history and citations', () => {
    render(<FollowUpComposer history={history} onSubmit={() => undefined} />);

    expect(screen.getByText(/Initial run/i)).toBeInTheDocument();
    expect(screen.getAllByText('README.md')).toHaveLength(2);
    expect(screen.getAllByText('doc.pdf#page=2')).toHaveLength(2);
  });

  it('submits follow-up text with selected citations', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<FollowUpComposer history={history} onSubmit={onSubmit} />);

    await user.type(
      screen.getByPlaceholderText(/clarify a use case/i),
      'Please drill into negative paths.'
    );
    await user.click(screen.getByRole('button', { name: 'README.md' }));
    await user.click(screen.getByText(/Send follow-up/i));

    expect(onSubmit).toHaveBeenCalledWith({
      instruction: 'Please drill into negative paths.',
      citations: ['README.md'],
    });
  });
});
