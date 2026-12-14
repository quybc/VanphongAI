// Visual Product Catalog Table Editor & Brand Voice Presets for Kho Dữ Liệu Chung.
import { el } from '../core/env.js';
import { icon, withIcon } from './icons.js';

export const SHOP_VOICE_PRESET = [
  '# Dữ Liệu Facebook, Fanpage & Giọng Văn Shop',
  '',
  '- **Fanpage chính:** THU BÙI SHOP',
  '- **Phong cách bài đăng (BẮT BUỘC):**',
  '  1. Viết ngắn 2–4 câu tự nhiên, thân mật, đời thường (xưng "em" hoặc kiểu nói chuyện thật tay như: "Giờ mà ăn này ta nói ngon...", "Hàng chụp thật tại kho...").',
  '  2. Không viết dài dòng, không văn mẫu kiểu AI quảng cáo sáo rỗng.',
  '  3. Chốt thẳng Giá bán + Quy cách + Hashtag (ví dụ: `#79k/1 gói`, `#19k/2túi`).',
  '  4. Nếu là bài xả kho: chữ ngắn kích thích xem danh sách hàng + giá ở bình luận (`cmt`).',
  '- **Nhóm khách chính:** Khách mua đồ ăn vặt & gia dụng giá rẻ 10k–150k, thích hàng thật chụp tay, giá rõ.',
].join('\n');

const SAMPLE_SHOP_ROWS = [
  { sku: 'SP-01', name: 'Lạp xưởng thịt heo', price: '79.000', unit: '1 bịch', cost: '55.000', stock: '100', note: 'Chiên hoặc hấp lên ăn nhứt nách', imageUrl: '', link: '' },
  { sku: 'SP-02', name: 'Túi thơm lavender', price: '19.000', unit: '2 túi', cost: '9.000', stock: '200', note: 'Xả kho thơm dịu treo tủ quần áo', imageUrl: '', link: '' },
  { sku: 'SP-03', name: 'Gối công thái học', price: '75.000', unit: '1 phần', cost: '45.000', stock: '60', note: 'Êm cổ, dễ ngủ, xả kho giá mềm', imageUrl: '', link: '' },
];

function stopKey(node) {
  node.addEventListener('keydown', (e) => e.stopPropagation());
  return node;
}

function cleanCell(v) {
  return String(v || '').replace(/\|/g, '/').replace(/\r?\n/g, ' ').trim();
}

function isPlaceholder(v) {
  return /^\[.*\]$/.test(String(v || '').trim());
}

/** Parses Markdown table rows from 01-kho-san-pham.md into editable structured rows. */
export function parseProductTableRows(md = '', customized = true) {
  const rows = [];
  const extraLines = [];
  let inTable = false;
  let hasUnitCol = false;

  for (const rawLine of String(md || '').split(/\r?\n/)) {
    const ln = rawLine.trim();
    if (ln.startsWith('|')) {
      inTable = true;
      const cols = ln.split('|').slice(1, -1).map((c) => c.trim());
      if (!cols.length || /^-+$/.test(cols[0])) continue;
      if (/^mã\s*sku$/i.test(cols[0])) {
        hasUnitCol = cols.some((c) => /bán\s*theo|đơn\s*vị|quy\s*cách/i.test(c));
        continue;
      }
      if (!customized && cols.every((c, idx) => idx === 0 || isPlaceholder(c))) continue;
      const idxOff = hasUnitCol ? 1 : 0;
      rows.push({
        sku: isPlaceholder(cols[0]) ? '' : (cols[0] || ''),
        name: isPlaceholder(cols[1]) ? '' : (cols[1] || ''),
        price: isPlaceholder(cols[2]) ? '' : (cols[2] || ''),
        unit: hasUnitCol && !isPlaceholder(cols[3]) ? (cols[3] || '') : '',
        cost: isPlaceholder(cols[3 + idxOff]) ? '' : (cols[3 + idxOff] || ''),
        stock: isPlaceholder(cols[4 + idxOff]) ? '' : (cols[4 + idxOff] || ''),
        note: isPlaceholder(cols[5 + idxOff]) ? '' : (cols[5 + idxOff] || ''),
        imageUrl: isPlaceholder(cols[6 + idxOff]) ? '' : (cols[6 + idxOff] || ''),
        link: isPlaceholder(cols[7 + idxOff]) ? '' : (cols[7 + idxOff] || ''),
      });
    } else if (inTable && ln && !ln.startsWith('>') && !ln.startsWith('#')) {
      extraLines.push(rawLine);
    }
  }

  if (!rows.length) {
    rows.push({ sku: 'SP-01', name: '', price: '', unit: '', cost: '', stock: '', note: '', imageUrl: '', link: '' });
  }
  return { rows, extraNotes: extraLines.join('\n').trim() };
}

/** Serializes editable product rows back to clean 9-column Markdown for all 7 AI departments. */
export function serializeProductTableRows(rows = [], extraNotes = '') {
  const validRows = rows.filter((r) => [r.sku, r.name, r.price, r.unit, r.cost, r.stock, r.note, r.imageUrl, r.link].some((x) => String(x || '').trim()));
  const lines = [
    '# Kho Sản Phẩm & Tồn Kho',
    '',
    '> Nhập danh sách sản phẩm thật của shop bạn để 7 phòng ban AI dùng đúng tên, giá bán, đơn vị (phần/bịch), tồn kho, link ảnh và link đặt hàng.',
    '',
    '| Mã SKU | Tên sản phẩm | Giá bán (đ) | Bán theo | Giá vốn (đ) | Tồn kho | Phân loại / Điểm nổi bật | Ảnh thật (URL) | Link SP (Shopee/Web) |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ];
  validRows.forEach((r, idx) => {
    const sku = cleanCell(r.sku) || `SP-${String(idx + 1).padStart(2, '0')}`;
    lines.push(
      `| ${sku} | ${cleanCell(r.name)} | ${cleanCell(r.price)} | ${cleanCell(r.unit)} | ${cleanCell(r.cost)} | ${cleanCell(r.stock)} | ${cleanCell(r.note)} | ${cleanCell(r.imageUrl)} | ${cleanCell(r.link)} |`
    );
  });
  if (extraNotes) lines.push('', extraNotes);
  return lines.join('\n');
}

function parseBatchCsvRows(text = '') {
  const out = [];
  for (const rawLine of String(text || '').split(/\r?\n/)) {
    const ln = rawLine.trim();
    if (!ln) continue;
    const sep = ln.includes('\t') ? '\t' : ln.includes(';') ? ';' : ',';
    const cols = ln.split(sep).map((c) => c.trim().replace(/^["']|["']$/g, ''));
    if (cols.length < 2 || (/tên/i.test(cols[0]) && /giá/i.test(cols[1]))) continue;
    out.push({
      sku: '',
      name: cols[0] || '',
      price: cols[1] || '',
      unit: '',
      cost: cols[3] || '',
      stock: cols[2] || '',
      note: cols[4] || '',
      imageUrl: cols[5] || '',
      link: cols[6] || '',
    });
  }
  return out;
}

/** Resizes phone photos client-side to keep local storage compact and previews fast. */
export async function compressImageToDataUrl(file, maxDim = 1200) {
  const rawUrl = await new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(new Error('Không đọc được tệp ảnh'));
    fr.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('Tệp không phải ảnh hợp lệ'));
    im.src = rawUrl;
  });
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  if (scale === 1 && file.size < 450_000) return rawUrl;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

/** Renders a visual row-based product catalog editor with real image upload/preview and CSV quick-import. */
export function renderProductCatalogCard({ cur, apiPost, toast, onSaved }) {
  const ed = el('div', 'mkt-card');
  const head = el('div', 'mkt-row');
  const headTitle = el('h3', 'mkt-title mkt-title-ic');
  headTitle.append(withIcon('database', 'Bảng Kho Sản Phẩm & Ảnh Thật'));
  head.append(
    headTitle,
    (() => {
      const b = el('button', 'btn btn--sm');
      b.type = 'button';
      b.append(withIcon('pencil', 'Xem / Sửa Markdown thô'));
      b.addEventListener('click', () => {
        rawMode = !rawMode;
        if (rawMode) rawTa.value = serializeProductTableRows(rows, extraNotes);
        else {
          const parsed = parseProductTableRows(rawTa.value, true);
          rows = parsed.rows;
          extraNotes = parsed.extraNotes;
          renderRows();
        }
        tableWrap.hidden = rawMode;
        rawWrap.hidden = !rawMode;
        b.replaceChildren(withIcon(rawMode ? 'chart' : 'pencil', rawMode ? 'Về bảng nhập trực quan' : 'Xem / Sửa Markdown thô'));
      });
      return b;
    })()
  );

  let rawMode = false;
  const parsedInit = parseProductTableRows(cur.content || '', cur.customized);
  let rows = parsedInit.rows;
  let extraNotes = parsedInit.extraNotes;

  const toolbar = el('div', 'mkt-row');
  const toolLeft = el('div', 'mkt-row');
  const addBtn = el('button', 'btn btn--sm btn--primary');
  addBtn.type = 'button';
  addBtn.append(withIcon('plus', 'Thêm sản phẩm'));
  const sampleBtn = el('button', 'btn btn--sm');
  sampleBtn.type = 'button';
  sampleBtn.append(withIcon('sparkle', 'Chèn 3 món mẫu shop'));
  const csvToggleBtn = el('button', 'btn btn--sm');
  csvToggleBtn.type = 'button';
  csvToggleBtn.append(withIcon('upload', 'Nhập nhanh từ Excel/CSV'));
  toolLeft.append(addBtn, sampleBtn, csvToggleBtn);
  toolbar.append(toolLeft);

  const csvBox = el('div', 'mkt-post-detail');
  csvBox.hidden = true;
  const csvTa = stopKey(el('textarea'));
  csvTa.rows = 4;
  csvTa.placeholder = 'Dán mỗi dòng 1 món theo thứ tự: Tên sản phẩm, Giá bán, Tồn kho, Giá vốn, Ghi chú, Link ảnh\nVí dụ: Lạp xưởng thịt heo, 79.000, 100, 55.000, Chiên hoặc hấp ăn liền, https://...';
  const csvApply = el('button', 'btn btn--confirm btn--sm');
  csvApply.type = 'button';
  csvApply.append(withIcon('plus', 'Nạp vào bảng'));
  csvApply.addEventListener('click', () => {
    const imported = parseBatchCsvRows(csvTa.value);
    if (!imported.length) { toast('Chưa đọc được dòng sản phẩm hợp lệ.'); return; }
    const hasOnlyEmpty = rows.length === 1 && !rows[0].name.trim() && !rows[0].price.trim();
    const base = hasOnlyEmpty ? [] : rows;
    rows = base.concat(imported.map((r, i) => ({ ...r, sku: r.sku || `SP-${String(base.length + i + 1).padStart(2, '0')}` })));
    csvTa.value = '';
    csvBox.hidden = true;
    renderRows();
    toast(`Đã nạp ${imported.length} sản phẩm vào bảng — nhớ bấm Lưu!`);
  });
  csvBox.append(el('p', 'mkt-muted', 'Copy từ Excel/Google Sheet hoặc gõ cách nhau dấu phẩy (,) rồi bấm Nạp:'), csvTa, csvApply);
  csvToggleBtn.addEventListener('click', () => { csvBox.hidden = !csvBox.hidden; });

  const listEl = el('div', 'mkt-prod-list');
  const localImgHint = el('p', 'mkt-muted');
  localImgHint.textContent = 'Ảnh tải từ máy giúp AI nhận diện và xem trước ngay. Để Make tự đăng ảnh lên Facebook, nên dùng link ảnh https://... công khai (từ WordPress/Imgur/Facebook).';

  function mkCellInput(label, val, placeholder, onInput) {
    const f = el('div', 'mkt-field');
    f.append(el('label', null, label));
    const inp = stopKey(el('input'));
    inp.type = 'text';
    inp.value = val || '';
    inp.placeholder = placeholder || '';
    inp.addEventListener('input', () => onInput(inp.value));
    f.append(inp);
    return { wrap: f, inp };
  }

  function renderRows() {
    listEl.replaceChildren();
    rows.forEach((r, idx) => {
      const card = el('div', 'mkt-prod-row');
      const thumb = el('div', 'mkt-prod-thumb');
      const refreshThumb = (url) => {
        thumb.replaceChildren();
        const u = String(url || '').trim();
        if (/^(https?:\/\/|\/api\/marketing\/data\/image\?)/i.test(u)) {
          const im = el('img');
          im.src = u;
          im.alt = r.name || 'Ảnh sản phẩm';
          im.onerror = () => { thumb.replaceChildren(icon('x')); };
          thumb.append(im);
        } else {
          thumb.replaceChildren(icon('image'));
        }
      };
      refreshThumb(r.imageUrl);

      const fields = el('div', 'mkt-prod-fields');
      const g1 = el('div', 'mkt-prod-g1');
      const cSku = mkCellInput('Mã SKU', r.sku, `SP-${String(idx + 1).padStart(2, '0')}`, (v) => { r.sku = v; });
      const cName = mkCellInput('Tên sản phẩm *', r.name, 'Lạp xưởng thịt heo', (v) => { r.name = v; });
      const cPrice = mkCellInput('Giá bán *', r.price, '79.000', (v) => { r.price = v; });
      const cUnit = mkCellInput('Bán theo (Phần/Bịch)', r.unit, '1 bịch / 1 phần', (v) => { r.unit = v; });
      cUnit.inp.setAttribute('list', 'mkt-unit-presets');
      const cCost = mkCellInput('Giá vốn', r.cost, '55.000', (v) => { r.cost = v; });
      const cStock = mkCellInput('Tồn', r.stock, '100', (v) => { r.stock = v; });
      g1.append(cSku.wrap, cName.wrap, cPrice.wrap, cUnit.wrap, cCost.wrap, cStock.wrap);

      const g2 = el('div', 'mkt-prod-g2');
      const cNote = mkCellInput('Điểm nổi bật / Trạng thái', r.note, 'VD: Chiên hấp ăn liền / Xả kho', (v) => { r.note = v; });
      const cImg = mkCellInput('Ảnh thật (URL https:// hoặc tải lên)', r.imageUrl, 'https://... hoặc bấm Tải ảnh', (v) => {
        r.imageUrl = v;
        refreshThumb(v);
      });
      const cLink = mkCellInput('Link đặt hàng (Shopee / TikTok / Web)', r.link, 'https://shopee.vn/... (để rải dưới cmt)', (v) => {
        r.link = v;
      });

      const actBtns = el('div', 'mkt-row');
      const fileIn = el('input');
      fileIn.type = 'file';
      fileIn.accept = 'image/jpeg,image/png,image/webp,image/gif';
      fileIn.hidden = true;
      const upImgBtn = el('button', 'btn btn--sm');
      upImgBtn.type = 'button';
      upImgBtn.append(withIcon('image', 'Tải ảnh'));
      upImgBtn.addEventListener('click', () => fileIn.click());
      fileIn.addEventListener('change', async () => {
        const file = fileIn.files?.[0];
        fileIn.value = '';
        if (!file) return;
        upImgBtn.disabled = true;
        upImgBtn.textContent = 'Đang tải…';
        try {
          const dataUrl = await compressImageToDataUrl(file);
          const res = await apiPost('/api/marketing/data/image', { name: file.name, dataUrl });
          if (res?.ok && res.url) {
            r.imageUrl = res.url;
            cImg.inp.value = res.url;
            refreshThumb(res.url);
            toast('Đã tải ảnh thật lên! Nhớ bấm Lưu Kho Sản Phẩm.');
          } else {
            toast(res?.error || 'Không tải lên được ảnh');
          }
        } catch (err) {
          toast(err?.message || 'Lỗi đọc ảnh');
        } finally {
          upImgBtn.disabled = false;
          upImgBtn.replaceChildren(withIcon('image', 'Tải ảnh'));
        }
      });

      const delBtn = el('button', 'btn btn--sm');
      delBtn.type = 'button';
      delBtn.title = 'Xoá món này';
      delBtn.append(icon('trash'));
      delBtn.addEventListener('click', () => {
        rows.splice(idx, 1);
        if (!rows.length) rows.push({ sku: 'SP-01', name: '', price: '', unit: '', cost: '', stock: '', note: '', imageUrl: '', link: '' });
        renderRows();
      });

      actBtns.append(upImgBtn, fileIn, delBtn);
      g2.append(cNote.wrap, cImg.wrap, actBtns);

      fields.append(g1, g2, cLink.wrap);
      card.append(thumb, fields);
      listEl.append(card);
    });
  }

  function addProductRow() {
    rows.push({ sku: `SP-${String(rows.length + 1).padStart(2, '0')}`, name: '', price: '', unit: '', cost: '', stock: '', note: '', imageUrl: '', link: '' });
    renderRows();
  }

  addBtn.addEventListener('click', addProductRow);

  const bottomAddBtn = el('button', 'btn btn--sm btn--primary');
  bottomAddBtn.type = 'button';
  bottomAddBtn.append(withIcon('plus', 'Thêm sản phẩm'));
  bottomAddBtn.addEventListener('click', addProductRow);
  const bottomToolbar = el('div', 'mkt-row');
  bottomToolbar.append(bottomAddBtn);

  sampleBtn.addEventListener('click', () => {
    const hasOnlyEmpty = rows.length === 1 && !rows[0].name.trim() && !rows[0].price.trim();
    const base = hasOnlyEmpty ? [] : rows;
    rows = base.concat(SAMPLE_SHOP_ROWS.map((s, i) => ({ ...s, sku: `SP-${String(base.length + i + 1).padStart(2, '0')}` })));
    renderRows();
    toast('Đã chèn 3 món mẫu — sửa giá/ảnh theo shop bạn rồi bấm Lưu!');
  });

  const unitDatalist = el('datalist');
  unitDatalist.id = 'mkt-unit-presets';
  for (const u of ['1 bịch', '1 phần', '1 gói', '2 túi', '1 hộp', '1 kg', '1 cái', '1 combo']) {
    const opt = el('option'); opt.value = u; unitDatalist.append(opt);
  }

  const tableWrap = el('div', 'mkt-form');
  tableWrap.append(unitDatalist, toolbar, csvBox, listEl, bottomToolbar, localImgHint);
  renderRows();

  const rawWrap = el('div', 'mkt-form');
  rawWrap.hidden = true;
  const rawTa = stopKey(el('textarea'));
  rawTa.rows = 16;
  rawTa.style.width = '100%';
  rawTa.style.boxSizing = 'border-box';
  rawTa.style.padding = '10px';
  rawTa.style.borderRadius = '9px';
  rawTa.style.border = '1px solid var(--line-2)';
  rawTa.style.background = '#0E141E';
  rawTa.style.color = 'var(--ink)';
  rawTa.style.fontFamily = 'var(--mono)';
  rawTa.style.fontSize = '.78rem';
  rawWrap.append(rawTa);

  const saveBtn = el('button', 'btn btn--confirm');
  saveBtn.type = 'button';
  saveBtn.append(withIcon('save', 'Lưu vào Kho Dữ Liệu Chung'));
  saveBtn.addEventListener('click', async () => {
    saveBtn.disabled = true;
    const md = rawMode ? rawTa.value : serializeProductTableRows(rows, extraNotes);
    const r = await apiPost('/api/marketing/data', { id: cur.id, content: md });
    saveBtn.disabled = false;
    if (r?.ok) {
      toast(`Đã lưu ${rows.filter((x) => x.name.trim()).length} sản phẩm vào ${cur.file}!`);
      onSaved?.(r.items);
    } else toast(r?.error || 'Không lưu được dữ liệu');
  });

  ed.append(head, tableWrap, rawWrap, saveBtn);
  return ed;
}
