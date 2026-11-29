import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AspectRatio,
  DownloadQuality,
  ProjectManifest,
  RenderJob,
  RenderJobType,
} from '../types.js';
import { CreditLimitExceededError, type IFlowController } from './controller.js';

export interface EnqueueJobInput {
  project: string;
  type: RenderJobType;
  sceneName: string | null;
  prompt: string;
  sourceViewportPath?: string;
  referenceImages: string[];
  firstFramePath?: string;
  lastFramePath?: string;
  aspectRatio: AspectRatio;
  downloadQuality: DownloadQuality;
  variants: number;
  maxCredits: number;
}

export class RenderJobQueue {
  private readonly jobs = new Map<string, RenderJob>();
  private readonly pendingIds: string[] = [];
  private readonly completionPromises = new Map<string, Promise<RenderJob>>();
  private readonly resolvers = new Map<string, (job: RenderJob) => void>();
  private processing = false;

  constructor(
    private readonly controller: IFlowController,
    private readonly baseOutputDir: string,
  ) {}

  enqueue(input: EnqueueJobInput): RenderJob {
    const now = new Date().toISOString();
    const job: RenderJob = {
      id: `job_${crypto.randomBytes(6).toString('hex')}`,
      project: sanitizeProjectName(input.project),
      type: input.type,
      status: 'queued',
      sceneName: input.sceneName,
      prompt: input.prompt,
      sourceViewportPath: input.sourceViewportPath,
      referenceImages: input.referenceImages,
      firstFramePath: input.firstFramePath,
      lastFramePath: input.lastFramePath,
      aspectRatio: input.aspectRatio,
      downloadQuality: input.downloadQuality,
      variants: input.variants,
      maxCredits: input.maxCredits,
      outputPaths: [],
      createdAt: now,
      updatedAt: now,
    };

    this.jobs.set(job.id, job);
    this.pendingIds.push(job.id);

    const promise = new Promise<RenderJob>((resolve) => {
      this.resolvers.set(job.id, resolve);
    });
    this.completionPromises.set(job.id, promise);

    this.persistManifest(job.project);
    void this.drain();
    return { ...job };
  }

  getJob(jobId: string): RenderJob | undefined {
    const job = this.jobs.get(jobId);
    return job ? { ...job } : undefined;
  }

  listJobs(project?: string): RenderJob[] {
    const normalized = project ? sanitizeProjectName(project) : null;
    return Array.from(this.jobs.values())
      .filter((job) => (!normalized ? true : job.project === normalized))
      .map((job) => ({ ...job }));
  }

  async waitForJob(jobId: string): Promise<RenderJob> {
    const existing = this.jobs.get(jobId);
    if (!existing) {
      throw new Error(`Render job not found: ${jobId}`);
    }
    const promise = this.completionPromises.get(jobId);
    if (!promise) {
      return { ...existing };
    }
    return { ...(await promise) };
  }

  getProjectDir(project: string): string {
    return path.join(this.baseOutputDir, sanitizeProjectName(project));
  }

  setGalleryPath(project: string, galleryPath: string): void {
    this.persistManifest(sanitizeProjectName(project), galleryPath);
  }

  private async drain(): Promise<void> {
    if (this.processing) return;
    this.processing = true;

    try {
      while (this.pendingIds.length > 0) {
        const nextId = this.pendingIds.shift()!;
        const job = this.jobs.get(nextId);
        if (!job) continue;

        await this.executeJob(job);
        const resolve = this.resolvers.get(job.id);
        resolve?.({ ...job });
      }
    } finally {
      this.processing = false;
    }
  }

  private async executeJob(job: RenderJob): Promise<void> {
    const projectDir = this.getProjectDir(job.project);
    const outputsDir = path.join(projectDir, 'outputs');
    fs.mkdirSync(outputsDir, { recursive: true });

    const safeScene = sanitizeProjectName(job.sceneName ?? 'viewport');
    const outputPrefix = `${safeScene}_${job.id}`;

    try {
      this.updateJob(job, { status: 'rendering' });

      if (job.type === 'image') {
        const outcome = await this.controller.renderImage({
          prompt: job.prompt,
          referenceImages: job.referenceImages,
          aspectRatio: job.aspectRatio,
          variants: job.variants,
          downloadQuality: job.downloadQuality,
          outputDir: outputsDir,
          outputPrefix,
          maxCredits: job.maxCredits,
        });

        this.updateJob(job, {
          status: 'completed',
          outputPaths: outcome.outputPaths,
          quotedCredits: outcome.quotedCredits,
        });
      } else {
        if (!job.firstFramePath) {
          throw new Error('Video render job requires firstFramePath.');
        }
        const outcome = await this.controller.renderVideo({
          prompt: job.prompt,
          firstFramePath: job.firstFramePath,
          lastFramePath: job.lastFramePath,
          aspectRatio: job.aspectRatio,
          downloadQuality: job.downloadQuality,
          outputDir: outputsDir,
          outputPrefix,
          maxCredits: job.maxCredits,
        });

        this.updateJob(job, {
          status: 'completed',
          outputPaths: outcome.outputPaths,
          quotedCredits: outcome.quotedCredits,
        });
      }
    } catch (error) {
      if (error instanceof CreditLimitExceededError) {
        this.updateJob(job, {
          status: 'skipped_credit_limit',
          quotedCredits: error.quotedCredits,
          error: error.message,
        });
      } else {
        this.updateJob(job, {
          status: 'failed',
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  private updateJob(job: RenderJob, patch: Partial<RenderJob>): void {
    Object.assign(job, patch, { updatedAt: new Date().toISOString() });
    this.persistManifest(job.project);
  }

  private persistManifest(project: string, galleryPath?: string): void {
    const projectDir = this.getProjectDir(project);
    fs.mkdirSync(projectDir, { recursive: true });
    const manifestPath = path.join(projectDir, 'manifest.json');

    let existingGalleryPath: string | undefined;
    if (fs.existsSync(manifestPath)) {
      try {
        const prev = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Partial<ProjectManifest>;
        existingGalleryPath = prev.galleryPath;
      } catch {
        // Ignore corrupted manifest and overwrite cleanly
      }
    }

    const manifest: ProjectManifest = {
      project,
      updatedAt: new Date().toISOString(),
      galleryPath: galleryPath ?? existingGalleryPath,
      jobs: this.listJobs(project),
    };
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  }
}

export function sanitizeProjectName(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.length > 0 ? cleaned : 'default_project';
}
