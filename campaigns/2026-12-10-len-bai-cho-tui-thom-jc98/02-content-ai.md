# Viết Bài bán hàng, Caption & SEO Chuẩn Đăng

> ⚠️ **CHỖ CẦN GIÁM ĐỐC CHÚ Ý & ĐIỀN THÊM:**
> - Cần điền **[CẦN ĐIỀN: link sản phẩm / CTA]** trước khi đăng.
> - Chưa có ID Fanpage thực tế; trong dữ liệu lưu bài đang dùng mã tạm `facebook_page` và `shopee_feed`, cần thay bằng ID được hệ thống đăng bài chấp nhận.
> - Ảnh trong kho là đường dẫn nội bộ, không phải URL `https://`; cần xác nhận công cụ đăng bài tải và hiển thị được ảnh.
> - Hai bài cần được duyệt tại Approval Center trước khi lên lịch ngày **10/12/2026**.

## 1. Căn cứ nội dung

- **Sản phẩm:** Túi thơm lavender — SKU SP-02.
- **Giá:** 19.000đ/2 túi.
- **Thông tin được phép nêu:** Hương thơm dịu; dùng treo tủ quần áo.
- **Từ khóa chính:** thơm quần áo.
- **Ảnh tham chiếu trong kho:** `/api/marketing/data/image?file=465609754_860296656309791_61145717419838-mxeerj6m-2409.jpg`
- Không bổ sung tuyên bố về thời gian lưu hương, khử mùi, thành phần, độ an toàn hoặc hiệu quả ngoài dữ liệu đã có.

## 2. Bài đăng đề xuất

### [POST-01] Facebook Fanpage

- **Thời gian đề xuất:** 10/12/2026, 10:30 (giờ Việt Nam).
- **Định dạng:** Ảnh sản phẩm + caption ngắn.
- **Tiêu đề:** Túi thơm lavender treo tủ quần áo

**Nội dung đăng:**

Tủ quần áo muốn thơm dịu thì thử túi thơm lavender nha 🌿  
19.000đ/2 túi, treo trong tủ là gọn ✅  
Xem sản phẩm tại: [CẦN ĐIỀN: link sản phẩm / CTA]

**Hashtag:** `#TuiThomLavender #ThomQuanAo`

**Concept ảnh:** Dùng ảnh thật của túi thơm làm ảnh chính; bố cục gọn, sản phẩm dễ nhìn. Có thể thêm dòng chữ nhỏ “19.000đ/2 túi” nếu ảnh được thiết kế lại, giữ đúng giá trong kho.

**Prompt thiết kế tham khảo:**  
“Thiết kế ảnh bài đăng Facebook bán túi thơm lavender, ưu tiên ảnh sản phẩm thật do shop cung cấp, bố cục sáng rõ và tối giản, không chỉnh sửa làm sai hình dáng sản phẩm. Thêm chữ tiếng Việt ‘Túi thơm lavender’ và ‘19.000đ/2 túi’, dễ đọc trên điện thoại. Không thêm công dụng, cam kết hay thông tin ngoài dữ liệu đã cung cấp.”

### [POST-02] Shopee Feed

- **Thời gian đề xuất:** 10/12/2026, 19:30 (giờ Việt Nam).
- **Định dạng:** Ảnh sản phẩm + caption ngắn.
- **Tiêu đề:** Túi thơm lavender — 19.000đ/2 túi

**Nội dung đăng:**

Túi thơm lavender hương dịu, treo tủ quần áo tiện lắm 🌿  
19.000đ/2 túi nha ✅  
Xem và đặt tại đây: [CẦN ĐIỀN: link sản phẩm / CTA]

**Hashtag:** `#TuiThomLavender #TuiThomTreoTu`

**Concept ảnh:** Dùng ảnh thật trong kho; ưu tiên khung hình vuông, sản phẩm nằm rõ ở vùng trung tâm. Giá có thể đặt trên ảnh nếu giữ nguyên “19.000đ/2 túi”.

**Prompt thiết kế tham khảo:**  
“Thiết kế ảnh vuông cho Shopee Feed giới thiệu túi thơm lavender bằng ảnh sản phẩm thật do shop cung cấp. Bố cục gọn, dễ đọc trên màn hình điện thoại; thêm chữ ‘Túi thơm lavender’ và ‘19.000đ/2 túi’. Không tự thêm thông tin về thời gian lưu hương, thành phần, khử mùi hoặc công dụng chưa được xác nhận.”

## 3. Lưu ý trước khi đưa vào lịch

- Thay các trường `[CẦN ĐIỀN: ...]` bằng link mua hàng chính xác của từng kênh.
- Kiểm tra ảnh nội bộ có tải được trong công cụ đăng bài; nếu không, cần tải lên ảnh hợp lệ rồi cập nhật đường dẫn.
- Thay `facebook_page` và `shopee_feed` bằng ID kênh thực tế trong hệ thống.
- Chỉ đưa bài vào lịch sau khi được duyệt tại Approval Center.

```json
[
  {
    "postCode": "POST-01",
    "fanpageId": "facebook_page",
    "platform": "facebook",
    "postStyle": "photo",
    "bgColor": "",
    "title": "Túi thơm lavender treo tủ quần áo",
    "body": "Tủ quần áo muốn thơm dịu thì thử túi thơm lavender nha 🌿\n19.000đ/2 túi, treo trong tủ là gọn ✅\nXem sản phẩm tại: [CẦN ĐIỀN: link sản phẩm / CTA]",
    "hashtags": "#TuiThomLavender #ThomQuanAo",
    "ctaLink": "[CẦN ĐIỀN: link sản phẩm / CTA]",
    "mediaUrls": [
      "/api/marketing/data/image?file=465609754_860296656309791_61145717419838-mxeerj6m-2409.jpg"
    ],
    "comments": []
  },
  {
    "postCode": "POST-02",
    "fanpageId": "shopee_feed",
    "platform": "shopee",
    "postStyle": "photo",
    "bgColor": "",
    "title": "Túi thơm lavender — 19.000đ/2 túi",
    "body": "Túi thơm lavender hương dịu, treo tủ quần áo tiện lắm 🌿\n19.000đ/2 túi nha ✅\nXem và đặt tại đây: [CẦN ĐIỀN: link sản phẩm / CTA]",
    "hashtags": "#TuiThomLavender #TuiThomTreoTu",
    "ctaLink": "[CẦN ĐIỀN: link sản phẩm / CTA]",
    "mediaUrls": [
      "/api/marketing/data/image?file=465609754_860296656309791_61145717419838-mxeerj6m-2409.jpg"
    ],
    "comments": []
  }
]
```
