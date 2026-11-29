# Hướng dẫn cài đặt MCP trên máy tính mới (`sketchup-flow-render-mcp`)

Tài liệu này hướng dẫn từng bước để người dùng mới tải mã nguồn từ GitHub về máy tính khác, cài đặt **SketchUp Ruby Extension**, kết nối **Google Flow** và khai báo **MCP Server** vào AI Client (Antigravity, Claude Desktop, Cursor...).

![Sơ đồ hướng dẫn cài đặt SketchUp x Google Flow MCP](docs/install-guide-diagram.png)

---

## Bước 1: Chuẩn bị môi trường trên máy mới

Đảm bảo máy tính Windows của bạn đã cài đặt sẵn:
1. **Node.js 20+** (khuyến nghị bản LTS): tải tại [nodejs.org](https://nodejs.org/).
2. **SketchUp Desktop** (phiên bản `2021`, `2022`, `2023`, `2024`, `2025` hoặc `2026`).
3. **Google Chrome** và tài khoản Google có quyền truy cập **Google Flow** (`https://flow.google.com`).
4. **Git** (hoặc tải file `.zip` từ nút *Code → Download ZIP* trên GitHub).

---

## Bước 2: Tải mã nguồn từ GitHub

Mở Terminal / PowerShell tại thư mục muốn lưu dự án (ví dụ `D:\Tools\`):

```powershell
git clone <URL_GITHUB_REPO_CUA_BAN> sketchup-flow-render-mcp
cd sketchup-flow-render-mcp
```

*(Hoặc giải nén file `.zip` tải từ GitHub vào thư mục không có dấu cách/tiếng Việt có dấu càng tốt.)*

---

## Bước 3: Chạy cài đặt tự động 1-Click

Nhấp đúp vào file **`setup-windows.bat`** ngay trong thư mục gốc dự án (hoặc chạy `npm install; npm run build; npm run pack:rbz; npm run setup` trên PowerShell).

Script sẽ tự động làm toàn bộ 4 việc sau:
1. Cài đặt dependencies Node.js (`npm install`).
2. Biên dịch mã nguồn TypeScript ra thư mục `dist/`.
3. Đóng gói file Ruby Extension chuẩn tại `dist/su_flow_bridge.rbz`.
4. Tự động tìm tất cả phiên bản **SketchUp 2021–2026** đã cài trên máy và chép plugin `su_flow_bridge` vào `%APPDATA%\SketchUp\SketchUp 20xx\SketchUp\Plugins`, đồng thời tạo sẵn file cấu hình tại **`dist/mcp-client-config.json`**.

> [!NOTE]
> **Nếu bạn dùng macOS hoặc cài SketchUp ở đường dẫn đặc biệt:**
> Mở SketchUp → **Extensions → Extension Manager → Install Extension** → chọn file `dist/su_flow_bridge.rbz`.

---

## Bước 4: Cài Skill Multi-View vào AI Agent (Khuyến nghị)

Để AI tự động biết quy trình render 4 góc chuẩn (Chính diện, 3/4 Trái, 3/4 Phải, Flycam + Top-Down `1:1`) đồng bộ bối cảnh và vật liệu sạch mới:
- Copy thư mục `skills/sketchup-flow-multiview-render` vào thư mục skills của AI Client bạn đang dùng:
  - **Antigravity**: `C:\Users\<TenUser>\.gemini\config\skills\sketchup-flow-multiview-render\`

---

## Bước 5: Mở Chrome CDP và đăng nhập Google Flow (chỉ cần 1 lần)

1. Nhấp đúp vào file **`start-chrome-flow.bat`** trong thư mục dự án.
2. Trên cửa sổ Chrome vừa bật ra, đăng nhập tài khoản Google của bạn vào `https://flow.google.com` và mở (hoặc tạo) một Project bất kỳ.
3. Cookie đăng nhập sẽ được lưu lại tại thư mục `.chrome-profile/` để các lần sau không cần đăng nhập lại. **Giữ cửa sổ Chrome này mở** trong suốt quá trình AI render.

---

## Bước 6: Khai báo MCP Server vào AI Client

Mở file **`dist/mcp-client-config.json`** vừa được tạo ở Bước 3 — file đã điền sẵn đường dẫn tuyệt đối trên máy của bạn, có dạng:

```json
{
  "mcpServers": {
    "sketchup-flow-render": {
      "command": "node",
      "args": ["D:/DuongDan/Den/ThuMuc/dist/index.js"],
      "env": {
        "SKETCHUP_HOST": "127.0.0.1",
        "SKETCHUP_PORT": "9876",
        "FLOW_CDP_URL": "http://127.0.0.1:9222",
        "FLOW_URL": "https://flow.google.com",
        "RENDER_OUTPUT_DIR": "D:/DuongDan/Den/ThuMuc/renders",
        "DEFAULT_MAX_CREDITS": "25"
      }
    }
  }
}
```

Dán khối `"sketchup-flow-render"` này vào file cấu hình MCP của công cụ bạn dùng:
- **Antigravity**: Cấu hình MCP Servers (`mcp_config.json`).
- **Claude Desktop**: `%APPDATA%\Claude\claude_desktop_config.json`.
- **Cursor**: `.cursor/mcp.json` hoặc Cursor Settings → MCP.

Khởi động lại AI Client (và khởi động lại SketchUp nếu SketchUp đã mở từ trước Bước 3).

---

## Bước 7: Kiểm tra kết nối & Render thử lần đầu

1. Mở một file mô hình kiến trúc/nội thất (`.skp`) trong SketchUp.
   - Kiểm tra nhanh trong SketchUp: vào **Extensions → Flow Render Bridge → Bridge Status**, phải báo `RUNNING on 127.0.0.1:9876`.
2. Trong AI Client, gõ lệnh kiểm tra:
   > *"Kiểm tra trạng thái `su_flow_status`"*
   - Cả `sketchup.connected: true` và `flow.state: "READY"` là thành công 100%!
3. Bắt đầu render đồng bộ 4 góc chuẩn:
   > *"Chụp 4 góc chuẩn của model SketchUp hiện tại và render đồng bộ qua Google Flow, bối cảnh đường phố Việt Nam nhiều cây xanh, sơn hiệu ứng nâu đất, lan can xám tối giản, cửa nhôm kính Xingfa."*
4. Sau khi render xong, mở file `renders/<ten_du_an>/compare.html` bằng trình duyệt để kéo thanh trượt **Before / After** và xem lưới đối chiếu 4 góc!

---

## Xử lý các lỗi thường gặp

| Hiện tượng | Nguyên nhân | Cách khắc phục |
| :--- | :--- | :--- |
| `Cannot connect to SketchUp Flow Render Bridge at 127.0.0.1:9876` | SketchUp chưa mở, chưa cài plugin hoặc chưa khởi động lại sau Bước 3 | Mở SketchUp → vào **Extensions → Flow Render Bridge → Start Bridge** |
| `Unknown RPC method: set_camera` | Máy đang chạy phiên bản `.rbz` cũ trước khi cập nhật | Chạy lại `setup-windows.bat` rồi tắt mở lại SketchUp |
| `AUTH_REQUIRED` hoặc `DISCONNECTED` ở Google Flow | Chưa mở Chrome bằng `start-chrome-flow.bat` hoặc chưa đăng nhập Google | Đóng các tab Flow bị lỗi, nhấp đúp `start-chrome-flow.bat` và đăng nhập lại |
| `JavaScript heap out of memory` khi build TypeScript | Máy đang mở nhiều phần mềm nặng | Đặt `$env:NODE_OPTIONS="--max-old-space-size=1024"` trước khi chạy `npm run build` |
