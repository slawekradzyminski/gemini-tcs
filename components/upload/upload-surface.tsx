'use client';

import { useCallback } from 'react';
import type { UploadArtifact } from '@/lib/models/client';
import { cn } from '@/lib/utils/cn';

type UploadSurfaceProps = {
  uploads: UploadArtifact[];
  onFilesAdded: (files: File[]) => void;
};

export function UploadSurface({ uploads, onFilesAdded }: UploadSurfaceProps) {
  const handleSelection = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files;
      if (!files) return;
      onFilesAdded(Array.from(files));
      event.target.value = '';
    },
    [onFilesAdded]
  );

  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900/40 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Upload documents</h2>
          <p className="text-sm text-slate-400">
            PDFs, DOCX, and Markdown up to 20MB each. Virus scan hooks land here later.
          </p>
        </div>
        <label
          className={cn(
            'cursor-pointer rounded-xl border border-emerald-400/40 px-4 py-2 text-sm',
            'font-medium text-emerald-200 transition hover:bg-emerald-400/10'
          )}
        >
          Select files
          <input
            type="file"
            multiple
            onChange={handleSelection}
            className="hidden"
          />
        </label>
      </div>
      <div className="mt-6 rounded-xl border border-dashed border-white/15 bg-slate-950/40 p-6 text-center text-sm text-slate-400">
        Drag & drop requirement docs here to prep them for Gemini File Search ingestion.
      </div>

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

function formatBytes(bytes: number) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / 1024 ** index;
  return `${value.toFixed(1)} ${units[index]}`;
}
