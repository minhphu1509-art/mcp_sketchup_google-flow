import type { SketchUpSceneInfo } from '../types.js';
import { CAMERA_MOTION_PRESETS, LIGHTING_PRESETS, STYLE_PRESETS } from './presets.js';

export interface BuildStillPromptInput {
  stylePresetId?: string;
  lightingPresetId?: string;
  customInstructions?: string;
  siteContextMap?: string;
  sceneInfo?: SketchUpSceneInfo;
  isConsistencyFollowUp?: boolean;
}

export interface BuildVideoPromptInput {
  stylePresetId?: string;
  lightingPresetId?: string;
  cameraMotionId?: string;
  customInstructions?: string;
  sceneInfo?: SketchUpSceneInfo;
}

/**
 * Converts SketchUp vertical FOV (degrees) to an approximate 35mm full-frame focal length
 * so photorealistic render models match the viewport perspective accurately.
 */
export function fovToFocalLengthMm(fovDegrees: number): number {
  if (!Number.isFinite(fovDegrees) || fovDegrees <= 5 || fovDegrees >= 120) {
    return 28;
  }
  const radians = (fovDegrees * Math.PI) / 180;
  // Full-frame vertical sensor height is 24mm
  const focalMm = 24 / (2 * Math.tan(radians / 2));
  return Math.max(14, Math.min(85, Math.round(focalMm)));
}

function summarizeMaterials(materials: string[] | undefined): string | null {
  if (!materials || materials.length === 0) return null;
  const cleaned = materials
    .filter(
      (m) =>
        !/^<auto>\d*$/i.test(m.trim()) &&
        !/^(niraj|sophie|susan|sang|chris|helen|josh|ty|heather|derrick|stacy|marc|lisanne)_/i.test(
          m.trim(),
        ),
    )
    .map((m) => m.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((m) => m.length >= 2 && !/^material\d*$/i.test(m) && !/^color\s+[a-z]\d+$/i.test(m))
    .slice(0, 10);

  if (cleaned.length === 0) return null;
  return `Render realistic PBR textures matching the SketchUp model materials: ${cleaned.join(', ')}.`;
}

export function buildStillRenderPrompt(input: BuildStillPromptInput): string {
  const style = input.stylePresetId ? STYLE_PRESETS[input.stylePresetId] : STYLE_PRESETS.modern_minimalist;
  if (input.stylePresetId && !style) {
    throw new Error(`Unknown style preset: ${input.stylePresetId}`);
  }

  const lighting = input.lightingPresetId
    ? LIGHTING_PRESETS[input.lightingPresetId]
    : LIGHTING_PRESETS.morning_soft;
  if (input.lightingPresetId && !lighting) {
    throw new Error(`Unknown lighting preset: ${input.lightingPresetId}`);
  }

  const focalMm = input.sceneInfo?.camera.perspective
    ? fovToFocalLengthMm(input.sceneInfo.camera.fov)
    : 24;

  const parts: string[] = [
    'Photorealistic architectural visualization derived strictly from the attached SketchUp viewport reference.',
    'STRICT GEOMETRY LOCK: preserve exact architectural proportions, wall layout, ceiling height, window and door placements, furniture positions, and camera perspective from the reference viewport without altering structural elements.',
    `Style: ${style.promptFragment}.`,
    `Lighting & Atmosphere: ${lighting.promptFragment}.`,
  ];

  const materialSentence = summarizeMaterials(input.sceneInfo?.materials);
  if (materialSentence) {
    parts.push(materialSentence);
  }

  if (input.siteContextMap && input.siteContextMap.trim().length > 0) {
    parts.push(`FIXED SITE CONTEXT (DO NOT FLIP LEFT AND RIGHT): ${input.siteContextMap.trim()}.`);
  }

  if (input.isConsistencyFollowUp) {
    parts.push(
      'MULTI-ANGLE CONSISTENCY: strictly match the exact color palette, flooring/facade finish, lighting direction, sky, and spatial neighborhood/room continuity established in the master reference photograph of the same project without flipping left and right context.',
    );
  }

  if (input.customInstructions && input.customInstructions.trim().length > 0) {
    parts.push(`Specific Design Notes: ${input.customInstructions.trim()}.`);
  }

  parts.push(
    'BRAND-NEW CLEAN CONSTRUCTION: all building materials, plaster, stone, concrete, wood, metal frames, and glass must look freshly completed, crisp, and spotless like a newly handed-over project — zero weathering, zero water stains, zero grime, zero moss or cracks, clean tidy surroundings.',
  );

  parts.push(
    `Camera & Quality: realistic DSLR photograph shot on full-frame camera with ${focalMm}mm architectural tilt-shift lens, vertical lines perfectly straight, physically based global illumination, crisp micro-textures, natural reflections, ArchDaily and Elle Decor editorial photography quality. No text, no watermarks, no distorted geometry, no extra walls.`,
  );

  return parts.join(' ');
}

export function buildVideoRenderPrompt(input: BuildVideoPromptInput): string {
  const style = input.stylePresetId ? STYLE_PRESETS[input.stylePresetId] : STYLE_PRESETS.modern_minimalist;
  if (input.stylePresetId && !style) {
    throw new Error(`Unknown style preset: ${input.stylePresetId}`);
  }

  const lighting = input.lightingPresetId
    ? LIGHTING_PRESETS[input.lightingPresetId]
    : LIGHTING_PRESETS.golden_hour;
  if (input.lightingPresetId && !lighting) {
    throw new Error(`Unknown lighting preset: ${input.lightingPresetId}`);
  }

  const motion = input.cameraMotionId
    ? CAMERA_MOTION_PRESETS[input.cameraMotionId]
    : CAMERA_MOTION_PRESETS.walkthrough_smooth;
  if (input.cameraMotionId && !motion) {
    throw new Error(`Unknown camera motion preset: ${input.cameraMotionId}`);
  }

  const parts: string[] = [
    'Photorealistic architectural cinema video seamlessly transitioning between the provided architectural keyframes.',
    `Camera Motion: ${motion.promptFragment}.`,
    `Style: ${style.promptFragment}.`,
    `Lighting: ${lighting.promptFragment}.`,
  ];

  if (input.customInstructions && input.customInstructions.trim().length > 0) {
    parts.push(`Direction: ${input.customInstructions.trim()}.`);
  }

  parts.push(
    'Preserve strict architectural geometry, straight vertical lines, realistic light reflections, subtle natural ambiance (gentle curtain sway or foliage breeze if applicable). No on-screen text, no subtitles, no watermarks, no morphing walls or furniture.',
  );

  return parts.join(' ');
}
