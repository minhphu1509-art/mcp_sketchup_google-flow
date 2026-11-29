import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { RenderPipelineService } from '../pipeline/render_service.js';
import { CAMERA_MOTION_PRESETS, LIGHTING_PRESETS, STYLE_PRESETS } from '../prompt/presets.js';

function jsonResponse(data: unknown) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

export function registerMcpTools(server: McpServer, pipeline: RenderPipelineService): void {
  server.tool(
    'su_flow_status',
    'Check connection health for both SketchUp Desktop (Ruby TCP Bridge) and Google Flow Chrome session (auth, open project, credits, render queue). Call this first before rendering.',
    {},
    async () => {
      const status = await pipeline.getStatus();
      return jsonResponse(status);
    },
  );

  server.tool(
    'su_inspect_scene',
    'Inspect the active SketchUp model: list all Scene tabs, camera FOV/eye/target, materials, shadow settings, and bounding box dimensions (meters).',
    {},
    async () => {
      const info = await pipeline.inspectScene();
      return jsonResponse(info);
    },
  );

  server.tool(
    'su_capture_viewport',
    'Capture a high-resolution PNG from SketchUp Viewport (supports standard, clay, or hidden_line render passes and optional scene selection).',
    {
      project: z.string().min(1).describe('Project folder name under renders/'),
      scene_name: z.string().optional().describe('Optional SketchUp Scene tab name to switch to before capturing'),
      mode: z.enum(['standard', 'clay', 'hidden_line']).default('standard').describe('Viewport capture pass mode'),
      width: z.number().int().min(320).max(4096).default(1920),
      height: z.number().int().min(240).max(4096).default(1080),
    },
    async (args) => {
      const result = await pipeline.captureViewport({
        project: args.project,
        sceneName: args.scene_name,
        mode: args.mode,
        width: args.width,
        height: args.height,
      });
      return jsonResponse(result);
    },
  );

  server.tool(
    'su_flow_list_presets',
    'List all built-in architectural/interior style presets, lighting presets, and video camera motion presets.',
    {},
    async () => {
      return jsonResponse({
        styles: Object.values(STYLE_PRESETS).map(({ id, category, label, description }) => ({
          id,
          category,
          label,
          description,
        })),
        lighting: Object.values(LIGHTING_PRESETS).map(({ id, label, description }) => ({
          id,
          label,
          description,
        })),
        cameraMotions: Object.values(CAMERA_MOTION_PRESETS).map(({ id, label, description }) => ({
          id,
          label,
          description,
        })),
      });
    },
  );

  server.tool(
    'su_flow_render_still',
    'End-to-end 1-click architectural/interior still render: captures SketchUp viewport, builds geometry-locked architectural prompt from model context + presets, submits to Google Flow, downloads result, and updates Before/After compare.html.',
    {
      project: z.string().min(1).describe('Project folder name under renders/'),
      scene_name: z.string().optional().describe('Optional SketchUp Scene tab name; omits to capture current viewport'),
      style_preset: z.string().default('modern_minimalist').describe('Style preset id from su_flow_list_presets'),
      lighting_preset: z.string().default('morning_soft').describe('Lighting preset id from su_flow_list_presets'),
      custom_instructions: z.string().optional().describe('Additional material, decor, or atmosphere notes'),
      viewport_mode: z.enum(['standard', 'clay', 'hidden_line']).default('standard'),
      aspect_ratio: z.enum(['16:9', '9:16', '1:1', '4:3', '3:4']).default('16:9'),
      download_quality: z.enum(['original', 'upscaled']).default('upscaled'),
      variants: z.number().int().min(1).max(4).default(1),
      extra_reference_images: z.array(z.string()).max(2).optional().describe('Optional extra moodboard/style reference image paths'),
      wait: z.boolean().default(true).describe('Wait for render completion before returning'),
    },
    async (args) => {
      const result = await pipeline.renderStill({
        project: args.project,
        sceneName: args.scene_name,
        stylePreset: args.style_preset,
        lightingPreset: args.lighting_preset,
        customInstructions: args.custom_instructions,
        viewportMode: args.viewport_mode,
        aspectRatio: args.aspect_ratio,
        downloadQuality: args.download_quality,
        variants: args.variants,
        extraReferenceImages: args.extra_reference_images,
        wait: args.wait,
      });
      return jsonResponse(result);
    },
  );

  server.tool(
    'su_flow_batch_scenes',
    'Batch render multiple SketchUp Scenes sequentially with multi-angle material & lighting consistency (uses first rendered image as style reference for subsequent angles) and generates compare.html.',
    {
      project: z.string().min(1).describe('Project folder name under renders/'),
      scene_names: z.array(z.string()).optional().describe('List of SketchUp Scene names; omit to render all scenes in model'),
      style_preset: z.string().default('modern_minimalist'),
      lighting_preset: z.string().default('morning_soft'),
      custom_instructions: z.string().optional(),
      viewport_mode: z.enum(['standard', 'clay', 'hidden_line']).default('standard'),
      aspect_ratio: z.enum(['16:9', '9:16', '1:1', '4:3', '3:4']).default('16:9'),
      download_quality: z.enum(['original', 'upscaled']).default('upscaled'),
      keep_consistency: z.boolean().default(true).describe('Chain first render as style/material reference for subsequent scenes'),
    },
    async (args) => {
      const result = await pipeline.batchRenderScenes({
        project: args.project,
        sceneNames: args.scene_names,
        stylePreset: args.style_preset,
        lightingPreset: args.lighting_preset,
        customInstructions: args.custom_instructions,
        viewportMode: args.viewport_mode,
        aspectRatio: args.aspect_ratio,
        downloadQuality: args.download_quality,
        keepConsistency: args.keep_consistency,
      });
      return jsonResponse(result);
    },
  );

  server.tool(
    'su_flow_render_video',
    'Render an architectural walkthrough/orbit video in Google Flow using start & end SketchUp scenes (or pre-rendered 2K still paths) with strict max_credits safety cap.',
    {
      project: z.string().min(1),
      start_scene_name: z.string().optional().describe('SketchUp Scene for first_frame (ignored if first_frame_path is provided)'),
      end_scene_name: z.string().optional().describe('Optional SketchUp Scene for last_frame (ignored if last_frame_path is provided)'),
      first_frame_path: z.string().optional().describe('Optional absolute path to a pre-rendered still for first_frame'),
      last_frame_path: z.string().optional().describe('Optional absolute path to a pre-rendered still for last_frame'),
      style_preset: z.string().default('modern_minimalist'),
      lighting_preset: z.string().default('golden_hour'),
      camera_motion: z.string().default('walkthrough_smooth').describe('Camera motion preset id from su_flow_list_presets'),
      custom_instructions: z.string().optional(),
      aspect_ratio: z.enum(['16:9', '9:16']).default('16:9'),
      download_quality: z.enum(['original', 'upscaled']).default('upscaled'),
      max_credits: z.number().int().min(0).default(25).describe('Safety cap: generation is skipped if Flow quotes more credits than this'),
      wait: z.boolean().default(true),
    },
    async (args) => {
      const result = await pipeline.renderVideo({
        project: args.project,
        startSceneName: args.start_scene_name,
        endSceneName: args.end_scene_name,
        firstFramePath: args.first_frame_path,
        lastFramePath: args.last_frame_path,
        stylePreset: args.style_preset,
        lightingPreset: args.lighting_preset,
        cameraMotion: args.camera_motion,
        customInstructions: args.custom_instructions,
        aspectRatio: args.aspect_ratio,
        downloadQuality: args.download_quality,
        maxCredits: args.max_credits,
        wait: args.wait,
      });
      return jsonResponse(result);
    },
  );

  server.tool(
    'su_set_camera',
    'Orbit/position SketchUp 3D camera programmatically using eye [x,y,z], target [x,y,z], up vector, and FOV.',
    {
      eye: z.array(z.number()).length(3).describe('Camera eye coordinates [x, y, z]'),
      target: z.array(z.number()).length(3).describe('Camera look-at target [x, y, z]'),
      up: z.array(z.number()).length(3).default([0, 0, 1]),
      fov: z.number().min(10).max(120).default(38),
      perspective: z.boolean().default(true),
      units: z.enum(['m', 'mm']).default('m'),
      zoom_extents: z.boolean().default(false),
    },
    async (args) => {
      const cam = await pipeline.setCamera({
        eye: args.eye as [number, number, number],
        target: args.target as [number, number, number],
        up: args.up as [number, number, number],
        fov: args.fov,
        perspective: args.perspective,
        units: args.units,
        zoomExtents: args.zoom_extents,
      });
      return jsonResponse(cam);
    },
  );

  server.tool(
    'su_flow_render_multiview',
    'Synchronized Multi-Angle Render Pipeline: locks View 1 as Master Hero Render, then renders all remaining angles via Dual-Reference ([view, masterHero]) + fixed left/right site context lock. Supports live SketchUp auto-orbit (4 standard views + optional 1:1 Top-Down), SketchUp Scene tabs, or user-provided raw multi-angle photos.',
    {
      project: z.string().min(1).describe('Project folder name under renders/'),
      source_mode: z
        .enum(['sketchup_standard_views', 'sketchup_scenes', 'raw_images'])
        .default('sketchup_standard_views'),
      raw_images: z
        .array(
          z.object({
            name: z.string().min(1),
            path: z.string().min(1),
          }),
        )
        .optional()
        .describe('Required when source_mode="raw_images"'),
      scene_names: z.array(z.string()).optional().describe('Optional filter for source_mode="sketchup_scenes"'),
      include_top_down: z.boolean().default(false).describe('Also capture & render 1:1 Top-Down bird-eye view'),
      style_preset: z.string().default('modern_minimalist'),
      lighting_preset: z.string().default('golden_hour'),
      site_context_map: z
        .string()
        .optional()
        .describe('Fixed left/right site context description so Flow never flips neighbors across views'),
      custom_instructions: z.string().optional().describe('Exact material, railing, glazing, and greenery specs'),
      viewport_mode: z.enum(['standard', 'clay', 'hidden_line']).default('standard'),
      aspect_ratio: z.enum(['16:9', '9:16', '1:1', '4:3', '3:4']).default('16:9'),
      download_quality: z.enum(['original', 'upscaled']).default('upscaled'),
      fresh_project: z.boolean().default(true).describe('Open a clean Flow project before rendering'),
    },
    async (args) => {
      const result = await pipeline.renderMultiView({
        project: args.project,
        sourceMode: args.source_mode,
        rawImages: args.raw_images,
        sceneNames: args.scene_names,
        includeTopDown: args.include_top_down,
        stylePreset: args.style_preset,
        lightingPreset: args.lighting_preset,
        siteContextMap: args.site_context_map,
        customInstructions: args.custom_instructions,
        viewportMode: args.viewport_mode,
        aspectRatio: args.aspect_ratio,
        downloadQuality: args.download_quality,
        freshProject: args.fresh_project,
      });
      return jsonResponse(result);
    },
  );

  server.tool(
    'su_list_entities',
    'List top-level Groups and ComponentInstances in the active SketchUp 3D model with entityId, name, material, visibility, and bounding box in meters. Always call this before editing existing 3D blocks by prompt.',
    {
      limit: z.number().int().min(1).max(500).default(100),
    },
    async (args) => {
      const result = await pipeline.listEntities(args.limit);
      return jsonResponse(result);
    },
  );

  server.tool(
    'su_modify_entity',
    'Modify an existing 3D Group/Component in SketchUp (translate, scale, rotate, duplicate, set_material, set_visibility, or delete) inside an Undo-safe transaction. Optionally captures a viewport preview after editing.',
    {
      entity_id: z.number().int().optional().describe('Target entityID from su_list_entities'),
      entity_name: z.string().optional().describe('Target Group or Component name if entity_id is omitted'),
      action: z.enum(['translate', 'scale', 'rotate', 'duplicate', 'set_material', 'set_visibility', 'delete']),
      dx: z.number().optional().describe('Offset X in meters (for translate/duplicate)'),
      dy: z.number().optional().describe('Offset Y in meters (for translate/duplicate)'),
      dz: z.number().optional().describe('Offset Z in meters (for translate/duplicate)'),
      sx: z.number().optional().describe('Scale multiplier X'),
      sy: z.number().optional().describe('Scale multiplier Y'),
      sz: z.number().optional().describe('Scale multiplier Z'),
      target_width: z.number().optional().describe('Absolute target width X in meters (for scale)'),
      target_depth: z.number().optional().describe('Absolute target depth Y in meters (for scale)'),
      target_height: z.number().optional().describe('Absolute target height Z in meters (for scale)'),
      axis: z.enum(['x', 'y', 'z']).optional().describe('Rotation axis'),
      angle_deg: z.number().optional().describe('Rotation angle in degrees'),
      count: z.number().int().min(1).max(50).optional().describe('Number of copies for duplicate'),
      material_name: z.string().optional(),
      color_hex: z.string().optional().describe('Hex color e.g. #A0644B'),
      visible: z.boolean().optional(),
      preview_project: z.string().optional().describe('If set, automatically captures a 1280x720 preview PNG under renders/<project>/captures/'),
    },
    async (args) => {
      const result = await pipeline.modifyEntity(
        {
          entityId: args.entity_id,
          entityName: args.entity_name,
          action: args.action,
          dx: args.dx,
          dy: args.dy,
          dz: args.dz,
          sx: args.sx,
          sy: args.sy,
          sz: args.sz,
          targetWidth: args.target_width,
          targetDepth: args.target_depth,
          targetHeight: args.target_height,
          axis: args.axis,
          angleDeg: args.angle_deg,
          count: args.count,
          materialName: args.material_name,
          colorHex: args.color_hex,
          visible: args.visible,
        },
        args.preview_project,
      );
      return jsonResponse(result);
    },
  );

  server.tool(
    'su_create_massing',
    'Create a new 3D architectural massing block (box, cylinder, or extruded 2D polygon) in SketchUp using meters, wrapped in an Undo-safe transaction with optional name, color/material, and preview capture.',
    {
      kind: z.enum(['box', 'cylinder', 'extrude_polygon']).default('box'),
      name: z.string().optional().describe('Group name e.g. "Pergola_Beam" or "Planter_L3"'),
      x: z.number().default(0).describe('Origin X in meters'),
      y: z.number().default(0).describe('Origin Y in meters'),
      z: z.number().default(0).describe('Base elevation Z in meters'),
      width: z.number().optional().describe('Width X in meters (for box)'),
      depth: z.number().optional().describe('Depth Y in meters (for box)'),
      height: z.number().default(3.0).describe('Height Z in meters'),
      radius: z.number().optional().describe('Radius in meters (for cylinder)'),
      segments: z.number().int().min(8).max(72).optional(),
      points: z.array(z.tuple([z.number(), z.number()])).optional().describe('Polygon [x, y] pairs in meters (for extrude_polygon)'),
      material_name: z.string().optional(),
      color_hex: z.string().optional(),
      preview_project: z.string().optional(),
    },
    async (args) => {
      const result = await pipeline.createMassing(
        {
          kind: args.kind,
          name: args.name,
          x: args.x,
          y: args.y,
          z: args.z,
          width: args.width,
          depth: args.depth,
          height: args.height,
          radius: args.radius,
          segments: args.segments,
          points: args.points,
          materialName: args.material_name,
          colorHex: args.color_hex,
        },
        args.preview_project,
      );
      return jsonResponse(result);
    },
  );

  server.tool(
    'su_edit_model_ruby',
    'Execute custom SketchUp Ruby geometry editing code translated from a user natural-language prompt (e.g., adding facade louvers, extending balconies, raising floor heights, cutting openings). Automatically wrapped in start_operation/commit_operation so Ctrl+Z undoes the whole edit cleanly, with helper m(meters) -> inches.',
    {
      code: z.string().min(1).describe('Ruby snippet with access to `model`, `entities`, `selection`, and `m(meters)` helper'),
      operation_name: z.string().default('AI Prompt 3D Edit').describe('Human-readable Undo label shown in SketchUp Edit menu'),
      preview_project: z.string().optional().describe('If set, automatically captures a 1280x720 preview PNG after editing'),
    },
    async (args) => {
      const result = await pipeline.executeRubyEdit(
        args.code,
        args.operation_name,
        args.preview_project,
      );
      return jsonResponse(result);
    },
  );

  server.tool(
    'su_undo_edit',
    'Undo the most recent 3D model modification in SketchUp (equivalent to Ctrl+Z).',
    {},
    async () => {
      const result = await pipeline.undoLastEdit();
      return jsonResponse(result);
    },
  );

  server.tool(
    'su_flow_job_status',
    'Check status of a specific render job (optionally waiting until completion) or list all jobs in a project.',
    {
      job_id: z.string().optional().describe('Specific job ID to inspect or wait for'),
      project: z.string().optional().describe('Optional project filter when listing jobs'),
      wait: z.boolean().default(false).describe('If job_id is given and wait=true, waits until job completes'),
    },
    async (args) => {
      if (args.job_id) {
        const job = args.wait
          ? await pipeline.queue.waitForJob(args.job_id)
          : pipeline.queue.getJob(args.job_id);
        if (!job) {
          return jsonResponse({ error: `Job not found: ${args.job_id}` });
        }
        return jsonResponse({ job });
      }
      return jsonResponse({ jobs: pipeline.queue.listJobs(args.project) });
    },
  );
}
