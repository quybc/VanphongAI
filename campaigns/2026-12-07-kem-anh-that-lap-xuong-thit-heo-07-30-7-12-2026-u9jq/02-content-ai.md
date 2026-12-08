# Viết Bài bán hàng, Caption & SEO Chuẩn Đăng

> ⚠️ **CHỖ CẦN GIÁM ĐỐC CHÚ Ý & ĐIỀN THÊM:**
> - Link sản phẩm chưa có. Điền [CẦN ĐIỀN: link sản phẩm / CTA] trước khi đăng bài có dẫn khách sang trang mua hàng.
> - Pancake được xem là công cụ quản lý/điều phối; xác nhận khả năng đăng trực tiếp lên kênh dự kiến trước khi lên lịch.
> - Kiểm tra ảnh thật và tồn kho trước khi duyệt. Giá trong kho: **79.000đ/1 gói**.

## 1. Căn cứ triển khai

- **Sản phẩm:** Lạp xưởng thịt heo — SKU SP-01.
- **Thông tin được dùng:** 79.000đ/1 gói; có thể chiên hoặc hấp.
- **Từ khóa brief:** “tết lạp xưởng”. Dùng tự nhiên trong hashtag; không ngụ ý ưu đãi hay quy cách đặc biệt dịp Tết.
- **Ảnh thật:** `/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg`
- **Giọng văn:** Ngắn gọn, đời thường kiểu shop; không thêm thông tin về thành phần, xuất xứ, trọng lượng, hạn dùng hay chính sách chưa có trong kho.
- **Số lượng:** 4 nội dung riêng theo kênh được chọn. Bài Pancake là bản dùng để điều phối; cần xác nhận khả năng đăng trực tiếp.

## 2. Bài đăng theo kênh

### [POST-01] TikTok Shop

**Tiêu đề:** Lạp xưởng thịt heo 79k

**Caption:**

🔥 Lạp xưởng thịt heo 79.000đ/1 gói, chiên hoặc hấp lên ăn nhứt nách 😋  
Xem sản phẩm tại link bên dưới nha 👇

**Hashtag:** #LapXuongThitHeo #TetLapXuong

**CTA:** [CẦN ĐIỀN: link sản phẩm / CTA]

**Ảnh:** Ảnh thật SP-01 trong kho sản phẩm.

### [POST-02] Shopee Feed

**Tiêu đề:** Lạp xưởng thịt heo — 79.000đ/1 gói

**Caption:**

✅ Lạp xưởng thịt heo, 79.000đ/1 gói.  
Chiên hoặc hấp đều ngon nha 😋 Xem sản phẩm tại link 👇

**Hashtag:** #LapXuongThitHeo #TetLapXuong

**CTA:** [CẦN ĐIỀN: link sản phẩm / CTA]

**Ảnh:** Ảnh thật SP-01 trong kho sản phẩm.

### [POST-03] Facebook

**Tiêu đề:** Lạp xưởng thịt heo 79k/gói

**Caption:**

🔥 Lạp xưởng thịt heo 79.000đ/1 gói nè! Chiên hoặc hấp lên ăn nhứt nách 😋  
Xem sản phẩm tại link bên dưới nha 👇

**Hashtag:** #LapXuongThitHeo #TetLapXuong

**CTA:** [CẦN ĐIỀN: link sản phẩm / CTA]

**Ảnh:** Ảnh thật SP-01 trong kho sản phẩm.

### [POST-04] Pancake — bản điều phối

**Tiêu đề:** Lạp xưởng thịt heo — nội dung điều phối

**Nội dung:**

⚡ Lạp xưởng thịt heo 79.000đ/1 gói, chiên hoặc hấp lên ăn nhứt nách 😋  
Cần mua thì xem link nha 👇

**Hashtag:** #LapXuongThitHeo #TetLapXuong

**CTA:** [CẦN ĐIỀN: link sản phẩm / CTA]

**Ảnh:** Ảnh thật SP-01 trong kho sản phẩm.

## 3. Ghi chú duyệt và đăng

- Duyệt nội dung và ảnh tại Approval Center trước khi xuất bản.
- Đối chiếu giá **79.000đ/1 gói** và tồn kho hiện tại trước khi lên lịch.
- Chưa có dữ liệu hiệu quả theo khung giờ; lịch đăng nên được xem là thử nghiệm, không phải “giờ vàng” đã xác nhận.
- Không bổ sung ưu đãi, phí giao hàng, cam kết hay thông tin sản phẩm khác khi chưa được xác nhận.

## 4. Dữ liệu bài viết để lưu vào Approval Center & Content Calendar

```json
[
  {
    "postCode": "POST-01",
    "fanpageId": "TikTok Shop",
    "platform": "tiktok_shop",
    "postStyle": "photo",
    "bgColor": "",
    "title": "Lạp xưởng thịt heo 79k",
    "body": "🔥 Lạp xưởng thịt heo 79.000đ/1 gói, chiên hoặc hấp lên ăn nhứt nách 😋\nXem sản phẩm tại link bên dưới nha 👇",
    "hashtags": "#LapXuongThitHeo #TetLapXuong",
    "ctaLink": "[CẦN ĐIỀN: link sản phẩm / CTA]",
    "mediaUrls": ["/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg"],
    "comments": []
  },
  {
    "postCode": "POST-02",
    "fanpageId": "Shopee",
    "platform": "shopee",
    "postStyle": "photo",
    "bgColor": "",
    "title": "Lạp xưởng thịt heo — 79.000đ/1 gói",
    "body": "✅ Lạp xưởng thịt heo, 79.000đ/1 gói.\nChiên hoặc hấp đều ngon nha 😋 Xem sản phẩm tại link 👇",
    "hashtags": "#LapXuongThitHeo #TetLapXuong",
    "ctaLink": "[CẦN ĐIỀN: link sản phẩm / CTA]",
    "mediaUrls": ["/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg"],
    "comments": []
  },
  {
    "postCode": "POST-03",
    "fanpageId": "Facebook",
    "platform": "facebook",
    "postStyle": "photo",
    "bgColor": "",
    "title": "Lạp xưởng thịt heo 79k/gói",
    "body": "🔥 Lạp xưởng thịt heo 79.000đ/1 gói nè! Chiên hoặc hấp lên ăn nhứt nách 😋\nXem sản phẩm tại link bên dưới nha 👇",
    "hashtags": "#LapXuongThitHeo #TetLapXuong",
    "ctaLink": "[CẦN ĐIỀN: link sản phẩm / CTA]",
    "mediaUrls": ["/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg"],
    "comments": []
  },
  {
    "postCode": "POST-04",
    "fanpageId": "Pancake",
    "platform": "pancake",
    "postStyle": "photo",
    "bgColor": "",
    "title": "Lạp xưởng thịt heo — nội dung điều phối",
    "body": "⚡ Lạp xưởng thịt heo 79.000đ/1 gói, chiên hoặc hấp lên ăn nhứt nách 😋\nCần mua thì xem link nha 👇",
    "hashtags": "#LapXuongThitHeo #TetLapXuong",
    "ctaLink": "[CẦN ĐIỀN: link sản phẩm / CTA]",
    "mediaUrls": ["/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg"],
    "comments": []
  }
]
```
