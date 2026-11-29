import type { CameraMotionPreset, LightingPreset, StylePreset } from '../types.js';

export const STYLE_PRESETS: Record<string, StylePreset> = {
  modern_minimalist: {
    id: 'modern_minimalist',
    category: 'interior',
    label: 'Modern Minimalist',
    description: 'Clean architectural lines, matte plaster, warm oak, recessed linear lighting, uncluttered luxury.',
    promptFragment:
      'modern minimalist architectural interior photography, smooth matte limewash plaster walls, natural brushed warm oak joinery, honed travertine surfaces, subtle recessed LED cove lighting, refined linen upholstery, museum-grade restraint',
  },
  japandi: {
    id: 'japandi',
    category: 'interior',
    label: 'Japandi Zen',
    description: 'Japanese wabi-sabi warmth meets Scandinavian clarity with natural timber and soft textiles.',
    promptFragment:
      'Japandi architectural interior photography, pale ash and natural oak timber slats, textured clay plaster, bouclé and raw linen fabrics, handcrafted ceramic accents, serene organic warmth, tranquil daylight balance',
  },
  indochine: {
    id: 'indochine',
    category: 'interior',
    label: 'Indochine Contemporary',
    description: 'Vietnamese-French colonial elegance with dark tropical wood, rattan cane, patterned cement tiles, and brass.',
    promptFragment:
      'contemporary Indochine interior photography, rich dark walnut and mahogany millwork, woven rattan cane panels, subtle geometric encaustic tiles, brushed antique brass hardware, tropical indoor foliage, timeless Southeast Asian elegance',
  },
  neoclassical: {
    id: 'neoclassical',
    category: 'interior',
    label: 'Neoclassical Luxury',
    description: 'Refined wall moldings, Calacatta marble, warm champagne brass, and balanced classical symmetry.',
    promptFragment:
      'neoclassical luxury interior photography, crisp architectural wainscoting and crown moldings, bookmatched Calacatta marble, brushed champagne gold accents, tailored velvet seating, sophisticated chandelier illumination',
  },
  wabi_sabi: {
    id: 'wabi_sabi',
    category: 'interior',
    label: 'Wabi-Sabi Organic',
    description: 'Microcement, tactile hand-troweled walls, raw stone, and poetic natural shadow play.',
    promptFragment:
      'wabi-sabi organic interior photography, hand-troweled microcement walls and floors, monolithic raw limestone, weathered reclaimed timber, sculptural organic forms, poetic natural shadow gradients',
  },
  luxury_contemporary: {
    id: 'luxury_contemporary',
    category: 'interior',
    label: 'Luxury Contemporary',
    description: 'High-end penthouse finishes: smoked glass, fluted wood, dark marble, and dramatic accent lighting.',
    promptFragment:
      'ultra-luxury contemporary interior photography, fluted smoked oak wall paneling, Nero Marquina and Taj Mahal quartzite stone, bronze tinted glass, designer Italian furniture, layered architectural accent lighting',
  },
  commercial_office: {
    id: 'commercial_office',
    category: 'interior',
    label: 'Modern Commercial / Office',
    description: 'Bright biophilic workspace with acoustic baffles, glass partitions, and clean ergonomic furniture.',
    promptFragment:
      'contemporary architectural workspace photography, sleek black aluminum glass partitions, acoustic timber ceiling baffles, biophilic greenery accents, crisp commercial architectural lighting, clean polished concrete flooring',
  },
  tropical_modern: {
    id: 'tropical_modern',
    category: 'exterior',
    label: 'Tropical Modern Villa',
    description: 'Cantilevered concrete slabs, timber louvers, lush tropical garden, and seamless indoor-outdoor flow.',
    promptFragment:
      'tropical modern architectural exterior photography, board-formed architectural concrete, warm teak timber louvers, expansive floor-to-ceiling low-iron glass, lush layered tropical landscaping, reflective water feature',
  },
  modern_villa: {
    id: 'modern_villa',
    category: 'exterior',
    label: 'Modern Residential Villa',
    description: 'Crisp stucco volumes, natural stone cladding, minimalist glazing, and manicured courtyard.',
    promptFragment:
      'contemporary luxury villa exterior photography, crisp white architectural stucco, honed natural limestone cladding, slender dark aluminum window mullions, manicured minimalist landscaping, realistic sky reflections in glass',
  },
  urban_facade: {
    id: 'urban_facade',
    category: 'exterior',
    label: 'Urban Townhouse Facade',
    description: 'Vietnamese/Asian urban townhouse with ventilated breeze blocks, greenery balconies, and warm lighting.',
    promptFragment:
      'contemporary urban townhouse architectural facade photography, textured architectural plaster, ventilated terracotta breeze blocks, lush cascading balcony planters, warm interior glow behind glass, realistic street context',
  },
  brutalist_concrete: {
    id: 'brutalist_concrete',
    category: 'exterior',
    label: 'Brutalist Architectural Concrete',
    description: 'Monolithic exposed concrete, crisp geometric shadows, Corten steel, and minimalist greenery.',
    promptFragment:
      'modern brutalist architectural photography, raw fair-faced exposed concrete with subtle formwork texture, monolithic cantilevered volumes, blackened steel frames, dramatic sculptural sunlight and shadows',
  },
  resort_landscape: {
    id: 'resort_landscape',
    category: 'exterior',
    label: 'Boutique Resort & Landscape',
    description: 'Hospitality architecture with infinity pool, natural stone decks, warm lanterns, and lush palms.',
    promptFragment:
      'five-star boutique resort architectural photography, natural basalt stone pool deck, serene infinity water reflections, pitched natural timber roof eaves, lush coastal tropical palms, inviting hospitality atmosphere',
  },
};

export const LIGHTING_PRESETS: Record<string, LightingPreset> = {
  morning_soft: {
    id: 'morning_soft',
    label: 'Soft Morning Sunlight',
    description: 'Fresh 8:30 AM directional light with gentle cool sky fill and crisp long shadows.',
    promptFragment:
      'soft natural morning sunlight streaming diagonally, fresh cool-neutral sky ambient fill, crisp soft-edged shadows, airy bright atmosphere',
  },
  midday_crisp: {
    id: 'midday_crisp',
    label: 'Bright Midday Daylight',
    description: 'Clear natural daylight showcasing accurate material colors and clean architectural contrast.',
    promptFragment:
      'clear bright architectural daylight, physically accurate global illumination, true-to-life neutral color temperature, sharp clean sunlight bounce',
  },
  golden_hour: {
    id: 'golden_hour',
    label: 'Golden Hour Sunset',
    description: 'Warm low-angle late afternoon sun with glowing highlights and rich atmospheric depth.',
    promptFragment:
      'golden hour late afternoon sunlight, warm amber directional sunbeams casting elongated shadows, rich atmospheric depth, subtle warm interior accent lights turning on',
  },
  blue_hour_dusk: {
    id: 'blue_hour_dusk',
    label: 'Blue Hour / Twilight',
    description: 'Deep cobalt twilight sky balanced with glowing 3000K warm interior architectural lighting.',
    promptFragment:
      'architectural twilight blue hour photography, deep cobalt evening sky, glowing 3000K warm interior lights illuminating through windows, dramatic contrast between cool dusk ambient and warm architectural fixtures',
  },
  night_interior_warm: {
    id: 'night_interior_warm',
    label: 'Warm Evening Interior',
    description: 'Cozy layered 2700K-3000K architectural cove, pendant, and spotlighting at night.',
    promptFragment:
      'warm evening interior architectural lighting, layered 2700K indirect LED coves, focused gallery downlights, soft warm lamp glow, deep atmospheric night outside windows',
  },
  overcast_diffused: {
    id: 'overcast_diffused',
    label: 'Soft Overcast Daylight',
    description: 'Even shadowless editorial magazine light ideal for highlighting subtle surface textures.',
    promptFragment:
      'soft overcast Nordic daylight, diffused shadowless global illumination, ultra-refined material texture clarity, calm editorial architectural magazine tone',
  },
};

export const CAMERA_MOTION_PRESETS: Record<string, CameraMotionPreset> = {
  orbit_slow: {
    id: 'orbit_slow',
    label: 'Slow Architectural Orbit',
    description: 'Smooth cinema gimbal arc orbiting gently around the architectural subject.',
    promptFragment:
      'slow smooth cinema gimbal orbit smoothly transitioning between the start and end camera viewpoints, rock-steady horizon, architectural showcase motion',
  },
  dolly_in: {
    id: 'dolly_in',
    label: 'Smooth Dolly-In',
    description: 'Steady forward glide into the interior or toward the building facade.',
    promptFragment:
      'steady slow forward dolly-in camera glide on a motorized slider, smooth depth parallax, maintaining straight architectural verticals',
  },
  walkthrough_smooth: {
    id: 'walkthrough_smooth',
    label: 'Eye-Level Walkthrough',
    description: 'Natural human eye-level glide moving through the architectural space.',
    promptFragment:
      'smooth eye-level architectural walkthrough glide moving gracefully through the space, stabilized cinema camera, natural subtle light reflections shifting across surfaces',
  },
  pan_interior: {
    id: 'pan_interior',
    label: 'Gentle Interior Pan',
    description: 'Calm horizontal reveal across the room composition.',
    promptFragment:
      'calm slow horizontal architectural pan revealing the full interior composition, tripod-stabilized cinema motion, zero shake',
  },
  timelapse_day_to_dusk: {
    id: 'timelapse_day_to_dusk',
    label: 'Day-to-Dusk Time-Lapse',
    description: 'Locked architectural camera transitioning smoothly from bright daylight to warm twilight.',
    promptFragment:
      'locked architectural tripod time-lapse smoothly transitioning from sunlit afternoon to golden hour and glowing blue hour dusk as interior warm lights illuminate',
  },
};
