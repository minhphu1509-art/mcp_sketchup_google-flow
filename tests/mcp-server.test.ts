import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { afterEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';
import type { IFlowController } from '../src/flow/controller.js';
import { registerMcpTools } from '../src/mcp/tools.js';
import {
  RenderPipelineService,
  computeStandardOrbitViews,
} from '../src/pipeline/render_service.js';
import type { ISketchUpClient } from '../src/sketchup/client.js';

describe('RenderPipelineService & MCP Tool Registration', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  function createFixture() {
    const renderOutputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'su-flow-e2e-'));
    tempDirs.push(renderOutputDir);

    const recordedReferences: string[][] = [];
    const recordedPrompts: string[] = [];
    let newProjectCalls = 0;

    const mockSketchUp: ISketchUpClient = {
      async ping() {
        return { connected: true, sketchupVersion: '24.0', modelName: 'Penthouse.skp', sceneCount: 2 };
      },
      async inspectScene() {
        return {
          modelName: 'Penthouse.skp',
          activeScene: 'Living_01',
          scenes: ['Living_01', 'Dining_02'],
          camera: {
            eye: [-20, 0, 10],
            target: [0, 0, 10],
            up: [0, 0, 1],
            fov: 38,
            perspective: true,
            aspectRatio: 1.7778,
          },
          materials: ['Warm_Oak', 'Calacatta_Marble'],
          shadows: { displayShadows: true },
          boundsMeters: { width: 12, depth: 9, height: 18 },
        };
      },
      async setScene(sceneName) {
        return { sceneName, applied: true };
      },
      async setCamera() {
        return {
          eye: [0, 0, 1.5],
          target: [4, 2, 1.5],
          up: [0, 0, 1],
          fov: 35,
          perspective: true,
          aspectRatio: 1.7778,
        };
      },
      async captureViewport(opts) {
        fs.mkdirSync(path.dirname(opts.outputPath), { recursive: true });
        fs.writeFileSync(opts.outputPath, 'mock-viewport-png');
        return {
          filePath: opts.outputPath,
          width: opts.width ?? 1920,
          height: opts.height ?? 1080,
          mode: opts.mode ?? 'standard',
          sceneName: opts.sceneName ?? 'Living_01',
        };
      },
      async listEntities() {
        return { modelName: 'Penthouse.skp', totalTopLevel: 1, entities: [] };
      },
      async modifyEntity(opts) {
        return { ok: true, action: opts.action, entityId: opts.entityId ?? 101 };
      },
      async createMassing(opts) {
        return {
          ok: true,
          entity: {
            entityId: 202,
            type: 'Group',
            name: opts.name ?? 'AI_Massing',
            definitionName: 'Group#2',
            material: opts.materialName ?? null,
            visible: true,
            boundsMeters: { min: [0, 0, 0], max: [2, 2, 3], width: 2, depth: 2, height: 3 },
          },
        };
      },
      async executeRuby(_code, operationName) {
        return { ok: true, operationName: operationName ?? 'AI Edit', result: 'ok' };
      },
      async undoLastEdit() {
        return { ok: true, undone: true };
      },
    };

    const mockFlow: IFlowController = {
      async checkStatus() {
        return { state: 'READY', connectedVia: 'cdp', projectTitle: 'Penthouse Render', message: 'Ready' };
      },
      async createNewProject() {
        newProjectCalls++;
        return `https://flow.google.com/project/mock-${newProjectCalls}`;
      },
      async renderImage(sub) {
        recordedReferences.push([...sub.referenceImages]);
        recordedPrompts.push(sub.prompt);
        const outPath = path.join(sub.outputDir, `${sub.outputPrefix}.png`);
        fs.writeFileSync(outPath, 'mock-rendered-2k-png');
        return { outputPaths: [outPath], quotedCredits: 0 };
      },
      async renderVideo(sub) {
        const outPath = path.join(sub.outputDir, `${sub.outputPrefix}.mp4`);
        fs.writeFileSync(outPath, 'mock-rendered-mp4');
        return { outputPaths: [outPath], quotedCredits: 15 };
      },
    };

    const config = {
      ...loadConfig({}),
      renderOutputDir,
    };

    const pipeline = new RenderPipelineService(mockSketchUp, mockFlow, config);
    return {
      pipeline,
      renderOutputDir,
      recordedReferences,
      recordedPrompts,
      getNewProjectCalls: () => newProjectCalls,
    };
  }

  it('registers all 8 MCP tools without error', () => {
    const { pipeline } = createFixture();
    const server = new McpServer({ name: 'test-mcp', version: '1.0.0' });
    expect(() => registerMcpTools(server, pipeline)).not.toThrow();
  });

  it('executes batchRenderScenes with multi-angle style reference chaining and generates compare.html', async () => {
    const { pipeline, recordedReferences } = createFixture();

    const result = await pipeline.batchRenderScenes({
      project: 'Penthouse_Batch',
      stylePreset: 'luxury_contemporary',
      lightingPreset: 'golden_hour',
      keepConsistency: true,
    });

    expect(result.jobs).toHaveLength(2);
    expect(result.jobs[0].status).toBe('completed');
    expect(result.jobs[1].status).toBe('completed');
    expect(recordedReferences[0]).toHaveLength(1);
    expect(recordedReferences[1]).toHaveLength(2);
    expect(recordedReferences[1][1]).toBe(result.jobs[0].outputPaths[0]);
    expect(fs.existsSync(result.galleryPath)).toBe(true);
  });

  it('renders video between two SketchUp scenes and generates output mp4', async () => {
    const { pipeline } = createFixture();

    const result = await pipeline.renderVideo({
      project: 'Penthouse_Video',
      startSceneName: 'Living_01',
      endSceneName: 'Dining_02',
      cameraMotion: 'walkthrough_smooth',
      maxCredits: 25,
    });

    expect(result.job.status).toBe('completed');
    expect(result.job.outputPaths[0]).toMatch(/\.mp4$/);
    expect(result.job.quotedCredits).toBe(15);
  });

  it('plans 4 standard orbit views + optional 1:1 top-down view cleanly', () => {
    const planned = computeStandardOrbitViews(
      {
        modelName: 'Townhouse',
        activeScene: null,
        scenes: [],
        camera: {
          eye: [-30, -8, 10],
          target: [-10, -8, 10],
          up: [0, 0, 1],
          fov: 38,
          perspective: true,
          aspectRatio: 1.7778,
        },
        materials: [],
        shadows: { displayShadows: false },
        boundsMeters: { width: 10, depth: 18, height: 20 },
      },
      '16:9',
      true,
    );

    expect(planned.map((p) => p.name)).toEqual([
      '01_front_elevation',
      '02_34_left',
      '03_34_right',
      '04_flycam_aerial',
      '05_top_down_1x1',
    ]);
    expect(planned[4].aspectRatio).toBe('1:1');
    expect(planned[4].width).toBe(1440);
    expect(planned[4].height).toBe(1440);
  });

  it('executes renderMultiView in sketchup_standard_views mode with fresh project and dual-reference lock', async () => {
    const { pipeline, recordedReferences, recordedPrompts, getNewProjectCalls } = createFixture();

    const result = await pipeline.renderMultiView({
      project: 'Townhouse_4Views',
      sourceMode: 'sketchup_standard_views',
      includeTopDown: true,
      stylePreset: 'urban_facade',
      lightingPreset: 'golden_hour',
      siteContextMap: '4-story white townhouse on LEFT, 4-story timber-louver house on RIGHT',
      freshProject: true,
    });

    expect(getNewProjectCalls()).toBe(1);
    expect(result.jobs).toHaveLength(5);
    expect(result.masterHeroPath).toBe(result.jobs[0].outputPaths[0]);
    expect(recordedReferences[0]).toHaveLength(1);
    for (let i = 1; i < 5; i++) {
      expect(recordedReferences[i]).toHaveLength(2);
      expect(recordedReferences[i][1]).toBe(result.masterHeroPath);
      expect(recordedPrompts[i]).toContain('MULTI-ANGLE CONSISTENCY');
      expect(recordedPrompts[i]).toContain('4-story white townhouse on LEFT');
    }
    expect(result.jobs[4].aspectRatio).toBe('1:1');
    expect(fs.existsSync(result.galleryPath)).toBe(true);
  });

  it('executes renderMultiView in raw_images mode using user-provided photos', async () => {
    const { pipeline, renderOutputDir, recordedReferences } = createFixture();
    const raw1 = path.join(renderOutputDir, 'raw_front.jpg');
    const raw2 = path.join(renderOutputDir, 'raw_left.jpg');
    fs.writeFileSync(raw1, 'raw-1');
    fs.writeFileSync(raw2, 'raw-2');

    const result = await pipeline.renderMultiView({
      project: 'User_Raw_Set',
      sourceMode: 'raw_images',
      rawImages: [
        { name: '01_front', path: raw1 },
        { name: '02_left', path: raw2 },
      ],
      aspectRatio: '1:1',
    });

    expect(result.jobs).toHaveLength(2);
    expect(recordedReferences[0]).toEqual([raw1]);
    expect(recordedReferences[1]).toEqual([raw2, result.masterHeroPath!]);
    expect(fs.existsSync(result.galleryPath)).toBe(true);
  });

  it('executes 3D model edit operations with optional preview capture and undo', async () => {
    const { pipeline } = createFixture();

    const created = await pipeline.createMassing(
      { kind: 'box', name: 'Balcony_Extend', width: 4, depth: 1.2, height: 0.3 },
      'Edit_Test',
    );
    expect(created.created.entity.entityId).toBe(202);
    expect(created.previewPath).toContain('massing_preview');
    expect(fs.existsSync(created.previewPath!)).toBe(true);

    const modified = await pipeline.modifyEntity(
      { entityId: 202, action: 'set_material', colorHex: '#9C5C42' },
      'Edit_Test',
    );
    expect(modified.edit.action).toBe('set_material');
    expect(fs.existsSync(modified.previewPath!)).toBe(true);

    const ruby = await pipeline.executeRubyEdit('entities.count', 'Count', 'Edit_Test');
    expect(ruby.ruby.ok).toBe(true);
    expect(fs.existsSync(ruby.previewPath!)).toBe(true);

    const undone = await pipeline.undoLastEdit();
    expect(undone.undone).toBe(true);
  });
});
