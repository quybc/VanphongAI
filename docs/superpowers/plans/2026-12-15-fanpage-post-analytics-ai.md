# Fanpage Post Analytics & AI Improvement Advisor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nâng cấp màn hình **Hiệu quả** (`Phòng Tự Đăng Bài / Báo cáo & Nhật ký`) để người dùng chọn trực tiếp Fanpage → tải & lọc các bài viết trên Page → chọn 1 bài viết → xem chỉ số hiệu quả thực tế từ Facebook Graph API + nhận **đánh giá & phương án cải thiện cụ thể từ AI** (kèm gợi ý viết lại hook/caption/CTA).

**Architecture:** Tái sử dụng tối đa hạ tầng sẵn có: `fetchFacebookPagePosts` + `fetchOfficialMetrics` trong `server/social/publisher.mjs`, `generateDeliverable` + `llmConfig` trong `server/marketing/agency.mjs`, và giao diện Veltra trong `src/office/ui/social-auto.js` + `src/styles/marketing.css`. Thêm 1 endpoint backend `POST /api/social/fanpages/posts/analyze` kéo chỉ số trực tiếp cho `externalPostId` bất kỳ của Page rồi gọi AI phân tích dựa trên nội dung bài viết + chỉ số thật.

**Tech Stack:** Node.js (ESM), Facebook Graph API (`fetchOfficialMetrics`, `fetchFacebookPagePosts`), existing `generateDeliverable` LLM wrapper, Vanilla DOM (`el`, `withIcon`), CSS Veltra tokens.

## Global Constraints

- Không phá vỡ luồng `Hiệu quả từng bài đã xuất bản` và `Nhật ký hoạt động` hiện có.
- Không thêm dependency ngoài; tái sử dụng `fetchOfficialMetrics`, `fetchFacebookPagePosts`, `generateDeliverable`.
- Tránh gọi AI khi chưa kéo được chỉ số hoặc bài viết không tồn tại; luôn hiển thị thông báo lỗi rõ ràng nếu token Facebook hết hạn hoặc chưa cấu hình API AI.

## Review Focus

- Fanpage chưa có `access_token` hoặc token hết hạn (`code 190`) → trả về lỗi tiếng Việt rõ ràng và cập nhật trạng thái tài khoản.
- Bài viết mới đăng có `impressions = 0` hoặc chưa có quyền `read_insights` → `fetchOfficialMetrics` vẫn trả `likes/comments/shares`, AI vẫn đánh giá được nội dung và ghi chú phần chỉ số bị thiếu thay vì crash.
- Bài viết không có chữ (chỉ có ảnh/video) → prompt gửi AI xử lý an toàn với `(Bài viết không có nội dung chữ)`.
- Người dùng chuyển đổi giữa nhiều Page hoặc lọc từ khóa → reset bài đang chọn và kết quả phân tích cũ để tránh hiển thị nhầm bài.
- Chưa cấu hình LLM API key (`llmConfig`) → vẫn hiển thị đầy đủ chỉ số Facebook đã kéo về và báo rõ cần cấu hình API AI để chạy phần gợi ý cải thiện.

---

### Task 1: Backend kéo chỉ số & AI đánh giá bài viết bất kỳ của Fanpage

**Files:**
- Modify: `d:\vanphong ai\my-office\server\marketing\agency.mjs`
- Modify: `d:\vanphong ai\my-office\server\index.mjs`

- [ ] **Step 1: Thêm `analyzeFanpagePost({ fanpageId, externalPostId, message, createdTime, permalinkUrl })` trong `server/marketing/agency.mjs`**
  - Kiểm tra `fanpage = store.getFanpageSecret(fanpageId)` (bắt buộc có `access_token`).
  - Gọi `fetchOfficialMetrics({ post: { externalPostId }, fanpage })` để lấy `{ impressions, reach, likes, comments, shares, clicks }`.
  - Tạo prompt ngắn gọn cho `generateDeliverable({ config: llmConfig, dept: { id: 'analytics', name: 'Analytics AI', shortName: 'Analytics' }, systemPrompt, userPrompt, brief: { title: 'Đánh giá bài viết Fanpage' } })` yêu cầu trả về cấu trúc rõ ràng:
    1. **Đánh giá tổng quan** (điểm mạnh / điểm yếu dựa trên nội dung + tỷ lệ tương tác thực tế).
    2. **3–5 phương án cải thiện cụ thể** (Hook mở đầu, Cấu trúc/độ dài, CTA chốt đơn/comment, Thời điểm & định dạng).
    3. **Gợi ý 1–2 mẫu caption viết lại tối ưu hơn**.
  - Nếu gọi LLM lỗi hoặc chưa có key, vẫn trả `ok: true` kèm `metrics` và `aiError` để UI hiển thị số liệu.
  - Export `analyzeFanpagePost` trong object trả về của `agency.mjs`.

- [ ] **Step 2: Thêm route `POST /api/social/fanpages/posts/analyze` trong `server/index.mjs`**
  - Đặt trong block `POST /api/social/`, gọi `await marketing.analyzeFanpagePost(b || {})` và trả JSON `200` / `400`.

- [ ] **Step 3: Kiểm tra cú pháp server**
  - Chạy: `node --check server/marketing/agency.mjs; node --check server/index.mjs`
  - Kỳ vọng: Exit code `0`.

---

### Task 2: Giao diện chọn Page → lọc bài viết → xem chỉ số & phân tích AI ở tab Hiệu quả

**Files:**
- Modify: `d:\vanphong ai\my-office\src\office\ui\social-auto.js`
- Modify: `d:\vanphong ai\my-office\src\styles\marketing.css`

- [ ] **Step 1: Truyền `apiGet` vào `renderReportsAndLogs` (từ `marketing.js`)**
  - Kiểm tra chỗ gọi `renderReportsAndLogs` trong `src/office/ui/marketing.js` và truyền thêm `apiGet` (hoặc dùng `fetch` helper chung).

- [ ] **Step 2: Thêm khối `Phân tích bài viết Fanpage bằng AI` lên đầu `renderReportsAndLogs` trong `social-auto.js`**
  - Chọn Fanpage (`select` các Page Facebook đã kết nối) + ô lọc từ khóa + nút **Tải bài viết của Page** (`GET /api/social/fanpages/posts`).
  - Danh sách bài viết cho phép tích chọn **1 bài** (radio + highlight `.is-sel`, tái sử dụng pattern `.mkt-page-post--pick` ở `marketing.css`).
  - Nút hành động chính: **Xem hiệu quả & Đánh giá AI** (`btn btn--confirm`).
  - Khung kết quả phân tích (2 phần rõ ràng):
    - Hàng **chỉ số thực tế** (`Hiển thị`, `Reach`, `Thích`, `Bình luận`, `Chia sẻ`, `Click`, kèm tỷ lệ tương tác `(likes+comments+shares)/reach` nếu `reach > 0`).
    - Khối **Đánh giá & Phương án cải thiện từ AI** (render Markdown gọn đẹp bằng `mdBlocks` / format rõ ràng, kèm nút **Copy gợi ý** hoặc **Áp dụng vào Tự đăng**).

- [ ] **Step 3: Bổ sung style gọn cho khung phân tích AI trong `src/styles/marketing.css`**
  - Style `.mkt-ai-analysis` (card nền `#f8faff` viền `#c7d2fe` theo Veltra, chữ tối rõ nét).

- [ ] **Step 4: Kiểm tra build & typecheck**
  - Chạy: `npm.cmd run typecheck; npm.cmd run build`
  - Kỳ vọng: Exit code `0`, không lỗi TypeScript hay build.
