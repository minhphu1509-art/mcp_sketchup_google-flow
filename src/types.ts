export type ViewportRenderMode = 'standard' | 'clay' | 'hidden_line';

export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:3' | '3:4';

export type DownloadQuality = 'original' | 'upscaled';

export type RenderJobType = 'image' | 'video';

export type RenderJobStatus =
  | 'queued'
  | 'capturing'
  | 'uploading'
  | 'rendering'
  | 'downloading'
  | 'completed'
  | 'failed'
  | 'skipped_credit_limit';

export interface SketchUpPingResult {
  connected: boolean;
  sketchupVersion?: string;
  modelName?: string;
  modelPath?: string;
  sceneCount?: number;
  error?: string;
}

export interface SketchUpCameraInfo {
  eye: [number, number, number];
  target: [number, number, number];
  up: [number, number, number];
  fov: number;
  perspective: boolean;
  aspectRatio: number;
}

export interface SketchUpShadowInfo {
  displayShadows: boolean;
  shadowTime?: string;
  northAngle?: number;
}

export interface SketchUpBoundsMeters {
  width: number;
  depth: number;
  height: number;
}

export interface SketchUpSceneInfo {
  modelName: string;
  activeScene: string | null;
  scenes: string[];
  camera: SketchUpCameraInfo;
  materials: string[];
  shadows: SketchUpShadowInfo;
  boundsMeters: SketchUpBoundsMeters;
}

export interface ViewportCaptureOptions {
  width?: number;
  height?: number;
  outputPath: string;
  mode?: ViewportRenderMode;
  antialias?: boolean;
  sceneName?: string;
}

export interface ViewportCaptureResult {
  filePath: string;
  width: number;
  height: number;
  mode: ViewportRenderMode;
  sceneName: string | null;
}

export type FlowAuthState = 'READY' | 'AUTH_REQUIRED' | 'NO_PROJECT' | 'DISCONNECTED';

export interface FlowSessionStatus {
  state: FlowAuthState;
  connectedVia: 'cdp' | 'persistent' | 'none';
  currentUrl?: string;
  projectTitle?: string;
  creditsAvailable?: number | null;
  message: string;
}

export interface StylePreset {
  id: string;
  category: 'interior' | 'exterior';
  label: string;
  description: string;
  promptFragment: string;
}

export interface LightingPreset {
  id: string;
  label: string;
  description: string;
  promptFragment: string;
}

export interface CameraMotionPreset {
  id: string;
  label: string;
  description: string;
  promptFragment: string;
}

export interface RenderJob {
  id: string;
  project: string;
  type: RenderJobType;
  status: RenderJobStatus;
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
  quotedCredits?: number;
  outputPaths: string[];
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectManifest {
  project: string;
  updatedAt: string;
  galleryPath?: string;
  jobs: RenderJob[];
}

export interface SketchUpEntitySummary {
  entityId: number;
  type: string;
  name: string;
  definitionName: string | null;
  material: string | null;
  visible: boolean;
  boundsMeters: {
    min: [number, number, number];
    max: [number, number, number];
    width: number;
    depth: number;
    height: number;
  };
}

export type EntityModifyAction =
  | 'translate'
  | 'scale'
  | 'rotate'
  | 'duplicate'
  | 'set_material'
  | 'set_visibility'
  | 'delete';

export interface ModifyEntityOptions {
  entityId?: number;
  entityName?: string;
  action: EntityModifyAction;
  dx?: number;
  dy?: number;
  dz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  targetWidth?: number;
  targetDepth?: number;
  targetHeight?: number;
  axis?: 'x' | 'y' | 'z';
  angleDeg?: number;
  count?: number;
  materialName?: string;
  colorHex?: string;
  visible?: boolean;
}

export interface CreateMassingOptions {
  kind: 'box' | 'cylinder' | 'extrude_polygon';
  name?: string;
  x?: number;
  y?: number;
  z?: number;
  width?: number;
  depth?: number;
  height?: number;
  radius?: number;
  segments?: number;
  points?: Array<[number, number]>;
  materialName?: string;
  colorHex?: string;
}

export interface RubyEditResult {
  ok: boolean;
  operationName: string;
  result: unknown;
}
