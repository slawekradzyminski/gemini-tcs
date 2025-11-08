import path from 'node:path';
import { promises as fs } from 'node:fs';
import { serverEnv } from '@/lib/env/server';

const QUEUE_FILE_NAME = 'ingestion-queue.json';

export type PersistedQueueJob = {
  uploadId: string;
  attempts: number;
  enqueuedAt: number;
  nextRunAt: number;
  lastError?: string;
  lastErrorAt?: number;
};

export class IngestionQueueStore {
  private jobs = new Map<string, PersistedQueueJob>();
  private initPromise: Promise<void>;

  constructor() {
    this.initPromise = this.loadFromDisk();
  }

  async ready() {
    await this.initPromise;
  }

  async enqueue(uploadId: string) {
    await this.ready();
    const now = Date.now();
    const existing = this.jobs.get(uploadId);
    if (existing) {
      existing.nextRunAt = Math.min(existing.nextRunAt, now);
      this.jobs.set(uploadId, existing);
    } else {
      this.jobs.set(uploadId, {
        uploadId,
        attempts: 0,
        enqueuedAt: now,
        nextRunAt: now,
      });
    }
    await this.persist();
  }

  async claimReadyJob(): Promise<PersistedQueueJob | null> {
    await this.ready();
    const now = Date.now();
    const readyJobs = Array.from(this.jobs.values()).filter((job) => job.nextRunAt <= now);
    if (readyJobs.length === 0) {
      return null;
    }
    readyJobs.sort((a, b) => {
      if (a.nextRunAt !== b.nextRunAt) {
        return a.nextRunAt - b.nextRunAt;
      }
      return a.enqueuedAt - b.enqueuedAt;
    });
    const selected = readyJobs[0];
    const claimed: PersistedQueueJob = {
      ...selected,
      attempts: selected.attempts + 1,
      nextRunAt: now,
    };
    this.jobs.set(claimed.uploadId, claimed);
    await this.persist();
    return claimed;
  }

  async complete(uploadId: string) {
    await this.ready();
    this.jobs.delete(uploadId);
    await this.persist();
  }

  async scheduleRetry(uploadId: string, delayMs: number, errorMessage: string) {
    await this.ready();
    const job = this.jobs.get(uploadId);
    if (!job) {
      return;
    }
    const now = Date.now();
    job.nextRunAt = now + delayMs;
    job.lastError = errorMessage;
    job.lastErrorAt = now;
    this.jobs.set(uploadId, job);
    await this.persist();
  }

  async clear(uploadId: string) {
    await this.ready();
    if (this.jobs.delete(uploadId)) {
      await this.persist();
    }
  }

  async hasJobs(): Promise<boolean> {
    await this.ready();
    return this.jobs.size > 0;
  }

  async msUntilNextJob(): Promise<number | null> {
    await this.ready();
    if (this.jobs.size === 0) {
      return null;
    }
    const nextRunAt = Math.min(...Array.from(this.jobs.values()).map((job) => job.nextRunAt));
    return Math.max(0, nextRunAt - Date.now());
  }

  async snapshot(): Promise<PersistedQueueJob[]> {
    await this.ready();
    return Array.from(this.jobs.values());
  }

  private async loadFromDisk() {
    const filePath = this.getQueueFilePath();
    try {
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      const contents = await fs.readFile(filePath, 'utf8').catch((error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') {
          return '[]';
        }
        throw error;
      });
      const parsed = JSON.parse(contents) as PersistedQueueJob[];
      parsed.forEach((job) => {
        this.jobs.set(job.uploadId, job);
      });
    } catch (error) {
      console.error('Failed to load ingestion queue store. Starting empty.', error);
      this.jobs.clear();
    }
  }

  private async persist() {
    const filePath = this.getQueueFilePath();
    const serialized = JSON.stringify(Array.from(this.jobs.values()), null, 2);
    await fs.writeFile(filePath, serialized, 'utf8');
  }

  private getQueueFilePath() {
    return path.join(serverEnv.TMP_DIR, QUEUE_FILE_NAME);
  }
}

export const ingestionQueueStore = new IngestionQueueStore();
