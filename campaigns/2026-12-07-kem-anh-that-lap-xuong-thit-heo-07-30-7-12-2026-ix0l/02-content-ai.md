# Viết Bài bán hàng, Caption & SEO Chuẩn Đăng

> ⚠️ **CHỖ CẦN GIÁM ĐỐC CHÚ Ý & ĐIỀN THÊM:**
> - Link mua hàng chưa có: **[CẦN ĐIỀN: link sản phẩm / CTA]**. Bài có thể duyệt nội dung trước, nhưng cần bổ sung link hoặc CTA phù hợp trên từng kênh trước khi đăng.
> - Lịch 07:30 ngày 7/12/2026 đã qua theo thông tin điều phối. Cần xác nhận **[CẦN ĐIỀN: ngày đăng mới]**.
> - Giá trong kho là **79.000đ/1 gói**; vui lòng kiểm tra giá và tồn kho trước khi xuất bản. Không thêm ưu đãi hoặc thông tin sản phẩm chưa được xác nhận.

## 1. Thông tin nội dung

- **Sản phẩm:** Lạp xưởng thịt heo
- **SKU:** SP-01
- **Giá theo kho:** 79.000đ/1 gói
- **Thông tin được phép nêu:** Chiên hoặc hấp; kho ghi chú “ăn nhứt nách”.
- **Từ khóa chính:** tết lạp xưởng
- **Định dạng:** Bài ngắn giới thiệu một sản phẩm, kèm ảnh thật.
- **Giọng văn:** Ngắn gọn, đời thường kiểu Shop; 2–4 câu, giá rõ, có emoji.
- **Ảnh thật:** `/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg`
- **Số bài:** 4 bài, mỗi bài điều chỉnh theo một kênh được chọn.

## 2. Bài đăng theo từng kênh

### [POST-01] TikTok Shop

**Định dạng:** Ảnh sản phẩm  
**Caption:**

🔥 Lạp xưởng thịt heo, **79k/1 gói** nha! Chiên hoặc hấp lên ăn nhứt nách 😋  
Muốn ăn dịp Tết thì ghé xem sản phẩm ở đây 👇 [CẦN ĐIỀN: link sản phẩm / CTA]  
#LapXuong #LapXuongHeo #TetLapXuong

**CTA:** [CẦN ĐIỀN: link sản phẩm / CTA]

### [POST-02] Shopee Feed

**Định dạng:** Ảnh sản phẩm  
**Caption:**

💥 Lạp xưởng thịt heo **79k/1 gói**. Chiên hoặc hấp đều được, ăn nhứt nách luôn 😋  
Xem sản phẩm tại đây 👇 [CẦN ĐIỀN: link sản phẩm / CTA]  
#LapXuongThitHeo #LapXuong #TetLapXuong

**CTA:** [CẦN ĐIỀN: link sản phẩm / CTA]

### [POST-03] Facebook

**Định dạng:** Ảnh sản phẩm  
**Caption:**

🔥 Lạp xưởng thịt heo **79k/1 gói** nha cả nhà! Chiên hoặc hấp lên ăn nhứt nách 😋  
Muốn xem sản phẩm thì bấm đây nè 👇 [CẦN ĐIỀN: link sản phẩm / CTA]  
#LapXuong #LapXuongThitHeo #TetLapXuong

**CTA:** [CẦN ĐIỀN: link sản phẩm / CTA]

### [POST-04] Pancake

**Định dạng:** Ảnh sản phẩm  
**Caption:**

✅ Lạp xưởng thịt heo **79k/1 gói**. Chiên hoặc hấp lên ăn nhứt nách nha 😋  
Xem hoặc đặt hàng tại đây 👇 [CẦN ĐIỀN: link sản phẩm / CTA]  
#LapXuong #LapXuongHeo #TetLapXuong

**CTA:** [CẦN ĐIỀN: link sản phẩm / CTA]

## 3. Ghi chú trước khi duyệt đăng

- Đính kèm ảnh thật của SP-01 cho từng bài; kiểm tra ảnh hiển thị đúng sản phẩm trước khi duyệt.
- Thay phần **[CẦN ĐIỀN: link sản phẩm / CTA]** bằng liên kết hoặc lời kêu gọi phù hợp với từng nền tảng.
- Xác nhận ngày đăng mới và kiểm tra lại giá, tồn kho trước khi đưa vào lịch.
- Nội dung không nêu ưu đãi, nguồn gốc, thành phần, hạn sử dụng, chính sách đổi trả hoặc cam kết giao hàng vì kho chưa có thông tin xác nhận.

```json
[
  {
    "postCode": "POST-01",
    "fanpageId": "TikTok Shop",
    "platform": "tiktok_shop",
    "postStyle": "photo",
    "bgColor": "",
    "title": "Lạp xưởng thịt heo 79k/1 gói",
    "body": "🔥 Lạp xưởng thịt heo, 79k/1 gói nha! Chiên hoặc hấp lên ăn nhứt nách 😋\nMuốn ăn dịp Tết thì ghé xem sản phẩm ở đây 👇 [CẦN ĐIỀN: link sản phẩm / CTA]",
    "hashtags": "#LapXuong #LapXuongHeo #TetLapXuong",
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
    "title": "Lạp xưởng thịt heo 79k/1 gói",
    "body": "💥 Lạp xưởng thịt heo 79k/1 gói. Chiên hoặc hấp đều được, ăn nhứt nách luôn 😋\nXem sản phẩm tại đây 👇 [CẦN ĐIỀN: link sản phẩm / CTA]",
    "hashtags": "#LapXuongThitHeo #LapXuong #TetLapXuong",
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
    "title": "Lạp xưởng thịt heo 79k/1 gói",
    "body": "🔥 Lạp xưởng thịt heo 79k/1 gói nha cả nhà! Chiên hoặc hấp lên ăn nhứt nách 😋\nMuốn xem sản phẩm thì bấm đây nè 👇 [CẦN ĐIỀN: link sản phẩm / CTA]",
    "hashtags": "#LapXuong #LapXuongThitHeo #TetLapXuong",
    "ctaLink": "[CẦN ĐIỀN: link sản phẩm / CTA]",
    "mediaUrls": ["/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg"],
    "comments": []
  },
  {
    "postCode": "POST-04",
    "fanpageId": "Pancake",
    "platform": "facebook",
    "postStyle": "photo",
    "bgColor": "",
    "title": "Lạp xưởng thịt heo 79k/1 gói",
    "body": "✅ Lạp xưởng thịt heo 79k/1 gói. Chiên hoặc hấp lên ăn nhứt nách nha 😋\nXem hoặc đặt hàng tại đây 👇 [CẦN ĐIỀN: link sản phẩm / CTA]",
    "hashtags": "#LapXuong #LapXuongHeo #TetLapXuong",
    "ctaLink": "[CẦN ĐIỀN: link sản phẩm / CTA]",
    "mediaUrls": ["/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg"],
    "comments": []
  }
]
```
