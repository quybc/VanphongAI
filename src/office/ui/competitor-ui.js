// Competitor Analysis (Apify + Meta Ad Library -> Top 10 Hot Posts) & Safe Video Reup with AI Compliance Gate.
import { el } from '../core/env.js';
import { withIcon } from './icons.js';

const fmtNum = (n) => Number(n || 0).toLocaleString('vi-VN');

function mkField(id, label, placeholder = '', type = 'text') {
  const wrap = el('div', 'mkt-field');
  const lbl = el('label', null, label);
  lbl.htmlFor = id;
  const inp = type === 'textarea' ? el('textarea') : el('input');
  inp.id = id;
  if (type !== 'textarea') inp.type = type;
  else inp.rows = 3;
  if (placeholder) inp.placeholder = placeholder;
  wrap.append(lbl, inp);
  return { wrap, inp };
}

export function renderCompetitorTop10View({ apiGet, apiPost, mdBlocks, toast, onPickForReup, onOpenApiVault }) {
  const frag = document.createDocumentFragment();
  const root = el('div', 'mkt-form');
  let compState = { config: { apifyConfigured: false, apifyMasked: '' }, posts: [], topReport: '' };

  const cfgCard = el('div', 'mkt-card');
  const cfgHead = el('div', 'mkt-row');
  const cfgTitle = el('h3', 'mkt-title mkt-title-ic');
  cfgTitle.append(withIcon('search', 'Quét bài viết đối thủ & Xếp hạng Top 10 Hot (Apify + Meta Ad Library)'));
  const cfgRight = el('div', 'mkt-row');
  const cfgBadge = el('span', 'mkt-pill', 'Đang tải…');
  const goVaultBtn = el('button', 'btn btn--sm');
  goVaultBtn.type = 'button';
  goVaultBtn.append(withIcon('key', 'Kho API →'));
  goVaultBtn.addEventListener('click', () => onOpenApiVault?.());
  cfgRight.append(cfgBadge, goVaultBtn);
  cfgHead.append(cfgTitle, cfgRight);

  let scanSource = 'meta'; // 'apify' | 'meta' | 'both'
  const srcSeg = el('div', 'mkt-subseg');
  srcSeg.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))';
  const srcBtns = new Map();
  const srcOpts = [
    { id: 'apify', label: 'Chỉ quét Apify' },
    { id: 'meta', label: 'Chỉ quét Meta Ad Library (Miễn phí)' },
    { id: 'both', label: 'Kết hợp cả hai' },
  ];

  const inputsGrid = el('div', 'mkt-grid2');
  const fQuery = mkField('mkt-comp-q', 'Từ khóa chủ đề / Tên thương hiệu đối thủ', 'VD: đồ gia dụng, hoàn cảnh khó khăn, lạp xưởng...');
  const fPages = mkField('mkt-comp-pages', 'Link Fanpage đối thủ (mỗi dòng 1 link)', 'https://www.facebook.com/tenpage1', 'textarea');
  fPages.inp.rows = 2;
  inputsGrid.append(fQuery.wrap, fPages.wrap);

  const scanRow = el('div', 'mkt-row');
  const leftOpts = el('div', 'mkt-row');
  const modeSel = el('select', 'mkt-select');
  modeSel.style.width = 'auto';
  modeSel.innerHTML = '<option value="pages">Apify: Quét theo link Page (ưu tiên)</option><option value="search">Apify: Tìm theo từ khóa chủ đề</option>';
  const daysSel = el('select', 'mkt-select');
  daysSel.style.width = 'auto';
  daysSel.setAttribute('aria-label', 'Lọc bài viết mới nhất');
  daysSel.innerHTML = '<option value="7">7 ngày gần nhất</option><option value="14">14 ngày gần nhất</option><option value="30" selected>30 ngày gần nhất</option><option value="0">Tất cả thời gian</option>';
  const minScoreSel = el('select', 'mkt-select');
  minScoreSel.style.width = 'auto';
  minScoreSel.setAttribute('aria-label', 'Lọc mức độ tương tác');
  minScoreSel.innerHTML = '<option value="0">Tất cả tương tác</option><option value="50" selected>Tương tác khá (≥ 50đ)</option><option value="200">Tương tác cao (≥ 200đ)</option><option value="500">Viral mạnh (≥ 500đ)</option>';
  leftOpts.append(modeSel, daysSel, minScoreSel);
  const scanBtn = el('button', 'btn btn--confirm');
  scanBtn.type = 'button';
  scanBtn.append(withIcon('sparkles', 'Quét dữ liệu & AI Xếp hạng Top 10'));
  scanRow.append(leftOpts, scanBtn);

  const syncSourceUI = () => {
    for (const [k, b] of srcBtns.entries()) b.classList.toggle('is-on', k === scanSource);
    const useApify = scanSource === 'apify' || scanSource === 'both';
    const useMeta = scanSource === 'meta' || scanSource === 'both';
    modeSel.hidden = !useApify;
    minScoreSel.hidden = scanSource === 'meta';
    fPages.wrap.hidden = !useApify || (scanSource === 'apify' && modeSel.value === 'search');
    fQuery.wrap.hidden = scanSource === 'apify' && modeSel.value === 'pages';
    inputsGrid.style.gridTemplateColumns = (!fQuery.wrap.hidden && !fPages.wrap.hidden) ? '' : '1fr';
    scanBtn.replaceChildren(withIcon(
      'sparkles',
      useApify && useMeta
        ? 'Quét Apify + Meta & Xếp hạng Top 10'
        : useApify
          ? 'Quét Apify & Xếp hạng Top 10'
          : 'Quét Meta Ad Library & Xếp hạng Top 10',
    ));
  };

  for (const opt of srcOpts) {
    const b = el('button', `btn btn--sm${scanSource === opt.id ? ' is-on' : ''}`, opt.label);
    b.type = 'button';
    b.addEventListener('click', () => {
      scanSource = opt.id;
      syncSourceUI();
    });
    srcBtns.set(opt.id, b);
    srcSeg.append(b);
  }
  modeSel.addEventListener('change', syncSourceUI);
  syncSourceUI();

  const errBox = el('div', 'mkt-banner mkt-banner--warn');
  errBox.hidden = true;

  const loadingCard = el('div', 'mkt-card mkt-loading-card');
  loadingCard.hidden = true;
  const loadTop = el('div', 'mkt-row');
  const loadLeft = el('div', 'mkt-row');
  const loadSpin = el('span', 'mkt-spinner');
  const loadTxt = el('b', null, 'Đang chuẩn bị…');
  loadLeft.append(loadSpin, loadTxt);
  const loadPct = el('span', 'mkt-pill', '0%');
  loadPct.dataset.st = 'working';
  loadTop.append(loadLeft, loadPct);
  const loadTrack = el('div', 'mkt-progress-track');
  const loadFill = el('div', 'mkt-progress-fill');
  loadFill.style.width = '0%';
  loadTrack.append(loadFill);
  loadingCard.append(loadTop, loadTrack);

  cfgCard.append(cfgHead, srcSeg, inputsGrid, scanRow, errBox);

  const reportCard = el('div', 'mkt-card');
  reportCard.hidden = true;
  const listCard = el('div', 'mkt-card');

  const syncConfigBadge = () => {
    const c = compState.config || {};
    cfgBadge.dataset.st = c.apifyConfigured ? 'approved' : 'pending_review';
    cfgBadge.textContent = c.apifyConfigured ? `Apify: Đã nối (${c.apifyMasked})` : 'Chưa có Apify Token';
  };

  const renderResults = () => {
    syncConfigBadge();
    reportCard.replaceChildren();
    if (compState.topReport) {
      reportCard.hidden = false;
      const rHead = el('div', 'mkt-row');
      const rTitle = el('h3', 'mkt-title mkt-title-ic');
      rTitle.append(withIcon('sparkles', 'AI Phân tích Xu hướng & Chuyển đổi'));
      const copyBtn = el('button', 'btn btn--sm');
      copyBtn.type = 'button';
      copyBtn.append(withIcon('copy', 'Copy phân tích'));
      copyBtn.addEventListener('click', () => {
        navigator.clipboard?.writeText(compState.topReport).then(() => toast('Đã copy phân tích AI!')).catch(() => {});
      });
      rHead.append(rTitle, copyBtn);
      const mdBox = el('div', 'mkt-preview md');
      if (mdBlocks) mdBox.append(mdBlocks(compState.topReport));
      else mdBox.textContent = compState.topReport;
      reportCard.append(rHead, mdBox);
    } else {
      reportCard.hidden = true;
    }

    listCard.replaceChildren();
    const posts = (compState.posts || []).slice(0, 10);
    listCard.append(el('h3', 'mkt-title', `Top ${posts.length || 10} bài viết nổi bật & chuyển đổi tốt nhất`));
    if (!posts.length) {
      listCard.append(el('p', 'mkt-muted', 'Chưa có dữ liệu bài viết đối thủ. Nhập từ khóa hoặc link Page ở trên rồi bấm "Quét dữ liệu & AI Xếp hạng Top 10".'));
      return;
    }
    const wrap = el('div', 'mkt-sched-list');
    posts.forEach((p, idx) => {
      const item = el('div', 'mkt-perf-item');
      const top = el('div', 'mkt-perf-head');
      const info = el('div', 'mkt-perf-info');
      const titleRow = el('div', 'mkt-row');
      const dateStr = p.createdAt ? new Date(p.createdAt).toLocaleString('vi-VN') : '';
      const safePageName = (p.pageName && p.pageName !== '[object Object]') ? p.pageName : 'Fanpage đối thủ';
      titleRow.append(
        el('span', 'mkt-code', `#${idx + 1}`),
        el('span', 'mkt-pill', p.source === 'meta_ad_library' ? 'Meta Ad Library' : 'Apify FB'),
        el('b', 'mkt-perf-title', safePageName),
        ...(dateStr ? [el('small', 'mkt-muted', `· Đăng ngày: ${dateStr}`)] : []),
      );
      const msg = (p.message || '(Bài viết video / hình ảnh)').replace(/\s+/g, ' ').trim();
      info.append(titleRow, el('div', 'mkt-post-snippet', msg));
      if (p.postUrl) {
        const a = el('a', 'mkt-muted');
        a.href = p.postUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = 'Mở bài gốc ↗';
        info.append(a);
      }

      const acts = el('div', 'mkt-row');
      const reupBtn = el('button', 'btn btn--primary btn--sm');
      reupBtn.type = 'button';
      reupBtn.append(withIcon('play', 'Lưu để Reup an toàn'));
      reupBtn.addEventListener('click', () => onPickForReup?.(p));
      acts.append(reupBtn);
      top.append(info, acts);

      const metricsRow = el('div', 'mkt-perf-metrics');
      const chips = p.source === 'meta_ad_library'
        ? [['Số ngày chạy Ads', `${p.adsDays} ngày`], ['Điểm chuyển đổi', fmtNum(p.score)]]
        : [['Thích', fmtNum(p.likes)], ['Bình luận', fmtNum(p.comments)], ['Chia sẻ', fmtNum(p.shares)], ['Điểm Hot', fmtNum(p.score)]];
      for (const [lbl, val] of chips) {
        const chip = el('span', 'mkt-metric-chip');
        chip.append(document.createTextNode(`${lbl}: `), el('b', null, val));
        metricsRow.append(chip);
      }
      item.append(top, metricsRow);
      wrap.append(item);
    });
    listCard.append(wrap);
  };

  scanBtn.addEventListener('click', async () => {
    const useApify = scanSource === 'apify' || scanSource === 'both';
    const useMetaAds = scanSource === 'meta' || scanSource === 'both';
    scanBtn.disabled = true;
    scanBtn.replaceChildren(withIcon('sparkles', 'Đang quét dữ liệu & AI xếp hạng…'));
    errBox.hidden = true;

    const setLoad = (pct, msg) => {
      loadingCard.hidden = false;
      loadFill.style.width = `${pct}%`;
      loadPct.textContent = `${pct}%`;
      loadTxt.textContent = msg;
    };
    setLoad(18, 'Bước 1/3: Đang kết nối & kéo bài viết từ nguồn dữ liệu…');
    const t1 = setTimeout(() => setLoad(52, 'Bước 2/3: Đang lọc bài viết mới nhất & chấm điểm chuyển đổi…'), 3500);
    const t2 = setTimeout(() => setLoad(82, 'Bước 3/3: AI đang phân tích Top 10 & viết gợi ý SEO…'), 9000);

    const r = await apiPost('/api/competitor/scan', {
      query: fQuery.inp.value.trim(),
      pageUrls: fPages.inp.value.trim(),
      useApify,
      useMetaAds,
      apifyMode: modeSel.value,
      country: 'VN',
      maxItems: scanSource === 'meta' ? 12 : 50,
      newerThanDays: Number(daysSel.value || 0),
      minScore: scanSource === 'meta' ? 0 : Number(minScoreSel.value || 0),
    });
    clearTimeout(t1);
    clearTimeout(t2);
    setLoad(100, 'Hoàn tất phân tích!');
    setTimeout(() => { loadingCard.hidden = true; }, 450);

    scanBtn.disabled = false;
    syncSourceUI();
    if (r?.errors?.length) {
      errBox.hidden = false;
      errBox.replaceChildren(document.createTextNode(r.errors.join(' · ')));
      if (useMetaAds && fQuery.inp.value.trim()) {
        const a = el('a', 'btn btn--sm');
        a.href = `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=VN&q=${encodeURIComponent(fQuery.inp.value.trim())}`;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.style.marginLeft = '8px';
        a.textContent = 'Mở Thư viện Quảng cáo FB ↗';
        errBox.append(a);
      }
    }
    if (r?.posts) {
      compState = { ...compState, ...r };
      renderResults();
      toast(r.count ? `Đã quét ${r.count} bài và xếp hạng Top 10!` : 'Đã cập nhật dữ liệu.');
    } else {
      toast(r?.error || 'Chưa kéo được dữ liệu đối thủ.');
    }
  });

  apiGet('/api/competitor/state').then((r) => {
    if (r?.ok) {
      compState = { ...compState, ...r };
      renderResults();
    }
  });

  root.append(cfgCard, loadingCard, reportCard, listCard);
  frag.append(root);
  return frag;
}

export function renderCompetitorReupView({ apiGet, apiPost, social, prefillPost = null, toast }) {
  const frag = document.createDocumentFragment();
  const root = el('div', 'mkt-form');
  const fbPages = (social?.fanpages || []).filter((f) => f.platform === 'facebook' && f.enabled !== false);
  let drafts = [];
  let activeDraftId = '';
  let pendingFile = null; // { fileName, videoBase64 }

  const formCard = el('div', 'mkt-card');
  const fHead = el('div', 'mkt-row');
  const fTitleH = el('h3', 'mkt-title mkt-title-ic');
  fTitleH.append(withIcon('shield', 'Reup Video An Toàn (Bắt buộc ghi nguồn & AI Kiểm duyệt bản quyền/FB)'));
  fHead.append(fTitleH);

  const infoBanner = el('div', 'mkt-banner mkt-banner--warn', 'Với video hoàn cảnh khó khăn / nhân văn hoặc chia sẻ lại: Bắt buộc ghi rõ tên Page/tác giả + Link bài gốc và phải qua bước AI kiểm duyệt bản quyền & chính sách Facebook trước khi nút Đăng được mở khóa.');

  const gMeta = el('div', 'mkt-grid2');
  const fAuthor = mkField('mkt-reup-author', 'Tên Page / Tác giả gốc * (Bắt buộc ghi nguồn)', 'VD: Kênh Nhân Ái / Nguyễn Văn A');
  const fSourceUrl = mkField('mkt-reup-url', 'Link bài viết / video gốc * (Bắt buộc)', 'https://www.facebook.com/...');
  gMeta.append(fAuthor.wrap, fSourceUrl.wrap);

  const gVid = el('div', 'mkt-grid2');
  const fVideoUrl = mkField('mkt-reup-vurl', 'Link file Video công khai (MP4 https://... nếu có)', 'https://...');
  const fileWrap = el('div', 'mkt-field');
  const fileLbl = el('label', null, 'Hoặc tải tệp Video từ máy (MP4/MOV ≤ 50MB)');
  const fileInp = el('input');
  fileInp.type = 'file';
  fileInp.accept = 'video/mp4,video/quicktime,video/webm';
  const fileHint = el('small', 'mkt-muted', 'Chưa chọn tệp video nào');
  fileInp.addEventListener('change', () => {
    const f = fileInp.files?.[0];
    if (!f) { pendingFile = null; fileHint.textContent = 'Chưa chọn tệp video nào'; return; }
    if (f.size > 50 * 1024 * 1024) {
      toast('Video vượt quá 50MB — hãy nén nhỏ hơn.');
      fileInp.value = '';
      pendingFile = null;
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      pendingFile = { fileName: f.name, videoBase64: String(reader.result || '') };
      fileHint.textContent = `Đã nạp: ${f.name} (${Math.round(f.size / 1024)} KB)`;
    };
    reader.readAsDataURL(f);
  });
  fileWrap.append(fileLbl, fileInp, fileHint);
  gVid.append(fVideoUrl.wrap, fileWrap);

  const fCaption = mkField('mkt-reup-cap', 'Nội dung Caption (hệ thống tự chèn thêm dòng Ghi nguồn khi đăng)', 'Viết lời dẫn nhân văn, trung thực, tránh giật tít hoặc kêu gọi quyên góp trái phép...', 'textarea');
  fCaption.inp.rows = 4;

  if (prefillPost) {
    fAuthor.inp.value = prefillPost.pageName || '';
    fSourceUrl.inp.value = prefillPost.postUrl || '';
    if (prefillPost.mediaType === 'video' && prefillPost.mediaUrl) fVideoUrl.inp.value = prefillPost.mediaUrl;
    fCaption.inp.value = prefillPost.message || '';
  }

  const pageSel = el('select', 'mkt-select');
  pageSel.setAttribute('aria-label', 'Chọn Fanpage đích để đăng Video Reup');
  if (!fbPages.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Chưa kết nối Fanpage Facebook';
    pageSel.append(opt);
    pageSel.disabled = true;
  } else {
    for (const fp of fbPages) {
      const opt = document.createElement('option');
      opt.value = fp.id;
      opt.textContent = `Đăng lên: ${fp.pageName || fp.name}`;
      if (fp.isDefault) opt.selected = true;
      pageSel.append(opt);
    }
  }

  const actsRow = el('div', 'mkt-row');
  const saveDraftBtn = el('button', 'btn');
  saveDraftBtn.type = 'button';
  saveDraftBtn.append(withIcon('check', 'Lưu nháp'));
  const auditBtn = el('button', 'btn btn--confirm');
  auditBtn.type = 'button';
  auditBtn.append(withIcon('shield', 'AI Kiểm tra Bản quyền & Chính sách FB'));
  const pubBtn = el('button', 'btn btn--primary');
  pubBtn.type = 'button';
  pubBtn.disabled = true;
  pubBtn.append(withIcon('send', 'Đăng Video Reup (cần qua kiểm duyệt)'));
  actsRow.append(saveDraftBtn, auditBtn, pubBtn);

  const auditBox = el('div', 'mkt-ai-analysis');
  auditBox.hidden = true;

  formCard.append(fHead, infoBanner, gMeta, gVid, fCaption.wrap, pageSel, actsRow, auditBox);

  const listCard = el('div', 'mkt-card');

  const syncAuditUI = (draft) => {
    if (!draft || draft.auditVerdict === 'pending') {
      auditBox.hidden = true;
      pubBtn.disabled = true;
      pubBtn.replaceChildren(withIcon('lock', 'Đăng Video Reup (cần qua kiểm duyệt)'));
      return;
    }
    auditBox.hidden = false;
    auditBox.replaceChildren();
    const v = draft.auditVerdict;
    const pill = el('span', 'mkt-pill');
    pill.dataset.st = v === 'pass' ? 'approved' : v === 'block' ? 'error' : 'pending_review';
    pill.textContent = v === 'pass' ? 'AN TOÀN ĐỂ ĐĂNG' : v === 'block' ? 'NGUY CƠ CAO — CHẶN ĐĂNG' : 'CẦN LƯU Ý / CHỈNH SỬA';
    const top = el('div', 'mkt-row');
    top.append(el('b', null, 'Kết quả kiểm duyệt AI'), pill);
    auditBox.append(top);
    if (draft.auditReport) {
      const pre = el('div', 'mkt-log-detail');
      pre.style.whiteSpace = 'pre-wrap';
      pre.textContent = draft.auditReport;
      auditBox.append(pre);
    }
    if (draft.auditData?.safeCaption) {
      const useSafeBtn = el('button', 'btn btn--sm');
      useSafeBtn.type = 'button';
      useSafeBtn.append(withIcon('sparkles', 'Áp dụng Caption an toàn gợi ý'));
      useSafeBtn.addEventListener('click', () => {
        fCaption.inp.value = draft.auditData.safeCaption;
        toast('Đã điền caption an toàn — bấm Lưu & Kiểm duyệt lại trước khi đăng.');
      });
      auditBox.append(useSafeBtn);
    }
    const canPub = (v === 'pass' || v === 'warn') && fbPages.length > 0 && draft.status !== 'published';
    pubBtn.disabled = !canPub;
    pubBtn.replaceChildren(withIcon(
      canPub ? 'send' : 'lock',
      draft.status === 'published' ? 'Đã đăng lên Fanpage' : (v === 'block' ? 'Bị chặn do vi phạm' : 'Đăng Video Reup ngay'),
    ));
  };

  const renderDraftsList = () => {
    listCard.replaceChildren();
    listCard.append(el('h3', 'mkt-title', `Kho Video Reup đã lưu (${drafts.length})`));
    if (!drafts.length) {
      listCard.append(el('p', 'mkt-muted', 'Chưa có video reup nào được lưu.'));
      return;
    }
    const wrap = el('div', 'mkt-sched-list');
    for (const d of drafts) {
      const row = el('div', 'mkt-perf-item');
      const top = el('div', 'mkt-row');
      const st = el('span', 'mkt-pill');
      st.dataset.st = d.status === 'published' ? 'approved' : (d.auditVerdict === 'block' ? 'error' : d.auditVerdict === 'pass' ? 'working' : 'pending_review');
      st.textContent = d.status === 'published' ? 'Đã đăng' : (d.auditVerdict === 'pass' ? 'Đã duyệt an toàn' : d.auditVerdict === 'block' ? 'Vi phạm / Chặn' : 'Chờ kiểm duyệt');
      top.append(el('b', null, `${d.title} · Nguồn: ${d.sourceAuthor || 'Chưa ghi'}`), st);
      const acts = el('div', 'mkt-row');
      const loadDraftBtn = el('button', 'btn btn--sm');
      loadDraftBtn.type = 'button';
      loadDraftBtn.textContent = 'Mở chỉnh sửa';
      loadDraftBtn.addEventListener('click', () => {
        activeDraftId = d.id;
        fAuthor.inp.value = d.sourceAuthor;
        fSourceUrl.inp.value = d.sourceUrl;
        fVideoUrl.inp.value = d.videoUrl;
        fCaption.inp.value = d.caption;
        fileHint.textContent = d.localFile ? `Tệp cục bộ đã lưu: ${d.localFile.split(/[/\\]/).pop()}` : 'Chưa chọn tệp video nào';
        syncAuditUI(d);
      });
      const delBtn = el('button', 'btn btn--sm');
      delBtn.type = 'button';
      delBtn.textContent = 'Xóa';
      delBtn.addEventListener('click', async () => {
        const r = await apiPost('/api/competitor/reup/delete', { id: d.id });
        if (r?.ok) { drafts = r.drafts || []; if (activeDraftId === d.id) activeDraftId = ''; renderDraftsList(); }
      });
      acts.append(loadDraftBtn, delBtn);
      row.append(top, el('small', 'mkt-path', d.sourceUrl || 'Chưa có link nguồn'), acts);
      wrap.append(row);
    }
    listCard.append(wrap);
  };

  const doSave = async () => {
    const r = await apiPost('/api/competitor/reup/save', {
      id: activeDraftId || undefined,
      sourceAuthor: fAuthor.inp.value.trim(),
      sourceUrl: fSourceUrl.inp.value.trim(),
      videoUrl: fVideoUrl.inp.value.trim(),
      caption: fCaption.inp.value.trim(),
      ...(pendingFile || {}),
    });
    if (r?.ok) {
      activeDraftId = r.draft.id;
      drafts = r.drafts || [];
      pendingFile = null;
      renderDraftsList();
      syncAuditUI(r.draft);
      return r.draft;
    }
    toast(r?.error || 'Không lưu được bản nháp.');
    return null;
  };

  saveDraftBtn.addEventListener('click', async () => {
    saveDraftBtn.disabled = true;
    const d = await doSave();
    saveDraftBtn.disabled = false;
    if (d) toast('Đã lưu video reup vào kho!');
  });

  auditBtn.addEventListener('click', async () => {
    auditBtn.disabled = true;
    auditBtn.replaceChildren(withIcon('shield', 'AI đang kiểm duyệt bản quyền & FB…'));
    const saved = await doSave();
    if (!saved) {
      auditBtn.disabled = false;
      auditBtn.replaceChildren(withIcon('shield', 'AI Kiểm tra Bản quyền & Chính sách FB'));
      return;
    }
    const r = await apiPost('/api/competitor/reup/audit', { id: saved.id });
    auditBtn.disabled = false;
    auditBtn.replaceChildren(withIcon('shield', 'AI Kiểm tra Bản quyền & Chính sách FB'));
    if (r?.ok) {
      drafts = r.drafts || [];
      renderDraftsList();
      syncAuditUI(r.draft);
      toast('Đã hoàn tất kiểm duyệt AI!');
    } else {
      toast(r?.error || 'Lỗi kiểm duyệt AI.');
    }
  });

  pubBtn.addEventListener('click', async () => {
    if (!activeDraftId) return;
    pubBtn.disabled = true;
    pubBtn.replaceChildren(withIcon('send', 'Đang đăng Video lên Fanpage…'));
    const r = await apiPost('/api/competitor/reup/publish', { id: activeDraftId, fanpageId: pageSel.value });
    if (r?.ok) {
      drafts = r.drafts || [];
      renderDraftsList();
      syncAuditUI(r.draft);
      toast('Đã đăng Video Reup kèm ghi nguồn lên Fanpage!');
    } else {
      toast(r?.error || 'Không đăng được video.');
      const cur = drafts.find((x) => x.id === activeDraftId);
      syncAuditUI(cur);
    }
  });

  apiGet('/api/competitor/state').then((r) => {
    if (r?.ok) {
      drafts = r.drafts || [];
      renderDraftsList();
    }
  });

  root.append(formCard, listCard);
  frag.append(root);
  return frag;
}
