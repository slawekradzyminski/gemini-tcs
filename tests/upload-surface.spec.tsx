import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { UploadSurface } from '@/components/upload/upload-surface';

describe('UploadSurface', () => {
  it('invokes onFilesAdded when files are selected', async () => {
    const user = userEvent.setup();
    const handleFiles = vi.fn();
    render(
      <UploadSurface uploads={[]} onFilesAdded={handleFiles} isUploading={false} error={null} />
    );

    const input = screen.getByLabelText(/select files/i, { selector: 'input' });
    const file = new File(['hello'], 'spec.txt', { type: 'text/plain' });
    await user.upload(input, file);

    expect(handleFiles).toHaveBeenCalledWith([file]);
  });

  it('lists existing uploads with status', () => {
    render(
      <UploadSurface
        uploads={[
          { id: '1', name: 'spec.pdf', size: 1024, type: 'application/pdf', status: 'ready' },
        ]}
        onFilesAdded={vi.fn()}
        isUploading={false}
        error=""
      />
    );

    expect(screen.getByText('spec.pdf')).toBeInTheDocument();
    expect(screen.getByText(/1.0 KB/)).toBeInTheDocument();
    expect(screen.getByText('ready')).toBeInTheDocument();
  });
});
