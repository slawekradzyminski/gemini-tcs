import fs from 'node:fs/promises';
import path from 'node:path';
import ReactMarkdown from 'react-markdown';
import type { HTMLAttributes } from 'react';

type DocConfig = {
  title: string;
  description: string;
  file: string;
};

const DOCS: DocConfig[] = [
  {
    title: 'Demo Script',
    description: 'Step-by-step walkthrough for demos (upload → generate → export).',
    file: 'docs/demo-script.md',
  },
  {
    title: 'Runbook · Store Maintenance',
    description: 'Ensure the shared Gemini File Search store stays healthy and under quota.',
    file: 'docs/runbooks/store-maintenance.md',
  },
  {
    title: 'Runbook · Quota Cleanup',
    description: 'Trim temp storage and delete stale File Search documents when storage is tight.',
    file: 'docs/runbooks/quota-cleanup.md',
  },
  {
    title: 'Runbook · API Key Rotation',
    description: 'Rotate Gemini API keys across dev + CI environments safely.',
    file: 'docs/runbooks/api-key-rotation.md',
  },
];

const markdownComponents = {
  h1: (props: HTMLAttributes<HTMLHeadingElement>) => (
    <h3 className="text-xl font-semibold text-white" {...props} />
  ),
  h2: (props: HTMLAttributes<HTMLHeadingElement>) => (
    <h4 className="text-lg font-semibold text-emerald-300" {...props} />
  ),
  p: (props: HTMLAttributes<HTMLParagraphElement>) => (
    <p className="text-sm leading-relaxed text-slate-200" {...props} />
  ),
  ul: (props: HTMLAttributes<HTMLUListElement>) => (
    <ul className="list-disc space-y-1 pl-5 text-sm text-slate-200" {...props} />
  ),
  ol: (props: HTMLAttributes<HTMLOListElement>) => (
    <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-200" {...props} />
  ),
  li: (props: HTMLAttributes<HTMLLIElement>) => (
    <li className="leading-relaxed" {...props} />
  ),
  code: (props: HTMLAttributes<HTMLElement>) => (
    <code className="rounded bg-slate-800 px-1 py-0.5 text-xs text-emerald-200" {...props} />
  ),
  pre: (props: HTMLAttributes<HTMLPreElement>) => (
    <pre
      className="overflow-x-auto rounded-xl border border-white/10 bg-slate-950/70 p-4 text-xs text-slate-200"
      {...props}
    />
  ),
};

const toSlug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const loadDocs = async () =>
  Promise.all(
    DOCS.map(async (doc) => {
      const absolute = path.join(process.cwd(), doc.file);
      const content = await fs.readFile(absolute, 'utf8');
      return { ...doc, content, slug: toSlug(doc.title) };
    })
  );

const DocsPage = async () => {
  const docs = await loadDocs();

  return (
    <div className="space-y-8">
      <header className="rounded-2xl border border-white/10 bg-gradient-to-r from-slate-900/80 via-slate-900/40 to-slate-900/80 p-6 shadow-lg shadow-emerald-500/10">
        <h1 className="text-3xl font-semibold text-white">Documentation Library</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-300">
          Demo scripts and operational runbooks live here, so you can rehearse walkthroughs or perform on-call
          maintenance without leaving the product.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-white/10 bg-slate-950/60 p-5 lg:sticky lg:top-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Sections</p>
          <nav className="mt-4 space-y-2">
            {docs.map((doc) => (
              <a
                key={doc.slug}
                href={`#${doc.slug}`}
                className="block rounded-xl border border-white/5 bg-white/5 px-3 py-2 text-sm text-slate-200 transition hover:border-emerald-300/50 hover:text-white"
              >
                <p className="font-semibold text-white">{doc.title}</p>
                <p className="text-xs text-slate-400">{doc.description}</p>
              </a>
            ))}
          </nav>
        </aside>

        <div className="space-y-8">
          {docs.map((doc) => (
            <article
              key={doc.slug}
              id={doc.slug}
              className="space-y-4 rounded-2xl border border-white/10 bg-slate-900/70 p-6 shadow-xl shadow-black/20"
            >
              <div>
                <p className="text-sm uppercase tracking-wide text-emerald-300">Documentation</p>
                <h2 className="text-2xl font-semibold text-white">{doc.title}</h2>
                <p className="text-sm text-slate-400">{doc.description}</p>
              </div>
              <ReactMarkdown components={markdownComponents}>{doc.content}</ReactMarkdown>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DocsPage;
