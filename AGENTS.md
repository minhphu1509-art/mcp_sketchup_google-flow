# PROJECT WORKFLOW: SKETCHUP TO FLOW MULTI-ANGLE RENDER PIPELINE

> **Vai trò:** File này là **Nhạc trưởng (Orchestrator)** tự động kích hoạt ở mọi phiên làm việc trong dự án. Quy định thứ tự gọi Skill, điều kiện bàn giao (**Handoff Gate**) và ràng buộc cứng. Chi tiết vận hành mở rộng xem tại `workflow.md`.

## 1. Sơ đồ Luồng Thực thi (Pipeline Architecture)
Quy trình diễn họa kiến trúc được chia thành 3 giai đoạn tuần tự. Agent bắt buộc kích hoạt đúng Skill chuyên trách cho từng giai đoạn và chỉ chuyển sang giai đoạn tiếp theo khi đạt đủ **Điều kiện Bàn giao (Handoff Gate)**.

```text
[Pre-Flight: su_flow_status]
       │
       ▼
Stage 1: 3D Modeling & Viewport Capture  ──►  [HANDOFF GATE 1: 3D & Capture QA]
       │
       ▼
Stage 2: PROJECT_DNA & Sync Prompting    ──►  [HANDOFF GATE 2: Prompt & DNA Audit]
       │
       ▼
Stage 3: Google Flow Multi-View Render   ──►  [HANDOFF GATE 3: Visual & Consistency QA]
       │
       ▼ (Chỉ chạy khi user duyệt ảnh tĩnh & yêu cầu video)
Stage 3B (Optional): Cinema Video        ──►  [HANDOFF GATE 4: Video & Credits QA]
       │
       ▼
[Delivery: compare.html + Báo cáo nghiệm thu]
```

---

## 2. Thứ tự Gọi Skill & Điều kiện Bàn giao (Handoff Gates)

### Pre-Flight (Bắt buộc trước Stage 1)
- Gọi `su_flow_status` xác nhận SketchUp Bridge (`127.0.0.1:9876`, nếu cần 3D) và Google Flow Chrome CDP (`127.0.0.1:9222` = `READY`). Nếu `AUTH_REQUIRED` → **dừng ngay**, yêu cầu người dùng chạy `start-chrome-flow.bat` / đăng nhập.
- Phân loại Track (xem `workflow.md`) và chốt thông số: `project_slug`, `aspect_ratio`, danh sách góc nhìn, kịch bản ánh sáng.

### Stage 1 — Dựng hình 3D & Chụp Viewport Đa Góc
- **Skill bắt buộc:**
  - `skills/sketchup-expert-3d-modeling/SKILL.md` (dựng/sửa 3D, đặt camera, chụp viewport).
  - `skills/sketchup-flow-urban-site-composite/SKILL.md` (nếu ghép công trình vào ảnh hiện trạng).
- **Đầu ra bắt buộc:** Tập ảnh raw/viewport đúng tỷ lệ khung hình (`16:9` → `1920×1080`, `3:4` → `1200×1600`, `9:16` → `1080×1920`, `4:3` → `1600×1200`, `1:1` → `1440×1440`).
- **Handoff Gate 1 (Chặn trước khi sang Stage 2):**
  - [ ] Đã mở kiểm tra **100% ảnh viewport/ảnh thô** bằng `read_file`.
  - [ ] Không có loose geometry, không lật mặt (reversed normals), không Z-fighting, không cắt đỉnh mái/chân công trình.
  - [ ] Với nhà phố/góc xiên 3/4: đã dùng `TEMP_NEIGHBOR_MASSING` đồng phẳng khi chụp và **đã xóa sạch** khỏi file SketchUp ngay sau khi chụp (`temp_massing_cleaned: true`).

### Stage 2 — Khóa `PROJECT_DNA` & Thiết kế Bộ Prompt Đồng Bộ
- **Skill bắt buộc:**
  - `.agents/skills/arch-render-prompt-pro/SKILL.md` (công thức prompt kiến trúc 6 lớp + Negative Prompt).
  - `.agents/skills/synchronized-multiview-arch-render/SKILL.md` (khóa `SITE_CONTEXT_MAP` Trái→Phải, `BRAND_NEW_CLEAN_MATERIALS`, `LIGHTING_ATMOSPHERE`, `DSLR_CAMERA_CONTINUITY`).
  - `skills/sketchup-flow-urban-site-composite/SKILL.md` (nếu là bài toán ghép hiện trạng quy hoạch).
- **Đầu ra bắt buộc:** Khối `SHARED_DNA` bất biến + `Master Hero Prompt` (View 1) + `Dual-Reference Sync Prompts` (View 2..N) + Negative Prompt.
- **Handoff Gate 2 (Chặn trước khi sang Stage 3):**
  - [ ] Prompt viết bằng tiếng Anh kiến trúc chuyên ngành, đủ 6 lớp + `Geometry Lock`.
  - [ ] `SITE_CONTEXT_MAP` giữ nguyên văn Trái→Phải trên mọi góc; hướng nắng và nhiệt độ màu đèn (`3000K`) nhất quán 100%.
  - [ ] View 2..N chỉ rõ vai trò 2 ảnh tham chiếu: Ref 1 = Raw View N (khóa góc máy & khối), Ref 2 = `MASTER_HERO_RENDER` (khóa vật liệu, ánh sáng & bao cảnh).

### Stage 3 — Render Đa Góc trên Google Flow (Image-First)
- **Skill bắt buộc:**
  - `skills/sketchup-flow-multiview-render/SKILL.md` (thực thi Master Hero Lock → Dual-Reference Sync, xuất `compare.html`).
  - `.agents/skills/archviz-cinema-video-director/SKILL.md` (**CHỈ kích hoạt** cho Stage 3B sau khi ảnh tĩnh đã `QA_PASS` và người dùng duyệt/yêu cầu làm video).
- **Quy trình cứng:**
  1. **View 1 (Master Hero Lock):** Dọn sạch chips → đính kèm **duy nhất 1 ảnh** Raw View 1 (`chips === 1`) → render ở tab **`Image`** → tải bản `=s2048` (`> 50 KB`) → kiểm định bằng `read_file`. **Cấm chạy View 2..N khi View 1 chưa PASS.**
  2. **View 2..N (Dual-Reference Sync):** Với mỗi góc: dọn sạch chips → đính kèm Ingredient 1 = Raw View N (`chips === 1`) → đính kèm Ingredient 2 = `MASTER_HERO_RENDER` (`chips === 2`) → render → tải bản `=s2048` (`> 50 KB`).
- **Handoff Gate 3 (Chặn trước khi Bàn giao / Sang Video):**
  - [ ] Đã mở kiểm tra **100% ảnh render** bằng `read_file`, dung lượng `> 50 KB`, đúng `aspect_ratio`.
  - [ ] Khớp 100% hình khối, số tầng, ô cửa, cạnh đứng thẳng (Tilt-Shift), đúng điểm tụ 3D.
  - [ ] Đồng bộ 1:1 bao cảnh Trái/Phải, vật liệu mới sạch, ánh sáng & bầu trời với `MASTER_HERO_RENDER`; không watermark/chữ rác/biến dạng.
  - [ ] Đã cập nhật `renders/<project>/compare.html`.

---

## 3. Ràng buộc Cứng của Orchestrator
- **Image-First:** Luôn chuyển Google Flow về tab **`Image`** khi render ảnh tĩnh; không bao giờ tự ý tạo Video khi chưa được duyệt ảnh phối cảnh.
- **No Blind Done:** Không công nhận hoàn thành chỉ qua log — mọi ảnh chụp/render bắt buộc xác minh bằng `read_file`.
- **Chip Count Guard:** Nếu số lượng ingredient chips không khớp (`1` ở View 1, `2` ở View 2..N) → hủy lượt gửi, dọn chips và đính kèm lại.
- **Bounded Retry:** Khi một góc `QA_FAIL`, chẩn đoán đúng nguyên nhân gốc và sửa/render lại tối đa **3 lần/góc** (tối đa **2 lần/shot** với Video để tiết kiệm `max_credits`); vượt ngưỡng thì dừng và báo người dùng quyết định.
- **Full Runbook:** Khi cần bảng `PROJECT_STATE`, Routing Matrix chi tiết hoặc 4-Gate Rubric đầy đủ, đọc `.agents/skills/sketchup-flow-workflow/SKILL.md` và `workflow.md`.
