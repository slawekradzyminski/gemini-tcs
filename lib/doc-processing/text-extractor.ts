import fs from 'node:fs/promises';
import path from 'node:path';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import type { ExtractionResult } from '@/types/text-extractor';

const TEXT_MIME_TYPES = new Set(['text/plain', 'text/csv']);
const MARKDOWN_MIME_TYPES = new Set(['text/markdown', 'text/x-markdown']);

export const extractTextFromFile = async (
  filePath: string,
  mimeType: string
): Promise<ExtractionResult | null> => {
  const ext = path.extname(filePath).toLowerCase();
  const normalizedMime = (mimeType || '').toLowerCase();

  if (isMarkdown(normalizedMime, ext) || isPlainText(normalizedMime, ext)) {
    const raw = await fs.readFile(filePath, 'utf8');
    const adapter: ExtractionResult['adapter'] = isMarkdown(normalizedMime, ext) ? 'markdown' : 'text';
    return { text: normalizeText(raw), adapter };
  }

  if (isPdf(normalizedMime, ext)) {
    const buffer = await fs.readFile(filePath);
    const parsed = await pdfParse(buffer);
    return { text: normalizeText(parsed.text ?? ''), adapter: 'pdf' };
  }

  if (isDocx(normalizedMime, ext)) {
    const result = await mammoth.extractRawText({ path: filePath });
    return { text: normalizeText(result.value ?? ''), adapter: 'docx' };
  }

  return null;
}

const isPlainText = (mimeType: string, ext: string) =>
  TEXT_MIME_TYPES.has(mimeType) || ext === '.txt';

const isMarkdown = (mimeType: string, ext: string) =>
  MARKDOWN_MIME_TYPES.has(mimeType) || ext === '.md' || ext === '.markdown';

const isPdf = (mimeType: string, ext: string) =>
  mimeType === 'application/pdf' || ext === '.pdf';

const isDocx = (mimeType: string, ext: string) =>
  mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || ext === '.docx';

export const normalizeText = (contents: string) =>
  contents.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
