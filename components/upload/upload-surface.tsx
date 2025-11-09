'use client';

import { useCallback, useId, useState } from 'react';
import type { UploadArtifact } from '@/lib/models/client';
import { cn } from '@/lib/utils/cn';

type UploadSurfaceProps = {
  uploads: UploadArtifact[];
  onFilesAdded: (files: File[]) => void | Promise<void>;
  isUploading: boolean;
  error?: string | null;
};

export function UploadSurface({
  uploads,
  onFilesAdded,
  isUploading,
  error,
}: UploadSurfaceProps) {
  const inputId = useId();
  const [isDragging, setIsDragging] = useState(false);

  const triggerUpload = useCallback(
    (files: File[]) => {
      const maybePromise = onFilesAdded(files);
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
        void (maybePromise as Promise<unknown>);
      }
    },
    [onFilesAdded]
  );

  const handleSelection = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files;
      if (!files) return;
      triggerUpload(Array.from(files));
      event.target.value = '';
    },
    [triggerUpload]
  );

  const handleDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'copy';
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setIsDragging(false);

      const droppedFiles = Array.from(event.dataTransfer?.files ?? []);
      if (droppedFiles.length > 0) {
        triggerUpload(droppedFiles);
      }
    },
    [triggerUpload]
  );

  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900/40 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">Upload documents</h2>
          <p className="text-sm text-slate-400">
            PDFs, DOCX, and Markdown up to 20MB each. Virus scanning hooks land soon.
          </p>
        </div>
        <div className="relative">
          <label
            htmlFor={inputId}
            className={cn(
              'cursor-pointer rounded-xl border border-emerald-400/40 px-4 py-2 text-sm font-medium text-emerald-200 transition',
              'hover:bg-emerald-400/10',
              isUploading && 'pointer-events-none opacity-50'
            )}
          >
            {isUploading ? 'Uploading…' : 'Select files'}
          </label>
          <input
            id={inputId}
            type="file"
            multiple
            disabled={isUploading}
            onChange={handleSelection}
            className="sr-only"
          />
        </div>
      </div>
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'mt-6 rounded-xl border border-dashed border-white/15 bg-slate-950/40 p-6 text-center text-sm text-slate-400 transition',
          isDragging && 'border-emerald-300/60 bg-emerald-400/5 text-emerald-100',
          isUploading && 'opacity-50'
        )}
      >
        Drag & drop requirement docs here to prep them for Gemini File Search ingestion.
      </div>
      {error && <p className="mt-4 text-sm text-rose-300">{error}</p>}

      <ul className="mt-6 space-y-3 text-sm text-slate-200">
        {uploads.length === 0 && <li>No files queued yet.</li>}
        {uploads.map((upload) => (
          <li
            key={upload.id}
            className="flex items-center justify-between rounded-xl border border-white/5 bg-slate-950/70 px-4 py-3"
          >
            <div>
              <p className="font-medium">{upload.name}</p>
              <p className="text-xs text-slate-500">{formatBytes(upload.size)}</p>
            </div>
            <span
              className={cn(
                'rounded-full px-3 py-1 text-xs font-semibold capitalize',
                upload.status === 'ready'
                  ? 'bg-emerald-500/10 text-emerald-200'
                  : 'bg-yellow-500/10 text-yellow-200'
              )}
            >
              {upload.status}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const formatBytes = (bytes: number) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  return `${value.toFixed(1)} ${units[index]}`;
}
