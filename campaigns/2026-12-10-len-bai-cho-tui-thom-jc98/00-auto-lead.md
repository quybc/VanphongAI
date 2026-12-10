# Kế hoạch Điều phối Tự động Đăng bài

> ⚠️ **CHỖ CẦN GIÁM ĐỐC CHÚ Ý & ĐIỀN THÊM:**
> - Cần cung cấp **[CẦN ĐIỀN: link sản phẩm / CTA]** trước khi lên lịch để bài dẫn khách đến đúng trang mua hàng.
> - Ảnh trong Kho Dữ Liệu Chung có đường dẫn nội bộ; cần xác nhận ảnh hiển thị được trong công cụ đăng bài.
> - Tạm đề xuất khung giờ đăng; chưa có dữ liệu hiệu quả theo giờ của từng kênh để xác nhận đây là giờ tối ưu.
> - Cả hai bài cần được duyệt tại Approval Center trước khi đăng.

## 1. Tóm tắt yêu cầu

| Hạng mục | Kế hoạch |
|---|---|
| Sản phẩm | Túi thơm lavender, mã SKU **SP-02** |
| Giá đã có trong kho | **19.000đ/2 túi** |
| Điểm nổi bật được phép sử dụng | Thơm dịu, dùng treo tủ quần áo |
| Từ khóa SEO | **thơm quần áo** |
| Số lượng | 2 bài ngắn, mỗi bài giới thiệu 1 sản phẩm |
| Ngày chạy | **10/12/2026** |
| Kênh ưu tiên | TikTok Shop, Shopee, Facebook |
| Công cụ vận hành | Pancake; là công cụ quản lý, không phải kênh đăng độc lập |
| Phê duyệt | Duyệt trước khi đăng qua Approval Center |
| Mục tiêu | Tăng đơn hàng, theo dõi hiệu quả và bảo vệ biên lợi nhuận |

## 2. Căn cứ dữ liệu và giới hạn nội dung

- **Nguồn dữ liệu:** Kho Sản Phẩm & Tồn Kho, dòng SP-02.
- **Thông tin xác nhận được:** tên sản phẩm, giá **19.000đ/2 túi**, tồn kho **200**, điểm nổi bật “thơm dịu, treo tủ quần áo”, giá vốn **9.000đ**.
- **Ảnh tham chiếu trong kho:** `/api/marketing/data/image?file=465609754_860296656309791_61145717419838-mxeerj6m-2409.jpg`
- **Chưa có:** link sản phẩm, chính sách giao hàng/đổi trả, ưu đãi bổ sung, dữ liệu khách hàng mục tiêu, số liệu hiệu quả theo giờ.
- Không tự thêm tuyên bố về thời gian lưu hương, khử mùi, thành phần, độ an toàn, công dụng sức khỏe hoặc cam kết hiệu quả.
- Không tự đặt mục tiêu số đơn hay tỷ lệ chuyển đổi khi chưa có dữ liệu nền.

## 3. Kế hoạch đăng tổng thể

| Bài | Kênh | Giờ đề xuất, giờ Việt Nam | Vai trò nội dung | CTA |
|---|---|---:|---|---|
| 1 | Facebook Fanpage | 10:30 | Bài giới thiệu ngắn, nhấn vào nhu cầu thơm quần áo | Bấm link sản phẩm sau khi được điền |
| 2 | Shopee Feed | 19:30 | Bài sản phẩm có giá rõ, dẫn về trang mua trên Shopee | Xem/mua sản phẩm sau khi xác nhận link |

**TikTok Shop:** Chưa xếp lịch đăng video trong đợt này vì brief yêu cầu bài ngắn kèm ảnh thật, chưa có video nguồn. Có thể đăng ảnh nếu định dạng hiện hành của tài khoản hỗ trợ; cần Scheduler AI xác nhận trước khi đưa vào lịch.

**Pancake:** Dùng để quản lý nội dung, lịch, trạng thái duyệt và phản hồi khách nếu các kênh đã được kết nối. Không tính là một vị trí đăng bài riêng.

**Instagram và Zalo OA:** Không đưa vào kế hoạch đợt này vì không nằm trong kênh ưu tiên của brief.

## 4. Phân công 6 AI chuyên trách

### 01. Research AI — Xu hướng, từ khóa, chủ đề

**Nhiệm vụ**
- Chốt sản phẩm đúng theo kho: **Túi thơm lavender — SP-02**.
- Dùng từ khóa chính **“thơm quần áo”** tự nhiên trong nội dung; không nhồi từ khóa.
- Định hướng chủ đề phù hợp dữ liệu: “túi thơm treo tủ quần áo, hương lavender thơm dịu”.
- Không suy diễn chân dung khách hàng khi kho chưa có dữ liệu; đề xuất nhóm nhu cầu ở mức giả thuyết: người muốn tủ quần áo có hương thơm dịu.
- Bàn giao danh sách thông tin được phép dùng và thông tin cần tránh.

**Đầu ra:** Tóm tắt chủ đề, từ khóa, thông tin sản phẩm đã đối chiếu và cảnh báo nội dung chưa được xác minh.

### 02. Content AI — Bài bán hàng, caption, SEO

**Nhiệm vụ**
- Viết 2 caption riêng theo ngữ cảnh Facebook và Shopee Feed.
- Giữ giọng ngắn gọn, đời thường kiểu shop; mỗi bài 2–4 câu.
- Hiển thị giá **19.000đ/2 túi** rõ ràng.
- Có thể dùng cụm “thơm quần áo”, “treo tủ quần áo”, “thơm dịu” đúng phạm vi kho.
- Chèn CTA dẫn đến nơi mua sau khi có link thật; trước đó để nguyên trường cần điền, không tự tạo link.
- Không thêm ưu đãi, phí ship, thời gian giao hàng, cam kết đổi trả hoặc review chưa được cung cấp.

**Bản nháp bài 1 — Facebook**

> Muốn tủ quần áo thơm dịu thì thử túi thơm lavender treo trong tủ nha.  
> 19.000đ/2 túi. Xem sản phẩm tại [CẦN ĐIỀN: link sản phẩm / CTA]

**Bản nháp bài 2 — Shopee Feed**

> Túi thơm lavender treo tủ quần áo, thơm dịu nhẹ nhàng.  
> Giá 19.000đ/2 túi — bấm xem sản phẩm tại [CẦN ĐIỀN: link sản phẩm / CTA]

**Đầu ra:** Hai caption theo kênh, CTA có trường chờ điền và ghi chú các thông tin không được tự bổ sung.

### 03. Design AI — Ảnh, banner, hình sản phẩm

**Nhiệm vụ**
- Ưu tiên dùng ảnh thật đúng SKU SP-02 từ đường dẫn trong kho.
- Kiểm tra ảnh tải được, hiển thị rõ sản phẩm và không bị cắt mất chi tiết.
- Không dựng lại bao bì, màu sắc, số lượng hoặc đặc tính sản phẩm nếu ảnh nguồn không thể hiện.
- Có thể đề xuất bố cục ảnh vuông: sản phẩm làm trọng tâm, giá **19.000đ/2 túi** đặt rõ ràng; chỉ thêm chữ nếu không che khuất sản phẩm và được phép trên kênh.

**Prompt đề xuất**

> Dùng ảnh sản phẩm thật của SKU SP-02 làm chủ thể chính. Thiết kế ảnh bán hàng phong cách shop thật, sáng rõ, bố cục gọn, không thay đổi hình dáng hay bao bì sản phẩm. Chỉ thêm nội dung đã xác nhận: “Túi thơm lavender” và “19.000đ/2 túi”. Không thêm công dụng, chứng nhận, ưu đãi hoặc thông tin chưa có trong dữ liệu.

**Đầu ra:** Ảnh dùng được theo định dạng từng kênh; ghi nhận nếu ảnh nguồn không truy cập được.

### 04. Quality Control AI — Kiểm tra nội dung, hình ảnh, lỗi

**Nhiệm vụ**
- Đối chiếu tên sản phẩm, SKU và giá với Kho Dữ Liệu Chung.
- Xác nhận mọi tuyên bố đều nằm trong dữ liệu đã cung cấp.
- Kiểm tra lỗi chính tả, độ tự nhiên, CTA, khả năng hiển thị ảnh và định dạng kênh.
- Xác nhận giá ghi đúng **19.000đ/2 túi**, không nhầm thành giá mỗi túi.
- Kiểm tra trường link: chưa có link thật thì không được phát hành.
- Kiểm tra quy trình duyệt trước đăng trong Approval Center.

**Đầu ra:** Bản đã soát lỗi, danh sách điểm cần sửa và xác nhận nội dung sẵn sàng gửi duyệt.

### 05. Scheduler AI — Lịch và giờ đăng

**Nhiệm vụ**
- Tạo hai lịch đăng ngày **10/12/2026** theo bảng kế hoạch.
- Kiểm tra múi giờ, tài khoản Fanpage/Shopee và kết nối Pancake trước khi xếp lịch.
- Chỉ đưa bài vào lịch chờ đăng sau khi:
  1. Link sản phẩm/CTA được điền và kiểm tra.
  2. Ảnh hiển thị đúng.
  3. Nội dung được duyệt tại Approval Center.
- Nếu kênh không hỗ trợ định dạng ảnh hoặc kết nối chưa hoạt động, báo lại để điều chỉnh; không tự chuyển sang kênh khác.

**Đầu ra:** Lịch đăng đã tạo, trạng thái phê duyệt và xác nhận tài khoản/kênh tương ứng.

### 06. Analytics AI — Phân tích hiệu quả và tối ưu

**Nhiệm vụ**
- Ghi nhận kết quả riêng cho từng bài và từng kênh sau khi đăng.
- Theo dõi các chỉ số có sẵn trên nền tảng: lượt xem/tiếp cận, tương tác, nhấp link và đơn hàng được ghi nhận.
- Đối chiếu hiệu quả với chi phí thực tế nếu có dữ liệu chi phí; không suy ra lợi nhuận chỉ từ lượt tương tác.
- Theo dõi giá vốn đã có là **9.000đ**; khi đánh giá biên lợi nhuận cần có thêm phí sàn, vận chuyển, quảng cáo và các chi phí liên quan.
- Không đặt ngưỡng KPI số khi chưa có dữ liệu nền; báo cáo số thực tế và ghi rõ phạm vi đo lường.

**Đầu ra:** Bảng kết quả theo bài/kênh, vấn đề phát hiện và đề xuất điều chỉnh cho đợt đăng tiếp theo.

## 5. KPI theo dõi

| Mục tiêu | Chỉ số cần ghi nhận | Ghi chú |
|---|---|---|
| Tăng đơn | Số đơn được ghi nhận theo từng kênh | Đối chiếu dữ liệu sàn/công cụ bán hàng |
| Tăng khả năng dẫn khách mua | Lượt nhấp vào link sản phẩm | Chỉ đo được khi CTA dẫn đến link hoạt động |
| Đánh giá mức độ quan tâm | Tiếp cận/lượt xem và tương tác | So sánh giữa hai bài, không suy diễn nguyên nhân nếu dữ liệu thiếu |
| Bảo vệ biên lợi nhuận | Doanh thu trừ giá vốn và các chi phí thực tế | Giá vốn đã biết: 9.000đ; các phí khác cần lấy từ dữ liệu vận hành |

## 6. Cổng kiểm tra trước khi đăng

- [ ] Đúng SKU **SP-02 — Túi thơm lavender**.
- [ ] Giá đúng **19.000đ/2 túi**.
- [ ] Ảnh đúng sản phẩm và tải được trên kênh đăng.
- [ ] Nội dung không thêm công dụng hoặc cam kết chưa có căn cứ.
- [ ] Đã điền và kiểm tra **[CẦN ĐIỀN: link sản phẩm / CTA]**.
- [ ] Đúng tài khoản và kênh đăng.
- [ ] Đã duyệt trong Approval Center.
- [ ] Scheduler AI xác nhận lịch và múi giờ trước khi kích hoạt đăng tự động.
