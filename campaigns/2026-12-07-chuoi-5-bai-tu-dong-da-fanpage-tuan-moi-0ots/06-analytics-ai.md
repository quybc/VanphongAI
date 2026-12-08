# Phân tích hiệu quả bài đã xuất bản & tối ưu bài tiếp theo

> ⚠️ **CHỖ CẦN GIÁM ĐỐC CHÚ Ý & ĐIỀN THÊM:**
> - Hiện chỉ có dữ liệu của **1/5 bài**; bài này ghi nhận toàn bộ chỉ số bằng 0. Chưa có tên Fanpage, thời điểm đăng, dữ liệu mốc 24h/72h hoặc xác nhận rằng số liệu đã đồng bộ thành công.
> - Chưa đủ dữ liệu để so sánh Fanpage, khung giờ, kiểu hook hoặc kết luận nội dung hoạt động tốt hay kém. Cần bổ sung: [CẦN ĐIỀN: tên Fanpage/kênh], [CẦN ĐIỀN: ngày giờ đăng và múi giờ], [CẦN ĐIỀN: số liệu 24h và 72h], [CẦN ĐIỀN: giá vốn, giá bán, phí và tồn kho].
> - Chưa nên đẩy bài này sang Ads. Trước hết cần xác minh trạng thái đăng, khả năng ghi nhận dữ liệu và link/CTA; chỉ chạy quảng cáo khi có ngưỡng CPA hòa vốn và tồn kho đã kiểm tra.

## 1. Kết quả thực tế hiện có

| Bài | Kênh ghi nhận | Hiển thị | Reach | Thích | Bình luận | Chia sẻ | Click | Đơn |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Đai xoay eo 360: tìm hiểu trước khi chọn dụng cụ tập tại nhà | Make Webhook | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

**Đánh giá:** Bảng hiện tại cho thấy chưa ghi nhận phân phối, tương tác, click hay đơn. Đây **chưa phải bằng chứng rằng bài đăng không hiệu quả**: nếu bài chưa được phân phối hoặc dữ liệu chưa đồng bộ, các chỉ số 0 không phản ánh phản ứng của người xem với nội dung.

### Việc cần kiểm tra trước khi đánh giá nội dung

1. Xác nhận bài đã được đăng công khai, không nằm ở bản nháp/lỗi đăng; kiểm tra đúng tài khoản, Fanpage và múi giờ.
2. Xác nhận “Hiển thị” và “Reach” có được webhook/API trả về chính xác hay không; kiểm tra lần đồng bộ cuối và khoảng thời gian báo cáo.
3. Kiểm tra link/CTA trên bài có hoạt động và gắn mã theo dõi phù hợp không.
4. Đối chiếu số liệu trực tiếp trong nền tảng với dữ liệu Make Webhook. Nếu nền tảng có số nhưng webhook bằng 0, xử lý tracking trước khi kết luận về bài.

## 2. Đánh giá Fanpage và khung giờ

Chưa thể đánh giá từng Fanpage hoặc khung giờ vì dữ liệu chỉ ghi **“Make Webhook”**, chưa xác định đó là Fanpage đăng bài hay luồng ghi nhận dữ liệu. Bài cũng chưa có ngày, giờ đăng và múi giờ.

| Hạng mục | Kết luận hiện tại | Cần có để đánh giá |
|---|---|---|
| Fanpage/kênh | Chưa xác định được Fanpage thực tế | Tên và ID tài khoản/Fanpage, nền tảng đăng |
| Khung giờ | Chưa có giờ đăng thực tế | Timestamp đăng, múi giờ, thời điểm lấy số liệu |
| Phân phối | Chưa ghi nhận hiển thị/Reach | Đối chiếu số liệu nền tảng và webhook |
| Khả năng chuyển đổi | Chưa có click/inbox/đơn | Link tracking, số inbox liên quan và đơn được quy kết |

**Không nên kết luận 20:00 là giờ tốt hoặc kém** chỉ từ một bài và khi chưa có giờ đăng thực tế. Có thể dùng 20:00 làm một nhánh thử nghiệm ban đầu theo lịch đã đề xuất, nhưng cần so sánh với một khung giờ khác trên cùng kênh, cùng loại nội dung và điều kiện phân phối gần tương đương. Với video đăng thường, khung giờ chủ yếu là giả thuyết về khả năng tiếp cận sớm; không nên mặc định rằng giờ đăng quyết định hiệu quả dài hạn.

## 3. KPI cần lấy ở mốc 24h và 72h

Ghi số tuyệt đối cùng mẫu số để tránh đánh giá tỷ lệ trên lượng phân phối quá nhỏ. Tách dữ liệu tự nhiên và dữ liệu trả phí; nếu có thể, phân loại riêng TikTok Shop, Shopee Feed và Facebook.

| KPI | Cách tính/ghi nhận | Ý nghĩa khi đọc |
|---|---|---|
| Hiển thị, Reach, lượt xem | Lấy số trực tiếp từ nền tảng | Đo phân phối; chưa đủ để kết luận chất lượng nội dung |
| Tỷ lệ xem 3 giây | Lượt xem đạt 3 giây ÷ lượt hiển thị video × 100% | Đánh giá khả năng giữ người xem đầu video; chỉ áp dụng nếu nền tảng cung cấp định nghĩa tương ứng |
| Tỷ lệ xem hết hoặc thời lượng xem trung bình | Theo định nghĩa của từng nền tảng | Cho biết người xem có tiếp tục theo dõi sau hook không |
| Tỷ lệ lưu | Lượt lưu ÷ Reach × 100% | Tín hiệu nội dung hữu ích hoặc muốn xem lại |
| Tỷ lệ chia sẻ | Lượt chia sẻ ÷ Reach × 100% | Tín hiệu nội dung đáng gửi cho người khác |
| CTR giỏ hàng/link | Click giỏ hàng hoặc link ÷ Reach × 100% | Đánh giá mức độ quan tâm đến bước mua; ghi riêng từng loại click |
| Inbox phát sinh | Số hội thoại mới gắn với bài trong cửa sổ đo | Đo nhu cầu tư vấn; loại trừ inbox không liên quan nếu có thể |
| Đơn phát sinh | Đơn được đối chiếu với mã link/nguồn hoặc quy tắc attribution đã thống nhất | Đo kết quả bán hàng; tách đơn hủy/hoàn khi đánh giá |
| Tỷ lệ chốt inbox | Đơn xác nhận từ inbox ÷ inbox đủ điều kiện × 100% | Phân biệt vấn đề nội dung với vấn đề tư vấn/chốt đơn |

### Cách chụp dữ liệu

- **Mốc 24h:** ghi số liệu tại cùng một thời điểm sau đăng, kèm trạng thái phân phối, nguồn tự nhiên/trả phí và mọi lỗi tracking đã biết.
- **Mốc 72h:** ghi lại cùng bộ chỉ số, đồng thời cập nhật click, inbox, đơn và hủy/hoàn đã phát sinh.
- Với bài này, các ô KPI 24h/72h hiện **chưa có dữ liệu**; không thể suy ra tỷ lệ xem 3 giây, lưu/chia sẻ hay CTR từ các số 0 đã cung cấp.

## 4. Quy tắc A/B test cho các bài kế tiếp

### Thiết kế thử nghiệm

Mỗi thử nghiệm chỉ thay đổi **một biến chính**:

- **Thử khung giờ:** cùng nội dung, visual, CTA và kênh; đăng ở hai khung giờ khác nhau.
- **Thử hook:** cùng khung giờ, định dạng, phần thân bài và CTA; chỉ thay câu mở đầu hoặc 3 giây đầu video.
- Không đồng thời đổi giờ, hook, hình ảnh, ưu đãi và CTA trong cùng một cặp thử nghiệm, vì sẽ không biết yếu tố nào tạo ra khác biệt.
- Luân phiên thứ tự A/B giữa các tuần nếu lịch cho phép; giữ cùng cách đo và cùng cửa sổ 24h/72h.
- Ghi lại giả thuyết, biến được đổi, chỉ số quyết định và kết quả trước khi đăng.

### Chỉ số quyết định theo mục tiêu

| Mục tiêu của bài | Chỉ số chính | Chỉ số kiểm tra kèm theo |
|---|---|---|
| Video thu hút người xem | Tỷ lệ xem 3 giây | Thời lượng xem trung bình, lượt xem |
| Nội dung hướng dẫn/tìm hiểu | Lưu và chia sẻ trên Reach | Thời lượng xem hoặc bình luận liên quan |
| Kéo nhu cầu mua | CTR giỏ hàng/link | Inbox đủ điều kiện, đơn phát sinh |
| Chốt qua tư vấn | Inbox đủ điều kiện | Tỷ lệ chốt, CPA/đơn, đơn hủy/hoàn |

Không chọn phương án thắng chỉ vì có tỷ lệ cao hơn khi lượng Reach hoặc click rất thấp. Nếu lượng phân phối chưa đủ để phân biệt biến động ngẫu nhiên, ghi kết quả là **chưa đủ bằng chứng** và lặp lại thử nghiệm; không đặt ngưỡng mẫu giả định khi chưa có baseline và mức biến động thực tế.

### Hai khung giờ và hai kiểu hook để thử

- **Khung giờ A/B:** chọn hai giờ cụ thể từ lịch hoạt động của tệp người theo dõi trong nền tảng: [CẦN ĐIỀN: khung giờ A] và [CẦN ĐIỀN: khung giờ B]. Nếu chưa có dữ liệu người xem, dùng hai khung giờ như giả thuyết thử nghiệm, không gọi là “giờ vàng” đã xác nhận.
- **Hook A – nêu tình huống cần tìm hiểu:** “Đang tìm dụng cụ tập tại nhà? Đây là vài điều nên kiểm tra trước khi chọn đai xoay eo 360.”
- **Hook B – mở bằng thao tác/sản phẩm thực tế:** bắt đầu bằng cảnh quay cận sản phẩm và thao tác sử dụng theo đúng hướng dẫn đã xác minh, kèm câu hỏi: “Bạn đã xem kỹ cách dùng và thông tin sản phẩm này chưa?”

Hook mẫu trên chỉ dùng khi hình ảnh thể hiện đúng sản phẩm và cách dùng đã xác minh. Không bổ sung tuyên bố giảm mỡ, giảm cân, hiệu quả sức khỏe hoặc thông số chịu lực chưa được duyệt.

## 5. Quyết định cho bài tiếp theo

Bài tiếp theo nên tiếp tục hướng **giới thiệu sản phẩm và hỗ trợ người mua tìm hiểu trước khi chọn**, thay vì chuyển sang lời hứa kết quả. Ưu tiên nội dung có thể kiểm chứng trực tiếp bằng sản phẩm thật:

- Quay cận sản phẩm và thao tác thực tế theo hướng dẫn đã xác minh.
- Nêu một thông tin sản phẩm đã được xác nhận; không tự thêm thông số, giá, ưu đãi, chính sách đổi trả hoặc cam kết.
- Dùng một CTA duy nhất, dẫn đến [CẦN ĐIỀN: link sản phẩm đã kiểm tra] hoặc [CẦN ĐIỀN: Fanpage inbox].
- Gắn tracking để tách click giỏ hàng, click link ngoài, inbox và đơn.
- Trước khi chạy, kiểm tra link đích hoạt động, đúng nội dung và phù hợp ngôn ngữ quảng cáo.

**Chưa đẩy bài hiện tại sang Ads.** Bài chưa có số liệu phân phối xác nhận, chưa có tín hiệu click/đơn và chưa có dữ liệu lợi nhuận/tồn kho để đặt giới hạn chi phí. Sau khi khắc phục tracking, chỉ thử ngân sách nhỏ có kiểm soát nếu nội dung được duyệt và có đủ dữ liệu kinh tế bên dưới.

## 6. Vòng lặp tối ưu cho tuần kế tiếp

| Kết quả quan sát được | Hành động |
|---|---|
| Nền tảng có Reach nhưng webhook vẫn 0 | Sửa mapping/đồng bộ; chưa đổi hook hay giờ đăng dựa trên dữ liệu sai |
| Reach có nhưng tỷ lệ xem 3 giây thấp so với baseline cùng kênh/định dạng | Viết lại hook hoặc thay cảnh mở đầu; giữ nguyên thân bài để kiểm tra |
| Người xem ở lại nhưng CTR thấp | Kiểm tra độ rõ của CTA, đường dẫn, thông tin người mua cần biết và độ khớp giữa nội dung với trang đích |
| Lưu/chia sẻ tốt nhưng chưa có click/đơn | Giữ góc nội dung hữu ích; thử CTA và đường dẫn mua rõ hơn ở bài kế tiếp |
| Click/inbox có nhưng ít đơn | Kiểm tra giá, phí, tồn kho, trang sản phẩm, thời gian phản hồi và tỷ lệ chốt inbox trước khi tăng phân phối |
| Có đơn và CPA nằm trong giới hạn lợi nhuận | Có thể thử Ads có kiểm soát; theo dõi đơn thực, hủy/hoàn và lợi nhuận, không chỉ dựa vào ROAS trên nền tảng |
| Không có Reach sau khi đã xác nhận đăng và đồng bộ đúng | Kiểm tra trạng thái hiển thị, phân phối và chất lượng tài khoản/kênh; chưa quy lỗi riêng cho hook |

### Điều kiện chuyển bài sang Ads

Chỉ xem xét đẩy Ads khi có đủ:

1. Bài đã đăng thành công, link/CTA hoạt động và có dữ liệu đo được.
2. Nội dung, hình ảnh và mọi tuyên bố đã qua phê duyệt.
3. Giá bán, giá vốn, phí sàn/thanh toán, chi phí vận chuyển shop chịu, tỷ lệ hoàn và tồn kho đã được cập nhật.
4. Có đơn hoặc tín hiệu chuyển đổi phù hợp với mục tiêu; nếu chỉ có tương tác, chưa coi đó là bằng chứng có lợi nhuận.

Tính ngưỡng trước khi chạy:

- **Doanh thu thuần/đơn** = giá bán thực thu − giảm giá/voucher shop chịu.
- **Lợi nhuận trước Ads/đơn** = doanh thu thuần − giá vốn − phí sàn/thanh toán − đóng gói/vận chuyển shop bù − chi phí dự phòng hoàn/bom.
- **CPA tối đa hòa vốn** = lợi nhuận trước Ads/đơn.
- **ROAS hòa vốn** = doanh thu thuần/đơn ÷ CPA tối đa hòa vốn, tương đương `1 / biên lợi nhuận trước Ads` khi biên được tính trên doanh thu thuần.

Các đầu vào hiện thiếu: [CẦN ĐIỀN: giá bán thực thu], [CẦN ĐIỀN: giá vốn], [CẦN ĐIỀN: phí sàn và thanh toán], [CẦN ĐIỀN: chi phí vận chuyển/đóng gói shop chịu], [CẦN ĐIỀN: tỷ lệ hoàn và chi phí hoàn], [CẦN ĐIỀN: tồn kho hiện tại].

**Kết luận:** Hiện chưa có cơ sở để chọn Fanpage, khung giờ hay hook thắng. Ưu tiên tuần kế tiếp là xác minh dữ liệu đăng và tracking; sau đó chạy A/B từng biến, đánh giá ở mốc 24h/72h và chỉ mở Ads khi có chuyển đổi đo được, giới hạn CPA và tồn kho phù hợp.
