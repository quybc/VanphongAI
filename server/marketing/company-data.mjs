// Shared Company Data store (company-data/): Pancake, TikTok Shop, Shopee, Facebook, Product Catalog, Business Reports.
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

const MEDIA_MIME_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export const COMPANY_DATA_SECTIONS = [
  {
    id: 'products',
    file: '01-kho-san-pham.md',
    title: 'Kho sản phẩm (Giá, Tồn kho, Ảnh thật)',
    source: 'Kho sản phẩm',
    template: [
      '# Kho Sản Phẩm & Tồn Kho',
      '',
      '> Nhập danh sách sản phẩm thật của shop bạn để 7 phòng ban AI dùng đúng tên, giá bán, tồn kho và link ảnh thật.',
      '',
      '| Mã SKU | Tên sản phẩm | Giá bán (đ) | Giá vốn (đ) | Tồn kho | Phân loại / Điểm nổi bật | Ảnh thật (URL) |',
      '| --- | --- | --- | --- | --- | --- | --- |',
      '| SP-01 | [Điền tên sản phẩm] | [VD: 79.000] | [VD: 50.000] | [VD: 150] | [VD: Chiên hoặc hấp ăn liền] | [Dán link https://... hoặc tải ảnh] |',
    ].join('\n'),
  },
  {
    id: 'marketplaces',
    file: '02-shopee-tiktok-shop.md',
    title: 'Shopee & TikTok Shop (Phí sàn, Link, Voucher)',
    source: 'Shopee · TikTok Shop',
    template: [
      '# Dữ Liệu Sàn Shopee & TikTok Shop',
      '',
      '- **Link Shopee:** [Điền link shop hoặc để trống]',
      '- **Link TikTok Shop:** [Điền link shop hoặc để trống]',
      '- **Tổng phí sàn ước tính (%):** [VD: Shopee ~12%, TikTok Shop ~10%]',
      '- **Chính sách Freeship / Voucher hiện có:** [VD: Freeship đơn từ 199k, voucher follow 15k]',
      '- **Ghi chú vận hành / Xử lý đơn:** [VD: Cắt đơn lúc 16h hàng ngày]',
    ].join('\n'),
  },
  {
    id: 'facebook_ads',
    file: '03-facebook-ads.md',
    title: 'Facebook, Fanpage & Giọng văn Shop',
    source: 'Facebook · Giọng văn',
    template: [
      '# Dữ Liệu Facebook, Fanpage & Giọng Văn Shop',
      '',
      '- **Fanpage / Website:** [Điền tên/link Fanpage]',
      '- **Giọng văn đăng bài:** [VD: Ngắn 2-4 câu, gần gũi miền Nam/thân mật, giá rõ, không văn mẫu dài dòng]',
      '- **Ngân sách Ads trung bình/ngày:** [VD: 500.000đ - 1.500.000đ/ngày]',
      '- **Chỉ số tham chiếu hiện tại (nếu có):** [VD: CPM 45k, CTR 2.1%, giá mess 25k, CPA chốt đơn 85k]',
      '- **Nhóm đối tượng hay ra đơn nhất:** [VD: Nữ 24-38 tuổi, TP.HCM & Hà Nội]',
    ].join('\n'),
  },
  {
    id: 'pancake_crm',
    file: '04-pancake-cskh.md',
    title: 'Pancake & CSKH (Kịch bản Inbox, Bảo hành, Đổi trả)',
    source: 'Pancake · CSKH',
    template: [
      '# Dữ Liệu Pancake & Chăm Sóc Khách Hàng',
      '',
      '- **Chính sách kiểm hàng / đổi trả:** [VD: Kiểm hàng trước khi thanh toán, đổi lỗi NSX trong 7 ngày]',
      '- **Phí ship & thời gian giao:** [VD: Đồng giá 25k, freeship từ 2 SP; giao 1-3 ngày]',
      '- **3 câu hỏi khách hay nhắn nhất trên Pancake:**',
      '  1. [VD: Có bảo hành không? Dùng được bao lâu?]',
      '  2. [VD: Mua 2 cái có giảm thêm không?]',
      '  3. [VD: Ở tỉnh mấy ngày nhận được?]',
    ].join('\n'),
  },
  {
    id: 'business_reports',
    file: '05-bao-cao-kinh-doanh.md',
    title: 'Báo cáo Kinh doanh (Doanh thu, Chi phí, Tỷ lệ hoàn)',
    source: 'Báo cáo kinh doanh',
    template: [
      '# Báo Cáo Kinh Doanh & Mục Tiêu Tài Chính',
      '',
      '- **Mục tiêu doanh thu tháng:** [VD: 150.000.000đ]',
      '- **Biên lợi nhuận ròng kỳ vọng (%):** [VD: >= 20% sau trừ giá vốn, ads, phí sàn, hoàn đơn]',
      '- **Tỷ lệ hoàn / bom hàng hiện tại (%):** [VD: 5% - 8%]',
      '- **Chi phí vận hành cố định khác:** [VD: Đóng gói + nhân sự 10.000đ/đơn]',
    ].join('\n'),
  },
];

export const DATA_BY_ID = new Map(COMPANY_DATA_SECTIONS.map((s) => [s.id, s]));

function safeName(name) {
  return String(name || '').replace(/[^a-zA-Z0-9._-]/g, '-').replace(/^-+/, '').slice(0, 80);
}

/** Creates the Shared Company Data manager backed by company-data/*.md. */
export function createCompanyDataStore(rootDir) {
  const dir = path.join(rootDir, 'company-data');

  function ensureDefaults() {
    fs.mkdirSync(dir, { recursive: true });
    for (const sec of COMPANY_DATA_SECTIONS) {
      const f = path.join(dir, sec.file);
      if (!fs.existsSync(f)) fs.writeFileSync(f, sec.template + '\n', 'utf8');
    }
  }

  function list() {
    ensureDefaults();
    const knownFiles = new Set(COMPANY_DATA_SECTIONS.map((s) => s.file));
    const items = COMPANY_DATA_SECTIONS.map((sec) => {
      const full = path.join(dir, sec.file);
      const content = fs.readFileSync(full, 'utf8');
      const isTemplate = content.trim() === sec.template.trim();
      const st = fs.statSync(full);
      return {
        id: sec.id,
        file: sec.file,
        title: sec.title,
        source: sec.source,
        bytes: st.size,
        updatedAt: st.mtimeMs,
        customized: !isTemplate,
        content,
      };
    });

    // Include any extra .md/.txt/.csv/.json files uploaded or dropped into company-data/ by the user.
    for (const name of fs.readdirSync(dir).sort()) {
      if (knownFiles.has(name) || !/\.(md|txt|csv|json)$/i.test(name)) continue;
      const full = path.join(dir, name);
      try {
        const st = fs.statSync(full);
        if (!st.isFile() || st.size > 512_000) continue;
        const content = fs.readFileSync(full, 'utf8');
        items.push({
          id: `custom:${name}`,
          file: name,
          title: name,
          source: 'Tệp tải lên',
          bytes: st.size,
          updatedAt: st.mtimeMs,
          customized: true,
          custom: true,
          content,
        });
      } catch { /* ignore unreadable custom file */ }
    }
    return items;
  }

  async function saveSection(id, content) {
    ensureDefaults();
    const known = DATA_BY_ID.get(String(id || ''));
    let fileName = known?.file;
    if (!fileName && String(id || '').startsWith('custom:')) {
      fileName = safeName(String(id).slice(7));
    }
    if (!fileName) return { ok: false, error: 'Mục dữ liệu không hợp lệ.' };
    await fsp.writeFile(path.join(dir, fileName), String(content || ''), 'utf8');
    return { ok: true, items: list() };
  }

  async function uploadCustomFile(name, content) {
    ensureDefaults();
    let clean = safeName(name);
    if (!clean) return { ok: false, error: 'Tên tệp không hợp lệ.' };
    if (!/\.(md|txt|csv|json)$/i.test(clean)) clean = `${clean}.md`;
    const body = String(content || '').slice(0, 200_000);
    if (!body.trim()) return { ok: false, error: 'Nội dung tệp trống.' };
    await fsp.writeFile(path.join(dir, clean), body, 'utf8');
    return { ok: true, file: clean, items: list() };
  }

  async function deleteCustomFile(id) {
    if (!String(id || '').startsWith('custom:')) return { ok: false, error: 'Không thể xoá mục mặc định.' };
    const clean = safeName(String(id).slice(7));
    const full = path.join(dir, clean);
    if (fs.existsSync(full)) await fsp.unlink(full);
    return { ok: true, items: list() };
  }

  /** Builds a concise shared context block from customized & custom company-data files for AI prompts. */
  function buildContextBlock({ maxChars = 10_000 } = {}) {
    const items = list();
    const customized = items.filter((x) => x.customized && x.content.trim());
    if (!customized.length) {
      return [
        '## KHO DỮ LIỆU CHUNG CỦA CÔNG TY (Pancake · TikTok Shop · Shopee · Facebook · Kho SP · Báo cáo)',
        '_Giám đốc chưa điền số liệu thật vào `company-data/`. Nếu cần giá bán, giá vốn, tồn kho hoặc chính sách cụ thể của shop, hãy đánh dấu `[CẦN ĐIỀN: ...]` chứ không tự bịa số liệu._',
      ].join('\n');
    }

    const lines = ['## KHO DỮ LIỆU CHUNG CỦA CÔNG TY (DỮ LIỆU THẬT — BẮT BUỘC BÁM SÁT)'];
    let remaining = maxChars;
    for (let i = 0; i < customized.length; i++) {
      const it = customized[i];
      const header = `### [${it.source}] ${it.file}\n`;
      const budget = Math.max(400, Math.floor(remaining / (customized.length - i)) - header.length);
      const body = it.content.length > budget ? it.content.slice(0, budget - 8) + '\n…' : it.content.trim();
      lines.push(header + body);
      remaining = Math.max(0, remaining - (header.length + body.length + 2));
    }
    return lines.join('\n\n');
  }

  async function saveProductImage({ name = 'product.jpg', dataUrl = '' } = {}) {
    const m = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i.exec(String(dataUrl || '').trim());
    if (!m) return { ok: false, error: 'Định dạng ảnh không hợp lệ (chỉ hỗ trợ JPG, PNG, WEBP, GIF).' };
    const ext = MEDIA_MIME_EXT[m[1].toLowerCase()] || 'jpg';
    const buf = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
    if (!buf.length || buf.length > 5_000_000) {
      return { ok: false, error: 'Dung lượng ảnh vượt quá giới hạn 5MB.' };
    }
    const mediaDir = path.join(dir, 'media');
    fs.mkdirSync(mediaDir, { recursive: true });
    const base = safeName(String(name || 'product').replace(/\.[^.]+$/, '')).slice(0, 40) || 'sp';
    const file = `${base}-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}.${ext}`;
    await fsp.writeFile(path.join(mediaDir, file), buf);
    return { ok: true, file, url: `/api/marketing/data/image?file=${encodeURIComponent(file)}` };
  }

  function resolveProductImageFile(fileName) {
    const clean = safeName(path.basename(String(fileName || '')));
    if (!clean || clean !== fileName || !/\.(jpg|jpeg|png|webp|gif)$/i.test(clean)) return '';
    return path.join(dir, 'media', clean);
  }

  return { dir: 'company-data', ensureDefaults, list, saveSection, uploadCustomFile, deleteCustomFile, saveProductImage, resolveProductImageFile, buildContextBlock };
}
