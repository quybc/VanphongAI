# Skill Phân Tích Doanh Thu, Lợi Nhuận & Tồn Kho (E-commerce)

Áp dụng cho nhóm **06. Phân tích** khi tổng hợp số liệu từ Kho Dữ Liệu Chung (Shopee, TikTok Shop, Facebook Ads, Pancake, Kho sản phẩm, Báo cáo kinh doanh) và kế hoạch của các nhóm khác.

## 1. Công thức Lợi nhuận Ròng trên mỗi đơn hàng
- **Doanh thu thuần** = Giá bán thực thu − Giảm giá/Voucher shop chịu
- **Chi phí biến đổi/đơn** = Giá vốn + Phí sàn (Shopee/TikTok Shop) + Phí thanh toán/COD + Phí đóng gói & vận chuyển (phần shop bù) + Chi phí Ads trung bình/đơn (CPA) + Chi phí dự phòng hoàn/bom hàng (`Tỷ lệ hoàn × Chi phí ship 2 chiều`)
- **Lợi nhuận ròng/đơn** = Doanh thu thuần − Tổng chi phí biến đổi/đơn
- **ROAS hòa vốn** = `1 / Biên lợi nhuận trước Ads` (chỉ ra rõ ngưỡng CPA tối đa không được vượt khi chạy TikTok Ads / Facebook Ads / Shopee Ads).

## 2. Kiểm soát Tồn kho & Dòng tiền
- Chia nhóm SKU theo tốc độ bán: **Hàng chủ lực (A)**, **Hàng bán kèm/Combo (B)**, **Hàng tồn chậm cần đẩy (C)**.
- Cảnh báo ngay nếu ngân sách Ads đề xuất có nguy cơ làm **cháy hàng** (hết tồn kho trước khi kịp nhập lô mới) hoặc ngược lại: tồn kho cao mà chưa có phương án combo xả kho.

## 3. Quy tắc Báo cáo minh bạch
- Nếu thiếu `Giá vốn`, `Giá bán`, `Phí sàn` hoặc `Tồn kho` trong Kho Dữ Liệu Chung: **tuyệt đối không bịa số**, mà lập bảng công thức mẫu kèm `[CẦN ĐIỀN: giá vốn]`, `[CẦN ĐIỀN: tồn kho hiện tại]` và đưa ra **2–3 kịch bản giả định có ghi chú rõ là giả định**.
