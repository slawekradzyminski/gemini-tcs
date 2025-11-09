import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { UploadSurface } from '@/components/upload/upload-surface';

describe('UploadSurface', () => {
  it('invokes onFilesAdded when files are selected', async () => {
    const user = userEvent.setup();
    const handleFiles = vi.fn();
    render(
      <UploadSurface
        uploads={[]}
        onFilesAdded={handleFiles}
        onUploadRemoved={vi.fn()}
        isUploading={false}
        error={null}
      />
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
        onUploadRemoved={vi.fn()}
        error=""
      />
    );

    expect(screen.getByText('spec.pdf')).toBeInTheDocument();
    expect(screen.getByText(/1.0 KB/)).toBeInTheDocument();
    expect(screen.getByText('ready')).toBeInTheDocument();
  });

  it('supports drag-and-drop uploads', () => {
    const handleFiles = vi.fn();
    render(
      <UploadSurface
        uploads={[]}
        onFilesAdded={handleFiles}
        onUploadRemoved={vi.fn()}
        isUploading={false}
        error={null}
      />
    );

    const dropZone = screen.getByText(/drag & drop requirement docs/i);
    const file = new File(['drag'], 'drag.txt', { type: 'text/plain' });
    fireEvent.drop(dropZone, { dataTransfer: { files: [file] } });

    expect(handleFiles).toHaveBeenCalledWith([file]);
  });

  it('renders error messages when provided', () => {
    render(
      <UploadSurface
        uploads={[]}
        onFilesAdded={vi.fn()}
        isUploading={true}
        onUploadRemoved={vi.fn()}
        error="Upload failed"
      />
    );

    expect(screen.getByText('Upload failed')).toBeInTheDocument();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input?.disabled).toBe(true);
  });

  it('allows removing uploads', async () => {
    const user = userEvent.setup();
    const handleRemove = vi.fn();
    render(
      <UploadSurface
        uploads={[
          { id: '1', name: 'api-docs.json', size: 2048, type: 'application/json', status: 'ready' },
        ]}
        onFilesAdded={vi.fn()}
        onUploadRemoved={handleRemove}
        isUploading={false}
        error={null}
      />
    );

    await user.click(screen.getByRole('button', { name: /remove api-docs\.json/i }));
    expect(handleRemove).toHaveBeenCalledWith('1');
  });
});
