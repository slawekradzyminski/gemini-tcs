import fs from 'node:fs/promises';
import path from 'node:path';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import type { ExtractionResult } from '@/types/text-extractor';
import { TEXT_MIME_TYPES, MARKDOWN_MIME_TYPES } from '@/lib/constants/text-extractor';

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
    const text = await extractPdfText(buffer);
    return { text: normalizeText(text), adapter: 'pdf' };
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

async function extractPdfText(buffer: Buffer) {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return result.text ?? '';
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}
