import path from 'node:path';
import { promises as fs } from 'node:fs';

export type PreparedFile = {
  filePath: string;
  mimeType: string;
  cleanup?: () => Promise<void>;
};

const NORMALIZABLE_EXTENSIONS = new Set(['.txt', '.md']);

export async function prepareFileForIngestion(
  filePath: string,
  mimeType: string
): Promise<PreparedFile> {
  if (shouldNormalize(filePath, mimeType)) {
    const raw = await fs.readFile(filePath, 'utf8');
    const normalized = normalizeText(raw);
    const normalizedPath = path.join(
      path.dirname(filePath),
      `${path.basename(filePath, path.extname(filePath))}.normalized.txt`
    );
    await fs.writeFile(normalizedPath, normalized, 'utf8');
    return {
      filePath: normalizedPath,
      mimeType: 'text/plain',
      cleanup: () => fs.rm(normalizedPath, { force: true }),
    };
  }

  return { filePath, mimeType };
}

function shouldNormalize(filePath: string, mimeType: string) {
  if (mimeType.startsWith('text/')) {
    return true;
  }
  const ext = path.extname(filePath).toLowerCase();
  return NORMALIZABLE_EXTENSIONS.has(ext);
}

function normalizeText(contents: string) {
  return contents.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}
