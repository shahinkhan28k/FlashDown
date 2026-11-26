import { resolveApiUrl } from '../config/apiBase';
import { BUILTIN_SAMPLE_PATHS } from '../utils/constants';
import { saveLocalMedia } from '../services/indexedDb';
import type { DownloadTask, LocalMediaItem, MediaFormat, MediaMetadata } from '../types/media';

interface ActiveJob {
  controller: AbortController;
  chunks: Uint8Array[];
  downloadedBytes: number;
}

type Listener = (tasks: DownloadTask[]) => void;
type CompletedListener = (item: LocalMediaItem) => void;

class DownloadManager {
  private tasks: DownloadTask[] = [];
  private activeJobs = new Map<string, ActiveJob>();
  private listeners = new Set<Listener>();
  private completedListeners = new Set<CompletedListener>();
  private maxConcurrent = 3;

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener([...this.tasks]);
    return () => this.listeners.delete(listener);
  }

  onCompleted(listener: CompletedListener): () => void {
    this.completedListeners.add(listener);
    return () => this.completedListeners.delete(listener);
  }

  setMaxConcurrent(limit: number): void {
    this.maxConcurrent = Math.max(1, Math.min(6, limit));
    this.pumpQueue();
  }

  getTasks(): DownloadTask[] {
    return [...this.tasks];
  }

  private emit(): void {
    const snapshot = [...this.tasks];
    this.listeners.forEach((fn) => fn(snapshot));
  }

  hasDuplicate(sourceUrl: string, quality: string): DownloadTask | undefined {
    return this.tasks.find(
      (t) =>
        t.sourceUrl === sourceUrl &&
        t.quality === quality &&
        t.status !== 'canceled' &&
        t.status !== 'failed'
    );
  }

  enqueue(
    metadata: MediaMetadata,
    format: MediaFormat,
    options?: { priority?: number; notify?: boolean }
  ): DownloadTask {
    const id = `dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    const task: DownloadTask = {
      id,
      title: metadata.title || 'Media File',
      sourceUrl: metadata.sourceUrl,
      downloadUrl: format.downloadUrl,
      platform: metadata.platform,
      platformName: metadata.platformName,
      format: format.format,
      quality: format.quality,
      mimeType: format.mimeType,
      kind: format.kind,
      totalBytes: format.sizeBytes || 0,
      downloadedBytes: 0,
      progress: 0,
      speedBytesPerSec: 0,
      etaSeconds: null,
      resumable: format.resumable,
      priority: options?.priority ?? 0,
      status: 'queued',
      thumbnailUrl: metadata.thumbnailUrl,
      durationSec: metadata.durationSec || 0,
      createdAt: now,
      updatedAt: now,
    };

    this.tasks.unshift(task);
    this.emit();
    this.pumpQueue(options?.notify);
    return task;
  }

  pause(taskId: string): void {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return;
    const job = this.activeJobs.get(taskId);
    if (job) {
      job.controller.abort();
      this.activeJobs.delete(taskId);
    }
    if (task.status === 'downloading' || task.status === 'queued') {
      task.status = 'paused';
      task.speedBytesPerSec = 0;
      task.etaSeconds = null;
      task.updatedAt = Date.now();
      this.emit();
      this.pumpQueue();
    }
  }

  resume(taskId: string): void {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return;
    if (task.status === 'paused' || task.status === 'failed') {
      task.status = 'queued';
      task.errorMessage = undefined;
      task.updatedAt = Date.now();
      this.emit();
      this.pumpQueue();
    }
  }

  cancel(taskId: string): void {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return;
    const job = this.activeJobs.get(taskId);
    if (job) {
      job.controller.abort();
      this.activeJobs.delete(taskId);
    }
    task.status = 'canceled';
    task.speedBytesPerSec = 0;
    task.etaSeconds = null;
    task.updatedAt = Date.now();
    this.emit();
    this.pumpQueue();
  }

  removeTask(taskId: string): void {
    this.cancel(taskId);
    this.tasks = this.tasks.filter((t) => t.id !== taskId);
    this.emit();
  }

  prioritize(taskId: string): void {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return;
    task.priority += 10;
    this.tasks.sort((a, b) => b.priority - a.priority || b.createdAt - a.createdAt);
    this.emit();
  }

  private pumpQueue(notify?: boolean): void {
    const activeCount = this.tasks.filter((t) => t.status === 'downloading').length;
    if (activeCount >= this.maxConcurrent) return;

    const availableSlots = this.maxConcurrent - activeCount;
    const nextQueued = this.tasks
      .filter((t) => t.status === 'queued')
      .sort((a, b) => b.priority - a.priority || a.createdAt - b.createdAt)
      .slice(0, availableSlots);

    for (const task of nextQueued) {
      void this.startTask(task, notify);
    }
  }

  private async startTask(task: DownloadTask, notify?: boolean): Promise<void> {
    const existingJob = this.activeJobs.get(task.id);
    const chunks: Uint8Array[] = existingJob ? existingJob.chunks : [];
    const offset = task.resumable && existingJob ? existingJob.downloadedBytes : 0;

    if (!task.resumable && offset === 0) {
      chunks.length = 0;
      task.downloadedBytes = 0;
    }

    const controller = new AbortController();
    this.activeJobs.set(task.id, {
      controller,
      chunks,
      downloadedBytes: offset,
    });

    task.status = 'downloading';
    task.errorMessage = undefined;
    task.updatedAt = Date.now();
    this.emit();

    const rawStreamEndpoint = BUILTIN_SAMPLE_PATHS.has(task.downloadUrl)
      ? task.downloadUrl
      : `/api/media/stream?url=${encodeURIComponent(task.downloadUrl)}&download=0`;
    const streamEndpoint = resolveApiUrl(rawStreamEndpoint);

    try {
      const headers: Record<string, string> = {};
      if (offset > 0 && task.resumable) {
        headers.Range = `bytes=${offset}-`;
      }

      const resp = await fetch(streamEndpoint, {
        headers,
        signal: controller.signal,
      });

      if (!resp.ok || !resp.body) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error((errData as { error?: string }).error || `Download failed (${resp.status}).`);
      }

      const contentLength = Number(resp.headers.get('content-length') || '0');
      if (resp.status === 206) {
        const rangeHeader = resp.headers.get('content-range') || '';
        const totalMatch = rangeHeader.match(/\/(\d+)$/);
        if (totalMatch) {
          task.totalBytes = Number(totalMatch[1]);
        } else if (contentLength > 0) {
          task.totalBytes = offset + contentLength;
        }
      } else if (contentLength > 0) {
        task.totalBytes = contentLength;
        if (offset > 0) {
          chunks.length = 0;
          task.downloadedBytes = 0;
        }
      }

      const reader = resp.body.getReader();
      let lastTickTime = performance.now();
      let bytesSinceLastTick = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          task.downloadedBytes += value.byteLength;
          bytesSinceLastTick += value.byteLength;

          const jobState = this.activeJobs.get(task.id);
          if (jobState) {
            jobState.downloadedBytes = task.downloadedBytes;
          }

          const nowPerf = performance.now();
          const elapsedSec = (nowPerf - lastTickTime) / 1000;
          if (elapsedSec >= 0.2) {
            const speed = bytesSinceLastTick / elapsedSec;
            task.speedBytesPerSec = speed;
            if (task.totalBytes > 0) {
              task.progress = Math.min(99.9, (task.downloadedBytes / task.totalBytes) * 100);
              const remaining = Math.max(0, task.totalBytes - task.downloadedBytes);
              task.etaSeconds = speed > 0 ? remaining / speed : null;
            } else {
              task.progress = 50;
            }
            task.updatedAt = Date.now();
            lastTickTime = nowPerf;
            bytesSinceLastTick = 0;
            this.emit();
          }
        }
      }

      // Assemble blob and persist to IndexedDB
      const blob = new Blob(chunks as BlobPart[], { type: task.mimeType || 'video/mp4' });
      const finalSize = blob.size || task.downloadedBytes;

      task.downloadedBytes = finalSize;
      task.totalBytes = finalSize;
      task.progress = 100;
      task.speedBytesPerSec = 0;
      task.etaSeconds = 0;
      task.status = 'completed';
      task.updatedAt = Date.now();
      this.activeJobs.delete(task.id);

      const mediaItem: LocalMediaItem = {
        id: task.id,
        title: task.title,
        sourceUrl: task.sourceUrl,
        platform: task.platform,
        platformName: task.platformName,
        format: task.format,
        quality: task.quality,
        mimeType: task.mimeType || 'video/mp4',
        kind: task.kind,
        sizeBytes: finalSize,
        durationSec: task.durationSec || 0,
        thumbnailUrl: task.thumbnailUrl,
        isFavorite: false,
        createdAt: Date.now(),
        blob,
      };

      await saveLocalMedia(mediaItem);
      this.completedListeners.forEach((fn) => fn(mediaItem));

      // Trigger browser file save automatically if permitted
      this.triggerBrowserFileSave(mediaItem);

      if (notify && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification('FlashDown Download Complete', {
          body: `${mediaItem.title} (${mediaItem.format}) is ready to play offline.`,
          icon: '/pwa-192x192.png',
        });
      }

      this.emit();
      this.pumpQueue();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // Paused or canceled cleanly — preserve chunks if paused!
        if ((task.status as string) === 'paused') {
          this.activeJobs.set(task.id, {
            controller,
            chunks,
            downloadedBytes: task.downloadedBytes,
          });
        }
        return;
      }

      this.activeJobs.delete(task.id);
      task.status = 'failed';
      task.speedBytesPerSec = 0;
      task.etaSeconds = null;
      task.errorMessage = err instanceof Error ? err.message : 'Network interruption during download.';
      task.updatedAt = Date.now();
      this.emit();
      this.pumpQueue();
    }
  }

  triggerBrowserFileSave(item: LocalMediaItem): void {
    if (!item.blob) return;
    const ext = item.format.toLowerCase();
    const safeTitle = item.title
      .replace(/[^a-zA-Z0-9._\-\s]/g, '_')
      .trim()
      .slice(0, 80) || 'flashdown_media';
    const url = URL.createObjectURL(item.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeTitle}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

export const downloadManager = new DownloadManager();
