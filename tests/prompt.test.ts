import { describe, expect, it } from 'vitest';
import {
  buildStillRenderPrompt,
  buildVideoRenderPrompt,
  fovToFocalLengthMm,
} from '../src/prompt/builder.js';
import type { SketchUpSceneInfo } from '../src/types.js';

const mockSceneInfo: SketchUpSceneInfo = {
  modelName: 'LivingRoom_Indochine',
  activeScene: 'Scene 1',
  scenes: ['Scene 1', 'Scene 2'],
  camera: {
    eye: [0, 0, 1.5],
    target: [5, 0, 1.5],
    up: [0, 0, 1],
    fov: 53,
    perspective: true,
    aspectRatio: 1.7778,
  },
  materials: ['Material1', 'Color A01', 'Walnut_Wood', 'Travertine_Beige', 'Brushed_Brass'],
  shadows: {
    displayShadows: true,
    shadowTime: '2026-06-15 16:30:00',
  },
  boundsMeters: { width: 8.5, depth: 6.2, height: 3.2 },
};

describe('Architectural Prompt Engine', () => {
  it('converts SketchUp vertical FOV to sensible 35mm focal length', () => {
    expect(fovToFocalLengthMm(53)).toBe(24);
    expect(fovToFocalLengthMm(35)).toBe(38);
    expect(fovToFocalLengthMm(0)).toBe(28);
  });

  it('builds a geometry-locked still prompt with filtered SketchUp materials', () => {
    const prompt = buildStillRenderPrompt({
      stylePresetId: 'indochine',
      lightingPresetId: 'golden_hour',
      sceneInfo: mockSceneInfo,
      customInstructions: 'Add subtle indoor palm shadows on the plaster wall',
      isConsistencyFollowUp: true,
    });

    expect(prompt).toContain('STRICT GEOMETRY LOCK');
    expect(prompt).toContain('Indochine');
    expect(prompt).toContain('golden hour');
    expect(prompt).toContain('Walnut Wood');
    expect(prompt).toContain('Travertine Beige');
    expect(prompt).not.toContain('Material1');
    expect(prompt).not.toContain('Color A01');
    expect(prompt).toContain('24mm architectural tilt-shift lens');
    expect(prompt).toContain('MULTI-ANGLE CONSISTENCY');
    expect(prompt).toContain('Add subtle indoor palm shadows');
  });

  it('enforces brand-new clean materials and fixed left/right site context lock', () => {
    const prompt = buildStillRenderPrompt({
      stylePresetId: 'urban_facade',
      lightingPresetId: 'golden_hour',
      siteContextMap: 'Attached white modern townhouse on the LEFT, clean paved corner alley on the RIGHT',
      isConsistencyFollowUp: true,
    });

    expect(prompt).toContain('FIXED SITE CONTEXT (DO NOT FLIP LEFT AND RIGHT)');
    expect(prompt).toContain('Attached white modern townhouse on the LEFT');
    expect(prompt).toContain('BRAND-NEW CLEAN CONSTRUCTION');
    expect(prompt).toContain('zero weathering, zero water stains, zero grime');
  });

  it('throws on unknown style or lighting presets', () => {
    expect(() => buildStillRenderPrompt({ stylePresetId: 'nonexistent' })).toThrow(
      'Unknown style preset',
    );
    expect(() => buildStillRenderPrompt({ lightingPresetId: 'nonexistent' })).toThrow(
      'Unknown lighting preset',
    );
  });

  it('builds a video prompt forbidding on-screen text and subtitles', () => {
    const prompt = buildVideoRenderPrompt({
      stylePresetId: 'tropical_modern',
      lightingPresetId: 'blue_hour_dusk',
      cameraMotionId: 'orbit_slow',
    });

    expect(prompt).toContain('orbit');
    expect(prompt).toContain('tropical modern');
    expect(prompt).toContain('blue hour');
    expect(prompt).toContain('No on-screen text, no subtitles');
  });
});
