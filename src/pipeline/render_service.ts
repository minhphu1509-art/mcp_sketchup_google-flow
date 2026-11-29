import fs from 'node:fs';
import path from 'node:path';
import type { AppConfig } from '../config.js';
import type { IFlowController } from '../flow/controller.js';
import { RenderJobQueue, sanitizeProjectName } from '../flow/queue.js';
import { buildStillRenderPrompt, buildVideoRenderPrompt } from '../prompt/builder.js';
import type { ISketchUpClient, SetCameraOptions } from '../sketchup/client.js';
import type {
  AspectRatio,
  CreateMassingOptions,
  DownloadQuality,
  FlowSessionStatus,
  ModifyEntityOptions,
  RenderJob,
  SketchUpPingResult,
  SketchUpSceneInfo,
  ViewportRenderMode,
} from '../types.js';
import { generateComparisonGallery } from './gallery.js';

export interface RenderStillParams {
  project: string;
  sceneName?: string;
  stylePreset?: string;
  lightingPreset?: string;
  customInstructions?: string;
  viewportMode?: ViewportRenderMode;
  width?: number;
  height?: number;
  aspectRatio?: AspectRatio;
  downloadQuality?: DownloadQuality;
  variants?: number;
  extraReferenceImages?: string[];
  wait?: boolean;
}

export interface BatchScenesParams {
  project: string;
  sceneNames?: string[];
  stylePreset?: string;
  lightingPreset?: string;
  customInstructions?: string;
  viewportMode?: ViewportRenderMode;
  width?: number;
  height?: number;
  aspectRatio?: AspectRatio;
  downloadQuality?: DownloadQuality;
  keepConsistency?: boolean;
}

export interface RenderVideoParams {
  project: string;
  startSceneName?: string;
  endSceneName?: string;
  firstFramePath?: string;
  lastFramePath?: string;
  stylePreset?: string;
  lightingPreset?: string;
  cameraMotion?: string;
  customInstructions?: string;
  aspectRatio?: AspectRatio;
  downloadQuality?: DownloadQuality;
  maxCredits?: number;
  wait?: boolean;
}

export type MultiViewSourceMode = 'sketchup_standard_views' | 'sketchup_scenes' | 'raw_images';

export interface RawViewInput {
  name: string;
  path: string;
}

export interface RenderMultiViewParams {
  project: string;
  sourceMode: MultiViewSourceMode;
  rawImages?: RawViewInput[];
  sceneNames?: string[];
  includeTopDown?: boolean;
  stylePreset?: string;
  lightingPreset?: string;
  siteContextMap?: string;
  customInstructions?: string;
  viewportMode?: ViewportRenderMode;
  aspectRatio?: AspectRatio;
  downloadQuality?: DownloadQuality;
  freshProject?: boolean;
}

interface PlannedOrbitView {
  name: string;
  camera: SetCameraOptions;
  width: number;
  height: number;
  aspectRatio: AspectRatio;
}

export function computeStandardOrbitViews(
  sceneInfo: SketchUpSceneInfo,
  defaultAspectRatio: AspectRatio,
  includeTopDown = false,
): PlannedOrbitView[] {
  const [tx, ty, tz] = sceneInfo.camera.target;
  const [ex, ey] = sceneInfo.camera.eye;
  const dx = ex - tx;
  const dy = ey - ty;
  const dist = Math.hypot(dx, dy);
  const radius = Math.max(24, Math.min(48, Number.isFinite(dist) && dist > 5 ? dist * 1.4 : 34));

  // Normalize horizontal front direction from target -> eye
  const dirX = dist > 0.1 ? dx / dist : -1;
  const dirY = dist > 0.1 ? dy / dist : 0;
  // Perpendicular horizontal axis (pointing left when facing target)
  const leftX = dirY;
  const leftY = -dirX;
  const eyeZ = Math.max(4.5, tz - 2.0);

  const views: PlannedOrbitView[] = [
    {
      name: '01_front_elevation',
      camera: {
        eye: [tx + dirX * radius, ty + dirY * radius, eyeZ],
        target: [tx, ty, tz],
        up: [0, 0, 1],
        fov: 38,
        perspective: true,
        units: 'm',
      },
      width: 1920,
      height: 1080,
      aspectRatio: defaultAspectRatio,
    },
    {
      name: '02_34_left',
      camera: {
        eye: [tx + (dirX * 0.78 + leftX * 0.62) * radius, ty + (dirY * 0.78 + leftY * 0.62) * radius, eyeZ],
        target: [tx, ty, tz],
        up: [0, 0, 1],
        fov: 38,
        perspective: true,
        units: 'm',
      },
      width: 1920,
      height: 1080,
      aspectRatio: defaultAspectRatio,
    },
    {
      name: '03_34_right',
      camera: {
        eye: [tx + (dirX * 0.78 - leftX * 0.62) * radius, ty + (dirY * 0.78 - leftY * 0.62) * radius, eyeZ],
        target: [tx, ty, tz],
        up: [0, 0, 1],
        fov: 38,
        perspective: true,
        units: 'm',
      },
      width: 1920,
      height: 1080,
      aspectRatio: defaultAspectRatio,
    },
    {
      name: '04_flycam_aerial',
      camera: {
        eye: [
          tx + (dirX * 0.85 - leftX * 0.65) * radius,
          ty + (dirY * 0.85 - leftY * 0.65) * radius,
          tz + 22,
        ],
        target: [tx, ty, tz],
        up: [0, 0, 1],
        fov: 42,
        perspective: true,
        units: 'm',
      },
      width: 1920,
      height: 1080,
      aspectRatio: defaultAspectRatio,
    },
  ];

  if (includeTopDown) {
    views.push({
      name: '05_top_down_1x1',
      camera: {
        eye: [tx + dirX * 10, ty + dirY * 10, tz + 72],
        target: [tx - dirX * 4, ty - dirY * 4, tz + 3],
        // Use forward axis as camera up so top-down view stays upright relative to the street
        up: [-dirX, -dirY, 0],
        fov: 40,
        perspective: true,
        units: 'm',
      },
      width: 1440,
      height: 1440,
      aspectRatio: '1:1',
    });
  }

  return views;
}

export class RenderPipelineService {
  readonly queue: RenderJobQueue;

  constructor(
    private readonly sketchup: ISketchUpClient,
    private readonly flow: IFlowController,
    private readonly config: AppConfig,
  ) {
    this.queue = new RenderJobQueue(flow, config.renderOutputDir);
  }

  async getStatus(): Promise<{
    sketchup: SketchUpPingResult;
    flow: FlowSessionStatus;
    activeJobs: number;
    totalJobs: number;
  }> {
    const [sketchup, flow] = await Promise.all([
      this.sketchup.ping(),
      this.flow.checkStatus(),
    ]);
    const jobs = this.queue.listJobs();
    const activeJobs = jobs.filter(
      (j) => j.status === 'queued' || j.status === 'capturing' || j.status === 'rendering',
    ).length;

    return { sketchup, flow, activeJobs, totalJobs: jobs.length };
  }

  async inspectScene(): Promise<SketchUpSceneInfo> {
    return this.sketchup.inspectScene();
  }

  async setCamera(options: SetCameraOptions): Promise<SketchUpSceneInfo['camera']> {
    return this.sketchup.setCamera(options);
  }

  async listEntities(limit?: number) {
    return this.sketchup.listEntities(limit);
  }

  async modifyEntity(
    options: ModifyEntityOptions,
    previewProject?: string,
  ): Promise<{ edit: Record<string, unknown>; previewPath?: string }> {
    const edit = await this.sketchup.modifyEntity(options);
    if (!previewProject) return { edit };
    const cap = await this.captureViewport({
      project: previewProject,
      sceneName: 'edit_preview',
      mode: 'standard',
      width: 1280,
      height: 720,
    });
    return { edit, previewPath: cap.filePath };
  }

  async createMassing(
    options: CreateMassingOptions,
    previewProject?: string,
  ): Promise<{ created: Awaited<ReturnType<ISketchUpClient['createMassing']>>; previewPath?: string }> {
    const created = await this.sketchup.createMassing(options);
    if (!previewProject) return { created };
    const cap = await this.captureViewport({
      project: previewProject,
      sceneName: 'massing_preview',
      mode: 'standard',
      width: 1280,
      height: 720,
    });
    return { created, previewPath: cap.filePath };
  }

  async executeRubyEdit(
    code: string,
    operationName?: string,
    previewProject?: string,
  ): Promise<{ ruby: Awaited<ReturnType<ISketchUpClient['executeRuby']>>; previewPath?: string }> {
    const ruby = await this.sketchup.executeRuby(code, operationName);
    if (!previewProject) return { ruby };
    const cap = await this.captureViewport({
      project: previewProject,
      sceneName: 'ruby_edit_preview',
      mode: 'standard',
      width: 1280,
      height: 720,
    });
    return { ruby, previewPath: cap.filePath };
  }

  async undoLastEdit() {
    return this.sketchup.undoLastEdit();
  }

  async captureViewport(params: {
    project: string;
    sceneName?: string;
    mode?: ViewportRenderMode;
    width?: number;
    height?: number;
  }) {
    const projectDir = this.queue.getProjectDir(params.project);
    const capturesDir = path.join(projectDir, 'captures');
    fs.mkdirSync(capturesDir, { recursive: true });

    const safeScene = sanitizeProjectName(params.sceneName ?? 'active_viewport');
    const mode = params.mode ?? 'standard';
    const fileName = `${safeScene}_${mode}_${Date.now()}.png`;
    const outputPath = path.join(capturesDir, fileName);

    return this.sketchup.captureViewport({
      width: params.width ?? 1920,
      height: params.height ?? 1080,
      outputPath,
      mode,
      antialias: true,
      sceneName: params.sceneName,
    });
  }

  async renderStill(params: RenderStillParams): Promise<{
    job: RenderJob;
    galleryPath?: string;
  }> {
    const sceneInfo = await this.sketchup.inspectScene().catch(() => undefined);
    const capture = await this.captureViewport({
      project: params.project,
      sceneName: params.sceneName,
      mode: params.viewportMode ?? 'standard',
      width: params.width ?? 1920,
      height: params.height ?? 1080,
    });

    const prompt = buildStillRenderPrompt({
      stylePresetId: params.stylePreset,
      lightingPresetId: params.lightingPreset,
      customInstructions: params.customInstructions,
      sceneInfo,
    });

    const referenceImages = [capture.filePath, ...(params.extraReferenceImages ?? [])].slice(0, 3);

    const job = this.queue.enqueue({
      project: params.project,
      type: 'image',
      sceneName: capture.sceneName ?? params.sceneName ?? null,
      prompt,
      sourceViewportPath: capture.filePath,
      referenceImages,
      aspectRatio: params.aspectRatio ?? '16:9',
      downloadQuality: params.downloadQuality ?? 'upscaled',
      variants: params.variants ?? 1,
      maxCredits: 0,
    });

    if (params.wait === false) {
      return { job };
    }

    const finished = await this.queue.waitForJob(job.id);
    const galleryPath = this.refreshGallery(params.project);
    return { job: finished, galleryPath };
  }

  async batchRenderScenes(params: BatchScenesParams): Promise<{
    jobs: RenderJob[];
    galleryPath: string;
  }> {
    const sceneInfo = await this.sketchup.inspectScene();
    const targets =
      params.sceneNames && params.sceneNames.length > 0 ? params.sceneNames : sceneInfo.scenes;

    if (targets.length === 0) {
      throw new Error(
        'No SketchUp scenes found to batch render. Create at least one Scene tab in SketchUp or use su_flow_render_still.',
      );
    }

    const keepConsistency = params.keepConsistency ?? true;
    const completedJobs: RenderJob[] = [];
    let anchorStyleImage: string | undefined;

    for (let i = 0; i < targets.length; i++) {
      const sceneName = targets[i];
      const capture = await this.captureViewport({
        project: params.project,
        sceneName,
        mode: params.viewportMode ?? 'standard',
        width: params.width ?? 1920,
        height: params.height ?? 1080,
      });

      const prompt = buildStillRenderPrompt({
        stylePresetId: params.stylePreset,
        lightingPresetId: params.lightingPreset,
        customInstructions: params.customInstructions,
        sceneInfo,
        isConsistencyFollowUp: keepConsistency && Boolean(anchorStyleImage),
      });

      const referenceImages =
        keepConsistency && anchorStyleImage
          ? [capture.filePath, anchorStyleImage]
          : [capture.filePath];

      const queued = this.queue.enqueue({
        project: params.project,
        type: 'image',
        sceneName,
        prompt,
        sourceViewportPath: capture.filePath,
        referenceImages,
        aspectRatio: params.aspectRatio ?? '16:9',
        downloadQuality: params.downloadQuality ?? 'upscaled',
        variants: 1,
        maxCredits: 0,
      });

      const finished = await this.queue.waitForJob(queued.id);
      completedJobs.push(finished);

      if (keepConsistency && !anchorStyleImage && finished.status === 'completed' && finished.outputPaths[0]) {
        anchorStyleImage = finished.outputPaths[0];
      }
    }

    const galleryPath = this.refreshGallery(params.project);
    return { jobs: completedJobs, galleryPath };
  }

  async renderMultiView(params: RenderMultiViewParams): Promise<{
    jobs: RenderJob[];
    masterHeroPath?: string;
    galleryPath: string;
  }> {
    if (params.freshProject ?? true) {
      await this.flow.createNewProject();
    }

    const aspectRatio = params.aspectRatio ?? '16:9';
    const downloadQuality = params.downloadQuality ?? 'upscaled';
    let sceneInfo: SketchUpSceneInfo | undefined;
    const viewQueue: Array<{
      name: string;
      sourcePath: string;
      aspectRatio: AspectRatio;
      angleNote: string;
    }> = [];

    if (params.sourceMode === 'raw_images') {
      const raws = params.rawImages ?? [];
      if (raws.length === 0) {
        throw new Error('sourceMode="raw_images" requires at least one image in rawImages.');
      }
      for (const item of raws) {
        if (!fs.existsSync(item.path)) {
          throw new Error(`Raw image not found: ${item.path}`);
        }
        viewQueue.push({
          name: item.name,
          sourcePath: item.path,
          aspectRatio,
          angleNote: `Camera view "${item.name}" matching the attached raw architectural image strictly, full-bleed without any bottom text banner or watermark.`,
        });
      }
    } else if (params.sourceMode === 'sketchup_scenes') {
      sceneInfo = await this.sketchup.inspectScene();
      const targets =
        params.sceneNames && params.sceneNames.length > 0 ? params.sceneNames : sceneInfo.scenes;
      if (targets.length === 0) {
        throw new Error(
          'No SketchUp scenes found. Use sourceMode="sketchup_standard_views" to auto-orbit 4 standard views.',
        );
      }
      for (const sceneName of targets) {
        const cap = await this.captureViewport({
          project: params.project,
          sceneName,
          mode: params.viewportMode ?? 'standard',
          width: 1920,
          height: 1080,
        });
        viewQueue.push({
          name: sceneName,
          sourcePath: cap.filePath,
          aspectRatio,
          angleNote: `Camera angle for SketchUp scene "${sceneName}".`,
        });
      }
    } else {
      sceneInfo = await this.sketchup.inspectScene();
      const planned = computeStandardOrbitViews(
        sceneInfo,
        aspectRatio,
        params.includeTopDown ?? false,
      );
      for (const view of planned) {
        await this.sketchup.setCamera(view.camera);
        const cap = await this.captureViewport({
          project: params.project,
          sceneName: view.name,
          mode: params.viewportMode ?? 'standard',
          width: view.width,
          height: view.height,
        });
        viewQueue.push({
          name: view.name,
          sourcePath: cap.filePath,
          aspectRatio: view.aspectRatio,
          angleNote: `Standard architectural perspective "${view.name}" matching the attached SketchUp viewport strictly.`,
        });
      }
    }

    const jobs: RenderJob[] = [];
    let masterHeroPath: string | undefined;

    for (let i = 0; i < viewQueue.length; i++) {
      const view = viewQueue[i];
      const isFollowUp = Boolean(masterHeroPath);
      const mergedNotes = [view.angleNote, params.customInstructions?.trim()]
        .filter(Boolean)
        .join(' ');

      const prompt = buildStillRenderPrompt({
        stylePresetId: params.stylePreset,
        lightingPresetId: params.lightingPreset,
        siteContextMap: params.siteContextMap,
        customInstructions: mergedNotes,
        sceneInfo,
        isConsistencyFollowUp: isFollowUp,
      });

      const referenceImages = masterHeroPath
        ? [view.sourcePath, masterHeroPath]
        : [view.sourcePath];

      const queued = this.queue.enqueue({
        project: params.project,
        type: 'image',
        sceneName: view.name,
        prompt,
        sourceViewportPath: view.sourcePath,
        referenceImages,
        aspectRatio: view.aspectRatio,
        downloadQuality,
        variants: 1,
        maxCredits: 0,
      });

      const finished = await this.queue.waitForJob(queued.id);
      jobs.push(finished);

      if (!masterHeroPath && finished.status === 'completed' && finished.outputPaths[0]) {
        masterHeroPath = finished.outputPaths[0];
      }
    }

    const galleryPath = this.refreshGallery(params.project);
    return { jobs, masterHeroPath, galleryPath };
  }

  async renderVideo(params: RenderVideoParams): Promise<{
    job: RenderJob;
    galleryPath?: string;
  }> {
    let firstFramePath = params.firstFramePath;
    let lastFramePath = params.lastFramePath;

    if (!firstFramePath) {
      const startCapture = await this.captureViewport({
        project: params.project,
        sceneName: params.startSceneName,
        mode: 'standard',
        width: 1920,
        height: 1080,
      });
      firstFramePath = startCapture.filePath;
    }

    if (!lastFramePath && params.endSceneName) {
      const endCapture = await this.captureViewport({
        project: params.project,
        sceneName: params.endSceneName,
        mode: 'standard',
        width: 1920,
        height: 1080,
      });
      lastFramePath = endCapture.filePath;
    }

    const prompt = buildVideoRenderPrompt({
      stylePresetId: params.stylePreset,
      lightingPresetId: params.lightingPreset,
      cameraMotionId: params.cameraMotion,
      customInstructions: params.customInstructions,
    });

    const label =
      params.startSceneName && params.endSceneName
        ? `${params.startSceneName}_to_${params.endSceneName}`
        : params.startSceneName ?? 'video_walkthrough';

    const job = this.queue.enqueue({
      project: params.project,
      type: 'video',
      sceneName: label,
      prompt,
      referenceImages: [],
      firstFramePath,
      lastFramePath,
      aspectRatio: params.aspectRatio ?? '16:9',
      downloadQuality: params.downloadQuality ?? 'upscaled',
      variants: 1,
      maxCredits: params.maxCredits ?? this.config.defaultMaxCredits,
    });

    if (params.wait === false) {
      return { job };
    }

    const finished = await this.queue.waitForJob(job.id);
    const galleryPath = this.refreshGallery(params.project);
    return { job: finished, galleryPath };
  }

  refreshGallery(project: string): string {
    const projectDir = this.queue.getProjectDir(project);
    const jobs = this.queue.listJobs(project);
    const galleryPath = generateComparisonGallery(projectDir, project, jobs);
    this.queue.setGalleryPath(project, galleryPath);
    return galleryPath;
  }
}
