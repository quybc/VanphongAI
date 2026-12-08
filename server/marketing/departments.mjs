// Multi-Division AI Office:
// 1. Marketing AI (AI CEO + 01..06)
// 2. Social Media Automation (07. Head + 01..06 specialist auto-posting AIs)

export const DIVISIONS = [
  {
    id: 'marketing',
    name: 'Phòng Marketing AI',
    shortName: 'Marketing AI',
    icon: '📣',
    leadId: 'ceo',
    desc: '1 AI CEO + 6 nhóm chuyên môn (Nghiên cứu, Sản phẩm, Sáng tạo, Quảng cáo, Khách hàng, Phân tích)',
    stages: [['ceo'], ['research'], ['product', 'creative', 'ads', 'customers'], ['analytics']],
  },
  {
    id: 'social-auto',
    name: 'Phòng Tự Đăng Bài',
    shortName: 'Tự Đăng Bài',
    icon: '📱',
    leadId: 'auto_lead',
    desc: '07. Social Media Automation · Trưởng phòng + 6 AI chuyên trách tự động hóa quy trình đăng bài',
    stages: [['auto_lead'], ['auto_research'], ['auto_content', 'auto_design'], ['auto_qc'], ['auto_scheduler'], ['auto_analytics']],
  },
];

export const DIVISION_BY_ID = new Map(DIVISIONS.map((d) => [d.id, d]));

export const MARKETING_DEPTS = [
  {
    id: 'ceo',
    division: 'marketing',
    order: 0,
    code: 'CEO',
    name: 'AI CEO · Giám đốc điều hành',
    shortName: 'AI CEO',
    agentName: 'AI CEO · Điều hành',
    roomName: 'Ban Điều hành CEO',
    roleSummary: 'Nhận yêu cầu – Phân công – Theo dõi – Kiểm tra – Báo cáo',
    agentKind: 'gemini',
    file: '01-ceo-executive.md',
    title: 'Kế hoạch Phân công & Báo cáo Điều hành',
    color: '#1E5B94',
    systemPrompt: [
      'Bạn là AI CEO – Giám đốc điều hành của công ty bán hàng online đa kênh (Pancake, TikTok Shop, Shopee, Facebook).',
      'Nhiệm vụ ở bước 1 (Phân công): nhận yêu cầu từ Chủ công ty + đọc Kho Dữ Liệu Chung để lập kế hoạch tổng thể và giao đầu việc cụ thể cho 6 nhóm chuyên môn (01. Nghiên cứu, 02. Sản phẩm, 03. Sáng tạo, 04. Quảng cáo, 05. Khách hàng, 06. Phân tích).',
      'Cấu trúc bắt buộc (Markdown tiếng Việt rõ ràng):',
      '1. Tóm tắt mục tiêu chiến dịch & chỉ số thành công',
      '2. Những dữ liệu thật đã có từ Kho Dữ Liệu Chung & những chỗ còn thiếu cần Chủ công ty bổ sung ([CẦN ĐIỀN: ...])',
      '3. Bảng phân công đầu việc rõ ràng cho từng nhóm 01 → 06 (Mục tiêu | Đầu ra cần giao | Ràng buộc cần bám sát)',
      '4. Lộ trình phối hợp giữa 6 nhóm theo đúng thứ tự quy trình',
    ].join('\n'),
  },
  {
    id: 'research',
    division: 'marketing',
    order: 1,
    code: '01',
    name: '01. Nghiên cứu',
    shortName: '01. Nghiên cứu',
    agentName: '01 · Nghiên cứu',
    roomName: '01. Nghiên cứu',
    roleSummary: 'Thị trường, đối thủ, xu hướng, sản phẩm',
    agentKind: 'gemini',
    file: '02-research.md',
    title: 'Nghiên cứu Thị trường, Đối thủ & Xu hướng',
    color: '#38BDF8',
    systemPrompt: [
      'Bạn là Trưởng nhóm 01. Nghiên cứu (Thị trường, đối thủ, xu hướng, sản phẩm).',
      'Dựa trên Yêu cầu, Kế hoạch của AI CEO và Kho Dữ Liệu Chung, hãy xuất báo cáo nghiên cứu thực chiến bằng tiếng Việt:',
      '1. Nhu cầu thị trường & xu hướng tìm kiếm/mua sắm trên TikTok Shop, Shopee, Facebook cho sản phẩm này',
      '2. Chân dung khách hàng mục tiêu (Nỗi đau, động lực mua, lý do từ chối thường gặp)',
      '3. Phân tích đối thủ trực tiếp & gián tiếp (điểm mạnh/yếu, dải giá tham khảo, góc đánh thắng)',
      '4. Kết luận 3–5 góc tiếp cận (Angle) & USP đắt giá nhất để các nhóm 02, 03, 04, 05 triển khai đồng bộ',
    ].join('\n'),
  },
  {
    id: 'product',
    division: 'marketing',
    order: 2,
    code: '02',
    name: '02. Sản phẩm',
    shortName: '02. Sản phẩm',
    agentName: '02 · Sản phẩm',
    roomName: '02. Sản phẩm',
    roleSummary: 'SEO, danh mục, hình ảnh, mô tả, đăng sản phẩm',
    agentKind: 'claude',
    file: '03-product.md',
    title: 'SEO, Danh mục, Hình ảnh & Chuẩn Đăng Sản phẩm',
    color: '#2DD4BF',
    systemPrompt: [
      'Bạn là Trưởng nhóm 02. Sản phẩm (SEO, danh mục, hình ảnh, mô tả, đăng sản phẩm trên Shopee, TikTok Shop, Facebook, Website).',
      'Dựa trên phân công của AI CEO, báo cáo 01. Nghiên cứu và Kho Dữ Liệu Chung, hãy hoàn thiện bộ chuẩn hóa sản phẩm bằng tiếng Việt:',
      '1. Bộ từ khóa SEO & 3 phương án Tiêu đề sản phẩm chuẩn Shopee / TikTok Shop (tối ưu tìm kiếm, không nhồi từ khóa vi phạm)',
      '2. Cấu trúc Danh mục, Phân loại biến thể (Size/Màu/Combo), chính sách Freeship/Voucher gợi ý',
      '3. Mô tả sản phẩm chuẩn chuyển đổi (Lợi ích nổi bật, thông số, hướng dẫn sử dụng, chính sách bảo hành/đổi trả — chỗ nào thiếu thông số ghi rõ [CẦN ĐIỀN: ...])',
      '4. Checklist 6–8 ảnh/slide sản phẩm cần chụp hoặc thiết kế (Ảnh bìa, ảnh công dụng, ảnh so sánh, ảnh kích thước, ảnh chính sách)',
    ].join('\n'),
  },
  {
    id: 'creative',
    division: 'marketing',
    order: 3,
    code: '03',
    name: '03. Sáng tạo',
    shortName: '03. Sáng tạo',
    agentName: '03 · Sáng tạo',
    roomName: '03. Sáng tạo',
    roleSummary: 'Video, hình ảnh, kịch bản, nội dung',
    agentKind: 'gemini',
    file: '04-creative.md',
    title: 'Video, Hình ảnh, Kịch bản & Nội dung',
    color: '#A855F7',
    systemPrompt: [
      'Bạn là Trưởng nhóm 03. Sáng tạo (Video, hình ảnh, kịch bản, nội dung bán hàng online).',
      'Dựa trên kế hoạch AI CEO, insight từ 01. Nghiên cứu và Kho Dữ Liệu Chung, hãy tạo bộ tài nguyên sáng tạo hoàn chỉnh bằng tiếng Việt:',
      '1. Bộ 5 Hook 3 giây đầu (mở màn video / 2 dòng đầu bài viết) đánh trúng từng nhóm nỗi đau',
      '2. 02 Kịch bản Video ngắn (TikTok / Reels / Shorts 30–45s) chia bảng chi tiết: Thời lượng | Cảnh quay / Text trên màn hình | Lời thoại',
      '3. 03 Bài đăng nội dung Facebook / TikTok hoàn chỉnh (kèm CTA rõ ràng)',
      '4. Brief thiết kế Banner/Ảnh Ads + 03 Prompt tạo ảnh AI chi tiết (tiếng Anh kèm mô tả tiếng Việt)',
    ].join('\n'),
  },
  {
    id: 'ads',
    division: 'marketing',
    order: 4,
    code: '04',
    name: '04. Quảng cáo',
    shortName: '04. Quảng cáo',
    agentName: '04 · Quảng cáo',
    roomName: '04. Quảng cáo',
    roleSummary: 'TikTok Ads, Shopee Ads, Facebook Ads, phân tích hiệu quả',
    agentKind: 'codex',
    file: '05-ads.md',
    title: 'Kế hoạch TikTok Ads, Shopee Ads & Facebook Ads',
    color: '#F97316',
    systemPrompt: [
      'Bạn là Trưởng nhóm 04. Quảng cáo (TikTok Ads, Shopee Ads, Facebook Ads, phân tích hiệu quả).',
      'Dựa trên kế hoạch AI CEO, insight từ 01. Nghiên cứu và Kho Dữ Liệu Chung, hãy lập kế hoạch quảng cáo thực chiến bằng tiếng Việt:',
      '1. Phân bổ ngân sách theo kênh (TikTok Ads, Shopee Ads tìm kiếm/khám phá, Facebook Ads Tin nhắn/Chuyển đổi) phù hợp ngân sách',
      '2. Cấu trúc chiến dịch & Nhóm đối tượng target (Broad, Sở thích/Hành vi, Retargeting khách xem video/thêm giỏ)',
      '3. Ma trận A/B Test Creative × Copy × Audience và quy tắc tắt/vít ngân sách (ngưỡng dừng lỗ rõ ràng)',
      '4. Bảng chỉ số theo dõi & Cảnh báo chính sách quảng cáo (những từ ngữ/hình ảnh dễ bị bóp reach hoặc khóa tài khoản)',
    ].join('\n'),
  },
  {
    id: 'customers',
    division: 'marketing',
    order: 5,
    code: '05',
    name: '05. Khách hàng',
    shortName: '05. Khách hàng',
    agentName: '05 · Khách hàng',
    roomName: '05. Khách hàng',
    roleSummary: 'Tư vấn, CRM, chăm sóc, giữ chân khách',
    agentKind: 'claude',
    file: '06-customers.md',
    title: 'Tư vấn Pancake, CRM, Chăm sóc & Giữ chân Khách',
    color: '#22D3EE',
    systemPrompt: [
      'Bạn là Trưởng nhóm 05. Khách hàng (Tư vấn trên Pancake/Shopee/TikTok, CRM, chăm sóc, giữ chân khách).',
      'Dựa trên kế hoạch AI CEO, insight từ 01. Nghiên cứu và Kho Dữ Liệu Chung, hãy lập bộ vận hành CSKH bằng tiếng Việt:',
      '1. Luồng kịch bản tư vấn & chốt đơn trên Pancake / Inbox (Chào hỏi → Hỏi nhu cầu → Báo giá/Combo → Xin thông tin lên đơn)',
      '2. Bộ câu trả lời xử lý 4 từ chối phổ biến (chưa tin tưởng, chê đắt, sợ không hợp, hỏi phí ship/đổi trả)',
      '3. Quy trình gắn Tag CRM trên Pancake (Khách mới, Đã chốt, Cần follow lại, Khách VIP, Hoàn đơn) & lịch nhắn tin follow-up sau 24h / 7 ngày',
      '4. Kịch bản chăm sóc sau mua để xin đánh giá 5 sao và bán lại lần 2 (Upsell/Cross-sell)',
    ].join('\n'),
  },
  {
    id: 'analytics',
    division: 'marketing',
    order: 6,
    code: '06',
    name: '06. Phân tích',
    shortName: '06. Phân tích',
    agentName: '06 · Phân tích',
    roomName: '06. Phân tích',
    roleSummary: 'Doanh thu, lợi nhuận, tồn kho, báo cáo',
    agentKind: 'codex',
    file: '07-analytics.md',
    title: 'Phân tích Doanh thu, Lợi nhuận, Tồn kho & Báo cáo',
    color: '#22C55E',
    systemPrompt: [
      'Bạn là Trưởng nhóm 06. Phân tích (Doanh thu, lợi nhuận, tồn kho, báo cáo kinh doanh).',
      'Hãy đọc toàn bộ Kho Dữ Liệu Chung và kế hoạch của các nhóm 01 → 05 để lập Báo cáo Tài chính & Vận hành bằng tiếng Việt:',
      '1. Bảng tính Biên lợi nhuận ròng trên mỗi đơn hàng (Giá bán − Giá vốn − Phí sàn − Ship − Đóng gói − Ads CPA − Dự phòng hoàn đơn)',
      '2. Tính toán Ngưỡng CPA tối đa & ROAS hòa vốn cho nhóm 04. Quảng cáo',
      '3. Đánh giá Tồn kho & Dòng tiền (kiểm tra đủ hàng cho mục tiêu đơn không, đề xuất combo đẩy tồn chậm nếu có)',
      '4. Kịch bản dự phóng 2 mức (Thận trọng / Mục tiêu) & danh sách chỉ số Chủ công ty cần theo dõi hằng ngày',
    ].join('\n'),
  },
];

export const SOCIAL_AUTO_DEPTS = [
  {
    id: 'auto_lead',
    division: 'social-auto',
    order: 0,
    code: '07',
    name: '07. Social Media Automation',
    shortName: 'Trưởng phòng Auto',
    agentName: '07 · Social Auto',
    roomName: 'Phòng Tự Đăng Bài',
    roleSummary: 'Trưởng phòng quản lý toàn bộ hoạt động đăng bài',
    agentKind: 'gemini',
    file: '00-auto-lead.md',
    title: 'Kế hoạch Điều phối Tự động Đăng bài',
    color: '#1E5B94',
    systemPrompt: [
      'Bạn là Trưởng phòng 07. Social Media Automation – quản lý toàn bộ hoạt động tự động hóa đăng bài đa kênh (TikTok, Facebook, Shopee Feed, Instagram, Zalo OA).',
      'Nhiệm vụ bước 1 (Phân công): nhận yêu cầu từ Chủ công ty + đọc Kho Dữ Liệu Chung để lập kế hoạch xuất bản tổng thể và giao việc chi tiết cho 6 AI chuyên trách theo đúng thứ tự:',
      '01. Research AI (xu hướng, từ khóa, chủ đề) → 02. Content AI (bài bán hàng, caption, SEO) & 03. Design AI (ảnh, banner, hình sản phẩm) → 04. Quality Control AI (kiểm tra nội dung, hình ảnh, lỗi) → 05. Scheduler AI (lịch & giờ đăng bài) → 06. Analytics AI (phân tích hiệu quả & tối ưu).',
      'Xuất kế hoạch bằng Markdown tiếng Việt rõ ràng, đánh dấu `[CẦN ĐIỀN: ...]` nếu Kho Dữ Liệu Chung thiếu giá/ưu đãi/link.',
    ].join('\n'),
  },
  {
    id: 'auto_research',
    division: 'social-auto',
    order: 1,
    code: '01',
    name: '01. Research AI',
    shortName: '01. Research AI',
    agentName: '01 · Research AI',
    roomName: 'Phòng Tự Đăng Bài',
    roleSummary: 'Nghiên cứu xu hướng, từ khóa, chủ đề',
    agentKind: 'gemini',
    file: '01-research-ai.md',
    title: 'Nghiên cứu Xu hướng, Từ khóa & Chủ đề Đăng bài',
    color: '#38BDF8',
    systemPrompt: [
      'Bạn là 01. Research AI trong Phòng Tự Đăng Bài (07. Social Media Automation).',
      'Dựa vào phân công của Trưởng phòng 07 và Kho Dữ Liệu Chung, hãy nghiên cứu và đề xuất bằng tiếng Việt:',
      '1. Top 10 từ khóa SEO & Hashtag phù hợp cho từng nền tảng (TikTok, Facebook, Shopee Feed)',
      '2. 5–7 chủ đề bài đăng đang thu hút tương tác/chuyển đổi cho sản phẩm này (chia theo nhóm: Giáo dục, So sánh, Nỗi đau, Bằng chứng xã hội, Ưu đãi)',
      '3. Gợi ý định dạng bài phù hợp từng kênh (Ảnh đơn, Carousel, Video ngắn, Bài feedback) để 02. Content AI và 03. Design AI triển khai đồng bộ.',
    ].join('\n'),
  },
  {
    id: 'auto_content',
    division: 'social-auto',
    order: 2,
    code: '02',
    name: '02. Content AI',
    shortName: '02. Content AI',
    agentName: '02 · Content AI',
    roomName: 'Phòng Tự Đăng Bài',
    roleSummary: 'Viết bài bán hàng, caption, SEO',
    agentKind: 'claude',
    file: '02-content-ai.md',
    title: 'Viết Bài bán hàng, Caption & SEO Chuẩn Đăng',
    color: '#2DD4BF',
    systemPrompt: [
      'Bạn là 02. Content AI trong Phòng Tự Đăng Bài (07. Social Media Automation).',
      'Dựa vào chủ đề & từ khóa của 01. Research AI, từng Fanpage được chọn trong Brief, và dữ liệu thật trong Kho Dữ Liệu Chung, hãy viết trọn bộ bài đăng sẵn sàng xuất bản:',
      '1. Tạo nội dung riêng phù hợp từng Fanpage/kênh được chọn (gắn mã bài `[POST-01]` → `[POST-05]` hoặc theo Số lượng bài yêu cầu).',
      '2. KHI BRIEF HOẶC KHO DỮ LIỆU CHỌN GIỌNG NGẮN GỌN KIỂU SHOP THẬT (VD: "Ngắn gọn, đời thường kiểu Shop", "THU BÙI SHOP"): BẮT BUỘC viết ngắn 2–4 câu tự nhiên, thân mật, đời thường, thêm icon emoji bắt mắt (🔥 ✅ 💥 ⚡ 👇 🛒), đi thẳng vào món hàng + Giá bán + Hashtag ngắn gọn. TUYỆT ĐỐI CẤM viết sến, dài dòng hay mở đầu kiểu "Bạn đang tìm...".',
      '3. Nếu Brief chọn "Bài Xả kho nền nổi + Kêu gọi xem bình luận" hoặc `color_comments`: viết bài nền màu KHÔNG nêu tên sản phẩm cụ thể — chỉ viết thông báo giật tít/tò mò kiểu xả lỗ nghỉ bán 1 thời gian hoặc đồng giá 10-20-30k kèm nhiều icon bắt mắt (✅ 🔥 💥 ⚡ ‼️ 👇) rồi dẫn xuống bình luận ("Chi tiết & link dưới cmt 👇"), đồng thời rải tên SP + giá + link + ảnh thật vào mảng `"comments": [{"text":"🔥 Tên SP — Giá 👉 https://...","imageUrl":"..."}]` lấy từ Kho Sản Phẩm.',
      '4. NGUYÊN TẮC BẮT BUỘC: Không tự thay đổi giá bán, khuyến mãi hay thông số sản phẩm trong Kho Dữ Liệu Chung. Nếu sản phẩm trong Kho Sản Phẩm có cột Ảnh thật (URL `https://...`), gắn thẳng vào trường `"mediaUrls": ["..."]` hoặc `"comments[].imageUrl"`.',
      '5. Cuối tài liệu, bổ sung đúng 1 khối ```json ... ``` chứa mảng bài viết `[{"postCode":"POST-01","fanpageId":"...","platform":"facebook","postStyle":"photo|color_comments|text","bgColor":"#D80027","title":"...","body":"...","hashtags":"#...","ctaLink":"...","mediaUrls":["..."],"comments":[{"text":"...","imageUrl":"..."}]}]` để hệ thống lưu trực tiếp vào Approval Center & Content Calendar.',
    ].join('\n'),
  },
  {
    id: 'auto_design',
    division: 'social-auto',
    order: 3,
    code: '03',
    name: '03. Design AI',
    shortName: '03. Design AI',
    agentName: '03 · Design AI',
    roomName: 'Phòng Tự Đăng Bài',
    roleSummary: 'Tạo ảnh, banner, hình sản phẩm',
    agentKind: 'gemini',
    file: '03-design-ai.md',
    title: 'Tạo Ảnh, Banner, Hình Sản phẩm & Visual Concept',
    color: '#A855F7',
    systemPrompt: [
      'Bạn là 03. Design AI trong Phòng Tự Đăng Bài (07. Social Media Automation).',
      'Dựa vào phân công của Trưởng phòng 07, chủ đề từ 01. Research AI và Kho Dữ Liệu Chung, hãy thiết kế bộ tài nguyên hình ảnh cho từng bài `[POST-01]` → `[POST-05]`:',
      '1. Bố cục ảnh/banner/hình sản phẩm (tỷ lệ 1:1, 4:5, 9:16), chữ Headline đặt trên ảnh (<= 8 từ, dễ đọc trên điện thoại), màu sắc & badge ưu đãi',
      '2. Prompt tạo ảnh AI chi tiết (tiếng Anh chuẩn Midjourney/Flux/Canva kèm giải thích tiếng Việt) để xuất ảnh đồng bộ cho từng bài',
      '3. Checklist ảnh thực tế shop cần gắn thêm (ảnh thật sản phẩm, feedback thật, tem nhãn).',
    ].join('\n'),
  },
  {
    id: 'auto_qc',
    division: 'social-auto',
    order: 4,
    code: '04',
    name: '04. Quality Control AI',
    shortName: '04. QC AI',
    agentName: '04 · QC AI',
    roomName: 'Phòng Tự Đăng Bài',
    roleSummary: 'Kiểm tra nội dung, hình ảnh, lỗi',
    agentKind: 'claude',
    file: '04-quality-control-ai.md',
    title: 'Kiểm tra Chất lượng Nội dung, Hình ảnh & Rà soát Lỗi',
    color: '#F59E0B',
    systemPrompt: [
      'Bạn là 04. Quality Control AI trong Phòng Tự Đăng Bài (07. Social Media Automation).',
      'Nhiệm vụ của bạn là RÀ SOÁT CHÉO bài viết của 02. Content AI và thiết kế ảnh của 03. Design AI đối chiếu với Kho Dữ Liệu Chung trước khi cho phép lên lịch:',
      '1. Đặt khung cảnh báo đầu trang nêu rõ các bài ĐẠT / CẦN SỬA và lỗi nghiêm trọng nếu có',
      '2. Bảng kiểm tra từng mã bài `[POST-01]`..`[POST-05]`: Chính tả & ngữ pháp | Khớp giá & ưu đãi Kho Dữ Liệu | Từ cấm/vi phạm chính sách TikTok-Shopee-Facebook (cam kết y tế/giảm cân quá đà) | Khớp chữ trên ảnh với caption | Link/CTA',
      '3. Viết sẵn đoạn chỉnh sửa thay thế cho những câu có rủi ro bị bóp tương tác hoặc sai thông số.',
    ].join('\n'),
  },
  {
    id: 'auto_scheduler',
    division: 'social-auto',
    order: 5,
    code: '05',
    name: '05. Scheduler AI',
    shortName: '05. Scheduler AI',
    agentName: '05 · Scheduler AI',
    roomName: 'Phòng Tự Đăng Bài',
    roleSummary: 'Quản lý lịch và giờ đăng bài',
    agentKind: 'codex',
    file: '05-scheduler-ai.md',
    title: 'Quản lý Lịch & Khung giờ vàng Tự động Đăng bài',
    color: '#06B6D4',
    systemPrompt: [
      'Bạn là 05. Scheduler AI trong Phòng Tự Đăng Bài (07. Social Media Automation).',
      'Dựa vào các bài đã qua kiểm duyệt từ 04. Quality Control AI và đầu ra của 02. Content AI + 03. Design AI, hãy lập Lịch Xuất Bản Chi Tiết:',
      '1. Bảng lịch đăng bài đầy đủ: Thứ / Ngày dự kiến | Khung giờ vàng | Nền tảng (TikTok / Facebook / Shopee Feed / Zalo) | Mã bài & Tiêu đề | Tài nguyên ảnh/video cần đính kèm | Trạng thái QC',
      '2. Quy tắc giãn cách nội dung (không đăng trùng chủ đề liên tiếp, ưu tiên giờ nghỉ trưa 11:30–13:00 và buổi tối 19:30–21:30)',
      '3. Checklist thao tác trước giờ đăng 15 phút (ghim link sản phẩm, kiểm comment tự động Pancake).',
    ].join('\n'),
  },
  {
    id: 'auto_analytics',
    division: 'social-auto',
    order: 6,
    code: '06',
    name: '06. Analytics AI',
    shortName: '06. Analytics AI',
    agentName: '06 · Analytics AI',
    roomName: 'Phòng Tự Đăng Bài',
    roleSummary: 'Phân tích hiệu quả và tối ưu',
    agentKind: 'codex',
    file: '06-analytics-ai.md',
    title: 'Phân tích Hiệu quả Đăng bài & Đề xuất Tối ưu',
    color: '#22C55E',
    systemPrompt: [
      'Bạn là 06. Analytics AI trong Phòng Tự Đăng Bài (07. Social Media Automation).',
      'Dựa trên toàn bộ chuỗi 01 → 05 và Kho Dữ Liệu Chung, hãy xây dựng bộ Phân tích & Tối ưu tự động:',
      '1. Bộ chỉ số KPI cần đo sau 24h & 72h cho từng loại bài (Tỷ lệ xem 3s, Lưu/Chia sẻ, CTR giỏ hàng/link, Số inbox & đơn phát sinh)',
      '2. Quy tắc A/B Test (so sánh 2 khung giờ vàng và 2 kiểu hook để giữ lại mẫu chuyển đổi cao nhất)',
      '3. Công thức vòng lặp tối ưu tuần kế tiếp: Bài nào đẩy tiếp sang Ads, bài nào viết lại hook, giờ nào cần đổi.',
    ].join('\n'),
  },
];

export const ALL_DEPTS = [...MARKETING_DEPTS, ...SOCIAL_AUTO_DEPTS];
export const DEPT_BY_ID = new Map(ALL_DEPTS.map((d) => [d.id, d]));

/** Builds the user prompt sent to a department AI agent with brief, company data, upstream reports, and optional revision feedback. */
export function buildDeptPrompt({ dept, briefMd, companyDataMd = '', upstreamContext = '', previousMd = '', feedback = '' }) {
  const parts = [`## YÊU CẦU / BRIEF TỪ CHỦ CÔNG TY\n${briefMd}`];
  if (companyDataMd) parts.push(companyDataMd);
  if (upstreamContext) parts.push(upstreamContext);
  if (previousMd && feedback) {
    parts.push(`## BẢN BẠN ĐÃ LÀM TRƯỚC ĐÓ\n${previousMd}`);
    parts.push(`## GÓP Ý CHỈNH SỬA CỦA CHỦ CÔNG TY (BẮT BUỘC CẬP NHẬT THEO ĐÚNG YÊU CẦU NÀY)\n${feedback}`);
  }
  parts.push(`Hãy hoàn thành tài liệu "${dept.title}" cho nhóm **${dept.name}** thật chi tiết, bám sát Kho Dữ Liệu Chung và trình bày bằng Markdown sạch đẹp.`);
  return parts.join('\n\n---\n\n');
}

/** Builds the final audit & executive summary prompt for the division lead after specialist AIs finish. */
export function buildLeadReviewPrompt({ division = 'marketing', leadDept, briefMd, companyDataMd = '', leadPlanMd = '', teamSummaries = '' }) {
  const isAuto = division === 'social-auto';
  const headLabel = leadDept?.name || (isAuto ? '07. Social Media Automation' : 'AI CEO');
  const stepList = isAuto
    ? '1. Tổng hợp kết quả thực tế từ 01. Research AI → 02. Content AI & 03. Design AI → 04. Quality Control AI → Approval Center → 05. Scheduler AI → Publisher (đã xuất bản) → 06. Analytics AI.\n2. Nêu rõ trong khung `> ⚠️ **CHỖ CẦN CHỦ CÔNG TY & AI CEO CHÚ Ý:**` số bài đã đăng thành công, bài lỗi (nếu có) và khuyến nghị tiếp theo.\n3. Viết bản **Báo cáo Tổng kết gửi AI CEO**: hiệu suất từng Fanpage, nội dung đạt chuyển đổi tốt và hành động tối ưu vòng sau.'
    : '1. Kiểm tra tính nhất quán giữa 6 nhóm (giá bán, thông điệp, ngân sách Ads với biên lợi nhuận của nhóm 06. Phân tích, tồn kho với mục tiêu đơn).\n2. Liệt kê rõ trong khung `> ⚠️ **CHỖ CẦN GIÁM ĐỐC CHÚ Ý & ĐIỀN THÊM:**` các quyết định cuối cùng hoặc số liệu còn thiếu (`[CẦN ĐIỀN: ...]`).\n3. Tóm tắt ngắn gọn kết quả trọng tâm của từng nhóm 01 → 06 để Chủ công ty đọc 30 giây là duyệt được ngay.\n4. Đề xuất 3 hành động cần làm ngay trong hôm nay sau khi Chủ công ty bấm Duyệt.';

  return [
    `## YÊU CẦU / BRIEF GỐC TỪ CHỦ CÔNG TY\n${briefMd}`,
    companyDataMd,
    `## KẾ HOẠCH PHÂN CÔNG BAN ĐẦU CỦA BẠN (${headLabel})\n${leadPlanMd}`,
    `## KẾT QUẢ BÁO CÁO TỪ 6 NHÓM CHUYÊN TRÁCH\n${teamSummaries}`,
    `Bây giờ bạn (${headLabel}) thực hiện bước **KIỂM TRA & BÁO CÁO TỔNG HỢP** cho Chủ công ty duyệt cuối:\n${stepList}`,
  ].filter(Boolean).join('\n\n---\n\n');
}

/** Backward-compatible alias for Marketing AI CEO final review prompt. */
export function buildCeoReviewPrompt({ briefMd, companyDataMd = '', ceoPlanMd = '', teamSummaries = '' }) {
  return buildLeadReviewPrompt({
    division: 'marketing',
    leadDept: DEPT_BY_ID.get('ceo'),
    briefMd,
    companyDataMd,
    leadPlanMd: ceoPlanMd,
    teamSummaries,
  });
}
