---
name: sketchup-flow-multiview-render
description: Render synchronized multi-angle architectural and interior photo sets in Google Flow (Nano Banana) — supporting both live SketchUp viewport captures (4 standard views: front, 3/4 left, 3/4 right, aerial flycam) AND user-provided raw multi-angle images — with absolute consistency of site context, brand-new clean materials, geometry, and DSLR photography.
---

# SketchUp × Google Flow Multi-View Consistent Render

Use this skill whenever the user wants to render **multiple independent architectural or interior views** of a single project into a **cohesive, photorealistic photography set** — as if one photographer walked around the exact same newly completed building on the exact same day.

## Supported Input Modes

Choose the input mode based on what the user provides:

### Mode A: Live SketchUp Model (`SketchUp Desktop -> Google Flow`)
Use when the user has an open `.skp` model in SketchUp (`127.0.0.1:9876` via `su_flow_bridge`).
Always capture & render the **4 standard architectural views** (unless the user specifies fewer):
1. **`01_front_elevation`** — Góc chính diện mặt tiền công trình
2. **`02_34_left`** — Góc 3/4 bên trái mặt tiền công trình
3. **`03_34_right`** — Góc 3/4 bên phải mặt tiền công trình
4. **`04_flycam_aerial`** — Góc flycam toàn cảnh công trình

*(For interiors: `01_wide_main`, `02_34_left`, `03_34_right`, `04_reverse_angle`.)*

### Mode B: User-Provided Raw Multi-Angle Images (`User Uploads -> Google Flow`)
Use when the user directly provides **2 or more raw/clay/SketchUp-export images** of independent angles of one building or interior (e.g., `media_*.jpg` or local folder images), even if SketchUp is not open or the user already prepared the shots.
1. Inspect **every** user-uploaded image with `read_file` first to identify:
   - Which angle each image represents (front elevation, 3/4 left, 3/4 right corner, aerial, interior reverse, etc.).
   - Whether any raw image contains a **footer banner, watermark, phone number, or company logo strip** — if present, explicitly instruct Flow: `full-bleed edge-to-edge photograph without any bottom text banner, footer strip, or watermark`.
   - Every exact material, color, signage text, planter/foliage, staircase, opening, and architectural detail in the raw images so **100% of original design intent is preserved**.
2. Choose the **best anchor image** for `MASTER_HERO_RENDER` first:
   - Prefer the **front elevation** (`01_front_elevation`) or **widest corner/aerial view** that reveals the clearest relationship between the building and both left/right sides of the site.
3. Render `MASTER_HERO_RENDER` from that anchor raw image alone (1 ingredient), visually inspect and lock it, then render every remaining user-provided angle using **Dual-Reference (Raw Angle Image + `MASTER_HERO_RENDER`)**.

---

## Non-Negotiable Quality & Consistency Rules

### 0. Image-First Workflow & Auto-Switch Image/Video Mode (MANDATORY)
- **Strict Image-First Gate**: ALWAYS render and get user approval on **still architectural perspective images** FIRST. NEVER trigger Video generation unless the user explicitly approves the still renders and requests video generation.
- **Auto-Switch Google Flow Mode (`Image` vs `Video`)**: Before EVERY generation on Google Flow, explicitly inspect and switch the Flow composer/settings mode to match the requested task type:
  - For **still image rendering** (`su_flow_render_still`, `su_flow_render_multiview`, perspective approval): MUST ensure Google Flow is set to **`Image`** mode (e.g., Nano Banana / Imagen / Create Image tab, NOT Video / Veo / Frames-to-Video).
  - For **video rendering** (`su_flow_render_video`, ONLY after still approval): MUST explicitly switch Google Flow to **`Video`** mode (Veo / Frames to Video) and restore back to **`Image`** mode when returning to still renders.
  - Always verify the active mode indicator in Google Flow before clicking `Start generation` so an image task never accidentally consumes video credits or generates video.

### 1. Brand-New Clean Construction Materials (`BRAND_NEW_CLEAN_MATERIALS`)
Every render MUST depict a **newly completed, freshly handed-over building**:
- Crisp, spotless finishes faithful to the raw reference (e.g., textured ochre limewash, clean grooved architectural concrete, matte olive powder-coated steel, clear reflective glass, clean stone/granite steps, lush healthy greenery, clean modern sidewalk).
- **Strictly forbid**: weathered walls, water stains, grime, moss, cracks, peeling paint, rusted metal, or messy overhead power lines (unless explicitly requested).
- **Photography look**: Authentic full-frame DSLR architectural photograph (tilt-shift lens, straight verticals, realistic global illumination) — NEVER plastic CGI.

### 2. Fixed Spatial Site Context Lock (`SITE_CONTEXT_MAP`)
To prevent the AI from **flipping left and right neighbors** between 3/4 left and 3/4 right angles:
- Define a single fixed `SITE_CONTEXT_MAP` oriented when facing the front facade:
  - **Left side of facade**: exact street/alley/neighbor style & villa typology.
  - **Right side of facade**: exact street/T-junction/corner road/neighbor style & villa typology.
  - **Front street & sidewalk**: paving material, crosswalks, streetlights, tree species, and consistent **sun direction** (e.g., *warm late-afternoon sunlight from upper front-left*).
- Reuse the exact same `SHARED_DNA` block across View 2, View 3, View 4 prompts alongside `MASTER_HERO_RENDER`.

---

## Verified Google Flow Browser Automation Protocol

Follow these exact UI mechanics when driving Google Flow (`https://flow.google.com/project/...` via Chrome CDP `127.0.0.1:9222`) so references NEVER fail or leak across runs:

1. **Aspect Ratio & Quality Setup**:
   - Click `button[aria-label="Settings trigger"]` → select requested ratio (`1:1`, `16:9`, `4:3`, `3:4`, `9:16`) and quality (`High`) → press `Escape`.
2. **Clear Previous Ingredients Before Every View**:
   - Remove every existing thumbnail/chip in the bottom prompt bar (`remove`/`delete`/`close` button inside the composer ancestor) so no prior project's image leaks into the prompt.
3. **Sequential Exact-File Ingredient Attachment (CRITICAL)**:
   - For each ingredient (`rawAnglePath` first, then `MASTER_HERO_RENDER` for follow-up views):
     1. Click `button[aria-label="Add ingredients to the prompt box"]`.
     2. If `button[role="option"]:has-text("<basename>")` is not already visible, click `.cdk-overlay-container button:has-text("Upload media")`, set the file via `filechooser`, and wait for `.cdk-overlay-container :text("Uploading")` to hide.
     3. **Select** the exact uploaded item: click `.cdk-overlay-container button[role="option"]:has-text("<basename>")`.
     4. **Confirm attach**: click `.cdk-overlay-container button:has-text("Add to prompt")` and press `Escape` to dismiss `.cdk-overlay-backdrop-showing`.
     5. **Verify chip count incremented** inside the prompt bar (`chips: 0 -> 1`, then `1 -> 2`) BEFORE proceeding. Abort and retry if chip count did not increase!
4. **Snapshot & Full-Resolution Download**:
   - Snapshot all `<img>` `src` URLs **AFTER** attaching all ingredients and **BEFORE** clicking `button[aria-label="Start generation"]`.
   - Poll until new `<img>` elements appear (`complete && naturalWidth >= 512`, not in snapshot).
   - Upgrade Google image URLs ending in `=s512` / `=w512` to `=s2048` when downloading via `page.context().request.get(...)`, verifying `buffer.length > 50_000` bytes.

---

## 4-Phase Execution Workflow

1. **Phase 1 — Pre-Flight & Master Hero (`View 1`)**:
   - Verify Flow CDP (`READY`) and SketchUp bridge (`connected: true` in Mode A), or inspect all uploaded images (`read_file` in Mode B).
   - Set requested aspect ratio (`1:1` or `16:9`).
   - Attach ONLY the anchor raw view (verify `chips === 1`), submit prompt with `SITE_CONTEXT_MAP` + `BRAND_NEW_CLEAN_MATERIALS`, download full-res variants, inspect with `read_file`, and lock the cleanest variant as `MASTER_HERO_RENDER`.
2. **Phase 2 — Prepare Remaining Angles**:
   - In Mode A: capture `1920×1080` PNGs via `set_scene` / `set_camera` + `capture_viewport` and inspect with `read_file`.
   - In Mode B: list the remaining user-provided raw images in logical camera order.
3. **Phase 3 — Dual-Reference Synchronized Render (`View 2..N`)**:
   - Clear chips → attach **Ingredient 1** (`<view_raw_image>`) + **Ingredient 2** (`MASTER_HERO_RENDER`) → verify `chips === 2` → submit geometry-locked prompt + `SHARED_DNA` → download `=s2048` outputs.
4. **Phase 4 — Strict Visual QA & Before/After Gallery**:
   - Inspect **every** output with `read_file` against its raw angle AND `MASTER_HERO_RENDER`:
     - Verify **zero left/right site context flipping**.
     - Verify **100% material, signage, greenery, lighting, and sky continuity**.
     - Verify **brand-new clean surfaces** and **zero leftover footer banners/watermarks**.
   - Generate `renders/<project>/compare.html` via `generateComparisonGallery(...)` and present clickable `file://` links for every view and `compare.html`.
