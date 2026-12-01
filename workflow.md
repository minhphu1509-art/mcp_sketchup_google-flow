# Master AI Workflow Orchestration — SketchUp 3D × Synchronized Prompt × Google Flow Render

Tài liệu này là **Sổ tay Điều phối Tổng (Master Orchestration Runbook)** dùng để điều phối hệ thống các AI chuyên trách thực thi trọn vẹn dự án diễn họa kiến trúc/nội thất từ **Dựng hình 3D SketchUp → Thiết kế Prompt đồng bộ → Render trên Google Flow → Giám sát tiến độ → Kiểm định hình ảnh (Visual QA)** nhằm đảm bảo sản phẩm bàn giao đạt độ hoàn hảo cao nhất.

---

## 1. Kiến trúc Đội ngũ AI & Bản đồ Kỹ năng (Agent Roster & Skill Mapping)

Mỗi giai đoạn do một **AI chuyên trách** (thực thi trực tiếp theo skill tương ứng hoặc giao qua `invoke_subagent` khi tách ngữ cảnh) đảm nhiệm dưới sự điều phối thống nhất của **AI Điều phối trưởng (Orchestrator)**:

| Vai trò AI | Nhiệm vụ cốt lõi | Skill & MCP Tools phụ trách |
| :--- | :--- | :--- |
| **0. Orchestrator (Điều phối trưởng)** | Nhận yêu cầu, phân loại Track, kiểm tra kết nối hệ thống, quản lý `PROJECT_STATE`, giao việc tuần tự, kiểm soát 3 Quality Gates, kích hoạt Retry khi lỗi và tổng hợp bàn giao. | `workflow.md` + `su_flow_status`, `su_flow_job_status`, `update_steps`, `read_file` |
| **1. SketchUp 3D Modeler** | Dựng/chỉnh sửa mô hình 3D chuẩn cấu tạo kiến trúc (mét), 100% Group/Component, vật liệu semantic, dựng khối đệm `TEMP_NEIGHBOR_MASSING` chống méo trục (rồi xóa sạch), đặt góc máy và chụp viewport chuẩn tỷ lệ. | [sketchup-expert-3d-modeling](skills/sketchup-expert-3d-modeling/SKILL.md)<br>Tools: `su_inspect_scene`, `su_list_entities`, `su_create_massing`, `su_modify_entity`, `su_edit_model_ruby`, `su_undo_edit`, `su_set_camera`, `su_capture_viewport` |
| **2. Prompt & DNA Architect** | Khóa `PROJECT_DNA` bất biến (`SITE_CONTEXT_MAP`, `BRAND_NEW_CLEAN_MATERIALS`, `LIGHTING_ATMOSPHERE`), viết bộ prompt tiếng Anh 6 lớp đồng bộ đa góc nhìn + Negative Prompt (hoặc prompt ghép hiện trạng chuẩn quy hoạch). | [arch-render-prompt-pro](.agents/skills/arch-render-prompt-pro/SKILL.md), [synchronized-multiview-arch-render](.agents/skills/synchronized-multiview-arch-render/SKILL.md), [sketchup-flow-urban-site-composite](skills/sketchup-flow-urban-site-composite/SKILL.md) |
| **3. Google Flow Render Operator** | Vận hành Google Flow theo giao thức **Master Hero Lock (`View 1`, `chips === 1`) → Dual-Reference Sync (`View 2..N`, `chips === 2`)**, kiểm soát aspect ratio, tải ảnh full-res (`=s2048`) và xuất `compare.html`. | [sketchup-flow-multiview-render](skills/sketchup-flow-multiview-render/SKILL.md)<br>Tools: `su_flow_list_presets`, `su_flow_render_still`, `su_flow_batch_scenes`, `su_flow_render_multiview`, `su_flow_job_status` |
| **4. Independent Visual QA Inspector** | Kiểm định độc lập **100% ảnh viewport, ảnh render và khung hình video** bằng `read_file`, đối chiếu từng tiêu chí ở Gate 1–2–3–4, phát hiện sai lệch (lật mặt, đảo trái/phải, méo trục, sai vật liệu, lấn vỉa hè, morphing video, watermark) và ra lệnh sửa/render lại có đích danh. | `read_file` + Bộ tiêu chí 4 Quality Gates (Mục 5 bên dưới) |
| **5. ArchViz & Real Estate Video Director** | Đạo diễn & sản xuất phim kiến trúc, nội thất, bất động sản cao cấp từ bộ ảnh render đã `QA_PASS`: thiết kế Storyboard 3 hồi, ghép cặp keyframe chống morphing, viết prompt điện ảnh 5 lớp, render qua Google Flow trong hạn mức `max_credits` và dựng ghép Master Film. | [archviz-cinema-video-director](.agents/skills/archviz-cinema-video-director/SKILL.md)<br>Tools: `su_flow_list_presets`, `su_flow_render_video`, `su_flow_job_status` |

---

## 2. Phân luồng Dự án (Project Routing Matrix)

Ngay khi nhận yêu cầu từ người dùng, **Orchestrator** xác định Track thực thi phù hợp để không chạy thừa bước và không bỏ sót cổng kiểm tra:

| Track | Đầu vào của người dùng | Chuỗi giai đoạn bắt buộc |
| :--- | :--- | :--- |
| **Track A — Full End-to-End** | Ý tưởng / kích thước / bản vẽ → muốn dựng 3D SketchUp + render bộ ảnh đồng bộ | `Stage 0` → `Stage 1 (3D)` → **Gate 1** → `Stage 2 (Prompt DNA)` → **Gate 2** → `Stage 3 (Flow Render)` → **Gate 3** → `Stage 4 (Delivery)` |
| **Track B — SketchUp có sẵn → Render đồng bộ** | Đã mở sẵn file `.skp` trong SketchUp (có thể cần chỉnh sửa nhẹ + chụp đa góc) | `Stage 0` → `Stage 1B (Inspect/Edit/Capture)` → **Gate 1** → `Stage 2` → **Gate 2** → `Stage 3` → **Gate 3** → `Stage 4` |
| **Track C — Ảnh thô đa góc → Render đồng bộ** | Người dùng cung cấp ≥ 2 ảnh thô / ảnh clay / ảnh chụp SketchUp sẵn | `Stage 0 (Flow only)` → `Stage 1C (Inspect Raw Images)` → `Stage 2` → **Gate 2** → `Stage 3` → **Gate 3** → `Stage 4` |
| **Track D — Ghép công trình vào hiện trạng** | Ảnh hiện trạng khu đất + (Model SketchUp hoặc ảnh công trình đề xuất) | `Stage 0` → `Stage 1D (Urban Audit + Camera Match)` → **Gate 1** → `Stage 2D (Urban Composite Prompt)` → **Gate 2** → `Stage 3` → **Gate 3 (8 tiêu chí quy hoạch)** → `Stage 4` |
| **Track E — Video diễn họa kiến trúc / BĐS** | Bộ ảnh render đã đạt chuẩn (hoặc tiếp nối sau Gate 3 của Track A–D) → dựng phim kiến trúc/nội thất/BĐS (`16:9` hoặc `9:16`) | `Stage 0` → `Stage 3.3 (Agent 5: Storyboard → Prompt 5 lớp → su_flow_render_video)` → **Gate 4 (Video & Credits QA)** → `Stage 4 (Delivery)` |

---

## 3. Quy trình Điều phối 5 Giai đoạn (End-to-End Execution Pipeline)

### Stage 0 — Pre-Flight & Khởi tạo Trạng thái Dự án (`Orchestrator`)
1. **Kiểm tra hạ tầng kỹ thuật**:
   - Gọi `su_flow_status` để xác nhận:
     - SketchUp Desktop Bridge (`127.0.0.1:9876`): `connected: true` (bắt buộc với Track A, B, D-Mode A).
     - Google Flow Chrome CDP (`127.0.0.1:9222`): trạng thái `READY`. Nếu báo `AUTH_REQUIRED` hoặc chưa mở Chrome CDP → **dừng ngay**, báo người dùng chạy `start-chrome-flow.bat` / đăng nhập Google Flow rồi mới tiếp tục.
2. **Chốt thông số đầu vào (Project Brief)**:
   - Tên dự án (`project_slug`), thể loại (nhà phố, biệt thự, nội thất, thương mại, quy hoạch), phong cách, kịch bản ánh sáng, tỷ lệ khung hình (`16:9`, `3:4`, `9:16`, `4:3`, `1:1`), danh sách góc nhìn cần xuất.
   - Nếu thiếu thông số phụ (giờ nắng, tiêu cự), chọn cấu hình mặc định tối ưu nhất theo phong cách và ghi rõ vào `PROJECT_STATE`.
3. **Khởi tạo Sổ theo dõi (`PROJECT_STATE`)**:
   - Duy trì bảng trạng thái xuyên suốt phiên làm việc (cập nhật sau mỗi bước bằng `update_steps` và ghi nhớ trong ngữ cảnh):
     ```yaml
     project_slug: "<ten_du_an>"
     track: "A | B | C | D | E"
     aspect_ratio: "16:9 | 3:4 | 1:1 | ..."
     lighting_preset: "<morning_soft | golden_hour | blue_hour_dusk | ...>"
     master_hero_path: null
     temp_massing_cleaned: true
     views:
       - id: "01_front_elevation"
         raw_path: null
         render_path: null
         status: "PENDING" # PENDING | CAPTURED | RENDERING | QA_PASS | QA_FAIL
         retries: 0
         qa_notes: ""
     ```

---

### Stage 1 — Dựng hình 3D SketchUp & Chuẩn bị Ảnh Góc Máy (`Agent 1: SketchUp Modeler`)
*(Đọc và tuân thủ tuyệt đối `skills/sketchup-expert-3d-modeling/SKILL.md` và `synchronized-multiview-arch-render/SKILL.md`)*

1. **Khảo sát mô hình hiện có (nếu Track B/D)**:
   - Gọi `su_inspect_scene` và `su_list_entities` để đọc tọa độ thực (mét), bounding box, layer đang bật, vật liệu và danh sách Scene tabs.
2. **Dựng hình / Chỉnh sửa 3D (nếu Track A hoặc cần sửa khối ở Track B)**:
   - **Zero Loose Geometry**: 100% hình học nằm trong Group/Component đặt tên chuẩn Outliner (`00_SITE_CONTEXT` → `08_INTERIOR_MILLWORK`).
   - **Cấu tạo thực tế bằng mét (`m(...)`)**: tường ngoài `0.20–0.22m`, tường ngăn `0.10–0.12m`, sàn `0.15–0.20m`, cửa kính lùi hốc `0.08–0.12m`, lan can `1.05–1.10m`, ron âm `0.015–0.03m`.
   - **Chống lỗi lưới**: luôn `face.reverse!` đảm bảo mặt trắng hướng ra ngoài, cắt lỗ mở thật (zero Z-fighting), dùng Component cho phần tử lặp (lam, cột, bậc thang).
   - **Vật liệu Semantic**: đặt tên chuẩn `<Category>_<Finish>_<Tone>` (ví dụ `Plaster_Limewash_WarmWhite`, `Wood_Teak_VerticalSlats`, `Glass_LowIron_Clear`).
   - Nếu thao tác Ruby gây lỗi → gọi `su_undo_edit` ngay lập tức, sửa script và chạy lại.
3. **Chống méo trục cho nhà phố / công trình liền kề (Coplanar 3D Massing Lock)**:
   - Trước khi chụp các góc xiên 3/4, dựng 1 Group tạm duy nhất `TEMP_NEIGHBOR_MASSING` (khối nhà liền kề áp sát `minX`/`maxX` đồng phẳng mặt tiền `frontY` + vỉa hè/lòng đường).
   - Đặt camera (`su_set_camera`) và chụp viewport (`su_capture_viewport`) với độ phân giải khớp tỷ lệ xuất ảnh:
     - `16:9` → `1920×1080` | `3:4` → `1200×1600` | `9:16` → `1080×1920` | `4:3` → `1600×1200` | `1:1` → `1440×1440`.
   - **BẮT BUỘC DỌN DẸP**: Xóa sạch `TEMP_NEIGHBOR_MASSING` ngay sau khi chụp xong, đánh dấu `temp_massing_cleaned: true`.
4. **Với Track C (ảnh thô người dùng tải lên)**:
   - Mở kiểm tra **từng ảnh** bằng `read_file`, lập danh sách góc máy, chọn ảnh tốt nhất (thường là chính diện hoặc góc rộng nhất) làm `01_anchor_view`, ghi chú nếu có banner/watermark cần xóa.
5. **Với Track D (ghép hiện trạng)**:
   - Mở ảnh hiện trạng bằng `read_file`, lập `SITE_PLANNING_AUDIT` (ranh khu đất, lộ giới/vỉa hè, giao thông, chiều cao & tỷ lệ nhà lân cận, đường chân trời, hướng nắng) và khớp camera SketchUp với ảnh hiện trạng.

> 🛑 **CHẶN TẠI GATE 1 (3D Model & Capture QA)** — Chỉ sang Stage 2 khi `Agent 4` đã `read_file` toàn bộ ảnh chụp viewport/ảnh thô và xác nhận **PASS**.

---

### Stage 2 — Xây dựng `PROJECT_DNA` & Bộ Prompt Render Đồng bộ (`Agent 2: Prompt Architect`)
*(Đọc và tuân thủ `arch-render-prompt-pro/SKILL.md`, `synchronized-multiview-arch-render/SKILL.md`, và `sketchup-flow-urban-site-composite/SKILL.md` nếu Track D)*

1. **Khóa khối `SHARED_DNA` bất biến cho toàn dự án**:
   - **`SITE_CONTEXT_MAP` (Trái → Phải cố định khi nhìn đối diện mặt tiền)**:
     - Mô tả chính xác nhà/đường/cây cối bên trái, công trình chính ở giữa, nhà/ngã ba/cây cối bên phải, vỉa hè và lòng đường phía trước. Dùng nguyên văn cho mọi view để cấm AI đảo Trái/Phải.
   - **`BRAND_NEW_CLEAN_MATERIALS`**:
     - Mô tả chi tiết vật lý từng vật liệu (vân, độ nhám, độ bóng, phản xạ kính Low-E) ở trạng thái **công trình mới hoàn thiện sạch sẽ** — cấm rêu mốc, ố nước, nứt nẻ, dây điện rối.
   - **`LIGHTING_ATMOSPHERE`**:
     - Cố định 1 khung giờ nắng, 1 hướng nắng chiếu (ví dụ: *warm late-afternoon sunlight from upper front-left*), 1 kiểu mây trời và 1 nhiệt độ màu đèn kiến trúc (`3000K warm glow`).
   - **`DSLR_CAMERA_CONTINUITY`**:
     - `Full-frame DSLR architectural photography, tilt-shift lens, vertical lines strictly straight, natural global illumination, zero plastic CGI look`.
2. **Viết bộ Prompt tiếng Anh 6 lớp cho từng View**:
   - **View 1 (`Master Hero Prompt`)**: 6 lớp hoàn chỉnh + `Geometry Lock` (`strictly preserve original 3D geometry, proportions, openings, and structural lines`) + `SHARED_DNA` + lệnh xóa banner/watermark nếu ảnh gốc có.
   - **View 2..N (`Dual-Reference Sync Prompts`)**:
     - Chỉ rõ vai trò 2 ảnh tham chiếu:
       - *Reference Image 1 (Raw View N)*: khóa tuyệt đối góc máy, chiều cao mắt người, điểm tụ 3D, hình khối công trình và khối massing liền kề.
       - *Reference Image 2 (`MASTER_HERO_RENDER`)*: khóa tuyệt đối vật liệu, màu sắc, ánh sáng, bầu trời và kiến trúc các nhà lân cận (chiếu lên đúng mặt phẳng 3D đồng phẳng của Reference Image 1).
   - **Track D (`Urban Composite Prompt`)**: Bắt buộc đủ 5 mục khóa: Bảo toàn hiện trạng xung quanh 100%, Tuân thủ lộ giới & vỉa hè (zero encroachment, thông thủy ban công ≥ 3.5m), Tuân thủ quy hoạch giao thông & góc vát tầm nhìn, Khớp tỷ lệ hình khối lân cận & điểm tụ, Đồng bộ ánh sáng/bóng tiếp đất.
   - Luôn đính kèm **Negative Prompt / Avoidance**.

> 🛑 **CHẶN TẠI GATE 2 (Prompt & DNA Audit)** — `Orchestrator` rà soát prompt trước khi gọi Google Flow (không để thiếu Geometry Lock, không mâu thuẫn hướng nắng, không đảo mô tả Trái/Phải).

---

### Stage 3 — Thực thi Render trên Google Flow & Giám sát Tiến độ (`Agent 3: Flow Render Operator`)
*(Đọc và tuân thủ `sketchup-flow-multiview-render/SKILL.md`)*

> ⚠️ **QUY TẮC BẮT BUỘC — IMAGE-FIRST & TỰ ĐỘNG CHUYỂN ĐỔI CẤU HÌNH IMAGE / VIDEO TRÊN GOOGLE FLOW:**
> 1. **Luôn Render & Duyệt Ảnh Phối Cảnh Trước**: Bắt buộc render ảnh phối cảnh tĩnh (`Image` mode) và nhận duyệt từ người dùng **TRƯỚC**; TUYỆT ĐỐI KHÔNG tự ý chạy tạo Video khi người dùng chỉ yêu cầu render ảnh hoặc chưa duyệt ảnh phối cảnh.
> 2. **Tự động Chuyển đổi Cấu hình `Image` ↔ `Video` theo Tác vụ**: Trước mỗi lượt Generate trên Google Flow, mở popup cài đặt (`Settings trigger`) và chủ động chuyển đúng chế độ:
>    - Tác vụ **Render Ảnh** (`Stage 3.1`, `Stage 3.2`) → Bắt buộc chọn tab **`Image`** (Nano Banana Pro), tỷ lệ khung hình chuẩn, `x1`.
>    - Tác vụ **Tạo Video** (`Stage 3.3`, chỉ chạy sau khi duyệt ảnh) → Bắt buộc chuyển sang tab **`Video`** (Veo / Frames to Video), sau đó hoàn trả về **`Image`** nếu quay lại render ảnh.

1. **Bước 3.1 — Render & Khóa `MASTER_HERO_RENDER` (`View 1`)**:
   - Thiết lập đúng `aspect_ratio` và chất lượng `High`.
   - Xóa sạch toàn bộ ingredient chips cũ trong ô prompt.
   - Đính kèm **duy nhất 1 ảnh** (`View 1` raw/viewport) → **xác minh `chips === 1`**.
   - Gửi `Master Hero Prompt` (qua `su_flow_render_still` / `su_flow_render_multiview` hoặc CDP protocol).
   - Tải về bản full-resolution (`=s2048`), xác minh dung lượng file `> 50 KB`.
   - **DỪNG ĐỂ KIỂM ĐỊNH GATE 3A**: `Agent 4` dùng `read_file` chấm điểm `View 1`.
     - Nếu **PASS**: khóa đường dẫn làm `master_hero_path` (`MASTER_HERO_RENDER`).
     - Nếu **FAIL**: chẩn đoán lỗi, tinh chỉnh prompt/camera và render lại `View 1` (tối đa 3 lần). **Tuyệt đối không chạy View 2..N khi View 1 chưa đạt chuẩn!**
2. **Bước 3.2 — Render Đồng bộ Đa góc (`View 2..N`)**:
   - Với từng góc còn lại:
     1. Xóa sạch ingredient chips cũ.
     2. Đính kèm **Ingredient 1** = `<view_N_raw_path>` → xác minh `chips === 1`.
     3. Đính kèm **Ingredient 2** = `MASTER_HERO_RENDER` → xác minh `chips === 2`.
     4. Gửi `View N Dual-Reference Prompt` (cùng `SHARED_DNA`).
     5. Theo dõi tiến độ (`su_flow_job_status` hoặc poll ảnh mới `naturalWidth >= 512`), tải bản `=s2048` (`> 50 KB`), cập nhật `PROJECT_STATE`.
3. **Bước 3.3 — Sản xuất Video Kiến trúc / Nội thất / Bất động sản (`Agent 5: archviz-cinema-video-director`)**:
   - Kích hoạt cho **Track E** hoặc nối tiếp ngay sau khi bộ ảnh tĩnh của Track A–D đã vượt qua **Gate 3 (`QA_PASS`)**.
   - Orchestrator chuyển giao danh sách ảnh `QA_PASS`, `PROJECT_DNA`, tỷ lệ (`16:9` / `9:16`) và trần `max_credits` cho **Agent 5**.
   - **Agent 5** lập Storyboard 3 hồi, ghép cặp `first_frame_path`/`last_frame_path` tuân thủ quy tắc chống morphing (không ép ghép góc lệch quá 90°), chọn `camera_motion` (`orbit_slow`, `dolly_in`, `walkthrough_smooth`, `pan_interior`, `timelapse_day_to_dusk`), soạn prompt điện ảnh 5 lớp và chạy `su_flow_render_video` (`download_quality: "upscaled"`).
   - Theo dõi tiến độ qua `su_flow_job_status` và bàn giao clip `.mp4` (cùng Master Film nếu ghép nhiều shot) để duyệt **Gate 4**.

> 🛑 **CHẶN TẠI GATE 3B/3C (Final Visual & Consistency QA)** & **GATE 4 (Video Cinema QA)** — `Agent 4` bắt buộc mở `read_file` **toàn bộ ảnh đã render** (và khung hình đầu/giữa/cuối của video nếu có `ffmpeg`) để đối chiếu chéo trước khi đóng gói bàn giao.

---

### Stage 4 — Đóng gói & Bàn giao Hoàn hảo (`Orchestrator`)
1. Đảm bảo `renders/<project>/compare.html` đã được tạo/cập nhật đầy đủ tất cả các view đã **QA_PASS** (Before/After Slider + Multi-View Sync Grid).
2. Xác minh lại `temp_massing_cleaned: true` (file SketchUp gốc nguyên vẹn, không còn khối tạm).
3. Xuất **Báo cáo Nghiệm thu Dự án** ngắn gọn cho người dùng gồm:
   - Link `file:///` bấm được cho từng ảnh render đạt chuẩn và file `compare.html`.
   - Bảng trạng thái QA từng góc (`PASS` / số lần tối ưu lại).
   - Tóm tắt các yếu tố đã khóa đồng bộ (hình khối, vật liệu, ánh sáng, bao cảnh).

---

## 4. Cơ chế Giám sát Tiến độ & Xử lý Lỗi Tự động (Monitoring & Recovery)

Trong suốt quá trình thực thi, **Orchestrator** áp dụng 5 luật giám sát cứng:

1. **Không bao giờ tin vào trạng thái "Done" bằng lời nói**: Mọi bước tạo hình, chụp ảnh, hay render đều phải được kiểm chứng bằng **bằng chứng thực tế** (file tồn tại, `size > 50 KB`, mở xem trực tiếp bằng `read_file`, hoặc output từ `su_inspect_scene` / `su_flow_job_status`).
2. **Kiểm soát chặt Ingredient Chips trên Google Flow**:
   - Nếu `chips` không tăng đúng (`0 → 1` ở View 1, `0 → 1 → 2` ở View 2..N) → **HỦY LƯỢT GỬI NGAY**, dọn chips và đính kèm lại. Cấm gửi prompt khi thiếu ảnh tham chiếu.
3. **Bảo toàn Model SketchUp**:
   - Mọi chỉnh sửa 3D đều chạy qua `su_edit_model_ruby` (đã bọc `start_operation`/`commit_operation`). Nếu kiểm tra ảnh thấy lỗi hình học → gọi `su_undo_edit` ngay rồi sửa code.
   - Bắt buộc xóa `TEMP_NEIGHBOR_MASSING` ngay sau khi chụp viewport.
4. **Vòng lặp Sửa lỗi có Chẩn đoán (Bounded Self-Correction Loop — Tối đa 3 lần/góc)**:
   - Khi một góc bị `QA_FAIL`, ghi rõ `[Mã lỗi] + [Nguyên nhân gốc] + [Hành động khắc phục]`:
     - *Lỗi hình học / góc máy lệch / cắt đỉnh mái* → Điều chỉnh `su_set_camera` hoặc sửa model 3D, chụp lại viewport rồi render lại.
     - *Lỗi đảo bao cảnh Trái/Phải* → Siết lại `SITE_CONTEXT_MAP` ghi rõ mốc cố định từng bên, kiểm tra đúng `chips === 2` (`Raw` trước, `Master Hero` sau).
     - *Lỗi méo trục / nền phẳng ở góc 3/4* → Bổ sung `TEMP_NEIGHBOR_MASSING` đồng phẳng trong SketchUp, chụp lại rồi render lại.
     - *Lỗi vật liệu bẩn / CGI nhựa / sai giờ nắng* → Bổ sung cụm từ `BRAND_NEW_CLEAN_MATERIALS` và khóa lại `MASTER_HERO_RENDER` + nhiệt độ màu.
     - *Lỗi lấn vỉa hè / sai tỷ lệ nhà lân cận (Track D)* → Hiệu chỉnh lại camera FOV/cao độ theo vật chuẩn (cửa 2.2m, xe 1.6m) và siết chặt điều khoản lộ giới trong prompt.
   - Sau **3 lần thử** cho cùng 1 góc mà vẫn chưa đạt 100%: **dừng retry**, trình bày rõ ảnh tốt nhất hiện có, chỉ ra điểm còn lệch và đề xuất giải pháp để người dùng quyết định.
5. **Kiểm soát Chi phí Credits (Video)**: Không bao giờ vượt `max_credits` khi chạy `su_flow_render_video`.

---

## 5. Bộ 4 Cổng Kiểm định Chất lượng (4-Gate Quality Assurance Rubric)

### Gate 1 — Kiểm định Mô hình 3D & Ảnh Chụp Viewport (`read_file` bắt buộc)
- [ ] **Cấu trúc & Tỷ lệ**: Không có hình học rời (loose geometry); chiều cao tầng, độ dày tường, cửa, lan can đúng kích thước thực tế (mét).
- [ ] **Hình học sạch**: Không lật mặt xanh xám (reversed normals), không chồng mặt nhấp nháy (Z-fighting), không bộ phận bay lơ lửng, cửa kính có độ lùi hốc rõ ràng.
- [ ] **Khung hình & Tụ 3D**: Khớp đúng tỷ lệ khung hình yêu cầu, không cắt mất đỉnh mái/chân công trình; nhà phố đã có khối đệm `TEMP_NEIGHBOR_MASSING` khi chụp góc xiên và đã xóa sạch sau khi chụp.

### Gate 2 — Kiểm định Prompt & `PROJECT_DNA` (Trước khi bấm Generate)
- [ ] Prompt chính viết bằng tiếng Anh chuyên ngành kiến trúc, đủ 6 lớp + Negative Prompt.
- [ ] Có lệnh khóa hình khối (`Geometry Lock`) và giữ nguyên văn `SITE_CONTEXT_MAP`, `BRAND_NEW_CLEAN_MATERIALS`, `LIGHTING_ATMOSPHERE` trên mọi góc.
- [ ] Đã xử lý yêu cầu loại bỏ banner/watermark nếu ảnh thô đầu vào có chữ chân trang.
- [ ] *(Nếu Track D)* Đủ 4 trụ cột quy hoạch đô thị: Chỉ giới đỏ/xây dựng, Lộ giới & vỉa hè nguyên vẹn, Quy hoạch giao thông & tầm nhìn, Khớp tỷ lệ & điểm tụ công trình lân cận.

### Gate 3 — Kiểm định Hình ảnh Đã Render (`read_file` 100% ảnh xuất ra)
- [ ] **3.1. Trung thực Hình khối & Điểm tụ 3D**: 100% khớp số tầng, ô cửa, ban công, hệ lam, mái; các cạnh đứng thẳng tuyệt đối (Tilt-Shift); đường mái/ban công/vỉa hè hội tụ đúng 1 điểm tụ 3D, không vặn trục.
- [ ] **3.2. Đồng bộ Bao cảnh 1:1**: Không đảo Trái/Phải giữa các góc; nhà hàng xóm, cổng, cây xanh, vỉa hè, mặt đường thống nhất hoàn toàn với `MASTER_HERO_RENDER`.
- [ ] **3.3. Đồng bộ Vật liệu & Ánh sáng**: Vật liệu mới sạch, sắc nét, đồng nhất màu sắc & bề mặt trên mọi góc; cùng 1 hướng nắng, bóng đổ, bầu trời và ánh đèn nội/ngoại thất (`3000K`); chất ảnh DSLR tự nhiên, không giả nhựa CGI.
- [ ] **3.4. Kỹ thuật & Sạch nhiễu**: Đúng độ phân giải cao (`=s2048`, `> 50 KB`), không mất đỉnh/chân công trình, không biến dạng người/xe, không sót chữ rác hay watermark.
- [ ] **3.5. *(Chỉ Track D — Ghép Hiện trạng)***: Vỉa hè & bó vỉa nguyên vẹn 100% (không lấn bậc tam cấp/cổng), thông thủy ban công ≥ 3.5m, giao thông & vạch kẻ đường nguyên vẹn, chiều cao & tỷ lệ khớp hoàn hảo với nhà hai bên, bóng tiếp đất (ambient occlusion) chân thực.

### Gate 4 — Kiểm định Video Kiến trúc / Bất động sản (`Track E` hoặc sau Gate 3)
- [ ] **4.1. Kỹ thuật & Ngân sách Credits**: File `.mp4` tồn tại, dung lượng hợp lệ, đúng tỷ lệ `16:9` / `9:16`, ưu tiên chất lượng `upscaled`, tổng credits tiêu thụ không vượt `max_credits`.
- [ ] **4.2. Khóa Cứng Kiến trúc (Zero Morphing)**: Trích xuất/kiểm tra khung hình đầu–giữa–cuối xác nhận tường, cột, hệ cửa, mái và nội thất không cong vênh hay biến dạng chảy nhựa ở giữa clip.
- [ ] **4.3. Đồng bộ Điện ảnh**: Chuyển động máy quay mượt mà đúng preset, ánh sáng/vật liệu/bao cảnh khớp 100% ảnh render gốc, vi chuyển động tự nhiên (lá cây, mặt nước, mây, ánh nắng), không rung lắc, không chữ rác hay watermark.
- [ ] **4.4. Giới hạn Retry tiết kiệm Credits**: Tối đa **2 lần retry/shot**; nếu lỗi morphing do ghép 2 ảnh quá xa góc, bắt buộc tách sang single-frame (`first_frame_path`) thay vì lặp lại y hệt.
