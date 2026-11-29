import net from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { SketchUpBridgeError, SketchUpClient } from '../src/sketchup/client.js';

describe('SketchUpClient', () => {
  const servers: net.Server[] = [];

  afterEach(async () => {
    await Promise.all(
      servers.splice(0).map(
        (srv) =>
          new Promise<void>((resolve) => {
            srv.close(() => resolve());
          }),
      ),
    );
  });

  function startMockBridge(
    handler: (req: { id: string; method: string; params: Record<string, unknown> }) => Record<string, unknown>,
  ): Promise<number> {
    return new Promise((resolve, reject) => {
      const server = net.createServer((socket) => {
        let buf = '';
        socket.on('data', (chunk) => {
          buf += chunk.toString('utf8');
          const idx = buf.indexOf('\n');
          if (idx === -1) return;
          const req = JSON.parse(buf.slice(0, idx));
          const res = handler(req);
          socket.write(`${JSON.stringify(res)}\n`);
          socket.end();
        });
      });

      server.on('error', reject);
      server.listen(0, '127.0.0.1', () => {
        servers.push(server);
        const addr = server.address();
        if (typeof addr === 'object' && addr) {
          resolve(addr.port);
        } else {
          reject(new Error('Failed to bind ephemeral port'));
        }
      });
    });
  }

  it('pings SketchUp bridge and parses version + model info', async () => {
    const port = await startMockBridge((req) => ({
      id: req.id,
      ok: true,
      result: {
        connected: true,
        sketchupVersion: '24.0.553',
        modelName: 'Villa_ThaoDien.skp',
        sceneCount: 6,
      },
    }));

    const client = new SketchUpClient({ host: '127.0.0.1', port, timeoutMs: 2000 });
    const res = await client.ping();

    expect(res.connected).toBe(true);
    expect(res.sketchupVersion).toBe('24.0.553');
    expect(res.modelName).toBe('Villa_ThaoDien.skp');
    expect(res.sceneCount).toBe(6);
  });

  it('captures viewport with clay mode and scene_name parameters', async () => {
    let receivedParams: Record<string, unknown> = {};
    const port = await startMockBridge((req) => {
      receivedParams = req.params;
      return {
        id: req.id,
        ok: true,
        result: {
          filePath: String(req.params.output_path),
          width: Number(req.params.width),
          height: Number(req.params.height),
          mode: String(req.params.mode),
          sceneName: String(req.params.scene_name),
        },
      };
    });

    const client = new SketchUpClient({ host: '127.0.0.1', port, timeoutMs: 2000 });
    const result = await client.captureViewport({
      width: 1920,
      height: 1080,
      outputPath: 'd:/renders/living_room.png',
      mode: 'clay',
      sceneName: 'Living_Room_01',
    });

    expect(receivedParams.mode).toBe('clay');
    expect(receivedParams.scene_name).toBe('Living_Room_01');
    expect(result.filePath).toBe('d:/renders/living_room.png');
    expect(result.width).toBe(1920);
  });

  it('throws SketchUpBridgeError when SketchUp returns RPC error', async () => {
    const port = await startMockBridge((req) => ({
      id: req.id,
      ok: false,
      error: 'Scene not found: Unknown_Scene',
    }));

    const client = new SketchUpClient({ host: '127.0.0.1', port, timeoutMs: 2000 });
    await expect(client.setScene('Unknown_Scene')).rejects.toThrow(SketchUpBridgeError);
  });

  it('returns connected=false on ping when bridge is offline', async () => {
    const client = new SketchUpClient({ host: '127.0.0.1', port: 1, timeoutMs: 500 });
    const res = await client.ping();
    expect(res.connected).toBe(false);
    expect(res.error).toContain('Cannot connect to SketchUp Flow Render Bridge');
  });

  it('sends 3D model editing RPCs (list_entities, create_massing, modify_entity, execute_ruby, undo_last_edit)', async () => {
    const methods: string[] = [];
    const port = await startMockBridge((req) => {
      methods.push(req.method);
      if (req.method === 'list_entities') {
        return { id: req.id, ok: true, result: { modelName: 'Test.skp', totalTopLevel: 1, entities: [] } };
      }
      if (req.method === 'create_massing') {
        return {
          id: req.id,
          ok: true,
          result: {
            ok: true,
            entity: {
              entityId: 42,
              type: 'Group',
              name: req.params.name,
              definitionName: 'Group#1',
              material: 'Terracotta',
              visible: true,
              boundsMeters: { min: [0, 0, 0], max: [3, 2, 1], width: 3, depth: 2, height: 1 },
            },
          },
        };
      }
      if (req.method === 'modify_entity') {
        return { id: req.id, ok: true, result: { ok: true, action: req.params.action } };
      }
      if (req.method === 'execute_ruby') {
        return { id: req.id, ok: true, result: { ok: true, operationName: req.params.operation_name, result: 'done' } };
      }
      if (req.method === 'undo_last_edit') {
        return { id: req.id, ok: true, result: { ok: true, undone: true } };
      }
      return { id: req.id, ok: false, error: 'unexpected' };
    });

    const client = new SketchUpClient({ host: '127.0.0.1', port, timeoutMs: 2000 });
    const list = await client.listEntities(50);
    const created = await client.createMassing({
      kind: 'box',
      name: 'Facade_Louver',
      width: 3,
      depth: 0.2,
      height: 2.8,
      colorHex: '#A0644B',
    });
    const mod = await client.modifyEntity({ entityId: 42, action: 'translate', dx: 1.5 });
    const ruby = await client.executeRuby('entities.count', 'Count Entities');
    const undo = await client.undoLastEdit();

    expect(methods).toEqual([
      'list_entities',
      'create_massing',
      'modify_entity',
      'execute_ruby',
      'undo_last_edit',
    ]);
    expect(list.totalTopLevel).toBe(1);
    expect(created.entity.entityId).toBe(42);
    expect(mod.action).toBe('translate');
    expect(ruby.operationName).toBe('Count Entities');
    expect(undo.undone).toBe(true);
  });
});
