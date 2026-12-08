# Kế hoạch Điều phối Tự động Đăng bài

> ⚠️ **CHỖ CẦN GIÁM ĐỐC CHÚ Ý & ĐIỀN THÊM:**
> - Cần bổ sung **[CẦN ĐIỀN: link sản phẩm / CTA]** trước khi đăng; hiện kho chưa có link đặt hàng.
> - Chưa có thời gian chạy và lịch đăng đã được xác nhận. Lịch bên dưới là **đề xuất để đưa vào Approval Center**, không phải lịch đã được duyệt.
> - Chỉ sử dụng ảnh thật từ kho; cần kiểm tra ảnh tải được và đúng sản phẩm trên từng kênh.
> - Giá vốn và giá bán cho thấy chênh lệch **24.000đ/1 phần** trước phí sàn, vận chuyển, đóng gói và các chi phí khác. Chưa đủ dữ liệu để kết luận biên lợi nhuận ròng.

## 1. Tóm tắt yêu cầu và dữ liệu đã xác nhận

| Hạng mục | Nội dung |
|---|---|
| Sản phẩm | Lạp xưởng thịt heo |
| SKU | SP-01 |
| Giá bán | 79.000đ / 1 phần (kho sản phẩm ghi điểm nổi bật là 79k/1 gói; cần xác nhận cách gọi đơn vị thống nhất trước khi đăng) |
| Giá vốn | 55.000đ |
| Tồn kho | 100 |
| Điểm nổi bật được phép dùng | Chiên hoặc hấp; kho ghi “Chiên hoặc hấp lên ăn nhứt nách” |
| Ảnh thật | `/api/marketing/data/image?file=1204--1--Cover-mxd0c5qg-9cb3.jpg` |
| Kênh cần triển khai | TikTok Shop, Shopee, Facebook, Pancake |
| Định dạng | Bài ngắn 1 sản phẩm, kèm ảnh thật |
| Giọng văn | Ngắn gọn, đời thường kiểu shop; 2–4 câu; có icon bắt mắt |
| Mục tiêu | Tăng đơn hàng, tối ưu biên lợi nhuận |
| Phê duyệt | Bắt buộc duyệt trước khi đăng qua Approval Center |

**Đối tượng khách hàng:** Chưa có chân dung khách hàng trong Kho Dữ Liệu Chung. Research AI sẽ đề xuất giả thuyết nhóm khách phù hợp, không trình bày giả thuyết đó như dữ liệu đã xác nhận.

## 2. Kế hoạch xuất bản tổng thể

### Đề xuất triển khai

- Làm **một mẫu nội dung gốc**, sau đó tinh chỉnh theo giới hạn định dạng và cách gắn link của từng kênh; không sao chép máy móc nếu giao diện đăng khác nhau.
- Dùng cùng ảnh thật trong kho sau khi kiểm tra ảnh mở được, đúng sản phẩm và đủ chất lượng.
- Chưa chốt số bài, thời gian chạy hoặc giờ đăng cố định do chưa có lịch sử hiệu quả theo kênh. Đề xuất chạy thử **một lượt đăng cho mỗi kênh**, sau khi được duyệt và điền link/CTA; sau đó Analytics AI đánh giá trước khi đề xuất lượt tiếp theo.
- Đưa toàn bộ bài và ảnh qua Approval Center. Không tự động đăng khi chưa có phê duyệt.
- Giữ nguyên giá **79.000đ** trong mọi nội dung; không tự thêm ưu đãi, freeship, quà tặng, thời hạn khuyến mãi hoặc cam kết chất lượng chưa có trong kho.

### Lịch đề xuất đưa đi duyệt

Thời gian tạo brief ghi là **17:21, 7/12/2026**. Bảng dưới đây là phương án dự thảo; ngày, giờ và múi giờ cần xác nhận trước khi đưa vào bộ lập lịch.

| Kênh | Nội dung đề xuất | Thời gian đề xuất | Điều kiện trước khi lên lịch |
|---|---|---|---|
| TikTok Shop | Bài ngắn kèm ảnh thật; CTA theo tính năng sản phẩm | [CẦN ĐIỀN: ngày/giờ đăng TikTok Shop] | Xác nhận sản phẩm, giá, ảnh và link trong TikTok Shop |
| Shopee | Bài Shopee Feed kèm ảnh thật; dẫn về trang sản phẩm | [CẦN ĐIỀN: ngày/giờ đăng Shopee] | Có link sản phẩm; kiểm tra giá hiển thị và tình trạng còn bán |
| Facebook | Bài ngắn kèm ảnh thật; CTA dẫn tới nơi đặt hàng | [CẦN ĐIỀN: ngày/giờ đăng Facebook] | Chốt link/CTA và kiểm tra ảnh hiển thị |
| Pancake | Xác nhận Pancake đang được dùng làm kênh đăng hay công cụ quản lý/phân phối nội dung | [CẦN ĐIỀN: ngày/giờ đăng hoặc lịch đồng bộ Pancake] | Xác minh kênh đích, quyền đăng và liên kết với trang/sàn |

## 3. Phân công cho 6 AI chuyên trách

### 01. Research AI — Xu hướng, từ khóa, chủ đề

**Nhiệm vụ**
- Đề xuất nhóm khách hàng và nhu cầu có thể phù hợp với lạp xưởng; đánh dấu đây là giả thuyết cho tới khi có dữ liệu xác nhận.
- Đề xuất từ khóa mô tả đúng sản phẩm và cách chế biến, chẳng hạn: “lạp xưởng thịt heo”, “lạp xưởng chiên”, “lạp xưởng hấp”. Chỉ dùng từ khóa phù hợp với nội dung thực tế và cách tìm kiếm trên từng kênh.
- Kiểm tra các giới hạn hiển thị từ khóa, hashtag và link trên từng kênh trước khi bàn giao.
- Không đưa ra số liệu xu hướng, nhu cầu thị trường hoặc tuyên bố “đang thịnh hành” nếu không có nguồn xác thực.

**Bàn giao**
- Danh sách từ khóa theo kênh.
- Gợi ý tối đa một góc tiếp cận nội dung: sản phẩm có thể chiên hoặc hấp.
- Các điểm chưa xác minh cần Content AI tránh khẳng định.

### 02. Content AI — Bài bán hàng, caption, SEO

**Nhiệm vụ**
- Viết caption gốc ngắn 2–4 câu, văn phong tự nhiên kiểu shop, có icon vừa phải.
- Nêu đúng tên sản phẩm, giá 79.000đ và cách dùng “chiên hoặc hấp”.
- Không tự thêm thông tin về thành phần chi tiết, nguồn gốc, hương vị, trọng lượng, bảo quản, thời gian giao, đổi trả, ưu đãi hoặc đánh giá khách hàng.
- Tạo biến thể phù hợp TikTok Shop, Shopee, Facebook; chuẩn bị bản nội dung cho Pancake sau khi xác nhận đây là kênh đăng hay công cụ quản lý.
- Đặt CTA sau khi có link hoặc điểm đến được xác nhận. Trước đó dùng dấu chờ, không tự tạo đường dẫn.

**Bản nháp nội dung — chưa đăng**
> 🐷 Lạp xưởng thịt heo 79k/1 gói nè! Chiên hoặc hấp đều được, chọn cách nào cũng tiện cho bữa ăn.  
> Đặt hàng tại [CẦN ĐIỀN: link sản phẩm / CTA] 🛒

**Lưu ý biên tập:** Kho ghi đơn vị bán là “1 phần” nhưng phần điểm nổi bật ghi “79k/1 gói”. Content AI cần xác nhận đơn vị hiển thị với Chủ công ty; bản nháp trên dùng “1 gói” theo dòng mô tả giá trong kho sản phẩm.

### 03. Design AI — Ảnh, banner, hình sản phẩm

**Nhiệm vụ**
- Dùng ảnh thật theo đường dẫn kho đã cung cấp; không tạo hoặc thay ảnh sản phẩm bằng ảnh minh họa khác.
- Kiểm tra ảnh tải được, nội dung ảnh đúng sản phẩm và không bị cắt mất sản phẩm ở định dạng hiển thị của từng kênh.
- Nếu cần thêm chữ lên ảnh, chỉ dùng tên sản phẩm và giá đã xác nhận; tránh thêm nhãn “giảm giá”, “bán chạy”, “đặc sản” hoặc thông tin chưa được duyệt.
- Xuất tệp theo tỷ lệ, kích thước và dung lượng được từng nền tảng chấp nhận sau khi kiểm tra yêu cầu thực tế.

**Bàn giao**
- Ảnh gốc được kiểm tra.
- Các phiên bản ảnh theo kênh nếu cần điều chỉnh khung hình.
- Ghi chú vấn đề ảnh hoặc yêu cầu bổ sung nếu tài nguyên hiện có không đạt.

### 04. Quality Control AI — Kiểm tra nội dung, hình ảnh, lỗi

**Nhiệm vụ**
- Đối chiếu tên sản phẩm, SKU, giá 79.000đ, đơn vị bán và cách dùng với Kho Dữ Liệu Chung.
- Kiểm tra caption đúng độ dài, giọng văn yêu cầu, CTA dẫn tới điểm đến hợp lệ và không có tuyên bố không được cung cấp.
- Kiểm tra ảnh đúng sản phẩm, hiển thị rõ và không có thông tin giá/ưu đãi sai.
- Rà soát chính tả, dấu câu, định dạng giá, hiển thị trên thiết bị di động và khả năng bấm link.
- Chuyển bài cho Chủ công ty duyệt tại Approval Center; chỉ bàn giao Scheduler AI sau khi có phê duyệt.

**Điều kiện chưa đủ để đăng**
- Chưa có link sản phẩm/CTA hợp lệ.
- Chưa xác nhận thống nhất cách ghi đơn vị: “1 phần” hay “1 gói”.
- Chưa xác minh kênh đích và quyền đăng trên Pancake.

### 05. Scheduler AI — Lịch và giờ đăng

**Nhiệm vụ**
- Lập lịch riêng cho từng kênh sau khi nhận nội dung đã qua QC và được duyệt.
- Không mặc định cùng một giờ đăng phù hợp cho tất cả kênh; dùng dữ liệu lịch sử của shop nếu có. Nếu chưa có, trình lịch thử nghiệm để Chủ công ty duyệt.
- Kiểm tra múi giờ, tài khoản/kênh đăng, ảnh đính kèm, link và giá hiển thị trước khi xác nhận lịch.
- Xác nhận trạng thái đăng và lưu liên kết bài đăng hoặc mã tham chiếu sau khi xuất bản.

**Điều kiện bắt buộc trước khi lập lịch**
1. Approval Center ghi nhận đã duyệt.
2. Link sản phẩm/CTA đã được điền và kiểm thử.
3. Đơn vị bán đã thống nhất.
4. Ngày, giờ và kênh đích đã xác nhận.
5. Ảnh thật tải được và đúng phiên bản.

### 06. Analytics AI — Phân tích hiệu quả và tối ưu

**Nhiệm vụ**
- Theo dõi kết quả theo từng kênh; không gộp số liệu khác định nghĩa hoặc khác khoảng thời gian.
- Ghi nhận các chỉ số sẵn có: lượt tiếp cận/hiển thị, tương tác, lượt nhấp, lượt truy cập sản phẩm, đơn hàng và doanh thu. Nêu rõ chỉ số nào nền tảng không cung cấp hoặc chưa được gắn theo dõi.
- Đánh giá mục tiêu tăng đơn cùng thông tin chi phí thực tế trước khi đề xuất tăng tần suất hoặc chi tiêu.
- Theo dõi tỷ lệ hoàn/hủy nếu có dữ liệu; không đánh giá hiệu quả chỉ dựa trên lượt thích hoặc lượt xem.
- Báo cáo chênh lệch doanh thu–giá vốn riêng với lợi nhuận ròng. Muốn tính biên lợi nhuận ròng cần thêm phí sàn, phí thanh toán, vận chuyển, bao bì, quảng cáo và các chi phí liên quan.

**Nhịp đánh giá đề xuất**
- Báo cáo sau khi mỗi bài đã đăng đủ khoảng thời gian quan sát được Chủ công ty phê duyệt: [CẦN ĐIỀN: thời gian đánh giá sau đăng].
- Không đặt KPI số cụ thể khi chưa có mức nền; lấy dữ liệu lượt đăng thử đầu tiên làm cơ sở so sánh, đồng thời ghi rõ hạn chế của mẫu nhỏ.

## 4. Danh sách dữ liệu cần bổ sung

| Thông tin cần xác nhận | Dùng cho |
|---|---|
| [CẦN ĐIỀN: link sản phẩm / CTA] | Gắn CTA và đo lượt truy cập/đơn hàng |
| [CẦN ĐIỀN: đơn vị hiển thị — 1 phần hay 1 gói] | Đảm bảo giá và quy cách bán không gây hiểu nhầm |
| [CẦN ĐIỀN: ngày, giờ và múi giờ đăng theo từng kênh] | Lập lịch chính xác |
| [CẦN ĐIỀN: thời gian chạy chiến dịch] | Xác định số lượt đăng và nhịp đánh giá |
| [CẦN ĐIỀN: kênh đích và quyền đăng trên Pancake] | Tránh đăng nhầm nơi hoặc không đúng chức năng |
| [CẦN ĐIỀN: phí sàn, vận chuyển, bao bì và chi phí liên quan] | Đánh giá biên lợi nhuận thực tế |
| [CẦN ĐIỀN: thời gian đánh giá hiệu quả sau đăng] | Chuẩn hóa báo cáo giữa các kênh |

## 5. Luồng bàn giao và điểm kiểm soát

| Thứ tự | Bộ phận AI | Đầu ra bắt buộc | Chuyển tiếp khi |
|---|---|---|---|
| 01 | Research AI | Từ khóa, giả thuyết khách hàng, góc nội dung | Đã phân biệt dữ kiện kho với giả thuyết |
| 02 | Content AI | Caption và biến thể theo kênh | Giá, đơn vị và CTA được làm rõ hoặc đánh dấu chờ |
| 03 | Design AI | Ảnh thật và phiên bản theo kênh | Ảnh đúng sản phẩm, tải được, không sai thông tin |
| 04 | Quality Control AI | Bản nội dung và ảnh đã rà soát | Không còn lỗi dữ liệu; đã trình Approval Center |
| 05 | Scheduler AI | Lịch đăng và xác nhận đăng | Có phê duyệt, lịch và link hợp lệ |
| 06 | Analytics AI | Báo cáo theo kênh và đề xuất tối ưu | Có dữ liệu thực tế; nêu rõ giới hạn đo lường |

**Quy tắc đăng:** Nếu thiếu link, chưa thống nhất đơn vị hoặc chưa có phê duyệt, dừng ở khâu chuẩn bị; không tự suy đoán để xuất bản.
