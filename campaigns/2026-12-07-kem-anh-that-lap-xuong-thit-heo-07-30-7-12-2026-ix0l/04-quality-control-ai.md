# Kiểm tra Chất lượng Nội dung, Hình ảnh & Rà soát Lỗi

> ⚠️ **CHỖ CẦN GIÁM ĐỐC CHÚ Ý & ĐIỀN THÊM:**
> - **Chưa đủ điều kiện lên lịch:** link sản phẩm/CTA còn thiếu; nội dung Pancake và `[POST-05]` không có trong dữ liệu được cung cấp.
> - Kho xác nhận giá **79.000đ/1 gói**, giá vốn **55.000đ**, tồn kho ghi nhận **100**; cần đối chiếu lại giá và tồn kho ngay trước khi đăng.
> - Nội dung chữ trên ảnh chưa xuất hiện trong phần thiết kế được cung cấp, nên chưa thể xác nhận khớp caption. Cần kiểm tra ảnh thật và bản thiết kế cuối trong Approval Center.
> - Xác nhận ngày đăng mới: **[CẦN ĐIỀN: ngày đăng mới]**. Không thể xác nhận lịch chỉ từ thông tin hiện có.

## 1. Kết luận rà soát

**Chưa bài nào đủ điều kiện lên lịch.** Các caption `[POST-01]` đến `[POST-03]` nhìn chung dùng đúng tên sản phẩm, giá và cách chế biến theo kho; không thấy cam kết y tế hoặc giảm cân quá đà. Tuy nhiên, link/CTA chưa hoàn chỉnh, chữ trên ảnh chưa kiểm chứng và các bài còn thiếu chưa thể rà soát.

**Lỗi cần xử lý trước khi duyệt đăng:**
- Thay placeholder `[CẦN ĐIỀN: link sản phẩm / CTA]` bằng link/CTA thật, đúng sản phẩm và đúng kênh.
- Bổ sung caption Pancake và nội dung `[POST-05]`, hoặc xác nhận chỉ triển khai bốn bài và bỏ mã `[POST-05]`.
- Đối chiếu chữ trên ảnh với caption, nhất là tên sản phẩm và giá.
- Xác nhận lịch đăng mới; thông tin hiện tại không đủ để xác định ngày đăng đã qua hay chưa.

## 2. Bảng kiểm tra từng mã bài

| Mã bài | Chính tả & ngữ pháp | Khớp giá & ưu đãi Kho Dữ Liệu | Từ cấm / rủi ro chính sách | Chữ trên ảnh khớp caption | Link / CTA | Kết luận |
|---|---|---|---|---|---|---|
| `[POST-01]` TikTok Shop | Câu ngắn, dễ hiểu. “ăn nhứt nách” là cách nói khẩu ngữ theo ghi chú sản phẩm, nhưng hơi cường điệu; có thể giữ nếu đúng giọng shop. | “79k/1 gói” khớp giá kho **79.000đ/1 gói**. Không nêu ưu đãi. | Không có cam kết y tế/giảm cân. “Muốn ăn dịp Tết” có thể không phù hợp thời điểm đăng hoặc làm bài thiếu tự nhiên nếu không phải mùa Tết. | **Chưa xác minh:** chưa có bản chữ trên ảnh cuối để đối chiếu. | Placeholder chưa phải link/CTA có thể dùng. | **CẦN SỬA** |
| `[POST-02]` Shopee Feed | Dễ hiểu. “ăn nhứt nách luôn” mang tính cảm thán; nên cân nhắc câu mô tả trung tính hơn nếu muốn giảm mức cường điệu. | “79k/1 gói” khớp kho. Không có ưu đãi tự tạo. | Không có cam kết y tế/giảm cân. Không thấy từ cấm rõ ràng trong caption được cung cấp. | **Chưa xác minh:** chưa có bản chữ trên ảnh cuối để đối chiếu. | Placeholder chưa phải link/CTA có thể dùng. | **CẦN SỬA** |
| `[POST-03]` Facebook | Tự nhiên, dễ đọc. “nha cả nhà” phù hợp văn phong shop. | “79k/1 gói” khớp kho. Không có ưu đãi tự tạo. | Không có cam kết y tế/giảm cân. “ăn nhứt nách” là lời khen chủ quan, không phải bằng chứng hay cam kết hiệu quả. | **Chưa xác minh:** chưa có bản chữ trên ảnh cuối để đối chiếu. | Placeholder chưa phải link/CTA có thể dùng. | **CẦN SỬA** |
| `[POST-04]` Pancake | **Không đủ dữ liệu:** phần caption bị thiếu trong tài liệu gửi để rà soát. | Chưa thể xác nhận. | Chưa thể rà soát. | Chưa có caption và chưa có nội dung chữ trên ảnh để đối chiếu. | Chưa thấy CTA/link hoàn chỉnh. | **CHƯA THỂ DUYỆT** |
| `[POST-05]` Chưa xác định | **Không có nội dung** trong phần kết quả Content AI được cung cấp. | Chưa thể xác nhận. | Chưa thể rà soát. | Chưa có ảnh/bản chữ để đối chiếu. | Chưa có CTA/link. | **CHƯA THỂ DUYỆT** |

## 3. Rà soát thiết kế và ảnh

### Những điểm có thể xác nhận

- Brief và kho cùng tham chiếu ảnh: `/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg`.
- Design AI yêu cầu dùng ảnh thật làm hình sản phẩm chính và không tự thêm badge giảm giá, freeship, quà tặng hoặc thông tin chưa được xác nhận.
- Chữ đề xuất trong phần thiết kế gồm tên sản phẩm, giá và cách chế biến đều có căn cứ trong kho, với điều kiện kiểm tra lại giá trước khi đăng.

### Những điểm chưa thể xác nhận

Phần kết quả Design AI được cung cấp bị ngắt giữa chừng; không có bản thiết kế hoàn chỉnh hoặc bản chép chính xác các chữ sẽ xuất hiện trên ảnh. Vì vậy, **chưa thể xác nhận ảnh khớp caption** hoặc ảnh hiển thị đúng sản phẩm.

Trước khi duyệt, kiểm tra trong Approval Center:

- Ảnh mở được, đúng sản phẩm SP-01 và đủ rõ trên điện thoại.
- Nếu ảnh ghi giá, dùng đúng **79.000đ/1 gói**; không để một nơi ghi “79k/1 gói” và nơi khác ghi giá khác.
- Không thêm thông tin về thành phần, nguồn gốc, độ cay/ngọt, hạn sử dụng, chứng nhận, bảo quản hay ưu đãi nếu chưa được xác nhận.
- Chữ trên ảnh không che khuất sản phẩm và không tạo ấn tượng có khuyến mãi khi không có chương trình thật.

## 4. Đoạn chỉnh sửa thay thế đề xuất

Các đoạn dưới đây giữ thông tin trong kho, giảm lời khen cường điệu và bỏ ngữ cảnh Tết khi chưa xác nhận thời điểm chiến dịch. **Thay placeholder bằng link hoặc CTA thực tế trước khi đăng.**

### `[POST-01]` TikTok Shop

> 🔥 Lạp xưởng thịt heo **79.000đ/1 gói**. Có thể chiên hoặc hấp.  
> Xem sản phẩm tại đây 👇 [CẦN ĐIỀN: link sản phẩm TikTok Shop]  
> #LapXuong #LapXuongHeo

### `[POST-02]` Shopee Feed

> Lạp xưởng thịt heo **79.000đ/1 gói**. Chiên hoặc hấp đều được.  
> Xem sản phẩm tại đây 👇 [CẦN ĐIỀN: link sản phẩm Shopee]  
> #LapXuongThitHeo #LapXuong

### `[POST-03]` Facebook

> Lạp xưởng thịt heo **79.000đ/1 gói** nha cả nhà! Có thể chiên hoặc hấp.  
> Xem sản phẩm tại đây 👇 [CẦN ĐIỀN: link sản phẩm hoặc CTA Facebook]

### `[POST-04]` Pancake và `[POST-05]`

Chưa thể soạn chỉnh sửa đối chiếu vì thiếu caption gốc. Bổ sung nội dung tương ứng, kèm kênh, ảnh và CTA dự kiến để rà soát trước khi duyệt.

## 5. Điều kiện cần hoàn tất trước khi lên lịch

- [ ] Điền link sản phẩm hoặc CTA cho từng kênh; kiểm tra link mở đúng SP-01.
- [ ] Bổ sung nội dung `[POST-04]` và xác nhận có hay không `[POST-05]`.
- [ ] Mở ảnh thật và bản thiết kế hoàn chỉnh trong Approval Center.
- [ ] Đối chiếu tên, giá và mọi chữ trên ảnh với caption và Kho Dữ Liệu Chung.
- [ ] Kiểm tra lại giá, tồn kho và ưu đãi đang hiển thị tại thời điểm đăng.
- [ ] Điền **[CẦN ĐIỀN: ngày đăng mới]** và xác nhận lịch riêng cho từng kênh.
- [ ] Chỉ chuyển sang trạng thái sẵn sàng sau khi các mục trên được duyệt.
