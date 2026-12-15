# Phòng Phân Tích Đối Thủ & Reup Video An Toàn Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm phòng ban mới **Phân tích Đối thủ** (`competitor-intel`) trong khu vực Phòng ban của `my-office`, tích hợp nguồn **Apify** + **Meta Ad Library**, AI chấm điểm & lọc **Top 10 bài viết hot / chuyển đổi tốt nhất**, và luồng **Lưu & Reup Video (VD: video hoàn cảnh khó khăn)** bắt buộc ghi nguồn rõ ràng kèm **cổng kiểm tra bản quyền & chính sách Facebook bằng AI** trước khi cho phép đăng.

**Architecture:** Mở rộng `DIVISIONS` (`server/marketing/departments.mjs`) và sidebar trái (`src/office/ui/marketing.js`) với phòng ban `competitor-intel` gồm 2 tab chính: (1) **Săn Top 10 Bài Hot** (gọi Apify Actor + Meta Ad Library API, chuẩn hóa dữ liệu bài viết, xếp hạng & phân tích AI), (2) **Reup Video An Toàn** (lưu video + bắt buộc ghi nguồn, chạy AI kiểm duyệt bản quyền/chính sách FB trước khi mở khóa nút đăng lên Fanpage qua `publishPostNow` / `publisher.mjs`). Lưu cấu hình `apifyToken` trong `social/store.mjs` (hoặc `llmConfig`) và lưu danh sách video/bài đã lưu trong SQLite (`competitor_items` / `reup_queue`) để không mất dữ liệu khi reload.

**Tech Stack:** Node.js ESM, SQLite (`node:sqlite` trong `server/social/store.mjs`), Apify REST API (`api.apify.com/v2`), Meta Ad Library Graph API (`ads_archive`), `generateDeliverable` (AI phân tích & kiểm duyệt), Facebook Graph API Video Upload (`/{page_id}/videos`).

## Global Constraints

- **An toàn & tuân thủ:** Mọi bài reup **bắt buộc** có tên Page/tác giả gốc + link nguồn gốc; hệ thống tự động chèn dòng ghi nguồn (`Nguồn: ...`) vào caption trước khi đăng.
- **Cổng kiểm duyệt AI bắt buộc:** Nút **Đăng lên Fanpage** bị khóa (`disabled`) cho đến khi chạy kiểm tra AI và kết quả không nằm ở mức `NGUY CƠ CAO` (vi phạm bản quyền nặng, watermark chưa xử lý, hoặc nội dung phản cảm/kêu gọi quyên góp trái phép theo chính sách Facebook).
- **Bảo mật token:** `apifyToken` lưu ở server-side (SQLite/config), không trả token thô về frontend (chỉ trả trạng thái đã cấu hình + 4 ký tự cuối).
- **Không phụ thuộc trả phí bắt buộc:** Cho phép chạy bằng gói Free `$5/tháng` của Apify, và vẫn chạy được riêng **Meta Ad Library** (miễn phí 100%) nếu người dùng chưa nhập Apify Token.

## Review Focus

- `Apify Token` sai, hết credit (`$5`), hoặc Actor chạy timeout (> 60s) → trả thông báo lỗi rõ ràng tiếng Việt, không làm treo server hay mất dữ liệu đã lưu trước đó.
- `Meta Ad Library` yêu cầu User Access Token có quyền đọc quảng cáo công khai; nếu token hiện tại bị giới hạn quốc gia/loại quảng cáo (VD: chỉ trả về quảng cáo chính trị/xã hội hoặc cần xác minh) → hiển thị hướng dẫn rõ ràng và vẫn giữ kết quả từ Apify.
- Video tải về hoặc upload có dung lượng lớn (> 50MB) hoặc định dạng không hỗ trợ → kiểm tra kích thước & MIME type trước khi lưu/đăng lên Facebook.
- Video hoàn cảnh khó khăn / nhân văn có yếu tố nhạy cảm (trẻ em, bệnh tật, tai nạn, kêu gọi từ thiện) → AI kiểm duyệt phải cảnh báo rõ các quy tắc Facebook (không giật tít câu view phản cảm, không tự ý kêu gọi chuyển khoản cá nhân nếu không phải quỹ hợp pháp, giữ sự tôn trọng nhân vật).
- Người dùng sửa caption hoặc đổi link nguồn sau khi đã kiểm duyệt đạt → tự động reset trạng thái kiểm duyệt về `Chưa kiểm tra lại` và yêu cầu kiểm duyệt lại trước khi đăng.

---

### Task 1: Schema SQLite & API cấu hình nguồn Apify + Meta Ad Library

**Files:**
- Modify: `d:\vanphong ai\my-office\server\social\store.mjs`
- Modify: `d:\vanphong ai\my-office\server\marketing\agency.mjs`
- Modify: `d:\vanphong ai\my-office\server\index.mjs`

- [ ] **Step 1: Thêm bảng `competitor_sources`, `competitor_posts`, `reup_drafts` và cấu hình `apify_token` trong `store.mjs`**
  - Lưu danh sách bài đối thủ đã kéo về (từ Apify / Meta Ad Library) kèm điểm hot/chuyển đổi, và lưu các video reup nháp (nguồn gốc, video URL/file cục bộ, trạng thái kiểm duyệt AI `pending | pass | warn | block`, báo cáo kiểm duyệt).

- [ ] **Step 2: Thêm connector `server/social/competitor-intel.mjs`**
  - `fetchApifyFacebookPosts({ token, mode: 'pages' | 'search', targets, maxItems = 25 })`: Gọi Apify REST API (`run-sync-get-dataset-items`) cho `apify/facebook-posts-scraper` (theo URL Page) hoặc `facebook-search` (theo từ khóa chủ đề), chuẩn hóa về `{ externalId, pageName, url, message, mediaType, mediaUrl, likes, comments, shares, createdAt, source: 'apify' }`.
  - `fetchMetaAdLibrary({ accessToken, query, country = 'VN', limit = 25 })`: Gọi `GET /{version}/ads_archive` để lấy các mẫu quảng cáo đang chạy theo từ khóa/Page đối thủ (`ad_creative_bodies`, `ad_delivery_start_time`, `page_name`, `ad_snapshot_url`), tính số ngày chạy ads (chạy càng lâu càng chứng tỏ chuyển đổi tốt).

- [ ] **Step 3: Thêm route cấu hình & thu thập dữ liệu trong `server/index.mjs`**
  - `POST /api/competitor/config` (lưu `apifyToken` an toàn).
  - `POST /api/competitor/scan` (chạy quét Apify và/hoặc Meta Ad Library theo từ khóa/Page đối thủ, lưu vào DB).
  - `GET /api/competitor/state` (trả về trạng thái token, bài đã quét, Top 10, danh sách reup nháp).

- [ ] **Step 4: Kiểm tra cú pháp**
  - Chạy: `node --check server/social/store.mjs; node --check server/social/competitor-intel.mjs; node --check server/marketing/agency.mjs; node --check server/index.mjs`

---

### Task 2: AI xếp hạng Top 10 bài hot/chuyển đổi tốt & Cổng kiểm duyệt Reup Video

**Files:**
- Modify: `d:\vanphong ai\my-office\server\marketing\agency.mjs`
- Modify: `d:\vanphong ai\my-office\server\social\publisher.mjs`
- Modify: `d:\vanphong ai\my-office\server\index.mjs`

- [ ] **Step 1: Thêm `rankTopCompetitorPosts({ posts, niche })` trong `agency.mjs`**
  - Tính điểm thô (weighted engagement + số ngày chạy ads) để chọn ứng viên hàng đầu, sau đó gửi qua `generateDeliverable` (kèm bộ skill `marketing-skills/` SEO & Copywriting vừa cài) để AI chọn ra **Top 10 bài viết hot & chuyển đổi tốt nhất**, giải thích:
    - Vì sao bài này hot / có khả năng ra đơn hoặc giữ chân người xem cao.
    - Cấu trúc Hook – Thân bài – CTA học hỏi được.
    - Gợi ý 1 bản viết lại chuẩn SEO cho sản phẩm/ngách của mình.

- [ ] **Step 2: Thêm `auditReupVideo({ sourceUrl, sourceAuthor, caption, videoInfo })` trong `agency.mjs`**
  - Bắt buộc kiểm tra đủ `sourceAuthor` + `sourceUrl` (thiếu → chặn ngay).
  - Gửi thông tin video + nguồn + caption qua AI kiểm duyệt (`generateDeliverable`) với checklist 2 lớp:
    1. **Bản quyền & Nguồn:** Có nhắc tên/link tác giả gốc chưa? Có dấu hiệu watermark nền tảng khác (TikTok/Douyin/CapCut) hoặc reup nguyên xi không biến đổi không? Có nhạc bản quyền cần tắt/thay không?
    2. **Chính sách Facebook (đặc biệt nội dung hoàn cảnh khó khăn / nhân văn):** Có vi phạm quy định hình ảnh phản cảm/bạo lực/khai thác nỗi đau quá mức không? Có dấu hiệu kêu gọi quyên góp trái phép hay câu tương tác spam (`comment số 1...`) không?
  - Trả về JSON/Markdown chuẩn hóa: `{ verdict: 'pass' | 'warn' | 'block', reasons: [], fixes: [], safeCaption }`.

- [ ] **Step 3: Hỗ trợ đăng Video kèm ghi nguồn lên Fanpage trong `publisher.mjs` & route `/api/competitor/reup/*`**
  - Thêm `publishFacebookVideo({ fanpage, videoUrl, localFilePath, description })` gọi `/{page_id}/videos` của Graph API.
  - Route `POST /api/competitor/reup/save`, `POST /api/competitor/reup/audit`, `POST /api/competitor/reup/publish` (từ chối `400` nếu chưa kiểm duyệt hoặc `verdict === 'block'`, hoặc thiếu ghi nguồn).

---

### Task 3: Giao diện Phòng Phân Tích Đối Thủ & Reup Video trong `my-office`

**Files:**
- Modify: `d:\vanphong ai\my-office\server\marketing\departments.mjs`
- Create: `d:\vanphong ai\my-office\src\office\ui\competitor-ui.js`
- Modify: `d:\vanphong ai\my-office\src\office\ui\marketing.js`
- Modify: `d:\vanphong ai\my-office\src\styles\marketing.css`

- [ ] **Step 1: Đăng ký phòng ban thứ 3 (`competitor-intel` · "Phân tích Đối thủ") trong `departments.mjs` và `marketing.js`**
  - Sidebar trái thêm mục **Phân tích Đối thủ** với 2 tab:
    1. **Top 10 Bài Hot** (`apify` + `Meta Ad Library`)
    2. **Reup Video An Toàn** (Kho video đã lưu + Kiểm duyệt & Đăng)

- [ ] **Step 2: Xây dựng `src/office/ui/competitor-ui.js` theo phong cách Veltra**
  - **Tab 1 (`Top 10 Bài Hot`):**
    - Ô nhập `Apify API Token` (ẩn/lưu an toàn) + checkbox chọn nguồn (`Apify` / `Meta Ad Library`) + ô nhập từ khóa chủ đề hoặc danh sách link Page đối thủ + nút **Quét & AI Xếp Hạng Top 10**.
    - Bảng/danh sách **Top 10 bài nổi bật nhất** đánh số `#1 → #10`, hiển thị điểm chuyển đổi, lượt thích/cmt/share hoặc số ngày chạy ads, nhận xét AI, nút **Viết lại chuẩn SEO** (đưa sang Tự đăng) và nút **Lưu để Reup**.
  - **Tab 2 (`Reup Video An Toàn`):**
    - Form lưu video mới (dán link video hoặc chọn từ bài đã lưu / upload file video) + **2 ô bắt buộc: Tên Page/Tác giả gốc & Link bài gốc**.
    - Ô soạn caption (tự động gắn dòng `Nguồn: ...`).
    - Nút **AI Kiểm tra Bản quyền & Chính sách FB** → hiển thị huy hiệu màu (`An toàn để đăng` xanh / `Cần chỉnh sửa` vàng / `Nguy cơ cao - Chặn đăng` đỏ) kèm từng lỗi cụ thể & gợi ý caption an toàn.
    - Chọn Fanpage đích + nút **Đăng Video Reup** (chỉ mở khóa khi đã qua bước kiểm duyệt đạt).

- [ ] **Step 3: Kiểm tra tổng thể**
  - Chạy: `node --check` cho tất cả file server + `npm.cmd run typecheck` + `npm.cmd run build`.
  - Khởi động lại server `localhost:4310` và kiểm tra luồng API `GET /api/competitor/state`.
