# Kiểm tra Chất lượng Nội dung, Hình ảnh & Rà soát Lỗi

> ⚠️ **CHỖ CẦN GIÁM ĐỐC CHÚ Ý & ĐIỀN THÊM:** Chưa thể duyệt lịch đăng: cần bổ sung [CẦN ĐIỀN: link sản phẩm / CTA] cho từng kênh và xác nhận ảnh đúng sản phẩm, còn hiện hành, được phép sử dụng. Tài liệu bàn giao hiện bị cắt giữa `[POST-04]`; chưa có nội dung `[POST-05]` và chưa thấy bản ảnh hoàn chỉnh hoặc chữ thực tế trên ảnh, nên các phần này chưa thể kiểm tra chéo. Chỉ đưa bài lên Approval Center sau khi hoàn tất các mục còn thiếu.

## 1. Kết luận rà soát

**Chưa bài nào đủ điều kiện lên lịch ở trạng thái hiện tại.** Các caption nhìn thấy có giá và thông tin chế biến phù hợp với Kho Dữ Liệu Chung, không thấy cam kết y tế hay giảm cân. Tuy nhiên, tất cả đều còn placeholder CTA/link; một số câu cần chỉnh cho tự nhiên, và nội dung/ảnh của một số mã bài không đầy đủ để đối chiếu.

### Dữ liệu chuẩn dùng để đối chiếu

| Hạng mục | Dữ liệu Kho Dữ Liệu Chung |
|---|---|
| SKU / sản phẩm | SP-01 — Lạp xưởng thịt heo |
| Giá | 79.000đ / 1 phần; điểm nổi bật ghi rõ 79k/1 gói |
| Cách chế biến được phép nêu | Chiên hoặc hấp |
| Ảnh trong kho | `/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg` |
| Tồn kho | 100 theo bản ghi kho; cần kiểm tra lại trước khi đăng |
| Ưu đãi | Không có dữ liệu ưu đãi |
| Link sản phẩm | Kho để trống; cần bổ sung link/đích CTA thật |

**Phân loại lỗi:** thiếu link/CTA là lỗi chặn xuất bản. Chưa có ảnh cuối cùng/chữ trên ảnh và nội dung bị thiếu là lỗi chưa đủ dữ liệu để duyệt, không thể mặc định là đạt.

## 2. Bảng kiểm tra từng mã bài

| Mã bài | Chính tả & ngữ pháp | Khớp giá & ưu đãi Kho Dữ Liệu | Từ cấm / rủi ro chính sách | Chữ trên ảnh khớp caption | Link / CTA | Kết luận |
|---|---|---|---|---|---|---|
| **[POST-01] TikTok Shop** | Câu “Tết lạp xưởng” gượng và giống nhồi từ khóa. “ăn nhứt nách” là lối nói đời thường theo dữ liệu điểm nổi bật, nhưng hơi cường điệu; nên cân nhắc câu trung tính hơn. | **Khớp:** 79.000đ/1 gói; chiên hoặc hấp. Không nêu ưu đãi. | Không thấy cam kết y tế, giảm cân hoặc tuyên bố kết quả tuyệt đối. “Nhứt nách” là lời khen chủ quan, không phải thông tin đã được chứng minh; khuyến nghị thay để an toàn và tự nhiên hơn. | **Chưa xác minh:** chưa có ảnh hoàn chỉnh hoặc nội dung chữ trên ảnh để đối chiếu. | Placeholder `[CẦN ĐIỀN: link sản phẩm / CTA]` chưa phải đích hợp lệ. Với TikTok Shop, cần xác nhận nút/giỏ hàng dẫn đúng sản phẩm. | **Cần sửa** |
| **[POST-02] Shopee** | Câu rõ, ngắn. “tiện chế biến cho dịp Tết” là cách diễn đạt hợp lý, không thêm thuộc tính sản phẩm. | **Khớp:** 79.000đ/1 gói; chiên hoặc hấp. Không nêu ưu đãi. | Không thấy từ cấm hoặc cam kết y tế/giảm cân. | **Chưa xác minh:** chưa có ảnh hoàn chỉnh/chữ trên ảnh. | Placeholder chưa phải CTA/đích sản phẩm thật. Cần xác nhận nơi đăng và link mở đúng trang SP-01. | **Cần sửa** |
| **[POST-03] Facebook** | Câu dễ hiểu. “Xem món tại…” hơi chung; “ăn nhứt nách” mang tính cường điệu, nên đổi thành lời mô tả đúng dữ liệu. | **Khớp:** 79.000đ/1 gói; chiên hoặc hấp. Không nêu ưu đãi. | Không thấy cam kết y tế/giảm cân. Nên tránh biến lời khen cảm tính thành tuyên bố chất lượng tuyệt đối. | **Chưa xác minh:** chưa có ảnh hoàn chỉnh/chữ trên ảnh. | Placeholder chưa dùng được. Cần bổ sung link sản phẩm hoặc CTA inbox thật, tùy đích đăng. | **Cần sửa** |
| **[POST-04] Pancake** | **Không đủ dữ liệu:** caption bị cắt sau “Chiên hoặc hấp lên ăn nhứt…”, không thể rà soát toàn câu. | Phần nhìn thấy nêu giá 79.000đ/1 gói; chưa thấy toàn caption để xác nhận các thông tin còn lại. | Phần nhìn thấy không có cam kết y tế/giảm cân; cần kiểm tra phần caption bị thiếu. | **Chưa xác minh:** không thấy ảnh hoàn chỉnh/chữ trên ảnh. | **Chưa xác minh:** không thấy phần CTA hoàn chỉnh. Cần xác nhận Pancake đăng lên đích nào và CTA tương ứng. | **Chưa đủ dữ liệu — chưa duyệt** |
| **[POST-05]** | Không có nội dung trong phần bàn giao được cung cấp. | Không thể đối chiếu. | Không thể rà soát. | Không có ảnh/chữ để đối chiếu. | Không có link/CTA để kiểm tra. | **Chưa có dữ liệu — chưa duyệt** |

## 3. Kiểm tra thiết kế và ảnh

### Kết quả đối chiếu

- **Ảnh nguồn:** bản thiết kế chỉ tham chiếu ảnh trong kho; chưa có tệp ảnh thành phẩm hoặc bản preview để xác nhận ảnh thực tế được dùng.
- **Chữ trên ảnh:** chưa được cung cấp trong phần bàn giao nhìn thấy, nên chưa thể xác nhận tên sản phẩm, giá, đơn vị bán hay thông điệp có khớp caption.
- **Ưu đãi/badge:** Kho không ghi ưu đãi. Không được thêm nhãn như “giảm giá”, “mua 1 tặng 1”, “freeship”, “giá sốc” nếu chưa có thông tin và điều kiện thật.
- **Thông tin không có căn cứ trong kho:** không thêm thành phần, trọng lượng, xuất xứ, hạn dùng, chứng nhận, đánh giá khách hàng hoặc cam kết chất lượng.
- **Ảnh AI:** theo bàn giao Design AI, AI chỉ được tạo nền/bố cục; không dùng ảnh AI thay sản phẩm hoặc tạo bao bì/nhãn mác trông như hàng thật.

### Checklist cần hoàn tất trước khi duyệt ảnh

1. Xác nhận ảnh là đúng SP-01, còn phù hợp với hàng đang bán và shop được phép sử dụng.
2. Đối chiếu chữ trên ảnh với caption: **“Lạp xưởng thịt heo”**, **79.000đ/1 gói**, và chỉ nêu **chiên hoặc hấp** nếu có nhắc cách chế biến.
3. Kiểm tra ảnh không có giá/ưu đãi cũ, thông tin tự thêm hoặc chữ khó đọc trên màn hình điện thoại.
4. Đối chiếu bản ảnh cuối cùng trong Approval Center, không chỉ dựa vào đường dẫn ảnh nguồn.

## 4. Câu thay thế đề xuất

Các đoạn dưới đây chỉ sử dụng thông tin có trong kho. Cần thay `[CẦN ĐIỀN: link sản phẩm / CTA]` bằng đích thật và kiểm tra đích đó trước khi đăng.

### [POST-01] TikTok Shop

**Thay câu mở đầu và CTA hiện tại bằng:**

> Tết này, lạp xưởng thịt heo giá 79.000đ/1 gói. Chiên hoặc hấp đều được. Bấm xem sản phẩm tại [CẦN ĐIỀN: link sản phẩm / CTA] 🛒

Câu này giữ được từ khóa “Tết” và tên sản phẩm theo cách tự nhiên hơn “Tết lạp xưởng”, đồng thời bỏ lời khen cường điệu.

### [POST-02] Shopee

**Có thể dùng bản gọn sau:**

> Lạp xưởng thịt heo 79.000đ/1 gói. Có thể chiên hoặc hấp cho dịp Tết. Xem sản phẩm tại [CẦN ĐIỀN: link sản phẩm / CTA].

Caption hiện tại không có lỗi thông số rõ ràng; thay đổi chủ yếu để câu ngắn và CTA cụ thể hơn sau khi điền link thật.

### [POST-03] Facebook

**Thay câu hiện tại bằng:**

> Lạp xưởng thịt heo giá 79.000đ/1 gói nha! Chiên hoặc hấp đều được. Xem sản phẩm tại [CẦN ĐIỀN: link sản phẩm / CTA] 🛒

### [POST-04] Pancake

Không viết thay toàn caption vì nội dung bàn giao bị cắt. Có thể dùng bản an toàn dưới đây **chỉ sau khi xác nhận Pancake đăng đúng đích và CTA phù hợp**:

> Lạp xưởng thịt heo 79.000đ/1 gói. Chiên hoặc hấp đều được. [CẦN ĐIỀN: CTA phù hợp với đích đăng]

### [POST-05]

Chưa có caption, ảnh hoặc thông tin kênh trong phần tài liệu nhận được. Không tạo nội dung thay thế để tránh tự suy diễn một bài chưa được bàn giao.

## 5. Điều kiện để chuyển sang duyệt đăng

- [ ] Bổ sung link/đích CTA thật cho từng kênh; kiểm tra link mở đúng sản phẩm SP-01.
- [ ] Xác nhận giá 79.000đ/gói còn đúng tại thời điểm xuất bản; kiểm tra tồn kho hiện hành.
- [ ] Cung cấp caption đầy đủ của `[POST-04]` và toàn bộ nội dung `[POST-05]`, nếu POST-05 nằm trong kế hoạch đăng.
- [ ] Cung cấp ảnh thành phẩm và chữ thực tế trên ảnh để đối chiếu từng bài.
- [ ] Xác nhận Pancake đăng lên kênh/đích nào; không xem Pancake là một kênh xuất bản độc lập nếu cấu hình thực tế chỉ dùng để hỗ trợ chốt đơn.
- [ ] Duyệt bản hoàn chỉnh trong Approval Center trước khi lên lịch.

**Sau khi hoàn tất các điều kiện trên, QC cần kiểm tra lại toàn bộ caption và ảnh theo từng mã bài.**
