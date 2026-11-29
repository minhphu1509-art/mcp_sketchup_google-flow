import crypto from 'node:crypto';
import net from 'node:net';
import type {
  CreateMassingOptions,
  ModifyEntityOptions,
  RubyEditResult,
  SketchUpEntitySummary,
  SketchUpPingResult,
  SketchUpSceneInfo,
  ViewportCaptureOptions,
  ViewportCaptureResult,
} from '../types.js';

export interface SketchUpClientOptions {
  host: string;
  port: number;
  timeoutMs: number;
}

export interface SetCameraOptions {
  eye: [number, number, number];
  target: [number, number, number];
  up?: [number, number, number];
  fov?: number;
  perspective?: boolean;
  units?: 'm' | 'mm';
  zoomExtents?: boolean;
}

export interface ISketchUpClient {
  ping(): Promise<SketchUpPingResult>;
  inspectScene(): Promise<SketchUpSceneInfo>;
  setScene(sceneName: string): Promise<{ sceneName: string; applied: boolean }>;
  setCamera(options: SetCameraOptions): Promise<SketchUpSceneInfo['camera']>;
  captureViewport(options: ViewportCaptureOptions): Promise<ViewportCaptureResult>;
  listEntities(limit?: number): Promise<{
    modelName: string;
    totalTopLevel: number;
    entities: SketchUpEntitySummary[];
  }>;
  modifyEntity(options: ModifyEntityOptions): Promise<Record<string, unknown>>;
  createMassing(options: CreateMassingOptions): Promise<{ ok: boolean; entity: SketchUpEntitySummary }>;
  executeRuby(code: string, operationName?: string): Promise<RubyEditResult>;
  undoLastEdit(): Promise<{ ok: boolean; undone: boolean }>;
}

interface RpcResponse<T> {
  id: string | null;
  ok: boolean;
  result?: T;
  error?: string;
}

export class SketchUpBridgeError extends Error {
  constructor(message: string, public readonly code: 'CONNECTION' | 'TIMEOUT' | 'RPC' = 'RPC') {
    super(message);
    this.name = 'SketchUpBridgeError';
  }
}

export class SketchUpClient implements ISketchUpClient {
  private readonly host: string;
  private readonly port: number;
  private readonly timeoutMs: number;

  constructor(options: SketchUpClientOptions) {
    this.host = options.host;
    this.port = options.port;
    this.timeoutMs = options.timeoutMs;
  }

  async ping(): Promise<SketchUpPingResult> {
    try {
      return await this.rpc<SketchUpPingResult>('ping', {});
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        connected: false,
        error: message,
      };
    }
  }

  async inspectScene(): Promise<SketchUpSceneInfo> {
    return this.rpc<SketchUpSceneInfo>('inspect_scene', {});
  }

  async setScene(sceneName: string): Promise<{ sceneName: string; applied: boolean }> {
    return this.rpc<{ sceneName: string; applied: boolean }>('set_scene', {
      scene_name: sceneName,
    });
  }

  async setCamera(options: SetCameraOptions): Promise<SketchUpSceneInfo['camera']> {
    return this.rpc<SketchUpSceneInfo['camera']>('set_camera', {
      eye: options.eye,
      target: options.target,
      up: options.up ?? [0, 0, 1],
      fov: options.fov,
      perspective: options.perspective ?? true,
      units: options.units ?? 'm',
      zoom_extents: options.zoomExtents ?? false,
    });
  }

  async captureViewport(options: ViewportCaptureOptions): Promise<ViewportCaptureResult> {
    return this.rpc<ViewportCaptureResult>('capture_viewport', {
      width: options.width ?? 1920,
      height: options.height ?? 1080,
      output_path: options.outputPath,
      mode: options.mode ?? 'standard',
      antialias: options.antialias ?? true,
      scene_name: options.sceneName,
    });
  }

  async listEntities(limit = 100) {
    return this.rpc<{
      modelName: string;
      totalTopLevel: number;
      entities: SketchUpEntitySummary[];
    }>('list_entities', { limit });
  }

  async modifyEntity(options: ModifyEntityOptions): Promise<Record<string, unknown>> {
    return this.rpc<Record<string, unknown>>('modify_entity', {
      entity_id: options.entityId,
      entity_name: options.entityName,
      action: options.action,
      dx: options.dx,
      dy: options.dy,
      dz: options.dz,
      sx: options.sx,
      sy: options.sy,
      sz: options.sz,
      target_width: options.targetWidth,
      target_depth: options.targetDepth,
      target_height: options.targetHeight,
      axis: options.axis,
      angle_deg: options.angleDeg,
      count: options.count,
      material_name: options.materialName,
      color_hex: options.colorHex,
      visible: options.visible,
    });
  }

  async createMassing(
    options: CreateMassingOptions,
  ): Promise<{ ok: boolean; entity: SketchUpEntitySummary }> {
    return this.rpc<{ ok: boolean; entity: SketchUpEntitySummary }>('create_massing', {
      kind: options.kind,
      name: options.name,
      x: options.x,
      y: options.y,
      z: options.z,
      width: options.width,
      depth: options.depth,
      height: options.height,
      radius: options.radius,
      segments: options.segments,
      points: options.points,
      material_name: options.materialName,
      color_hex: options.colorHex,
    });
  }

  async executeRuby(code: string, operationName?: string): Promise<RubyEditResult> {
    return this.rpc<RubyEditResult>('execute_ruby', {
      code,
      operation_name: operationName,
    });
  }

  async undoLastEdit(): Promise<{ ok: boolean; undone: boolean }> {
    return this.rpc<{ ok: boolean; undone: boolean }>('undo_last_edit', {});
  }

  private rpc<T>(method: string, params: Record<string, unknown>): Promise<T> {
    const id = crypto.randomUUID();
    const payload = `${JSON.stringify({ id, method, params })}\n`;

    return new Promise<T>((resolve, reject) => {
      const socket = net.createConnection({ host: this.host, port: this.port });
      let buffer = '';
      let settled = false;

      const finish = (err: Error | null, value?: T) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        if (err) reject(err);
        else resolve(value as T);
      };

      socket.setTimeout(this.timeoutMs);

      socket.on('connect', () => {
        socket.write(payload);
      });

      socket.on('data', (chunk) => {
        buffer += chunk.toString('utf8');
        const newlineIndex = buffer.indexOf('\n');
        if (newlineIndex === -1) return;

        const line = buffer.slice(0, newlineIndex).trim();
        try {
          const parsed = JSON.parse(line) as RpcResponse<T>;
          if (!parsed.ok) {
            finish(new SketchUpBridgeError(parsed.error ?? `SketchUp RPC error in ${method}`, 'RPC'));
            return;
          }
          finish(null, parsed.result as T);
        } catch (parseErr) {
          finish(
            new SketchUpBridgeError(
              `Invalid JSON response from SketchUp bridge: ${
                parseErr instanceof Error ? parseErr.message : String(parseErr)
              }`,
              'RPC',
            ),
          );
        }
      });

      socket.on('timeout', () => {
        finish(
          new SketchUpBridgeError(
            `SketchUp bridge timed out after ${this.timeoutMs}ms on ${this.host}:${this.port}. Ensure SketchUp is responsive and not blocked by a modal dialog.`,
            'TIMEOUT',
          ),
        );
      });

      socket.on('error', (err) => {
        finish(
          new SketchUpBridgeError(
            `Cannot connect to SketchUp Flow Render Bridge at ${this.host}:${this.port} (${err.message}). Open SketchUp and start Extensions -> Flow Render Bridge.`,
            'CONNECTION',
          ),
        );
      });

      socket.on('end', () => {
        if (!settled) {
          finish(
            new SketchUpBridgeError(
              `SketchUp bridge closed connection before sending a response for ${method}.`,
              'CONNECTION',
            ),
          );
        }
      });
    });
  }
}
