import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { generateComparisonGallery } from '../src/pipeline/gallery.js';
import type { RenderJob } from '../src/types.js';

describe('Before/After HTML Comparison Gallery', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('generates compare.html with relative paths and slider markup', () => {
    const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), 'su-flow-gallery-'));
    tempDirs.push(projectDir);

    const jobs: RenderJob[] = [
      {
        id: 'job_001',
        project: 'Indochine_Villa',
        type: 'image',
        status: 'completed',
        sceneName: 'Living Room <Main>',
        prompt: 'Photorealistic Indochine interior',
        sourceViewportPath: path.join(projectDir, 'captures', 'living.png'),
        referenceImages: [],
        aspectRatio: '16:9',
        downloadQuality: 'upscaled',
        variants: 1,
        maxCredits: 0,
        outputPaths: [path.join(projectDir, 'outputs', 'living_render.png')],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const galleryPath = generateComparisonGallery(projectDir, 'Indochine_Villa', jobs);
    expect(fs.existsSync(galleryPath)).toBe(true);

    const html = fs.readFileSync(galleryPath, 'utf8');
    expect(html).toContain('captures/living.png');
    expect(html).toContain('outputs/living_render.png');
    expect(html).toContain('Living Room &lt;Main&gt;');
    expect(html).toContain('data-slider');
    expect(html).toContain('id="gridView"');
    expect(html).toContain('id="lightbox"');
    expect(html).toContain('Multi-View Sync Grid');
  });
});
