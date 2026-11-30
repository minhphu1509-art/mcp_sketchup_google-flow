# SketchUp × Google Flow Render MCP (`sketchup-flow-render-mcp`)

Standalone Unified MCP Server kết nối **SketchUp Desktop (2021–2026)** (qua Ruby Extension `.rbz`) với **Google Flow** (qua Chrome CDP / Playwright) để render phối cảnh kiến trúc và nội thất đồng bộ đa góc nhìn.

> **Người dùng mới cài trên máy khác?** Xem hướng dẫn từng bước tại **[INSTALL_GUIDE.md](INSTALL_GUIDE.md)**.

![Sơ đồ hướng dẫn cài đặt SketchUp x Google Flow MCP](docs/install-guide-diagram.png)

## 1. Cài đặt nhanh 1-Click (Windows)

Nhấp đúp vào file **`setup-windows.bat`** trong thư mục dự án, hoặc chạy qua terminal:

```powershell
npm install
npm run build
npm run pack:rbz
npm run setup
npm test
```

Lệnh `npm run setup` tự động thực hiện:
- Cài đặt trực tiếp `su_flow_bridge` (đã gồm lệnh tự xoay camera `set_camera`) vào tất cả thư mục Plugins SketchUp 2021–2026 tìm thấy trên máy (`%APPDATA%\SketchUp\SketchUp 20xx\SketchUp\Plugins`).
- Đóng gói sẵn file dự phòng `dist/su_flow_bridge.rbz` (nếu cần cài thủ công qua *Extensions → Extension Manager → Install Extension*).
- Tạo sẵn file cấu hình `dist/mcp-client-config.json` với đường dẫn tuyệt đối trên máy của bạn để dán vào Antigravity / Claude Desktop / Cursor.

## 2. Kết nối Google Flow (Chrome CDP)

Nhấp đúp **`start-chrome-flow.bat`** (hoặc chạy lệnh bên dưới), đăng nhập tài khoản Google 1 lần trên cửa sổ Chrome đó:

```powershell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="D:\MCP_SKETCHUP_GGFLOW\.chrome-profile" "https://flow.google.com"
```

## 3. Khai báo vào MCP Client (Antigravity / Claude Desktop / Cursor)

Copy nội dung từ file `dist/mcp-client-config.json` (tự sinh sau khi chạy `npm run setup`), ví dụ:

```json
{
  "mcpServers": {
    "sketchup-flow-render": {
      "command": "node",
      "args": ["D:/MCP_SKETCHUP_GGFLOW/dist/index.js"],
      "env": {
        "SKETCHUP_HOST": "127.0.0.1",
        "SKETCHUP_PORT": "9876",
        "FLOW_CDP_URL": "http://127.0.0.1:9222",
        "FLOW_URL": "https://flow.google.com",
        "RENDER_OUTPUT_DIR": "D:/MCP_SKETCHUP_GGFLOW/renders",
        "DEFAULT_MAX_CREDITS": "25"
      }
    }
  }
}
```

## 4. Danh sách 15 MCP Tools

### A. Kết nối & Chụp / Điều khiển Camera SketchUp
| Tool | Chức năng |
| :--- | :--- |
| `su_flow_status` | Kiểm tra đồng thời kết nối SketchUp (`.skp`, số Scene) và Google Flow (`READY` / `AUTH_REQUIRED`). |
| `su_inspect_scene` | Đọc danh sách Scene, thông số Camera (FOV/eye/target), vật liệu và kích thước bounding box (m). |
| `su_set_camera` | Điều khiển xoay góc máy 3D trong SketchUp theo `eye`, `target`, `up`, `fov`. |
| `su_capture_viewport` | Chụp Viewport SketchUp (`standard`, `clay`, `hidden_line`) tới 4K PNG. |

### B. Chỉnh sửa & Dựng khối 3D SketchUp theo Prompt (Undo-Safe)
| Tool | Chức năng |
| :--- | :--- |
| `su_list_entities` | Liệt kê cây Group/Component trong model SketchUp kèm kích thước/tọa độ (m) và vật liệu. |
| `su_modify_entity` | Sửa khối hiện có theo `entity_id` hoặc tên (`translate`, `scale`, `rotate`, `duplicate`, `set_material`, `set_visibility`, `delete`) + tự chụp preview. |
| `su_create_massing` | Dựng nhanh khối kiến trúc mới (`box`, `cylinder`, `extrude_polygon`) theo mét kèm màu/vật liệu. |
| `su_edit_model_ruby` | Chạy Ruby script chỉnh sửa hình học phức tạp theo prompt (tự bọc `start_operation`/`commit_operation` để hỗ trợ `Ctrl+Z`, có helper `m(meters)`). |
| `su_undo_edit` | Hoàn tác (`Ctrl+Z`) thao tác sửa khối 3D gần nhất. |

### C. Render Phối cảnh & Video qua Google Flow
| Tool | Chức năng |
| :--- | :--- |
| `su_flow_list_presets` | Liệt kê 12 preset phong cách nội/ngoại thất, 6 preset ánh sáng và 5 preset camera video. |
| `su_flow_render_still` | Render ảnh phối cảnh 1-click và cập nhật `compare.html`. |
| `su_flow_batch_scenes` | Batch render các Scene tabs có sẵn trong SketchUp. |
| `su_flow_render_multiview` | **Render đồng bộ đa góc nhìn (Dual-Reference)**: Tự xoay 4 góc chuẩn (`Chính diện`, `3/4 Trái`, `3/4 Phải`, `Flycam` + tùy chọn `Top-Down 1:1`), Scene tabs hoặc **ảnh thô đa góc do người dùng cung cấp**; khóa Master Hero + `site_context_map` chống lật bối cảnh và ép vật liệu mới sạch sẽ. |
| `su_flow_render_video` | Render video diễn họa từ 2 góc camera/ảnh với cơ chế chặn vượt `max_credits`. |
| `su_flow_job_status` | Theo dõi tiến độ hoặc danh sách job render. |

## 5. Client Review Portal (`compare.html`)

Mỗi dự án trong `renders/<project>/compare.html` tự động sinh giao diện nghiệm thu gồm:
- **Before / After Slider**: Kéo thanh trượt so sánh ảnh gốc SketchUp/thô với ảnh render Google Flow.
- **Multi-View Sync Grid**: Xem tất cả các góc render cạnh nhau để kiểm tra đồng bộ vật liệu và bối cảnh Trái/Phải.
- **Lightbox Zoom & Print/PDF**: Phóng to chi tiết và xuất báo cáo nghiệm thu cho khách hàng.

## 6. Agent Skills đi kèm (`skills/`)

| Skill | Đường dẫn | Chức năng |
| :--- | :--- | :--- |
| `sketchup-flow-multiview-render` | `skills/sketchup-flow-multiview-render/SKILL.md` | Render đồng bộ đa góc nhìn (Dual-Reference) từ SketchUp trực tiếp hoặc ảnh thô đa góc, khóa Master Hero & chống lật bối cảnh Trái/Phải. |
| `sketchup-flow-urban-site-composite` | `skills/sketchup-flow-urban-site-composite/SKILL.md` | Ghép công trình vào ảnh hiện trạng tuân thủ nguyên lý thiết kế quy hoạch đô thị, lộ giới & vỉa hè (chỉ giới đường đỏ/xây dựng), quy hoạch giao thông và bám sát tỷ lệ hình khối các công trình lân cận. |
| `sketchup-expert-3d-modeling` | `skills/sketchup-expert-3d-modeling/SKILL.md` | Dựng hình 3D SketchUp chuẩn chuyên gia (MCP + Ruby API): 100% Group/Component chuẩn Outliner, kích thước cấu tạo kiến trúc thực tế, hình học khối đặc chống lật mặt/Z-fighting, cửa kính lùi hốc, vật liệu chuẩn render và kiểm định trực quan đa góc. |
