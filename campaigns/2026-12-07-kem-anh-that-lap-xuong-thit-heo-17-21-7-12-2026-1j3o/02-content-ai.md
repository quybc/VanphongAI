# Viết Bài bán hàng, Caption & SEO Chuẩn Đăng

> ⚠️ **CHỖ CẦN GIÁM ĐỐC CHÚ Ý & ĐIỀN THÊM:**
> - Điền **[CẦN ĐIỀN: link sản phẩm / CTA]** trước khi đăng; kho chưa có link đặt hàng.
> - Kho ghi đơn vị giá là “1 phần”, phần mô tả ghi “1 gói”. Nội dung dưới đây giữ nguyên giá **79.000đ** và không nêu đơn vị đóng gói; cần xác nhận cách gọi trước khi đăng.
> - Ảnh sản phẩm có đường dẫn nội bộ dạng `/api/...`, không phải URL công khai `https://...`. Cần kiểm tra ảnh tải được và hiển thị đúng trên từng kênh trước khi xuất bản.
> - Lịch đăng chưa được xác nhận. Các bài dưới đây là nội dung dự thảo để đưa vào Approval Center, chưa phải lịch đăng đã duyệt.

## Thông tin triển khai

| Kênh | Mã bài | Định dạng | Nội dung chính |
|---|---|---|---|
| TikTok Shop | POST-01 | Ảnh thật | Tên món, giá, cách chế biến |
| Shopee | POST-02 | Ảnh thật | Tên món, giá, cách chế biến |
| Facebook | POST-03 | Ảnh thật | Tên món, giá, cách chế biến |
| Pancake | POST-04 | Ảnh thật | Tên món, giá, cách chế biến |

**Căn cứ nội dung:** Kho sản phẩm SP-01 ghi nhận giá 79.000đ, có thể chiên hoặc hấp; ảnh thật được cung cấp trong Brief. Từ khóa và hashtag là đề xuất theo tên sản phẩm, chưa có dữ liệu hiệu suất tìm kiếm.

## Nội dung sẵn sàng duyệt

### [POST-01] TikTok Shop

🔥 Lạp xưởng thịt heo giá **79.000đ** nha! Chiên hoặc hấp lên ăn nhứt nách luôn 😋 Xem sản phẩm tại link bên dưới 👇  
**Hashtag:** #LapXuongThitHeo #LapXuongChien #LapXuongHap

### [POST-02] Shopee

🔥 Lạp xưởng thịt heo **79.000đ** — chiên hoặc hấp đều được nha 😋 Bấm xem sản phẩm để đặt hàng 👇  
**Hashtag:** #LapXuongThitHeo #LapXuong

### [POST-03] Facebook

🔥 Lạp xưởng thịt heo giá **79.000đ** nha cả nhà! Chiên hoặc hấp lên ăn nhứt nách 😋 Link xem và đặt hàng ở đây 👇  
**Hashtag:** #LapXuongThitHeo #MonNgon

### [POST-04] Pancake

🔥 Lạp xưởng thịt heo **79.000đ** nha! Chiên hoặc hấp đều ngon miệng 😋 Xem sản phẩm tại link bên dưới 👇  
**Hashtag:** #LapXuongThitHeo #LapXuong

## Lịch đăng đề xuất

Chưa có lịch đăng đã xác nhận. Đưa từng bài vào Approval Center và chỉ lên lịch sau khi điền link sản phẩm, xác nhận đơn vị bán và kiểm tra ảnh hiển thị trên từng kênh.

## Dữ liệu lưu Approval Center & Content Calendar

```json
[
  {
    "postCode": "POST-01",
    "fanpageId": "TikTok Shop",
    "platform": "tiktok",
    "postStyle": "photo",
    "bgColor": "",
    "title": "Lạp xưởng thịt heo 79.000đ",
    "body": "🔥 Lạp xưởng thịt heo giá 79.000đ nha! Chiên hoặc hấp lên ăn nhứt nách luôn 😋 Xem sản phẩm tại link bên dưới 👇",
    "hashtags": "#LapXuongThitHeo #LapXuongChien #LapXuongHap",
    "ctaLink": "[CẦN ĐIỀN: link sản phẩm / CTA]",
    "mediaUrls": [
      "/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg"
    ],
    "comments": []
  },
  {
    "postCode": "POST-02",
    "fanpageId": "Shopee",
    "platform": "shopee",
    "postStyle": "photo",
    "bgColor": "",
    "title": "Lạp xưởng thịt heo 79.000đ",
    "body": "🔥 Lạp xưởng thịt heo 79.000đ — chiên hoặc hấp đều được nha 😋 Bấm xem sản phẩm để đặt hàng 👇",
    "hashtags": "#LapXuongThitHeo #LapXuong",
    "ctaLink": "[CẦN ĐIỀN: link sản phẩm / CTA]",
    "mediaUrls": [
      "/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg"
    ],
    "comments": []
  },
  {
    "postCode": "POST-03",
    "fanpageId": "Facebook",
    "platform": "facebook",
    "postStyle": "photo",
    "bgColor": "",
    "title": "Lạp xưởng thịt heo 79.000đ",
    "body": "🔥 Lạp xưởng thịt heo giá 79.000đ nha cả nhà! Chiên hoặc hấp lên ăn nhứt nách 😋 Link xem và đặt hàng ở đây 👇",
    "hashtags": "#LapXuongThitHeo #MonNgon",
    "ctaLink": "[CẦN ĐIỀN: link sản phẩm / CTA]",
    "mediaUrls": [
      "/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg"
    ],
    "comments": []
  },
  {
    "postCode": "POST-04",
    "fanpageId": "Pancake",
    "platform": "pancake",
    "postStyle": "photo",
    "bgColor": "",
    "title": "Lạp xưởng thịt heo 79.000đ",
    "body": "🔥 Lạp xưởng thịt heo 79.000đ nha! Chiên hoặc hấp đều ngon miệng 😋 Xem sản phẩm tại link bên dưới 👇",
    "hashtags": "#LapXuongThitHeo #LapXuong",
    "ctaLink": "[CẦN ĐIỀN: link sản phẩm / CTA]",
    "mediaUrls": [
      "/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg"
    ],
    "comments": []
  }
]
```
