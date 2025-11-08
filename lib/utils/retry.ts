import { RETRY_BASE_DELAY_MS, RETRY_MAX_DELAY_MS } from '@/lib/constants/ingestion';

export const computeBackoffMs = (attempt: number) => {
  const exponent = Math.max(0, attempt - 1);
  const delay = RETRY_BASE_DELAY_MS * Math.pow(2, exponent);
  return Math.min(RETRY_MAX_DELAY_MS, delay);
};
