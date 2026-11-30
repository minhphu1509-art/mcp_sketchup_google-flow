---
name: sketchup-expert-3d-modeling
description: World-class expert 3D architectural and interior modeling in SketchUp Desktop via MCP & Ruby API (`su_edit_model_ruby`, `su_create_massing`, `su_modify_entity`, `su_list_entities`, `su_set_camera`, `su_capture_viewport`). Enforces zero loose geometry, semantic Group/Component hierarchy, real-world architectural constructability & proportions, manifold watertight topology (zero Z-fighting, zero reversed normals), recessed glazing & shadow reveals, parametric Ruby recipes, render-ready semantic materials, and mandatory multi-angle visual QA. Triggers on 'dựng hình sketchup', 'dựng khối 3d', 'model 3d sketchup', 'chỉnh sửa model 3d', 'dựng nhà sketchup', 'dựng mặt tiền', 'dựng nội thất 3d', 'sketchup ruby', '3d modeling'.
---

# World-Class Expert SketchUp 3D Modeling Skill

Use this skill whenever the user asks to **design, build, detail, refactor, or edit 3D architecture, facades, interiors, landscapes, or furniture in SketchUp Desktop** via the `sketchup-flow-render` MCP tools (`su_inspect_scene`, `su_list_entities`, `su_create_massing`, `su_modify_entity`, `su_edit_model_ruby`, `su_undo_edit`, `su_set_camera`, `su_capture_viewport`).

Treat every model as a **publication-grade, constructible architectural BIM/visualization asset** — never a crude box stack.

---

## 1. Non-Negotiable Modeling Laws (Master Architect Standard)

### Law 1 — Zero Loose Geometry & Strict Outliner Hierarchy
- **NEVER** create raw `Edge` or `Face` entities directly in `model.active_entities`. Every element MUST be enclosed in a named `Sketchup::Group` or `Sketchup::ComponentInstance`.
- **Component Instancing for Repetition**: Any element repeated 2+ times (columns, facade louvers, window bays, pergola beams, stair treads, balusters, recessed downlights, chairs) MUST be built once as a `Sketchup::ComponentDefinition` (`model.definitions.add("...")`) and placed with `add_instance(defn, transformation)`.
- **Semantic Hierarchy & Tagging**:
  - Group top-level assemblies cleanly:
    `00_SITE_CONTEXT`, `01_STRUCTURE`, `02_WALLS_SLABS`, `03_GLAZING_DOORS`, `04_FACADE_DETAILS`, `05_STAIRS_RAILINGS`, `06_ROOF_PARAPET`, `07_LANDSCAPE`, `08_INTERIOR_MILLWORK`.
  - Assign Tags (`model.layers.add(...)`) **ONLY to Groups/Components** — raw edges and faces inside groups MUST remain on `Untagged` (`nil` / `Layer0`).

### Law 2 — True Architectural Constructability & Proportions (Real-World Meters)
Always build in exact real-world **meters** using the built-in `m(meters)` helper in `su_edit_model_ruby`. Never use paper-thin zero-thickness planes for architectural elements:

| Architectural Element | Expert Real-World Standard (Meters) |
| :--- | :--- |
| Exterior structural / masonry wall | `0.20 – 0.22 m` thickness |
| Interior partition wall | `0.10 – 0.12 m` thickness |
| Structural floor slab + finish | `0.15 – 0.20 m` (ceiling drop zone `0.30 – 0.45 m`) |
| Floor-to-floor height | Ground: `3.6 – 4.2 m` · Upper: `3.2 – 3.6 m` · Double-height: `6.4 – 7.2 m` |
| Parapet wall / roof coping | Height `0.90 – 1.10 m`, thickness `0.15 – 0.20 m`, overhanging coping `+0.03 m` each side |
| Main entrance door | Width `1.20 – 2.40 m` · Height `2.40 – 2.80 m` · Leaf thickness `0.045 – 0.05 m` |
| Interior room / WC door | Room: `0.90 × 2.20 m` · WC: `0.75 × 2.10 m` · Frame casing `0.05 × 0.12 m` |
| Window glazing assembly | Recessed **`0.08 – 0.12 m`** behind outer facade plane; outer frame `0.05 × 0.08 m`; mullions `0.04 × 0.06 m`; glass `0.012 – 0.02 m` centered in frame |
| Stairs (code-compliant) | Riser `0.16 – 0.175 m` · Tread `0.27 – 0.30 m` · Width `≥ 0.95 – 1.20 m` · Handrail height `0.90 – 1.00 m` |
| Balcony / terrace balustrade | Height `1.05 – 1.10 m` · Tempered glass `0.015 m` · Top cap rail `0.04 × 0.05 m` |
| Facade shadow-gap reveals (`ron âm`) | `0.015 – 0.03 m` recessed groove between distinct materials or floor slabs |
| Base plinth / water-drip (`chân tường`) | `0.15 – 0.45 m` stone plinth above grade; `+0.02 m` drip reveal under cantilevered slabs |

### Law 3 — Manifold Topology, Outward Normals & Zero Z-Fighting
- **Outward Front Faces Only**: Every visible face MUST show its white **front face** outward. Always check face normal before `pushpull`:
  ```ruby
  face.reverse! if face.normal.z < 0 # for horizontal base faces extruded upward (+Z)
  ```
- **Zero Z-Fighting (No Coplanar Overlap)**: Never slap a glass plane or cladding panel flush on top of a wall face. Always **cut true openings** (`pushpull(-wall_thickness)`) through walls, or offset cladding/panels cleanly by their real thickness (`0.02 – 0.05 m`).
- **Clean Curve Segmentation**: Avoid jagged default curves or bloated high-poly meshes:
  - Small pipes / handrails / balusters: `12 – 16` segments
  - Columns / curved walls / arches: `24 – 36` segments
  - Hero sweeping curves: `48` segments max
- **Avoid Tiny-Face Collapse**: SketchUp merges vertices closer than `0.001 in` (`~0.025 mm`). Keep detail chamfers/reveals `≥ 0.005 m` (`5 mm`), or temporarily scale by `100×` during complex `followme`/boolean operations and scale back by `0.01×`.

### Law 4 — Render-Ready Semantic Materials
The MCP render pipeline reads SketchUp material names directly to drive photorealistic PBR rendering in Google Flow. Always create descriptive, clean materials rather than leaving default `<auto>` or generic colors:
- Naming pattern: `<MaterialCategory>_<Finish>_<Tone>`
  - Examples: `Plaster_Limewash_WarmWhite`, `Concrete_BoardFormed_LightGrey`, `Wood_Teak_VerticalSlats`, `Aluminum_Anodized_MatteBlack`, `Glass_LowIron_Clear` (`alpha = 0.25`), `Stone_Travertine_Honed`, `Stone_Basalt_Flamed`, `Steel_Corten_Matte`, `Water_Pool_Clear` (`alpha = 0.45`).
- Apply materials consistently to faces or semantic groups so every viewport capture is legible and immediately render-ready.

---

## 2. Tool Selection Strategy

Choose the right MCP tool for each operation:
1. **`su_inspect_scene` & `su_list_entities`** — ALWAYS call first on an existing model to read exact coordinates, bounding boxes (in meters), existing materials, and camera state before modifying anything.
2. **`su_modify_entity`** — Use for fast, surgical edits to an existing named Group/Component (`translate`, `scale` with `target_width`/`target_depth`/`target_height`, `rotate`, `duplicate`, `set_material`, `set_visibility`, `delete`).
3. **`su_create_massing`** — Use for quick single-block conceptual massing (`box`, `cylinder`, `extrude_polygon`).
4. **`su_edit_model_ruby`** — **Primary expert modeling engine** for all multi-part, detailed, parametric, or architectural geometry (cut-out walls, recessed window/mullion systems, louvers, stairs, balconies, pergolas, pitched/cantilevered roofs, moldings via `followme`, site plinths & landscaping). Automatically wrapped in `start_operation`/`commit_operation` (`Ctrl+Z` safe) with `model`, `entities`, `selection`, and `m(meters)`.
5. **`su_undo_edit`** — Immediately roll back if visual inspection reveals a geometry issue, fix the Ruby logic, and re-run cleanly.

---

## 3. Battle-Tested Expert Ruby API Recipes (`su_edit_model_ruby`)

Use these clean, self-contained patterns inside `su_edit_model_ruby`:

### Recipe A — Helper: Semantic Material + Outward-Normal Solid Box
```ruby
def get_mat(model, name, rgb, alpha = 1.0)
  mat = model.materials[name] || model.materials.add(name)
  mat.color = Sketchup::Color.new(*rgb)
  mat.alpha = alpha
  mat
end

def add_solid_box(parent_ents, x, y, z, w, d, h, mat = nil, name = nil)
  grp = parent_ents.add_group
  grp.name = name if name
  pts = [
    [m(x),     m(y),     m(z)],
    [m(x + w), m(y),     m(z)],
    [m(x + w), m(y + d), m(z)],
    [m(x),     m(y + d), m(z)]
  ]
  face = grp.entities.add_face(pts)
  face.reverse! if face.normal.z < 0
  face.pushpull(m(h))
  grp.material = mat if mat
  grp
end
```

### Recipe B — True Wall With Recessed Opening + Aluminum Frame + Centered Glass (Zero Z-Fighting)
```ruby
# Builds an X-aligned wall at (x, y, z) of length L, thickness T, height H,
# with a true punched window opening at [wx, wz, ww, wh] and recessed glazing.
def add_wall_with_window(parent_ents, model, x, y, z, l, t, h, wx, wz, ww, wh, wall_mat, frame_mat, glass_mat)
  wall_grp = parent_ents.add_group
  wall_grp.name = 'Wall_Segment'
  e = wall_grp.entities

  # Front outer wall face (Y = y)
  outer = e.add_face(
    [m(x),     m(y), m(z)],
    [m(x + l), m(y), m(z)],
    [m(x + l), m(y), m(z + h)],
    [m(x),     m(y), m(z + h)]
  )
  outer.reverse! if outer.normal.y > 0 # ensure normal points -Y (outward)
  outer.pushpull(m(-t)) # extrude inward along +Y

  # Punch opening cleanly through full wall thickness
  hole = e.add_face(
    [m(x + wx),      m(y), m(z + wz)],
    [m(x + wx + ww), m(y), m(z + wz)],
    [m(x + wx + ww), m(y), m(z + wz + wh)],
    [m(x + wx),      m(y), m(z + wz + wh)]
  )
  hole.pushpull(m(-t)) if hole
  wall_grp.material = wall_mat

  # Recessed window assembly (recessed 0.08m inside outer wall face)
  win_grp = parent_ents.add_group
  win_grp.name = 'Window_Assembly'
  recess = 0.08
  fw = 0.05  # frame width
  fd = 0.07  # frame depth
  fy = y + recess

  # 4 perimeter frame members
  add_solid_box(win_grp.entities, x + wx,           fy, z + wz,           ww, fd, fw, frame_mat, 'Frame_Bottom')
  add_solid_box(win_grp.entities, x + wx,           fy, z + wz + wh - fw, ww, fd, fw, frame_mat, 'Frame_Top')
  add_solid_box(win_grp.entities, x + wx,           fy, z + wz + fw,      fw, fd, wh - 2 * fw, frame_mat, 'Frame_Left')
  add_solid_box(win_grp.entities, x + wx + ww - fw, fy, z + wz + fw,      fw, fd, wh - 2 * fw, frame_mat, 'Frame_Right')

  # Centered glass pane (0.016m thick)
  add_solid_box(
    win_grp.entities,
    x + wx + fw, fy + (fd - 0.016) / 2.0, z + wz + fw,
    ww - 2 * fw, 0.016, wh - 2 * fw,
    glass_mat, 'Glass_Pane'
  )
end
```

### Recipe C — Parametric Component Array (Facade Louvers / Pergola Beams / Balusters)
```ruby
def add_component_array(parent_ents, model, def_name, w, d, h, start_pt, step_vec, count, mat)
  defn = model.definitions.add(def_name)
  pts = [[0, 0, 0], [m(w), 0, 0], [m(w), m(d), 0], [0, m(d), 0]]
  face = defn.entities.add_face(pts)
  face.reverse! if face.normal.z < 0
  face.pushpull(m(h))
  defn.entities.grep(Sketchup::Face).each { |f| f.material = mat }

  arr_grp = parent_ents.add_group
  arr_grp.name = "#{def_name}_Array"
  count.times do |i|
    tr = Geom::Transformation.translation([
      m(start_pt[0] + step_vec[0] * i),
      m(start_pt[1] + step_vec[1] * i),
      m(start_pt[2] + step_vec[2] * i)
    ])
    arr_grp.entities.add_instance(defn, tr)
  end
  arr_grp
end
```

---

## 4. 5-Phase Expert Modeling Workflow

1. **Phase 1 — Architectural Brief & Spatial Program**:
   - Inspect existing model (`su_inspect_scene`, `su_list_entities`) if editing, OR establish the exact coordinate grid (`X = frontage width`, `Y = lot depth`, `Z = elevation above cos ±0.00`), structural bay rhythm, floor heights, and material palette.
2. **Phase 2 — Primary Structural Massing (`01_STRUCTURE`, `02_WALLS_SLABS`)**:
   - Build plinth/site grade, floor slabs, columns, core walls, and roof slab/parapet first. Verify proportions from a 3/4 view before adding fine detail.
3. **Phase 3 — Openings, Glazing & Secondary Articulation (`03_GLAZING_DOORS`, `04_FACADE_DETAILS`)**:
   - Punch real openings, install recessed window/door frames + mullions + glass, add cantilevered canopies, shadow-gap reveals, louver screens, planters, and architectural lighting recesses.
4. **Phase 4 — Circulation, Railings & Grounding (`05_STAIRS_RAILINGS`, `07_LANDSCAPE`)**:
   - Add code-compliant stairs, glass/metal balustrades, entrance steps, driveway apron, and clean architectural greenery planters so the model reads as a finished building.
5. **Phase 5 — Mandatory Multi-Angle Visual QA (`su_set_camera` + `su_capture_viewport` + `read_file`)**:
   - Capture at least **2 diagnostic views** (3/4 Hero Exterior/Interior + Elevated Overview) and inspect them with `read_file`:
     - Verify **zero floating parts**, **zero Z-fighting**, **zero inverted blue-grey back faces**, **accurate human scale**, and **clean tectonic joints**.
     - If any defect appears, fix it immediately (or `su_undo_edit` and refine) before declaring the model complete or proceeding to Google Flow photorealistic rendering.
