import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CreditLimitExceededError,
  type IFlowController,
} from '../src/flow/controller.js';
import { RenderJobQueue } from '../src/flow/queue.js';

describe('RenderJobQueue', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  function makeTempDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'su-flow-queue-'));
    tempDirs.push(dir);
    return dir;
  }

  it('executes queued still render jobs sequentially and persists manifest.json', async () => {
    const baseDir = makeTempDir();
    const executionOrder: string[] = [];

    const mockController: IFlowController = {
      async checkStatus() {
        return { state: 'READY', connectedVia: 'cdp', message: 'Ready' };
      },
      async createNewProject() {
        return 'https://flow.google.com/project/mock-new';
      },
      async renderImage(sub) {
        executionOrder.push(sub.outputPrefix);
        const outFile = path.join(sub.outputDir, `${sub.outputPrefix}.png`);
        fs.writeFileSync(outFile, 'fake-png');
        return { outputPaths: [outFile], quotedCredits: 0 };
      },
      async renderVideo() {
        throw new Error('not used');
      },
    };

    const queue = new RenderJobQueue(mockController, baseDir);
    const job1 = queue.enqueue({
      project: 'Villa Saigon',
      type: 'image',
      sceneName: 'Living Room',
      prompt: 'Prompt 1',
      referenceImages: [],
      aspectRatio: '16:9',
      downloadQuality: 'upscaled',
      variants: 1,
      maxCredits: 0,
    });
    const job2 = queue.enqueue({
      project: 'Villa Saigon',
      type: 'image',
      sceneName: 'Kitchen',
      prompt: 'Prompt 2',
      referenceImages: [],
      aspectRatio: '16:9',
      downloadQuality: 'upscaled',
      variants: 1,
      maxCredits: 0,
    });

    const [done1, done2] = await Promise.all([
      queue.waitForJob(job1.id),
      queue.waitForJob(job2.id),
    ]);

    expect(done1.status).toBe('completed');
    expect(done2.status).toBe('completed');
    expect(executionOrder[0]).toContain('Living_Room');
    expect(executionOrder[1]).toContain('Kitchen');

    const manifestPath = path.join(baseDir, 'Villa_Saigon', 'manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    expect(manifest.jobs).toHaveLength(2);
  });

  it('marks job as skipped_credit_limit when Flow quote exceeds maxCredits', async () => {
    const baseDir = makeTempDir();
    const mockController: IFlowController = {
      async checkStatus() {
        return { state: 'READY', connectedVia: 'cdp', message: 'Ready' };
      },
      async createNewProject() {
        return 'https://flow.google.com/project/mock-new';
      },
      async renderImage() {
        throw new Error('not used');
      },
      async renderVideo(sub) {
        throw new CreditLimitExceededError(60, sub.maxCredits);
      },
    };

    const queue = new RenderJobQueue(mockController, baseDir);
    const job = queue.enqueue({
      project: 'WalkthroughTest',
      type: 'video',
      sceneName: 'Scene1_to_Scene2',
      prompt: 'Smooth orbit',
      referenceImages: [],
      firstFramePath: 'a.png',
      lastFramePath: 'b.png',
      aspectRatio: '16:9',
      downloadQuality: 'upscaled',
      variants: 1,
      maxCredits: 25,
    });

    const finished = await queue.waitForJob(job.id);
    expect(finished.status).toBe('skipped_credit_limit');
    expect(finished.quotedCredits).toBe(60);
    expect(finished.error).toContain('exceeding safety cap');
  });
});
