---
name: sketchup-flow-urban-site-composite
description: Urban-planning-compliant architectural site compositing (ghép công trình vào hiện trạng) for SketchUp × Google Flow — strictly enforcing urban planning principles (nguyên lý quy hoạch đô thị), road right-of-way and sidewalk setbacks (lộ giới, chỉ giới đường đỏ, chỉ giới xây dựng, vỉa hè), traffic planning & sightlines (quy hoạch giao thông), and accurate massing/scale/perspective alignment with neighboring buildings (bám sát tỷ lệ hình khối các công trình lân cận). Triggers on 'ghép công trình vào hiện trạng', 'ghép nhà vào hiện trạng', 'ghép phối cảnh vào đất trống', 'site composite', 'photomontage', 'urban infill', 'lộ giới', 'vỉa hè', 'quy hoạch đô thị'.
---

# SketchUp × Google Flow — Urban-Compliant Site Compositing (Ghép Công Trình Vào Hiện Trạng)

Use this skill whenever the user wants to **insert or composite a proposed building** (from a live SketchUp `.skp` model or a raw/rendered architectural image) into a **real-world existing site photograph** (street-level photo, corner shot, or flycam/drone aerial photo) while strictly adhering to **urban planning regulations, road right-of-way (lộ giới), sidewalk integrity (vỉa hè), traffic planning (quy hoạch giao thông), and neighboring building proportions (tỷ lệ hình khối lân cận)**.

---

## Supported Input Modes

1. **Mode A — Live SketchUp Model + Existing Site Photo (`SketchUp -> Google Flow`)**
   - User provides an existing site photo (empty lot, old house to be replaced, or street/drone view) AND has the proposed 3D building open in SketchUp (`127.0.0.1:9876`).
   - Use `su_inspect_scene` + `su_set_camera` to match the site photo's exact camera height, azimuth, pitch, and FOV before capturing with `su_capture_viewport`, then composite via `su_flow_render_still` (passing the site photo in `extra_reference_images`) or direct Dual-Reference Google Flow automation.
2. **Mode B — Raw/Rendered Building Image + Existing Site Photo (`User Uploads -> Google Flow`)**
   - User provides 2 images: **(1) Existing Site Photo** and **(2) Proposed Building Image** (SketchUp export, clay render, or 3D perspective).
   - Inspect both images with `read_file` first, verify angle compatibility, and run Dual-Reference compositing in Google Flow.
3. **Mode C — Multi-Angle Site Compositing**
   - When the user provides multiple existing site photos (e.g., street eye-level + drone flycam), combine this skill with `sketchup-flow-multiview-render`: lock the primary street-level composite as `MASTER_HERO_RENDER`, then composite secondary angles while maintaining identical materials, lighting, and urban context.

---

## 4 Non-Negotiable Urban Planning & Compositing Principles

Every site-composite prompt, SketchUp camera setup, and visual QA pass MUST satisfy all 4 pillars below (aligned with **QCVN 01:2021/BXD** and universal urban design principles):

### 1. Nguyên lý Quy hoạch Đô thị & Chỉ giới (Urban Planning, Red Line & Building Line)
- **Tôn trọng Chỉ giới đường đỏ (Red Line / ROW) & Chỉ giới xây dựng (Building Line / Setback)**:
  - Never allow the proposed building footprint to cross the parcel boundary (`ranh khu đất`) or encroach past the established street building line of neighboring structures.
  - Preserve required front/side/rear setbacks (`khoảng lùi công trình`) and open-space transitions (`mật độ xây dựng`, sân trước/sân sau) appropriate to the urban typology (townhouse `nhà phố`, villa `biệt thự`, commercial/mixed-use, or corner lot).
- **Hài hòa tuyến phố & cảnh quan đô thị (Streetscape Continuity)**:
  - Maintain clean party-wall interfaces (`tường giáp ranh`) with adjacent buildings — no awkward floating gaps, clipped neighbor roofs, or distorted neighbor facades.
  - Respect urban visual corridors (`trục nhìn cảnh quan`) and existing public infrastructure.

### 2. Tuân thủ Lộ giới & Vỉa hè (Right-of-Way & Sidewalk Integrity)
- **Không lấn chiếm vỉa hè (Zero Sidewalk Encroachment)**:
  - Keep **100% of the existing sidewalk width, curbline (`bó vỉa`), elevation (`cao độ vỉa hè`), and pedestrian path (`hành lang đi bộ`)** completely intact and unobstructed.
  - **Strictly forbid** protruding concrete steps (`bậc tam cấp`), ramps, columns, fences, gates, or fixed planters spilling onto the public sidewalk. Any elevation transition (`cos nền tầng 1` vs `cos vỉa hè`) must be resolved **inside** the private lot boundary.
- **Độ vươn ban công / ô văng hợp quy (Lawful Cantilever & Vertical Clearance)**:
  - Any balcony, canopy, or architectural overhang (`ban công / ô văng`) near the street line must maintain at least **≥ 3.5m clear vertical headroom** above the sidewalk grade and realistic proportional projection (never colliding with existing street trees, streetlights, or overhead utility lines).
- **Bảo tồn hạ tầng vỉa hè**:
  - Preserve existing sidewalk paving continuity, tree pits (`hố trồng cây`), streetlights, and drainage grates in front of the site.

### 3. Tuân thủ Quy hoạch Giao thông (Traffic Planning & Access Safety)
- **Bảo toàn 100% hiện trạng lòng đường & tổ chức giao thông**:
  - Do NOT alter road width, carriageway asphalt/concrete, lane markings (`vạch kẻ đường`), medians (`dải phân cách`), zebra crossings, traffic signs, or intersection geometry from the original site photo.
- **Góc vát tầm nhìn giao thông (Intersection Sightline Triangle)**:
  - For **corner lots (lô góc ngã ba / ngã tư)**, respect the corner chamfer/setback (`vát góc`) and keep ground-level sightlines open so turning drivers and pedestrians have unobstructed visibility.
- **Kết nối lối ra vào xe hợp lý (Safe Driveway & Curb-Cut Integration)**:
  - Align garage/parking entry with the street traffic flow using a clean, gentle sloped curb-cut (`vát bó vỉa`) that does not break sidewalk pedestrian continuity or block active traffic lanes.
  - Do NOT invent chaotic vehicles parked illegally on sidewalks, blocking driveways, or clipping into curbs.

### 4. Bám sát Tỷ lệ Hình khối Công trình Lân cận & Phối cảnh (Neighboring Massing, Scale & Perspective Lock)
- **Hiệu chỉnh tỷ lệ thực tế qua vật chuẩn (Real-World Scale Calibration)**:
  - Before writing the prompt or setting SketchUp camera, calibrate true physical scale directly from anchors visible in the site photo:
    - Neighboring floor-to-floor height: typically `3.2m – 3.8m` (ground floor `3.6m – 4.5m`).
    - Standard entrance door height: `~2.2m – 2.4m`.
    - Cars: height `~1.5m – 1.7m`, length `~4.4m – 4.8m`; motorbikes: height `~1.1m`.
    - Pedestrians: height `~1.65m – 1.75m`.
    - Streetlights / utility poles: height `~7.0m – 9.0m`.
- **Bám sát cao độ & nhịp điệu lân cận (Datum & Massing Harmony)**:
  - Align the proposed building's ground plane (`cos ±0.00`) strictly with the site's actual sidewalk/lot grade (`+0.15m to +0.45m` above sidewalk).
  - Match proportional scale against left and right neighboring buildings (floor count vs total height, podium/balcony datum lines, facade width vs parcel frontage). Never render the new building disproportionately giant or miniature compared to adjacent structures.
- **Khóa tuyệt đối đường chân trời & điểm tụ (Perspective & Camera Match)**:
  - Match the site photo's exact **horizon line (`đường chân trời`)**, **2-point/3-point vanishing points (`điểm tụ`)**, camera height (eye-level `~1.6m` vs elevated/flycam), and lens focal length. Keep all architectural verticals strictly plumb.
- **Đồng bộ ánh sáng, khí quyển & tiếp đất (Lighting, Atmosphere & Contact Grounding)**:
  - Match the exact sun azimuth, shadow angle, shadow softness, sky color temperature, and atmospheric haze (critical for drone/flycam shots) of the original site photo.
  - Render physically accurate **ambient occlusion & contact shadows** where the building meets the ground, sidewalk edge, and neighboring party walls so the building sits solidly on the earth (zero "pasted-on" or floating look).

---

## 5-Phase Execution Workflow

### Phase 1 — Site Photo Urban Audit (MANDATORY)
Inspect the existing site photo (and building reference) using `read_file` and document a concise **`SITE_PLANNING_AUDIT`** before generating:
- **Target Parcel (`Vị trí khu đất`)**: exact location in frame (e.g., vacant lot between the 3-story cream house on the left and the 4-story glass building on the right; approximate frontage width in meters).
- **Road & Sidewalk (`Lộ giới & Vỉa hè`)**: road type/width, sidewalk width & paving material, curbline position, trees/poles to preserve.
- **Traffic Elements (`Giao thông`)**: lane markings, intersection/corner sightline if applicable, driveway connection point.
- **Neighboring Massing (`Tỷ lệ công trình lân cận`)**: left neighbor height/floors/setback, right neighbor height/floors/setback, datum heights, scale anchors (cars, doors, people).
- **Camera & Lighting (`Góc máy & Ánh sáng`)**: eye-level vs drone altitude, horizon line position, estimated focal length, sun direction (e.g., upper-right afternoon sun), sky/weather condition.

### Phase 2 — Camera & Massing Preparation
- **In Mode A (Live SketchUp)**:
  1. Call `su_inspect_scene` and `su_list_entities` to verify the building's true bounding-box width/depth/height in meters matches the target parcel's frontage and neighboring scale.
  2. Call `su_set_camera` to align `eye`, `target`, and `fov` with the site photo's perspective (eye-level `z ≈ 1.6m` for street shots, or matching altitude/pitch for flycam shots).
  3. Capture a clean `1920×1080` viewport PNG via `su_capture_viewport` and verify alignment with `read_file`.
- **In Mode B (Raw Building Image)**:
  - Verify the building image angle matches the site photo viewing angle. If the angle differs slightly, explicitly specify perspective re-projection to match the site photo's vanishing points while preserving 100% of the building's architectural design.

### Phase 3 — Build the Urban-Compliant Composite Prompt
Assemble the prompt using this structured template (injecting specifics from `SITE_PLANNING_AUDIT`):

```text
Photorealistic architectural photomontage seamlessly integrating the proposed building from the architectural reference image into the exact target parcel of the existing site photograph.

1. STRICT EXISTING SITE & NEIGHBORHOOD PRESERVATION:
Keep 100% of the existing site photograph unchanged outside the target parcel — preserve every neighboring building on the left and right, existing road surface, lane markings, curbs, sidewalk paving, street trees, utility poles, sky, weather, and background skyline exactly as photographed.

2. URBAN PLANNING, RIGHT-OF-WAY (LỘ GIỚI) & SIDEWALK COMPLIANCE:
Strictly align the proposed building footprint behind the established building setback line (chỉ giới xây dựng) and parcel boundary. Zero encroachment onto the public sidewalk (vỉa hè) or roadway (lòng đường): no protruding steps, ramps, fences, or columns blocking the continuous pedestrian sidewalk. Maintain full sidewalk width, curbline continuity, and at least 3.5m vertical clearance under any upper-floor balcony or canopy.

3. TRAFFIC PLANNING & ACCESS COMPLIANCE:
Preserve all road lanes, traffic markings, curb geometry, and intersection sightlines untouched. Integrate a clean, subtle sloped driveway curb-cut aligned naturally with the street without obstructing pedestrian flow or traffic lanes.

4. NEIGHBORING MASSING PROPORTION & PERSPECTIVE LOCK:
Strictly calibrate the proposed building's real-world scale to match the adjacent neighboring buildings, floor-to-floor datum heights, parked vehicles, and pedestrians in the site photo. Match the exact horizon line, vanishing points, camera focal length, and straight vertical lines of the site photograph. Ensure clean, realistic party-wall joints with adjacent structures and solid ground-plane contact.

5. ARCHITECTURAL DESIGN FIDELITY & PHOTOREALISTIC INTEGRATION:
Preserve 100% of the proposed building's exact facade geometry, floor count, openings, materials, and brand-new clean finishes from the architectural reference. Match the exact sun direction, shadow angle, shadow softness, global illumination, ambient occlusion at ground/party-wall contact lines, and atmospheric depth of the site photograph so the composited building looks 100% photographed on-site with a full-frame DSLR / drone camera. Zero floating edges, zero perspective distortion, zero text or watermarks.
```

### Phase 4 — Dual-Reference Generation in Google Flow
- **Via MCP (`su_flow_render_still`)** in Mode A:
  - Pass `extra_reference_images: [sitePhotoAbsolutePath]`, set `aspect_ratio` to match the site photo's orientation, and put the complete urban-compliant prompt in `custom_instructions`.
- **Via Direct Google Flow Dual-Reference Automation** (Mode A or Mode B):
  - Clear all prior prompt chips.
  - Attach **Ingredient 1**: Existing Site Photo (`site_photo`).
  - Attach **Ingredient 2**: Proposed Building Image (`building_ref`).
  - Verify `chips === 2` before submitting the prompt.
  - Download full-resolution (`=s2048`) output(s).

### Phase 5 — Strict Urban Planning & Visual QA Gate
Inspect every generated composite with `read_file` side-by-side against the original site photo and building reference. **Pass ONLY if all 8 checks succeed:**
1. **Lộ giới & Vỉa hè**: Sidewalk width, curbline, and pedestrian corridor are 100% intact with zero step/wall/column encroachment.
2. **Chỉ giới xây dựng**: Building aligns cleanly with parcel boundaries and neighboring setback line.
3. **Quy hoạch giao thông**: Roadway, lane markings, corner sightlines, and driveway curb-cut are realistic and unobstructed.
4. **Tỷ lệ hình khối lân cận**: Building height, floor-to-floor scale, and width feel physically accurate relative to neighboring buildings, cars, and doors.
5. **Phối cảnh & Điểm tụ**: Horizon line, vanishing points, and vertical lines match the site photo seamlessly.
6. **Trung thực kiến trúc**: Proposed building matches the SketchUp/reference design geometry and materials cleanly.
7. **Hiện trạng xung quanh**: Left/right neighbors, street trees, and background remain faithful to the original site photo (no hallucinated street rewrite).
8. **Ánh sáng & Tiếp đất**: Matching sun/shadow direction, crisp contact shadows at ground & party walls, no floating/pasted-on artifacts, no watermarks.

If any check fails, diagnose the exact violation (e.g., building overscaled by ~20%, steps encroaching sidewalk, shadow angle flipped), tighten the corresponding constraint in the prompt or adjust `su_set_camera`, and re-render. Finally, update `renders/<project>/compare.html` (`Before: Existing Site Photo` vs `After: Urban-Compliant Composite`) and present clickable `file://` links to the user.
