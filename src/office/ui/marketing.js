// Marketing Studio UI: manage campaigns, inspect generated .md deliverables, approve or request AI revisions, and configure LLM API keys.
import { state } from '../core/state.js';
import { $, el } from '../core/env.js';
import { TOKEN } from '../net/live.js';
import { toast } from './activity.js';
import { closeSession, mdBlocks } from './session-drawer.js';
import { closeMac } from './mac-drawer.js';
import { DEMO } from '../demo/demo.js';
import { icon, withIcon } from './icons.js';
import { renderProductCatalogCard, parseProductTableRows, SHOP_VOICE_PRESET } from './company-data-ui.js';
import { renderApprovalCenter, renderCalendarAndQueue, renderFanpageManager, renderReportsAndLogs, renderSocialAutoCampaignForm, renderSocialConnectionCard } from './social-auto.js';

const q = () => (TOKEN ? `?k=${encodeURIComponent(TOKEN)}` : '');
const STATUS_TEXT = {
  queued: 'Chờ đến lượt',
  working: 'AI đang làm việc…',
  pending_review: 'Chờ Giám đốc duyệt',
  approved: 'Đã duyệt',
  error: 'Lỗi',
};

let drMkt, btnMkt, badgeEl, subEl, titleEl, divsEl, tabsEl, sysTabsEl, bodyEl;
let tabNow = 'campaigns';
let selectedDivision = 'marketing';
let mktState = { divisions: [], departments: [], campaigns: [], schedules: [], llm: null, companyData: [], social: null };
let selectedCampaignId = '';
let selectedDeptId = 'ceo';
let selectedDataId = 'products';
let newMode = 'campaign';
let oauthConnecting = false;
let compactMode = false;

const FALLBACK_DIVISIONS = [
  { id: 'marketing', name: 'Phòng Marketing AI', shortName: 'Marketing AI', icon: '📣', leadId: 'ceo', desc: '7 đơn vị: AI CEO + 01→06' },
  { id: 'social-auto', name: 'Phòng Tự Đăng Bài', shortName: 'Tự Đăng Bài', icon: '📱', leadId: 'auto_lead', desc: '07. Social Media Automation + 6 AI' },
];

const getDivisions = () => (mktState.divisions?.length ? mktState.divisions : FALLBACK_DIVISIONS);
const activeDivision = () => getDivisions().find((d) => d.id === selectedDivision) || getDivisions()[0];
const divDepts = (divId = selectedDivision) => (mktState.departments || []).filter((d) => (d.division || 'marketing') === divId);
const divCampaigns = (divId = selectedDivision) => (mktState.campaigns || []).filter((c) => (c.division || 'marketing') === divId);
let fileCache = new Map(); // `${campaignId}:${deptId}` -> { file, content, loading }

const WARN_RE = /chú ý|lưu ý|cần điền|cần bổ sung|cảnh báo|phạm vi|quality gate|needs_data|blocked|quan trọng|thiếu|⚠️|❗|📌/i;
const ATTN_TOKEN_RE = /(\[(?:CẦN ĐIỀN|CHÚ Ý|LƯU Ý|ĐIỀN|BỔ SUNG|TODO)[^\]]*\]|\{\{[^}]+\}\}|NEEDS_DATA|BLOCKED)/gi;

/** Highlights inline placeholders and warning tokens inside rendered text nodes safely. */
function highlightAttention(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let cur;
  while ((cur = walker.nextNode())) {
    if (cur.parentElement?.closest('code, pre, mark')) continue;
    if (ATTN_TOKEN_RE.test(cur.nodeValue || '')) nodes.push(cur);
    ATTN_TOKEN_RE.lastIndex = 0;
  }
  for (const n of nodes) {
    const parts = String(n.nodeValue || '').split(ATTN_TOKEN_RE);
    const frag = document.createDocumentFragment();
    for (const p of parts) {
      if (!p) continue;
      if (ATTN_TOKEN_RE.test(p)) frag.append(el('mark', 'mkt-attn', p));
      else frag.append(p);
      ATTN_TOKEN_RE.lastIndex = 0;
    }
    n.replaceWith(frag);
  }
}

/** Renders Markdown deliverable into structured, readable DOM with highlighted callouts and attention badges. */
function renderDeliverablePreview(markdown) {
  const box = el('div', 'mkt-preview md');
  box.append(mdBlocks(markdown));

  for (const bq of box.querySelectorAll('blockquote')) {
    const txt = bq.textContent || '';
    bq.classList.add(WARN_RE.test(txt) ? 'mkt-callout--warn' : 'mkt-callout');
  }
  for (const p of box.querySelectorAll('p')) {
    const t = (p.textContent || '').trim();
    const m = /^Workflow status:\s*(NEEDS_DATA|PASS|BLOCKED)\b/i.exec(t);
    if (m) {
      const st = m[1].toUpperCase();
      const iconName = st === 'PASS' ? 'check' : 'alert';
      const label = st === 'PASS' ? 'Đủ thông tin triển khai' : st === 'BLOCKED' ? 'Thiếu thông tin quan trọng — cần Giám đốc bổ sung' : 'Cần Giám đốc kiểm tra & điền thêm chỗ còn thiếu';
      const chip = el('div', `mkt-status-chip${st === 'PASS' ? ' is-ok' : ''}`);
      chip.append(withIcon(iconName, label));
      p.replaceWith(chip);
    }
  }
  highlightAttention(box);
  return box;
}

async function apiGet(path) {
  return fetch(`${path}${q() ? (path.includes('?') ? `&${q().slice(1)}` : q()) : ''}`).then((r) => r.json()).catch(() => null);
}

async function apiPost(path, body) {
  return fetch(`${path}${q()}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).then((r) => r.json()).catch(() => null);
}

const runMeterState = new Map();
let directHistPage = 1;
const DIRECT_HIST_PAGE_SIZE = 3;

function paintRunMeter(box, entry, onOpenCal) {
  if (!box) return;
  if (!entry) {
    box.hidden = true;
    box.replaceChildren();
    return;
  }
  const pct = Math.max(0, Math.min(100, Math.round(Number(entry.pct) || 0)));
  const status = entry.status || 'loading';
  box.hidden = false;
  box.className = `mkt-run-meter is-${status}`;

  const top = el('div', 'mkt-run-meter__top');
  const left = el('div', 'mkt-run-meter__title');
  const badge = el('span', `mkt-run-meter__badge is-${status}`);
  badge.append(icon(status === 'err' ? 'alert' : 'clock'));
  if (status === 'ok') {
    const chk = el('span', 'mkt-run-meter__subcheck');
    chk.append(icon('check'));
    badge.append(chk);
  }
  left.append(badge, el('span', 'mkt-run-meter__label', entry.label || 'Đang xử lý…'));

  const right = el('div', 'mkt-run-meter__right');
  right.append(el('span', `mkt-run-meter__pct is-${status}`, `${pct}%`));
  if (status !== 'loading' && typeof onOpenCal === 'function') {
    const goCal = el('button', 'btn btn--sm');
    goCal.type = 'button';
    goCal.append(withIcon('calendar', 'Xem trong Lịch đăng →'));
    goCal.addEventListener('click', onOpenCal);
    right.append(goCal);
  }
  top.append(left, right);

  const track = el('div', 'mkt-run-meter__track');
  const fill = el('div', 'mkt-run-meter__fill');
  fill.style.width = `${pct}%`;
  track.append(fill);

  box.replaceChildren(top, track);
}

async function runWithProgressMeter(key, box, taskFn, onOpenCal) {
  const prev = runMeterState.get(key);
  if (prev?.timer) clearInterval(prev.timer);

  const stages = [
    { at: 0, pct: 15, label: 'Đang khởi tạo & kiểm tra kênh đăng…' },
    { at: 700, pct: 38, label: 'Đang soạn nội dung & chuẩn bị ảnh/bình luận…' },
    { at: 1700, pct: 65, label: 'Đang đẩy bài viết sang Make Webhook / Facebook…' },
    { at: 3000, pct: 86, label: 'Đang chờ Make / Facebook xác nhận kết quả…' },
  ];

  const startedAt = Date.now();
  const stateObj = { status: 'loading', pct: 15, label: stages[0].label, timer: null };
  runMeterState.set(key, stateObj);
  paintRunMeter(box, stateObj, onOpenCal);

  stateObj.timer = setInterval(() => {
    const elapsed = Date.now() - startedAt;
    let target = stages[0];
    for (const s of stages) {
      if (elapsed >= s.at) target = s;
    }
    if (stateObj.pct < target.pct) stateObj.pct = target.pct;
    else if (stateObj.pct < 94) stateObj.pct += 1;
    stateObj.label = target.label;
    paintRunMeter(box, stateObj, onOpenCal);
  }, 350);

  const r = await taskFn();
  clearInterval(stateObj.timer);
  stateObj.timer = null;

  const finalState = {
    status: r?.ok ? 'ok' : 'err',
    pct: r?.ok ? 100 : Math.max(stateObj.pct, 100),
    label: r?.ok
      ? `Thành công 100% · Đã gửi ${r.publishedCount || 1} bài sang Make / Facebook!`
      : `Chưa thành công · ${r?.error || 'Kiểm tra Make đã bật (Active) hoặc xem chi tiết ở Lịch đăng.'}`,
    timer: null,
  };
  runMeterState.set(key, finalState);
  paintRunMeter(box, finalState, onOpenCal);
  return r;
}

function pendingCount(divId = '') {
  const list = divId ? divCampaigns(divId) : (mktState.campaigns || []);
  let n = 0;
  for (const c of list) {
    for (const d of Object.values(c.departments || {})) {
      if (d.status === 'pending_review') n++;
    }
  }
  return n;
}

const SYS_NAV_ITEMS = [
  { id: 'channels', icon: 'radio', label: 'Kênh đăng', fullTitle: 'Kết nối Fanpage & Make' },
  { id: 'data', icon: 'database', label: 'Kho dữ liệu', fullTitle: 'Kho dữ liệu chung' },
  { id: 'config', icon: 'gear', label: 'API AI', fullTitle: 'Cài đặt API AI' },
];

function getDivisionNavItems(divId = selectedDivision) {
  if (divId === 'social-auto') {
    const list = divCampaigns('social-auto');
    const c = list.find((x) => x.id === selectedCampaignId) || list[0] || null;
    const posts = mktState.social?.posts || [];
    const pendingPosts = posts.filter((p) => p.status === 'pending_approval' && (!c || p.campaignId === c.id)).length;
    const schCount = (mktState.schedules || []).filter((s) => (s.division || 'marketing') === 'social-auto' && s.enabled).length;
    return [
      { id: 'autopost', icon: 'zap', label: 'Tự đăng', fullTitle: 'Tự đăng bài & Lịch định kỳ', badge: schCount },
      { id: 'approval', icon: 'checks', label: 'Duyệt bài', fullTitle: 'Duyệt bài & Ảnh', badge: pendingPosts },
      { id: 'calendar', icon: 'calendar', label: 'Lịch đăng', fullTitle: 'Lịch đăng & Trạng thái' },
      { id: 'campaigns', icon: 'bot', label: 'Tiến độ AI', fullTitle: 'Tiến độ 7 AI' },
      { id: 'analytics', icon: 'chart', label: 'Hiệu quả', fullTitle: 'Báo cáo & Nhật ký' },
      { id: 'new', icon: 'plus', label: 'Giao việc', fullTitle: 'Giao việc mới' },
    ];
  }
  const pendMkt = pendingCount('marketing');
  return [
    { id: 'campaigns', icon: 'clipboard', label: 'Chiến dịch', fullTitle: 'Chiến dịch & Duyệt', badge: pendMkt },
    { id: 'new', icon: 'plus', label: 'Giao việc', fullTitle: 'Giao việc mới' },
  ];
}

function mkRailButton({ iconName, label, active, badge = 0, isDiv = false, onClick }) {
  const b = el('button', `mkt-rail-btn${isDiv ? ' mkt-rail-btn--div' : ''}${active ? ' is-on' : ''}`);
  b.type = 'button';
  b.setAttribute('role', 'tab');
  b.setAttribute('aria-selected', String(!!active));
  const icoBox = el('span', 'mkt-rail-ico');
  icoBox.append(icon(iconName));
  b.append(icoBox, el('span', 'mkt-rail-lbl', label));
  if (badge > 0) b.append(el('span', 'mkt-rail-badge', badge > 99 ? '99+' : String(badge)));
  b.addEventListener('click', onClick);
  return b;
}

function renderRailNav() {
  if (divsEl) {
    divsEl.replaceChildren();
    for (const div of getDivisions()) {
      const n = pendingCount(div.id);
      const shortLbl = div.id === 'social-auto' ? 'Tự Đăng Bài' : 'Marketing AI';
      const divIcon = div.id === 'social-auto' ? 'share' : 'megaphone';
      divsEl.append(mkRailButton({
        iconName: divIcon,
        label: shortLbl,
        active: selectedDivision === div.id,
        badge: n,
        isDiv: true,
        onClick: () => {
          selectedDivision = div.id;
          const camps = divCampaigns(div.id);
          selectedCampaignId = camps[0]?.id || '';
          selectedDeptId = div.leadId || 'ceo';
          const validIds = new Set([...getDivisionNavItems(div.id), ...SYS_NAV_ITEMS].map((x) => x.id));
          if (!validIds.has(tabNow)) tabNow = div.id === 'social-auto' ? 'autopost' : 'campaigns';
          syncBadge();
          render();
        },
      }));
    }
  }

  const divItems = getDivisionNavItems(selectedDivision);
  if (tabsEl) {
    tabsEl.replaceChildren();
    for (const it of divItems) {
      tabsEl.append(mkRailButton({
        iconName: it.icon,
        label: it.label,
        active: tabNow === it.id,
        badge: it.badge || 0,
        onClick: () => setTab(it.id),
      }));
    }
  }

  if (sysTabsEl) {
    const chCount = (mktState.social?.fanpages || []).filter((fp) => fp.enabled && fp.hasToken).length;
    sysTabsEl.replaceChildren();
    for (const it of SYS_NAV_ITEMS) {
      sysTabsEl.append(mkRailButton({
        iconName: it.icon,
        label: it.label,
        active: tabNow === it.id,
        badge: it.id === 'channels' ? chCount : 0,
        onClick: () => setTab(it.id),
      }));
    }
  }

  if (titleEl) {
    const div = activeDivision();
    const curItem = [...divItems, ...SYS_NAV_ITEMS].find((x) => x.id === tabNow) || divItems[0];
    const isSys = SYS_NAV_ITEMS.some((x) => x.id === tabNow);
    titleEl.replaceChildren();
    titleEl.className = 'mkt-title-ic';
    titleEl.append(withIcon(curItem.icon, isSys ? curItem.fullTitle : `${div.name} / ${curItem.fullTitle}`));
  }
}

function syncBadge() {
  if (!badgeEl) return;
  const n = pendingCount();
  badgeEl.hidden = n === 0;
  badgeEl.textContent = n > 99 ? '99+' : String(n);
  if (subEl && mktState.llm) {
    const p = mktState.llm.activeProvider;
    const skCount = mktState.skills?.totalCount || 0;
    const customCount = (mktState.companyData || []).filter((x) => x.customized).length;
    const label = p === 'preview' ? 'Preview' : p.toUpperCase();
    const div = activeDivision();
    const count = divDepts(div.id).length || 7;
    subEl.textContent = `${div.name} (${count} AI) · ${skCount} skills · ${customCount} nguồn dữ liệu · ${label}`;
  }
  renderRailNav();
}

export function onMarketingState(next) {
  if (!next) return;
  mktState = next;
  const camps = divCampaigns(selectedDivision);
  if (!selectedCampaignId && camps.length) selectedCampaignId = camps[0].id;
  if (selectedCampaignId && !camps.some((c) => c.id === selectedCampaignId)) {
    selectedCampaignId = camps[0]?.id || '';
  }
  // Invalidate cached files when a campaign updates so refreshed AI revisions appear immediately.
  fileCache.clear();
  syncBadge();
  const typing = drMkt && drMkt.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  const liveTabs = new Set(['campaigns', 'approval', 'calendar', 'analytics', 'new', 'channels', 'autopost']);
  if (drMkt && !drMkt.hidden && !typing && liveTabs.has(tabNow)) render();
}

async function loadState() {
  if (DEMO) return;
  const r = await apiGet('/api/marketing');
  if (r?.ok) onMarketingState(r);
}

async function ensureFileLoaded(campaignId, deptId) {
  const key = `${campaignId}:${deptId}`;
  const existing = fileCache.get(key);
  if (existing && !existing.loading) return;
  fileCache.set(key, { loading: true, file: '', content: '' });
  const r = await apiGet(`/api/marketing/file?id=${encodeURIComponent(campaignId)}&dept=${encodeURIComponent(deptId)}`);
  if (r?.ok) fileCache.set(key, { loading: false, file: r.file, content: r.content });
  else fileCache.set(key, { loading: false, file: '', content: '' });
  if (drMkt && !drMkt.hidden && tabNow === 'campaigns' && selectedCampaignId === campaignId && selectedDeptId === deptId) {
    render();
  }
}

function setTab(next) {
  tabNow = next;
  renderRailNav();
  render();
}

function openDrawer() {
  if (state.selectedId) closeSession();
  closeMac();
  drMkt.hidden = false;
  btnMkt?.setAttribute('aria-pressed', 'true');
  loadState();
  render();
}

export function closeMarketing() {
  if (!drMkt || drMkt.hidden) return;
  drMkt.hidden = true;
  btnMkt?.setAttribute('aria-pressed', 'false');
}

function renderCampaignsTab() {
  const frag = document.createDocumentFragment();
  if (DEMO) {
    frag.append(el('div', 'mkt-banner mkt-banner--warn', 'Bạn đang mở chế độ ?demo tĩnh. Hãy bỏ ?demo ở URL (mở http://localhost:4310) để chạy Công ty Marketing AI thật.'));
    return frag;
  }

  const llm = mktState.llm;
  if (llm?.activeProvider === 'preview') {
    const b = el('div', 'mkt-banner mkt-banner--warn');
    b.append(
      document.createTextNode('Hiện chưa gắn API key nên AI đang chạy ở chế độ Preview khung mẫu. '),
      (() => {
        const btn = el('button', 'btn btn--sm', 'Cài đặt API Key');
        btn.type = 'button';
        btn.addEventListener('click', () => setTab('config'));
        return btn;
      })()
    );
    frag.append(b);
  }

  const div = activeDivision();
  const isAutoDiv = div.id === 'social-auto';
  const list = divCampaigns(div.id);
  const social = mktState.social || { fanpages: [], posts: [], metas: {}, metricsSummary: {}, logs: [] };
  const c = list.find((x) => x.id === selectedCampaignId) || list[0] || null;
  if (c) selectedCampaignId = c.id;

  if (!list.length) {
    const card = el('div', 'mkt-card');
    card.append(
      el('h3', 'mkt-title', isAutoDiv ? 'Chưa có kế hoạch Tự Đăng Bài nào' : 'Chưa có chiến dịch nào'),
      el('p', 'mkt-muted', isAutoDiv
        ? 'Hãy kết nối kênh Make / Facebook ở tab "Kênh đăng", sau đó vào "Giao việc mới" để AI tự lên nội dung & lịch đăng.'
        : 'Hãy vào "Kho dữ liệu chung" nhập thông tin sản phẩm/giá/chính sách (nếu có), rồi giao việc cho AI CEO + 6 nhóm chuyên môn triển khai.'),
      (() => {
        const go = el('button', 'btn btn--confirm');
        go.type = 'button';
        go.append(withIcon(isAutoDiv ? 'bot' : 'rocket', isAutoDiv ? 'Tạo kế hoạch đầu tiên' : 'Giao việc đầu tiên'));
        go.addEventListener('click', () => setTab('new'));
        return go;
      })()
    );
    frag.append(card);
    return frag;
  }

  const pickerCard = el('div', 'mkt-card');
  const topRow = el('div', 'mkt-row');
  const sel = el('select', 'mkt-select');
  sel.setAttribute('aria-label', 'Chọn chiến dịch');
  for (const camp of list) {
    const opt = document.createElement('option');
    opt.value = camp.id;
    opt.textContent = `${camp.title} (${new Date(camp.createdAt).toLocaleDateString('vi-VN')})`;
    opt.selected = camp.id === selectedCampaignId;
    sel.append(opt);
  }
  sel.addEventListener('change', () => { selectedCampaignId = sel.value; syncBadge(); render(); });
  topRow.append(sel);

  const deptVals = Object.values(c.departments || {});
  const doneAi = deptVals.filter((d) => d.status === 'approved').length;
  const metaRow = el('div', 'mkt-row');
  metaRow.append(el('span', 'mkt-muted', `Tiến độ: ${doneAi}/${deptVals.length} AI hoàn tất · Tạo ngày ${new Date(c.createdAt).toLocaleDateString('vi-VN')}`));
  if (isAutoDiv) {
    const campPaused = !!(social.metas?.[c.id]?.paused ?? c.paused);
    const pauseBtn = el('button', 'btn btn--sm');
    pauseBtn.append(withIcon(campPaused ? 'play' : 'pause', campPaused ? 'Tiếp tục chiến dịch' : 'Tạm dừng chiến dịch'));
    pauseBtn.type = 'button';
    pauseBtn.addEventListener('click', async () => {
      pauseBtn.disabled = true;
      const r = await apiPost(campPaused ? '/api/social/campaign/resume' : '/api/social/campaign/pause', { campaignId: c.id });
      if (r?.ok) { toast(campPaused ? 'Đã tiếp tục chiến dịch!' : 'Đã tạm dừng chiến dịch!'); await loadState(); }
      else { toast(r?.error || 'Không đổi được trạng thái'); pauseBtn.disabled = false; }
    });
    metaRow.append(pauseBtn);
  }
  const failedInCamp = Object.values(c.departments || {}).filter((d) => d.status === 'error' || d.status === 'queued').length;
  if (failedInCamp > 0) {
    const retryAllBtn = el('button', 'btn btn--confirm btn--sm');
    retryAllBtn.append(withIcon('refresh', 'Chạy lại chiến dịch'));
    retryAllBtn.type = 'button';
    retryAllBtn.addEventListener('click', async () => {
      retryAllBtn.disabled = true;
      const r = await apiPost('/api/marketing/retry', { campaignId: c.id });
      if (r?.ok) { toast('Đang chạy lại chiến dịch cho các ban!'); await loadState(); }
      else { toast(r?.error || 'Không chạy lại được'); retryAllBtn.disabled = false; }
    });
    metaRow.append(retryAllBtn);
  }
  const pendingInCamp = Object.values(c.departments || {}).filter((d) => d.status === 'pending_review').length;
  if (pendingInCamp > 0) {
    const allBtn = el('button', 'btn btn--primary btn--sm');
    allBtn.append(withIcon('check', `Duyệt tất cả (${pendingInCamp})`));
    allBtn.type = 'button';
    allBtn.addEventListener('click', async () => {
      allBtn.disabled = true;
      const r = await apiPost('/api/marketing/approve-all', { campaignId: c.id });
      if (r?.ok) { onMarketingState({ ...mktState, campaigns: mktState.campaigns.map((x) => (x.id === c.id ? r.campaign : x)) }); toast('Đã duyệt toàn bộ chiến dịch!'); }
      else toast(r?.error || 'Không duyệt được');
    });
    metaRow.append(allBtn);
  }
  pickerCard.append(topRow, metaRow);
  frag.append(pickerCard);

  // Department cards: Division Lead on top + 6 specialist AIs in 2 columns (or legacy 5-dept list for older campaigns)
  const isLegacy = !!c.departments?.cmo && !c.departments?.ceo;
  const leadId = div.leadId || 'ceo';
  const deptList = isLegacy
    ? Object.values(c.departments || {}).map((d, idx) => ({ id: d.id, code: String(idx + 1).padStart(2, '0'), name: d.name, title: d.title, file: d.file, color: '#3F7CC4' }))
    : divDepts(div.id);

  if (!deptList.some((d) => d.id === selectedDeptId)) selectedDeptId = deptList[0]?.id || leadId;

  const makeDeptCard = (dm) => {
    const ds = c.departments?.[dm.id] || { status: 'queued', file: dm.file };
    const row = el('button', `mkt-dept${dm.id === leadId ? ' is-ceo' : ''}${selectedDeptId === dm.id ? ' is-sel' : ''}`);
    row.type = 'button';
    if (dm.code) row.append(el('span', 'mkt-code', dm.code));
    else {
      const dot = el('span', 'mkt-dot');
      dot.style.background = dm.color || '#3F7CC4';
      row.append(dot);
    }
    const info = el('span', 'mkt-dept-info');
    info.append(el('b', null, dm.name), el('small', null, dm.roleSummary || dm.title));
    const pill = el('span', 'mkt-pill', STATUS_TEXT[ds.status] || ds.status);
    pill.dataset.st = ds.status;
    row.append(info, pill);
    row.addEventListener('click', () => { selectedDeptId = dm.id; render(); });
    return row;
  };

  const split = el('div', 'mkt-split');
  const sideCol = el('div', 'mkt-split-side');
  const mainCol = el('div', 'mkt-split-main');

  const deptsWrap = el('div', 'mkt-depts');
  const leadMeta = deptList.find((d) => d.id === leadId);
  if (leadMeta) deptsWrap.append(makeDeptCard(leadMeta));
  const rest = deptList.filter((d) => d.id !== leadId);
  const grid = el('div', isLegacy ? 'mkt-depts' : 'mkt-dept-grid');
  for (const dm of rest) grid.append(makeDeptCard(dm));
  deptsWrap.append(grid);
  sideCol.append(deptsWrap);

  // Deliverable viewer + Director approval controls
  const curMeta = deptList.find((d) => d.id === selectedDeptId) || deptList[0];
  if (curMeta) {
    const ds = c.departments?.[curMeta.id] || {};
    const detail = el('div', 'mkt-card');
    const head = el('div', 'mkt-row');
    head.append(el('h3', 'mkt-title', `${curMeta.name}: ${curMeta.title}`));
    const pill = el('span', 'mkt-pill', STATUS_TEXT[ds.status] || ds.status);
    pill.dataset.st = ds.status || 'queued';
    head.append(pill);
    detail.append(head);

    if (ds.error) {
      detail.append(el('div', 'mkt-banner mkt-banner--warn', `Lỗi: ${ds.error}`));
      const retryDeptBtn = el('button', 'btn btn--confirm btn--sm');
      retryDeptBtn.type = 'button';
      retryDeptBtn.append(withIcon('refresh', 'Chạy lại ban này'));
      retryDeptBtn.addEventListener('click', async () => {
        retryDeptBtn.disabled = true;
        const r = await apiPost('/api/marketing/retry', { campaignId: c.id, deptId: curMeta.id });
        if (r?.ok) { toast(`Đang chạy lại ${curMeta.name}…`); await loadState(); }
        else { toast(r?.error || 'Không chạy lại được'); retryDeptBtn.disabled = false; }
      });
      detail.append(retryDeptBtn);
    }

    const key = `${c.id}:${curMeta.id}`;
    const cached = fileCache.get(key);
    if (!cached && (ds.status === 'pending_review' || ds.status === 'approved' || ds.revisions > 0)) {
      ensureFileLoaded(c.id, curMeta.id);
    }

    if (cached?.file) {
      const skInfo = ds.skillsUsed?.length ? ` · Đã dùng ${ds.skillsUsed.length} skills` : '';
      const pathEl = el('span', 'mkt-path mkt-ic-inline');
      pathEl.append(withIcon('file', `${cached.file}${skInfo}`));
      detail.append(pathEl);
    }
    if (cached?.loading) {
      detail.append(el('p', 'mkt-muted', 'Đang đọc nội dung file…'));
    } else if (cached?.content) {
      detail.append(renderDeliverablePreview(cached.content));
      const acts = el('div', 'mkt-row');
      const leftActs = el('div', 'mkt-row');
      if (ds.status !== 'approved') {
        const okBtn = el('button', 'btn btn--primary');
        okBtn.append(withIcon('check', 'Duyệt sản phẩm này'));
        okBtn.type = 'button';
        okBtn.addEventListener('click', async () => {
          okBtn.disabled = true;
          const r = await apiPost('/api/marketing/approve', { campaignId: c.id, deptId: curMeta.id });
          if (r?.ok) { toast(`Đã duyệt ${curMeta.name}!`); await loadState(); }
          else { toast(r?.error || 'Lỗi khi duyệt'); okBtn.disabled = false; }
        });
        leftActs.append(okBtn);
      }
      const copyBtn = el('button', 'btn');
      copyBtn.append(withIcon('copy', 'Copy nội dung'));
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', () => {
        navigator.clipboard?.writeText(cached.content).then(() => toast('Đã chép nội dung vào clipboard'), () => {});
      });
      leftActs.append(copyBtn);
      acts.append(leftActs);
      detail.append(acts);

      // Collapsible revision request box
      const revDet = el('details', 'mkt-adv-box');
      const revBox = el('div', 'mkt-adv-body');
      const fWrap = el('div', 'mkt-field');
      const lb = el('label', null, 'Nhập góp ý để AI sửa lại (nếu chưa ưng ý):');
      const ta = el('textarea');
      ta.rows = 2;
      ta.placeholder = 'Ví dụ: Viết giọng trẻ trung hơn, nhấn mạnh ưu đãi 20% tuần đầu...';
      ta.addEventListener('keydown', (e) => e.stopPropagation());
      fWrap.append(lb, ta);
      const revBtn = el('button', 'btn btn--confirm btn--sm');
      revBtn.type = 'button';
      revBtn.append(withIcon('pencil', 'Gửi AI viết lại'));
      revBtn.disabled = ds.status === 'working';
      revBtn.addEventListener('click', async () => {
        const fb = ta.value.trim();
        if (!fb) { toast('Vui lòng nhập góp ý để AI sửa'); return; }
        revBtn.disabled = true;
        const r = await apiPost('/api/marketing/revise', { campaignId: c.id, deptId: curMeta.id, feedback: fb });
        if (r?.ok) { toast(`${curMeta.name} đang sửa theo góp ý của bạn…`); fileCache.delete(key); await loadState(); }
        else { toast(r?.error || 'Không gửi được yêu cầu sửa'); revBtn.disabled = false; }
      });
      revBox.append(fWrap, revBtn);
      const revSum = el('summary', null);
      revSum.append((() => { const s = el('span', 'mkt-ic-inline'); s.append(withIcon('pencil', 'Góp ý để AI sửa lại bài này')); return s; })());
      revDet.append(revSum, revBox);
      detail.append(revDet);
    } else if (ds.status === 'working') {
      const wEl = el('p', 'mkt-muted mkt-ic-inline');
      wEl.append(withIcon('clock', 'AI phòng ban này đang phân tích và tạo tài liệu… Bạn có thể quan sát nhân vật làm việc trong văn phòng 3D.'));
      detail.append(wEl);
    } else {
      detail.append(el('p', 'mkt-muted', 'Đang chờ Ban Chiến lược (CMO) hoàn tất kế hoạch tổng thể để bắt đầu.'));
    }

    mainCol.append(detail);
  }

  split.append(sideCol, mainCol);
  frag.append(split);
  return frag;
}

const NEW_MODES = {
  marketing: [
    { id: 'campaign', icon: 'megaphone', title: 'Chiến dịch Marketing', desc: 'Giao một mục tiêu lớn, AI CEO phân công nhiều phòng ban' },
    { id: 'quick', icon: 'zap', title: 'Giao việc nhanh', desc: 'Ví dụ: Viết mô tả SEO cho 10 sản phẩm, tạo 5 kịch bản video' },
    { id: 'schedule', icon: 'calendar', title: 'Lập kế hoạch định kỳ', desc: 'Ví dụ: Mỗi sáng phân tích doanh thu, mỗi tuần nghiên cứu sản phẩm mới' },
  ],
  'social-auto': [
    { id: 'campaign', icon: 'bot', title: 'Chuỗi bài tự động', desc: 'Lên nội dung, QC, xếp lịch & tự đăng' },
    { id: 'quick', icon: 'zap', title: 'Giao nhanh 1 AI', desc: 'Viết bài, thiết kế hoặc QC riêng lẻ' },
  ],
};

const QUICK_PRESETS = {
  marketing: [
    { icon: 'database', label: 'SEO 10 sản phẩm', deptId: 'product', title: 'Viết mô tả chuẩn SEO cho 10 sản phẩm', prompt: 'Dựa vào danh sách sản phẩm trong Kho Dữ Liệu Chung, hãy viết tiêu đề chuẩn SEO, mô tả bán hàng chuyển đổi cao và 5 điểm nổi bật cho 10 sản phẩm chủ lực đăng Shopee & TikTok Shop.' },
    { icon: 'video', label: '5 kịch bản video TikTok', deptId: 'creative', title: 'Tạo 5 kịch bản video ngắn bán hàng', prompt: 'Viết 5 kịch bản video TikTok/Reels 30–45 giây (Hook 3s đầu, giải quyết nỗi đau, CTA gắn giỏ hàng) cho sản phẩm chủ lực.' },
    { icon: 'megaphone', label: 'Tối ưu Ads', deptId: 'ads', title: 'Rà soát & tối ưu TikTok Ads / Shopee Ads', prompt: 'Đánh giá hiệu quả quảng cáo hiện tại từ Kho Dữ Liệu Chung, đề xuất tắt nhóm kém hiệu quả, nhân nhóm thắng và viết 3 mẫu hook mới.' },
    { icon: 'chat', label: 'Kịch bản chốt đơn Pancake', deptId: 'customers', title: 'Bộ kịch bản tư vấn & chốt đơn inbox', prompt: 'Soạn tin nhắn mẫu xử lý từ chối (chê đắt, hỏi so sánh, xin freeship), chốt đơn nhanh và chăm sóc mua lại cho team CSKH.' },
    { icon: 'chart', label: 'Lời lỗ & tồn kho', deptId: 'analytics', title: 'Phân tích lợi nhuận ròng & cảnh báo tồn kho', prompt: 'Tính biên lợi nhuận sau phí sàn + Ads từ dữ liệu bán hàng, liệt kê mã hàng lãi cao nhất và mã cần đẩy tồn.' },
  ],
  'social-auto': [
    { icon: 'search', label: 'Research xu hướng tuần', deptId: 'auto_research', title: 'Nghiên cứu xu hướng, từ khóa & 7 chủ đề bài đăng', prompt: 'Tìm từ khóa SEO, hashtag đang lên và 7 chủ đề bài đăng thu hút tương tác cao trên TikTok Shop, Facebook, Shopee Feed cho sản phẩm chủ lực.' },
    { icon: 'pencil', label: 'Content 5 bài bán hàng', deptId: 'auto_content', title: 'Viết 5 bài bán hàng + caption SEO đa kênh', prompt: 'Dựa vào Kho Dữ Liệu Chung, viết 5 bài viết bán hàng kèm caption ngắn TikTok, hashtag SEO và CTA inbox/giỏ hàng.' },
    { icon: 'image', label: 'Design ảnh & prompt', deptId: 'auto_design', title: 'Thiết kế concept banner & 5 prompt ảnh sản phẩm', prompt: 'Tạo concept bố cục ảnh sản phẩm (1:1 Shopee/Facebook, 9:16 TikTok), headline dưới 8 từ và 5 prompt tạo ảnh AI chi tiết.' },
    { icon: 'shield', label: 'QC kiểm tra lỗi', deptId: 'auto_qc', title: 'Kiểm tra nội dung, giá, từ cấm & lỗi chính tả', prompt: 'Rà soát toàn bộ nội dung bài viết đối chiếu Kho Dữ Liệu Chung: kiểm tra đúng giá, chính sách đổi trả, từ cấm sàn TikTok/Shopee/Facebook.' },
    { icon: 'calendar', label: 'Scheduler giờ vàng', deptId: 'auto_scheduler', title: 'Lập lịch & khung giờ vàng đăng bài 7 ngày', prompt: 'Sắp xếp lịch đăng bài theo khung giờ vàng 7 ngày trên TikTok, Facebook, Shopee Feed và Zalo OA tránh trùng chủ đề liên tiếp.' },
    { icon: 'chart', label: 'Analytics & tối ưu', deptId: 'auto_analytics', title: 'Phân tích hiệu quả & đề xuất tối ưu bài đăng', prompt: 'Xây dựng bộ KPI đo lường sau 24h–72h và quy tắc A/B test hook/giờ đăng để nhân bản bài chuyển đổi cao.' },
  ],
};

const SCHEDULE_PRESETS = {
  marketing: [
    { icon: 'chart', label: 'Doanh thu mỗi sáng', title: 'Phân tích doanh thu & tồn kho mỗi sáng', deptId: 'analytics', cadence: 'daily', time: '08:30', weekday: 1, prompt: 'Tổng hợp doanh thu, đơn hoàn/hủy, chi phí Ads/doanh thu và cảnh báo các mã sắp hết hàng trong Kho Dữ Liệu Chung.' },
    { icon: 'search', label: 'Nghiên cứu SP mỗi tuần', title: 'Nghiên cứu xu hướng & sản phẩm mới hàng tuần', deptId: 'research', cadence: 'weekly', time: '09:00', weekday: 1, prompt: 'Khảo sát xu hướng TikTok Shop & Shopee tuần này, phân tích đối thủ và đề xuất 3 sản phẩm mới tiềm năng để test.' },
    { icon: 'megaphone', label: 'Rà soát Ads mỗi tối', title: 'Đánh giá ROAS & tối ưu Ads cuối ngày', deptId: 'ads', cadence: 'daily', time: '20:00', weekday: 1, prompt: 'Đánh giá hiệu suất Ads trong ngày, đề xuất điều chỉnh ngân sách và creative cho ngày mai.' },
  ],
  'social-auto': [
    { icon: 'bot', label: 'Tự soạn & QC bài mỗi sáng', title: 'Lên chuỗi bài đăng trong ngày (đầy đủ 7 AI)', deptId: 'all', cadence: 'daily', time: '07:30', weekday: 1, prompt: 'Tự động nghiên cứu chủ đề hôm nay, viết bài + concept ảnh, kiểm tra QC và xếp lịch đăng bài khung giờ vàng 11:30 & 20:00.' },
    { icon: 'calendar', label: 'Lập lịch cả tuần Chủ nhật', title: 'Lên lịch tự đăng bài cả tuần mới', deptId: 'auto_scheduler', cadence: 'weekly', time: '20:00', weekday: 0, prompt: 'Lập bảng lịch đăng bài 7 ngày cho TikTok, Facebook, Shopee Feed và Zalo theo dữ liệu sản phẩm trong Kho Dữ Liệu Chung.' },
    { icon: 'chart', label: 'Đánh giá bài mỗi tối', title: 'Phân tích tương tác & tối ưu bài hôm sau', deptId: 'auto_analytics', cadence: 'daily', time: '21:30', weekday: 1, prompt: 'Tổng kết hiệu quả các khung giờ đăng trong ngày và đề xuất góc hook viết lại cho ngày mai.' },
  ],
};

const WEEKDAY_NAMES = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

const SCHEDULE_POST_STYLES = [
  {
    id: 'photo',
    icon: 'image',
    tone: 'blue',
    label: 'Kèm ảnh thật',
    desc: 'Bài ngắn 1 sản phẩm + ảnh thật lấy từ Kho SP',
    tag: 'Định dạng: Ảnh + Caption',
    contentType: 'Bài ngắn 1 sản phẩm + Ảnh thật (Kiểu Shop thật)',
    samplePrompt: '🔥 Viết bài ngắn 2–4 câu tự nhiên kiểu Shop kèm icon bắt mắt, chốt thẳng giá bán và công dụng nổi bật của sản phẩm kèm ảnh thật.',
  },
  {
    id: 'color_comments',
    icon: 'chat',
    tone: 'amber',
    label: 'Nền màu + Rải cmt',
    desc: 'Thông báo xả kho nền màu (không nêu tên SP) + rải link dưới cmt',
    tag: 'Định dạng: Card màu + Cmt Link',
    contentType: 'Bài Xả kho nền nổi + Kêu gọi xem bình luận',
    samplePrompt: '✅ Suy nghĩ cả đêm — dù rất tiếc nhưng em quyết định phải xả lỗ hết toàn bộ kho bất kể giá nào để nghỉ 1 thời gian ‼️ Toàn bộ kho chỉ 10-20-30k!! Giảm 50%!! Chi tiết & link săn ngay dưới cmt 👇',
  },
  {
    id: 'text',
    icon: 'file',
    tone: 'violet',
    label: 'Bài chữ',
    desc: 'Bài viết đời thường, hỏi đáp hoặc chia sẻ không đính ảnh',
    tag: 'Định dạng: Text thuần',
    contentType: 'Bài chữ ngắn gọn (Kiểu Shop thật)',
    samplePrompt: '✨ Viết bài chữ ngắn gọn kiểu chia sẻ thật / hỏi đáp tương tác kèm icon bắt mắt với khách hàng quen của shop, không đính kèm ảnh.',
  },
];
const SCHEDULE_BG_SWATCHES = ['#D80027', '#D97706', '#1D4ED8', '#7C3AED', '#15803D'];

function mkFormField(id, label, placeholder, multi = false, def = '') {
  const wrap = el('div', 'mkt-field');
  const lb = el('label', null, label);
  lb.htmlFor = id;
  const inp = el(multi ? 'textarea' : 'input');
  inp.id = id;
  if (multi) inp.rows = 3; else inp.type = 'text';
  inp.placeholder = placeholder;
  inp.value = def;
  inp.addEventListener('keydown', (e) => e.stopPropagation());
  wrap.append(lb, inp);
  return { wrap, inp };
}

function formatVnTimeLabel(hhmm = '08:30') {
  const [hStr, mStr] = String(hhmm || '08:30').split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return String(hhmm || '08:30');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const mm = String(m).padStart(2, '0');
  const period = h < 11 ? 'sáng' : h < 13 ? 'trưa' : h < 18 ? 'chiều' : 'tối';
  return `${String(h).padStart(2, '0')}:${mm} (${h12}:${mm} ${period})`;
}

function mkTimePeriodField(id, label, defVal = '08:30') {
  const wrap = el('div', 'mkt-field');
  const lb = el('label', null, label);
  lb.htmlFor = id;

  const row = el('div', 'mkt-time-row');
  const inp = el('input');
  inp.id = id;
  inp.type = 'time';
  inp.value = /^\d{1,2}:\d{2}$/.test(String(defVal || '')) ? String(defVal).padStart(5, '0') : '08:30';
  inp.addEventListener('keydown', (e) => e.stopPropagation());

  const ampm = el('div', 'mkt-ampm');
  const amBtn = el('button', 'mkt-ampm-btn', 'Sáng (AM)');
  amBtn.type = 'button';
  const pmBtn = el('button', 'mkt-ampm-btn', 'Chiều / Tối (PM)');
  pmBtn.type = 'button';
  ampm.append(amBtn, pmBtn);
  row.append(inp, ampm);

  const hint = el('span', 'mkt-time-hint');
  const quickRow = el('div', 'mkt-presets');
  const quickTimes = [
    { val: '08:00', text: '08:00 sáng' },
    { val: '11:30', text: '11:30 trưa' },
    { val: '14:00', text: '14:00 chiều' },
    { val: '17:30', text: '17:30 chiều' },
    { val: '20:00', text: '20:00 tối' },
  ];
  const quickBtns = new Map();

  const sync = () => {
    const [hRaw, mRaw] = String(inp.value || '08:30').split(':');
    const h = Number(hRaw) || 0;
    const norm = `${String(h).padStart(2, '0')}:${String(Number(mRaw) || 0).padStart(2, '0')}`;
    amBtn.classList.toggle('is-on', h < 12);
    pmBtn.classList.toggle('is-on', h >= 12);
    hint.textContent = `Đã chọn: ${formatVnTimeLabel(norm)}`;
    for (const [v, b] of quickBtns.entries()) b.classList.toggle('is-on', v === norm);
  };

  amBtn.addEventListener('click', () => {
    const [hRaw, mRaw] = String(inp.value || '08:30').split(':');
    let h = Number(hRaw) || 0;
    if (h >= 12) h -= 12;
    inp.value = `${String(h).padStart(2, '0')}:${String(Number(mRaw) || 0).padStart(2, '0')}`;
    sync();
  });
  pmBtn.addEventListener('click', () => {
    const [hRaw, mRaw] = String(inp.value || '08:30').split(':');
    let h = Number(hRaw) || 0;
    if (h < 12) h += 12;
    inp.value = `${String(h).padStart(2, '0')}:${String(Number(mRaw) || 0).padStart(2, '0')}`;
    sync();
  });
  inp.addEventListener('input', sync);
  inp.addEventListener('change', sync);

  for (const qt of quickTimes) {
    const qb = el('button', 'btn btn--sm', qt.text);
    qb.type = 'button';
    qb.addEventListener('click', () => {
      inp.value = qt.val;
      sync();
    });
    quickRow.append(qb);
    quickBtns.set(qt.val, qb);
  }

  wrap.append(lb, row, hint, quickRow);
  sync();
  return { wrap, inp, sync };
}

function mkSelectField(id, label, options, value = '') {
  const wrap = el('div', 'mkt-field');
  const lb = el('label', null, label);
  lb.htmlFor = id;
  const sel = el('select');
  sel.id = id;
  for (const o of options) {
    const opt = el('option');
    opt.value = o.value;
    opt.textContent = o.label;
    if (String(o.value) === String(value)) opt.selected = true;
    sel.append(opt);
  }
  sel.addEventListener('keydown', (e) => e.stopPropagation());
  wrap.append(lb, sel);
  return { wrap, sel };
}

function renderCampaignModeCard(depts, div) {
  if (div.id === 'social-auto') {
    return renderSocialAutoCampaignForm({
      depts,
      div,
      social: mktState.social || {},
      companyData: mktState.companyData || [],
      apiPost,
      toast,
      loadState,
      onCreated: (camp) => {
        selectedCampaignId = camp.id;
        selectedDeptId = Object.keys(camp.departments || {})[0] || div.leadId || 'auto_lead';
        setTab('campaigns');
      },
      onOpenChannels: () => setTab('channels'),
    });
  }
  const isAuto = false;
  const card = el('div', 'mkt-card');
  const form = el('form', 'mkt-form');
  const fTitle = mkFormField(
    'mkt-f-title',
    isAuto ? 'Tên kế hoạch đăng bài *' : 'Tên chiến dịch *',
    isAuto ? 'Ví dụ: Chuỗi 7 bài tự động đa kênh tuần 2' : 'Ví dụ: Bùng nổ đơn Shopee & TikTok Shop giữa tháng'
  );
  const fProduct = mkFormField(
    'mkt-f-prod',
    'Sản phẩm / Chủ đề chính *',
    isAuto ? 'Ví dụ: Đai xoay eo 360 độ & Thảm tập yoga' : 'Ví dụ: Đai xoay eo 360 độ & Combo phụ kiện tập tại nhà'
  );
  const fAud = mkFormField('mkt-f-aud', 'Khách hàng mục tiêu', 'Ví dụ: Nữ 22–38 tuổi mua sắm trên TikTok Shop & Shopee');
  const fBudget = mkFormField('mkt-f-bud', isAuto ? 'Số lượng bài / tuần' : 'Ngân sách dự kiến', isAuto ? 'Ví dụ: 7 bài (1 bài/ngày)' : 'Ví dụ: 15 triệu / 2 tuần');
  const fChan = mkFormField('mkt-f-chan', isAuto ? 'Nền tảng tự động đăng' : 'Kênh bán & truyền thông', 'TikTok Shop, Shopee, Facebook, Pancake', false, isAuto ? 'TikTok, Facebook Page, Shopee Feed, Zalo OA' : 'TikTok Shop, Shopee, Facebook, Pancake');
  const fGoal = mkFormField('mkt-f-goal', 'Mục tiêu / KPI', isAuto ? 'Ví dụ: Duy trì 1 bài chất lượng/ngày, tăng inbox tự nhiên 30%' : 'Ví dụ: 500 đơn hàng, ROAS >= 3.5, tỷ lệ chốt inbox >= 25%');
  const fNotes = mkFormField('mkt-f-notes', 'Yêu cầu đặc biệt / Ưu đãi / Lưu ý', isAuto ? 'Ví dụ: Tự lọc từ cấm sàn, ưu tiên khung giờ 11:30 & 20:00, kèm hashtag SEO...' : 'Ví dụ: Tặng dây kháng lực, freeship đơn từ 199k, không cam kết giảm cân quá đà...', true);

  const row2 = el('div', 'mkt-grid2');
  row2.append(fBudget.wrap, fChan.wrap);

  // Department filter pills (all checked by default)
  const deptWrap = el('div', 'mkt-field');
  deptWrap.append(el('label', null, 'Nhân sự AI tham gia quy trình:'));
  const checksBox = el('div', 'mkt-checks');
  const chkMap = new Map();
  for (const d of depts) {
    const lb = el('label', 'mkt-chk');
    const cb = el('input');
    cb.type = 'checkbox';
    cb.checked = true;
    cb.value = d.id;
    lb.append(cb, document.createTextNode(d.name));
    checksBox.append(lb);
    chkMap.set(d.id, cb);
  }
  deptWrap.append(checksBox);

  const btnRow = el('div', 'mkt-row');
  const sampleBtn = el('button', 'btn');
  sampleBtn.type = 'button';
  sampleBtn.append(withIcon('sparkle', isAuto ? 'Điền mẫu Tự Đăng Bài' : 'Điền Brief mẫu bán hàng'));
  sampleBtn.addEventListener('click', () => {
    if (isAuto) {
      fTitle.inp.value = 'Chuỗi 5 bài Tự động Đăng đa kênh Tuần mới';
      fProduct.inp.value = 'Đai xoay eo 360 độ & Dây kháng lực tập tại nhà';
      fAud.inp.value = 'Nữ văn phòng & mẹ bỉm 22–38 tuổi lướt TikTok & Facebook buổi trưa/tối';
      fBudget.inp.value = '5 bài (Thứ 2 → Thứ 6)';
      fChan.inp.value = 'TikTok, Facebook Page, Shopee Feed, Zalo OA';
      fGoal.inp.value = '5 bộ bài viết + concept ảnh đã qua QC + lịch khung giờ vàng sẵn sàng đăng';
      fNotes.inp.value = 'Bám sát Kho Dữ Liệu Chung, QC rà kỹ từ cấm vi phạm sàn Shopee/TikTok trước khi Scheduler xếp lịch.';
    } else {
      fTitle.inp.value = 'Chiến dịch Đẩy mạnh Đai Xoay Eo Mùa Hè';
      fProduct.inp.value = 'Đai xoay eo 360 độ bản nâng cấp chịu lực 150kg';
      fAud.inp.value = 'Nữ văn phòng & mẹ bỉm 23–38 tuổi thích tập nhẹ tại nhà';
      fBudget.inp.value = '15.000.000đ trong 14 ngày';
      fChan.inp.value = 'TikTok Shop, Shopee Mall, Facebook Reels, Pancake';
      fGoal.inp.value = 'Đạt 600 đơn hàng đầu tiên, ROAS quảng cáo >= 3.5';
      fNotes.inp.value = 'Ưu đãi mua 1 tặng dây nhảy, freeship toàn quốc. Bám số liệu kho sản phẩm & giá niêm yết trong Kho Dữ Liệu Chung.';
    }
  });

  const leadLabel = depts.find((d) => d.id === div.leadId)?.shortName || 'Trưởng phòng';
  const submitBtn = el('button', 'btn btn--confirm');
  submitBtn.type = 'submit';
  submitBtn.append(withIcon('rocket', `Giao ${leadLabel} triển khai (${depts.length} AI)`));
  btnRow.append(sampleBtn, submitBtn);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const deptIds = [...chkMap.entries()].filter(([, cb]) => cb.checked).map(([id]) => id);
    if (!deptIds.length) { toast('Vui lòng chọn ít nhất 1 nhân sự AI.'); return; }
    submitBtn.disabled = true;
    const r = await apiPost('/api/marketing/campaign', {
      division: div.id,
      title: fTitle.inp.value,
      product: fProduct.inp.value,
      audience: fAud.inp.value,
      budget: fBudget.inp.value,
      channels: fChan.inp.value,
      goal: fGoal.inp.value,
      notes: fNotes.inp.value,
      deptIds,
    });
    submitBtn.disabled = false;
    if (!r?.ok) { toast(r?.error || 'Không tạo được kế hoạch'); return; }
    selectedCampaignId = r.campaign.id;
    selectedDeptId = Object.keys(r.campaign.departments || {})[0] || div.leadId || 'ceo';
    toast(`Đã giao cho ${leadLabel}! ${deptIds.length} AI đang chạy quy trình.`);
    await loadState();
    setTab('campaigns');
  });

  form.append(fTitle.wrap, fProduct.wrap, fAud.wrap, row2, fGoal.wrap, fNotes.wrap, deptWrap, btnRow);
  const campTitle = el('h3', 'mkt-title mkt-title-ic');
  campTitle.append(withIcon(isAuto ? 'bot' : 'megaphone', isAuto ? 'Quy trình Tự Động Đăng Bài (07. Social Media Automation)' : 'Chiến dịch Marketing tổng lực'));
  card.append(
    campTitle,
    el('p', 'mkt-muted', isAuto
      ? 'Chạy đúng quy trình tuần tự: Trưởng phòng 07 → 01. Research AI → 02. Content AI & 03. Design AI → 04. Quality Control AI → 05. Scheduler AI → 06. Analytics AI → Trưởng phòng 07 duyệt tổng.'
      : 'Giao một mục tiêu lớn, AI CEO phân công tuần tự: Nghiên cứu → Sản phẩm, Sáng tạo, Quảng cáo, Khách hàng → Phân tích tài chính → Báo cáo duyệt cuối.'),
    form
  );
  return card;
}

function renderQuickModeCard(depts, div) {
  const card = el('div', 'mkt-card');
  const form = el('form', 'mkt-form');
  const leadId = div.leadId || 'ceo';
  const deptOpts = depts.filter((d) => d.id !== leadId).map((d) => ({ value: d.id, label: d.name }));
  const leadMeta = depts.find((d) => d.id === leadId);
  if (leadMeta) deptOpts.push({ value: leadMeta.id, label: leadMeta.name });

  const defDept = (QUICK_PRESETS[div.id]?.[0]?.deptId) || deptOpts[0]?.value || '';
  const fDept = mkSelectField('mkt-q-dept', 'Giao trực tiếp cho AI chuyên trách *', deptOpts, defDept);
  const fTitle = mkFormField('mkt-q-title', 'Tên đầu việc *', div.id === 'social-auto' ? 'Ví dụ: Viết 5 caption bán hàng + hashtag TikTok' : 'Ví dụ: Viết mô tả SEO cho 10 sản phẩm chủ lực');
  const fProd = mkFormField('mkt-q-prod', 'Sản phẩm / Chủ đề liên quan (nếu có)', 'Ví dụ: Đai xoay eo 360 độ hoặc Bộ phụ kiện tập nhà');
  const fPrompt = mkFormField('mkt-q-prompt', 'Yêu cầu chi tiết *', 'Mô tả việc cần làm, số lượng đầu ra, định dạng mong muốn...', true);
  fPrompt.inp.rows = 4;

  const presetWrap = el('div', 'mkt-field');
  presetWrap.append(el('label', null, 'Mẫu việc nhanh hay dùng:'));
  const presets = el('div', 'mkt-presets');
  for (const p of (QUICK_PRESETS[div.id] || QUICK_PRESETS.marketing)) {
    const b = el('button', 'btn btn--sm');
    b.type = 'button';
    b.append(withIcon(p.icon, p.label));
    b.addEventListener('click', () => {
      fDept.sel.value = p.deptId;
      fTitle.inp.value = p.title;
      fPrompt.inp.value = p.prompt;
    });
    presets.append(b);
  }
  presetWrap.append(presets);

  const submitBtn = el('button', 'btn btn--confirm');
  submitBtn.type = 'submit';
  submitBtn.append(withIcon('zap', 'Giao việc ngay'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    submitBtn.disabled = true;
    const r = await apiPost('/api/marketing/quick', {
      deptId: fDept.sel.value,
      title: fTitle.inp.value,
      product: fProd.inp.value,
      prompt: fPrompt.inp.value,
    });
    submitBtn.disabled = false;
    if (!r?.ok) { toast(r?.error || 'Không giao được việc nhanh'); return; }
    selectedCampaignId = r.campaign.id;
    selectedDeptId = fDept.sel.value;
    toast('Đã giao việc nhanh! AI đang xử lý.');
    await loadState();
    setTab('campaigns');
  });

  form.append(presetWrap, fDept.wrap, fTitle.wrap, fProd.wrap, fPrompt.wrap, submitBtn);
  const qTitle = el('h3', 'mkt-title mkt-title-ic');
  qTitle.append(withIcon('zap', `Giao việc nhanh (${div.name})`));
  card.append(
    qTitle,
    el('p', 'mkt-muted', 'Chạy thẳng vào 1 AI chuyên trách, bỏ qua quy trình 7 bước, tự động đọc Kho Dữ Liệu Chung để trả kết quả ngay.'),
    form
  );
  return card;
}

function formatCadenceLabel(sch) {
  if (sch.cadence === 'hourly') return `Mỗi ${sch.intervalHours || 6} giờ`;
  const tLbl = formatVnTimeLabel(sch.time || (sch.cadence === 'weekly' ? '09:00' : '08:30'));
  if (sch.cadence === 'weekly') return `Hàng tuần · ${WEEKDAY_NAMES[sch.weekday ?? 1] || 'Thứ 2'} lúc ${tLbl}`;
  return `Hàng ngày · lúc ${tLbl}`;
}

function getCatalogItemsFromState() {
  const sec = (mktState.companyData || []).find((x) => x.id === 'products');
  if (!sec?.content) return [];
  return parseProductTableRows(sec.content, sec.customized).rows.filter((r) => r.name.trim());
}

function renderSocialScheduleWizard({
  div, schPresets, accounts, validPages, hasSocialConn,
  fSchAcc, fSchPage, fTitle, fDept, fCad, fTime, fWeek, fHours, fPrompt, rowTiming, syncTimingFields,
}) {
  const form = el('form', 'mkt-wiz');
  const catalog = getCatalogItemsFromState();
  const fSeo = mkFormField('mkt-s-seo', 'Từ khóa SEO ưu tiên (tuỳ chọn)', 'VD: lạp xưởng, đồ gia dụng, xả kho');
  fSeo.wrap.hidden = true;

  let curPostStyle = 'photo';
  let curBgColor = '#D80027';
  let seedComments = false;
  let userToggledComments = false;
  const selectedCross = new Set(catalog.slice(0, 3).map((x) => x.sku || x.name));

  // Top 4-step studio progress bar
  const stepBar = el('div', 'mkt-wiz-stepper');
  const stepItems = [
    { num: 1, title: 'Chọn kiểu bài' },
    { num: 2, title: 'Nhập nội dung' },
    { num: 3, title: 'Rải comment' },
    { num: 4, title: 'Lên lịch & xuất bản' },
  ];
  const stepBtns = new Map();
  const cards = new Map();
  const setActiveStep = (n, scroll = false) => {
    for (const [k, b] of stepBtns.entries()) b.classList.toggle('is-on', k === n);
    for (const [k, c] of cards.entries()) c.classList.toggle('is-focus', k === n);
    if (scroll) cards.get(n)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  stepItems.forEach((st, idx) => {
    const b = el('button', `mkt-wiz-step${st.num === 1 ? ' is-on' : ''}`);
    b.type = 'button';
    b.append(el('span', 'mkt-wiz-num', String(st.num)), document.createTextNode(st.title));
    b.addEventListener('click', () => setActiveStep(st.num, true));
    stepBar.append(b);
    stepBtns.set(st.num, b);
    if (idx < stepItems.length - 1) stepBar.append(el('span', 'mkt-wiz-line'));
  });
  form.append(stepBar);

  const mkWizCard = (num, title, sub, headRight = null) => {
    const card = el('div', 'mkt-wiz-card');
    const head = el('div', 'mkt-wiz-head');
    const left = el('div', 'mkt-wiz-title-wrap');
    const txt = el('div', 'mkt-wiz-title-txt');
    txt.append(el('h4', null, title), el('p', null, sub));
    left.append(el('span', 'mkt-wiz-badge', String(num)), txt);
    head.append(left);
    if (headRight) head.append(headRight);
    card.append(head);
    cards.set(num, card);
    return card;
  };

  // Presets compact strip inside Step 1 header
  const presetRow = el('div', 'mkt-presets');
  for (const p of schPresets) {
    const b = el('button', 'btn btn--sm');
    b.type = 'button';
    b.append(withIcon(p.icon, p.label));
    b.addEventListener('click', () => {
      fDept.sel.value = p.deptId;
      fTitle.inp.value = p.title;
      fCad.sel.value = p.cadence;
      fTime.inp.value = p.time;
      fTime.sync?.();
      fWeek.sel.value = String(p.weekday);
      fPrompt.inp.value = p.prompt;
      syncTimingFields();
      updateCounter();
      updateLivePreview();
    });
    presetRow.append(b);
  }

  // Step 1: 3 Post Style Cards matching the uploaded design
  const c1 = mkWizCard(1, 'Chọn kiểu bài viết *', 'Chọn kiểu hiển thị bài đăng khi AI tự động chạy theo lịch', presetRow);
  const styleGrid = el('div', 'mkt-style-grid');
  const styleCards = new Map();

  const swatchField = el('div', 'mkt-field');
  swatchField.hidden = true;
  swatchField.append(el('label', null, 'Màu nền bài xả kho:'));
  const swatchRow = el('div', 'mkt-swatches');
  for (const hex of SCHEDULE_BG_SWATCHES) {
    const sw = el('button', `mkt-swatch${curBgColor === hex ? ' is-on' : ''}`);
    sw.type = 'button';
    sw.style.background = hex;
    sw.title = hex;
    sw.addEventListener('click', () => {
      curBgColor = hex;
      for (const x of swatchRow.children) x.classList.toggle('is-on', x === sw);
      updateLivePreview();
    });
    swatchRow.append(sw);
  }
  swatchField.append(swatchRow);

  for (const st of SCHEDULE_POST_STYLES) {
    const b = el('button', `mkt-style-card${curPostStyle === st.id ? ' is-on' : ''}`);
    b.type = 'button';
    const icoBox = el('div', `mkt-style-ico mkt-style-ico--${st.tone}`);
    icoBox.append(icon(st.icon));
    const meta = el('div', 'mkt-style-meta');
    meta.append(el('b', null, st.label), el('small', null, st.desc), el('span', 'mkt-style-tag', st.tag));
    const chk = el('span', 'mkt-style-chk');
    chk.append(icon('check'));
    b.append(icoBox, meta, chk);
    b.addEventListener('click', () => {
      curPostStyle = st.id;
      if (!userToggledComments) {
        seedComments = st.id === 'color_comments';
        cmtSwitch.checked = seedComments;
        xProdWrap.hidden = !seedComments;
      }
      for (const [k, cardBtn] of styleCards.entries()) cardBtn.classList.toggle('is-on', k === curPostStyle);
      swatchField.hidden = curPostStyle !== 'color_comments';
      prodPickWrap.hidden = curPostStyle === 'color_comments';
      setActiveStep(1);
      updateLivePreview();
    });
    styleGrid.append(b);
    styleCards.set(st.id, b);
  }
  c1.append(styleGrid, swatchField);
  form.append(c1);

  // Step 2: Prompt Input + AI Optimization Checklist + Live Facebook Preview
  const c2 = mkWizCard(2, 'Nhập nội dung bài viết (tuỳ chọn)', 'Chọn 1 sản phẩm cần đăng (nếu viết bài SP) rồi nhập ý tưởng hoặc để AI tự viết');

  // Product selector strip for single-product post styles ('photo' & 'text')
  let selectedMainKey = catalog[0] ? (catalog[0].sku || catalog[0].name) : '__AUTO__';
  const getMainProduct = () => (selectedMainKey === '__AUTO__'
    ? null
    : (catalog.find((x) => (x.sku || x.name) === selectedMainKey) || null));

  const prodPickWrap = el('div', 'mkt-field');
  prodPickWrap.hidden = curPostStyle === 'color_comments';
  prodPickWrap.append(el('label', null, 'Chọn 1 sản phẩm đăng bài (từ Kho SP):'));
  const prodPickList = el('div', 'mkt-xprod-list');
  const prodChipBtns = new Map();
  const refreshMainProdChips = () => {
    for (const [k, b] of prodChipBtns.entries()) b.classList.toggle('is-on', k === selectedMainKey);
  };
  for (const item of catalog.slice(0, 8)) {
    const key = item.sku || item.name;
    const btn = el('button', `mkt-xprod${selectedMainKey === key ? ' is-on' : ''}`);
    btn.type = 'button';
    let thumbEl;
    if (item.imageUrl) {
      thumbEl = el('img', 'mkt-xprod-thumb'); thumbEl.src = item.imageUrl; thumbEl.alt = item.name;
    } else {
      thumbEl = el('div', 'mkt-xprod-thumb'); thumbEl.append(icon('image'));
    }
    const info = el('div', 'mkt-xprod-info');
    const pPriceUnit = [item.price, item.unit].filter(Boolean).join('/');
    info.append(el('b', null, item.name), el('small', null, pPriceUnit || item.sku || 'Sẵn kho'));
    btn.append(thumbEl, info);
    btn.addEventListener('click', () => {
      selectedMainKey = key;
      refreshMainProdChips();
      setActiveStep(2);
      updateLivePreview();
    });
    prodPickList.append(btn);
    prodChipBtns.set(key, btn);
  }
  const autoProdBtn = el('button', `mkt-xprod${selectedMainKey === '__AUTO__' ? ' is-on' : ''}`);
  autoProdBtn.type = 'button';
  const autoIco = el('div', 'mkt-xprod-thumb'); autoIco.append(icon('sparkle'));
  const autoInfo = el('div', 'mkt-xprod-info'); autoInfo.append(el('b', null, 'AI tự xoay vòng'), el('small', null, 'Tự chọn theo Kho SP'));
  autoProdBtn.append(autoIco, autoInfo);
  autoProdBtn.addEventListener('click', () => {
    selectedMainKey = '__AUTO__';
    refreshMainProdChips();
    setActiveStep(2);
    updateLivePreview();
  });
  prodPickList.append(autoProdBtn);
  prodChipBtns.set('__AUTO__', autoProdBtn);

  const editCatalogBtn = el('button', 'btn btn--sm');
  editCatalogBtn.type = 'button';
  editCatalogBtn.append(withIcon('plus', catalog.length ? 'Sửa / Thêm SP' : 'Thêm SP vào Kho'));
  editCatalogBtn.addEventListener('click', () => setTab('data'));
  prodPickList.append(editCatalogBtn);
  prodPickWrap.append(prodPickList);

  const sec2 = el('div', 'mkt-wiz-sec2');

  // Left: Prompt box + 3 helper buttons
  const promptCol = el('div', 'mkt-prompt-wrap');
  const promptBox = el('div', 'mkt-prompt-box');
  fPrompt.inp.placeholder = 'VD: Viết bài giới thiệu Lạp xưởng thịt heo 79k hoặc Xả kho cuối tuần, ngắn gọn kiểu Shop...';
  const charCnt = el('span', 'mkt-char-cnt', `${fPrompt.inp.value.length}/2000`);
  let syncRunNowLock = () => {};
  const updateCounter = () => {
    charCnt.textContent = `${fPrompt.inp.value.length}/2000`;
    syncRunNowLock();
  };
  promptBox.append(fPrompt.inp, charCnt);

  const helperRow = el('div', 'mkt-row');
  const bSug = el('button', 'btn btn--sm');
  bSug.type = 'button';
  bSug.append(withIcon('sparkle', 'Gợi ý nội dung'));
  bSug.addEventListener('click', () => {
    const st = SCHEDULE_POST_STYLES.find((x) => x.id === curPostStyle);
    const chosen = getMainProduct() || catalog[0];
    const prodHint = curPostStyle !== 'color_comments' && chosen
      ? ` (ưu tiên sản phẩm: ${chosen.name}${chosen.price ? ` ${chosen.price}` : ''})`
      : '';
    fPrompt.inp.value = `${st?.samplePrompt || ''}${prodHint}`;
    if (!fTitle.inp.value.trim()) {
      fTitle.inp.value = curPostStyle !== 'color_comments' && chosen
        ? `Lịch ${st?.label || 'đăng'} — ${chosen.name}`
        : `Lịch ${st?.label || 'đăng bài'} tự động`;
    }
    updateCounter();
    updateLivePreview();
  });

  const bSeo = el('button', 'btn btn--sm');
  bSeo.type = 'button';
  bSeo.append(withIcon('clipboard', 'Từ khóa SEO'));
  bSeo.addEventListener('click', () => {
    fSeo.wrap.hidden = !fSeo.wrap.hidden;
    bSeo.classList.toggle('is-on', !fSeo.wrap.hidden);
  });

  const variantsBox = el('div', 'mkt-variants-wrap');
  variantsBox.hidden = true;
  let generatedVariants = [];
  let selectedVariantIdx = -1;

  const renderVariantsPanel = () => {
    variantsBox.replaceChildren();
    if (!generatedVariants.length) {
      variantsBox.hidden = true;
      return;
    }
    variantsBox.hidden = false;
    const vHead = el('div', 'mkt-variants-head');
    const vLbl = el('span', 'mkt-ic-inline');
    vLbl.append(withIcon('sparkle', 'Chọn 1 phiên bản AI vừa viết để dùng cho bài đăng:'));
    const reRunBtn = el('button', 'btn btn--sm');
    reRunBtn.type = 'button';
    reRunBtn.append(withIcon('refresh', 'Viết lại 3 mẫu khác'));
    reRunBtn.addEventListener('click', () => runGenerateVariants());
    vHead.append(vLbl, reRunBtn);

    const vGrid = el('div', 'mkt-variants-grid');
    generatedVariants.forEach((v, idx) => {
      const cardBtn = el('button', `mkt-variant-card${selectedVariantIdx === idx ? ' is-on' : ''}`);
      cardBtn.type = 'button';
      const top = el('div', 'mkt-variant-top');
      top.append(
        el('span', 'mkt-code', `Mẫu ${idx + 1} · ${v.angle || 'Gợi ý'}`),
        (() => {
          const stPill = el('span', 'mkt-pill');
          stPill.dataset.st = selectedVariantIdx === idx ? 'approved' : 'pending_review';
          stPill.textContent = selectedVariantIdx === idx ? 'Đang chọn' : 'Chọn mẫu này';
          return stPill;
        })()
      );
      const body = el('p', 'mkt-variant-body', v.body);
      cardBtn.append(top, body);
      if (v.hashtags) cardBtn.append(el('div', 'mkt-variant-tags', v.hashtags));
      cardBtn.addEventListener('click', () => {
        selectedVariantIdx = idx;
        fPrompt.inp.value = [v.body, v.hashtags].filter(Boolean).join('\n');
        updateCounter();
        renderVariantsPanel();
        updateLivePreview();
        toast(`Đã chọn Mẫu ${idx + 1} cho bài viết!`);
      });
      vGrid.append(cardBtn);
    });
    variantsBox.append(vHead, vGrid);
  };

  const runGenerateVariants = async () => {
    bVar.disabled = true;
    bVar.replaceChildren(withIcon('clock', 'AI đang viết…'));
    variantsBox.hidden = false;
    variantsBox.replaceChildren(el('div', 'mkt-muted mkt-ic-inline', 'AI đang phân tích Kho Sản Phẩm để tạo 3 phiên bản khác nhau…'));
    const fp = validPages.find((p) => p.id === fSchPage.sel.value) || validPages[0];
    const chosenProd = getMainProduct();
    const r = await apiPost('/api/marketing/variants', {
      postStyle: curPostStyle,
      idea: fPrompt.inp.value.trim(),
      seoKeywords: fSeo.inp.value.trim(),
      fanpageName: fp?.name || 'THU BÙI SHOP',
      productName: curPostStyle !== 'color_comments' && chosenProd ? chosenProd.name : '',
    });
    bVar.disabled = false;
    bVar.replaceChildren(withIcon('refresh', 'Tạo nhiều phiên bản'));
    if (!r?.ok || !Array.isArray(r.variants) || !r.variants.length) {
      variantsBox.hidden = true;
      toast(r?.error || 'Không tạo được phiên bản bài viết lúc này.');
      return;
    }
    generatedVariants = r.variants;
    selectedVariantIdx = 0;
    const first = generatedVariants[0];
    fPrompt.inp.value = [first.body, first.hashtags].filter(Boolean).join('\n');
    updateCounter();
    renderVariantsPanel();
    updateLivePreview();
    toast(`AI (${String(r.provider || 'AI').toUpperCase()}) đã tạo ${generatedVariants.length} phiên bản — bấm để chọn!`);
  };

  const bVar = el('button', 'btn btn--sm');
  bVar.type = 'button';
  bVar.append(withIcon('refresh', 'Tạo nhiều phiên bản'));
  bVar.addEventListener('click', () => runGenerateVariants());
  helperRow.append(bSug, bSeo, bVar);
  promptCol.append(promptBox, helperRow, fSeo.wrap);

  // Middle: AI Optimization Checklist
  const optBox = el('div', 'mkt-opt-box');
  const optHead = el('div', 'mkt-opt-head');
  optHead.append(withIcon('sparkle', 'AI sẽ xử lý và tối ưu:'));
  optBox.append(optHead);
  for (const itemTxt of [
    'Viết tiêu đề & caption ngắn gọn kiểu Shop',
    'Đối chiếu giá bán khớp Kho Sản Phẩm',
    'Thêm hashtag phù hợp từng Fanpage',
    'Tự gắn ảnh thật / card màu đúng kiểu',
    'Gợi ý lời kêu gọi hành động (CTA)',
  ]) {
    const row = el('div', 'mkt-opt-item');
    const c = el('span', 'mkt-opt-chk');
    c.append(icon('check'));
    row.append(c, el('span', null, itemTxt));
    optBox.append(row);
  }

  const fCmtLink = mkFormField('mkt-s-cmtlink', 'Link rải kèm bình luận (Shopee / TikTok / Link tổng — tuỳ chọn)', 'VD: https://shopee.vn/shopcuaban (tự gắn vào bình luận nếu món chưa có link riêng)');

  const buildCommentsPreviewList = ({ pageName, avatarUrl, products }) => {
    const list = el('div', 'mkt-live-fb-cmts');
    const sharedLink = fCmtLink.inp.value.trim();
    for (const item of products.slice(0, 3)) {
      const cRow = el('div', 'mkt-live-cmt');
      const cav = el('div', 'mkt-live-cmt-av');
      if (avatarUrl) {
        const img = el('img'); img.src = avatarUrl; img.alt = pageName; cav.append(img);
      } else {
        cav.textContent = (pageName.trim()[0] || 'S').toUpperCase();
      }
      const bub = el('div', 'mkt-live-cmt-bub');
      const priceUnit = [item.price, item.unit].filter(Boolean).join('/');
      const titleLine = `🔥 ${[item.name, priceUnit].filter(Boolean).join(' — ')}`;
      const itemLink = item.link || sharedLink;
      bub.append(
        el('b', null, `${pageName} · Tác giả`),
        el('span', null, titleLine)
      );
      if (itemLink) {
        const lnk = el('span', null, `👉 ${itemLink}`);
        lnk.style.color = '#3B82F6';
        lnk.style.wordBreak = 'break-all';
        bub.append(lnk);
      }
      if (item.imageUrl) {
        const cImg = el('img', 'mkt-live-cmt-img');
        cImg.src = item.imageUrl;
        cImg.alt = item.name;
        bub.append(cImg);
      }
      cRow.append(cav, bub);
      list.append(cRow);
    }
    return list;
  };

  // Right: Live Facebook Preview
  const prevCol = el('div', 'mkt-field');
  const prevLbl = el('label', 'mkt-ic-inline');
  prevLbl.append(withIcon('eye', 'Xem trước bài viết'));
  const fbPrev = el('div', 'mkt-live-fb');
  const xCmtPrevBox = el('div', 'mkt-xcmt-preview');

  const updateLivePreview = () => {
    fbPrev.replaceChildren();
    const fp = validPages.find((p) => p.id === fSchPage.sel.value) || validPages[0];
    const pageName = fp?.name || 'THU BÙI SHOP';
    const top = el('div', 'mkt-live-fb-top');
    const who = el('div', 'mkt-live-fb-who');
    const av = el('div', 'mkt-live-fb-av');
    if (fp?.avatarUrl) {
      const img = el('img'); img.src = fp.avatarUrl; img.alt = pageName; av.append(img);
    } else {
      av.textContent = (pageName.trim()[0] || 'S').toUpperCase();
    }
    const meta = el('div', null);
    const small = el('small', null);
    small.append(document.createTextNode('2 giờ · '), icon('globe'));
    meta.append(el('b', null, pageName), small);
    who.append(av, meta);
    top.append(who, el('span', null, '•••'));
    fbPrev.append(top);

    const sampleItem = getMainProduct() || catalog[0];
    const samplePriceUnit = sampleItem ? [sampleItem.price, sampleItem.unit].filter(Boolean).join('/') : '';
    const typed = fPrompt.inp.value.trim();
    const fallbackCap = curPostStyle === 'color_comments'
      ? '✅ Suy nghĩ cả đêm — dù rất tiếc nhưng em quyết định phải xả lỗ hết toàn bộ kho bất kể giá nào để nghỉ 1 thời gian ‼️ Toàn bộ kho chỉ 10-20-30k!! Chi tiết dưới cmt 👇'
      : sampleItem
        ? `🔥 ${sampleItem.name}${samplePriceUnit ? ` giá chỉ ${samplePriceUnit}` : ''} ✅ Hàng sẵn kho chốt đơn inbox ngay 👇`
        : '✨ Bài viết ngắn gọn, đời thường kiểu Shop thật kèm icon bắt mắt để thu hút khách tương tác mỗi ngày 👇';
    const previewBody = typed ? typed.slice(0, 160) : fallbackCap;

    if (curPostStyle === 'color_comments') {
      const card = el('div', 'mkt-live-fb-color');
      card.style.background = curBgColor;
      card.textContent = previewBody;
      fbPrev.append(card);
    } else {
      fbPrev.append(el('div', 'mkt-live-fb-cap', previewBody));
      if (curPostStyle === 'photo' && sampleItem?.imageUrl) {
        const im = el('img', 'mkt-live-fb-img');
        im.src = sampleItem.imageUrl;
        im.alt = sampleItem.name;
        fbPrev.append(im);
      }
    }
    const chosenCross = catalog.filter((item) => selectedCross.has(item.sku || item.name));
    const activeComments = seedComments
      ? (chosenCross.length ? chosenCross : (catalog.length ? catalog.slice(0, 2) : [{ name: 'Sản phẩm kèm giá từ Kho SP', price: '', imageUrl: '' }]))
      : [];
    const stats = el('div', 'mkt-live-fb-stats');
    const cmtTxt = activeComments.length ? `${activeComments.length} bình luận sản phẩm` : '286 bình luận';
    stats.append(el('span', null, '1,2K tương tác'), el('span', null, cmtTxt));
    fbPrev.append(stats);
    if (activeComments.length) {
      fbPrev.append(buildCommentsPreviewList({ pageName, avatarUrl: fp?.avatarUrl, products: activeComments }));
    }

    // Update Step 3 inline comment preview as well
    xCmtPrevBox.replaceChildren();
    if (activeComments.length) {
      const pTitle = el('label', 'mkt-ic-inline');
      pTitle.append(withIcon('eye', `Xem trước ${activeComments.length} bình luận sẽ rải dưới bài:`));
      xCmtPrevBox.append(pTitle, buildCommentsPreviewList({ pageName, avatarUrl: fp?.avatarUrl, products: activeComments }));
    }
  };
  fPrompt.inp.addEventListener('input', () => { updateCounter(); updateLivePreview(); setActiveStep(2); });
  fSchPage.sel.addEventListener('change', updateLivePreview);
  prevCol.append(prevLbl, fbPrev);

  sec2.append(promptCol, optBox, prevCol);
  c2.append(prodPickWrap, sec2, variantsBox);
  form.append(c2);

  // Step 3: Cross-sell Product Comment Seeding
  const cmtSwitch = el('input');
  cmtSwitch.type = 'checkbox';
  cmtSwitch.checked = seedComments;
  const switchLbl = el('label', 'mkt-switch-lbl');
  switchLbl.append(document.createTextNode('Bật tính năng này'), cmtSwitch, el('span', 'mkt-switch-track'));
  const c3 = mkWizCard(3, 'Rải comment sản phẩm khác (tự động)', 'AI sẽ tự động gắn các sản phẩm liên quan dưới bình luận để tăng tương tác và bán chéo', switchLbl);

  const xProdWrap = el('div', 'mkt-form');
  xProdWrap.hidden = !seedComments;
  xProdWrap.append(el('label', null, 'Gợi ý sản phẩm liên quan từ Kho SP (bấm để chọn / bỏ chọn):'));
  const xList = el('div', 'mkt-xprod-list');
  for (const item of catalog.slice(0, 6)) {
    const key = item.sku || item.name;
    const btn = el('button', `mkt-xprod${selectedCross.has(key) ? ' is-on' : ''}`);
    btn.type = 'button';
    let thumbEl;
    if (item.imageUrl) {
      thumbEl = el('img', 'mkt-xprod-thumb');
      thumbEl.src = item.imageUrl;
      thumbEl.alt = item.name;
    } else {
      thumbEl = el('div', 'mkt-xprod-thumb');
      thumbEl.append(icon('image'));
    }
    const info = el('div', 'mkt-xprod-info');
    const pPriceUnit = [item.price, item.unit].filter(Boolean).join('/');
    info.append(el('b', null, item.name), el('small', null, pPriceUnit || item.sku || 'Sẵn kho'));
    btn.append(thumbEl, info);
    btn.addEventListener('click', () => {
      if (selectedCross.has(key)) selectedCross.delete(key);
      else selectedCross.add(key);
      btn.classList.toggle('is-on', selectedCross.has(key));
      setActiveStep(3);
      updateLivePreview();
    });
    xList.append(btn);
  }
  const addMoreBtn = el('button', 'btn btn--sm');
  addMoreBtn.type = 'button';
  addMoreBtn.append(withIcon('plus', catalog.length ? 'Chọn thêm ở Kho SP' : 'Thêm sản phẩm vào Kho SP'));
  addMoreBtn.addEventListener('click', () => setTab('data'));
  fCmtLink.inp.addEventListener('input', updateLivePreview);
  xList.append(addMoreBtn);
  xProdWrap.append(fCmtLink.wrap, xList, xCmtPrevBox);

  cmtSwitch.addEventListener('change', () => {
    userToggledComments = true;
    seedComments = cmtSwitch.checked;
    xProdWrap.hidden = !seedComments;
    setActiveStep(3);
    updateLivePreview();
  });
  c3.append(xProdWrap);
  form.append(c3);

  // Step 4: Schedule Timing, Fanpage & Submit
  const c4 = mkWizCard(4, 'Lên lịch & xuất bản', 'Tích chọn 1 hoặc nhiều Fanpage áp dụng, tần suất lặp lại và khung giờ tự động đăng');
  if (!hasSocialConn) {
    const warn = el('div', 'mkt-banner mkt-banner--warn mkt-row');
    const warnTxt = el('span', 'mkt-ic-inline');
    warnTxt.append(withIcon('lock', 'Kết nối Make Webhook hoặc Facebook ở tab Kênh đăng trước khi lưu lịch tự động.'));
    const goChan = el('button', 'btn btn--sm');
    goChan.type = 'button';
    goChan.append(withIcon('radio', 'Mở Kênh đăng →'));
    goChan.addEventListener('click', () => setTab('channels'));
    warn.append(warnTxt, goChan);
    c4.append(warn);
  }

  const defaultPage = validPages.find((p) => p.isDefault) || validPages[0];
  const selectedPageIds = new Set(defaultPage ? [defaultPage.id] : []);
  const pageField = el('div', 'mkt-field');
  const pageHead = el('div', 'mkt-sched-head');
  const pageCountLbl = el('label', null, '');
  const syncPageCountLbl = () => {
    pageCountLbl.textContent = validPages.length
      ? `Fanpage áp dụng * (đã chọn ${selectedPageIds.size}/${validPages.length} Page)`
      : 'Fanpage áp dụng * (chưa có Page nào)';
  };
  const pageHeadActs = el('div', 'mkt-row');
  if (validPages.length > 1) {
    const allBtn = el('button', 'btn btn--sm');
    allBtn.type = 'button';
    const syncAllBtnText = () => {
      const allOn = selectedPageIds.size === validPages.length;
      allBtn.textContent = allOn ? 'Bỏ chọn hết' : 'Chọn tất cả';
    };
    syncAllBtnText();
    allBtn.addEventListener('click', () => {
      const allOn = selectedPageIds.size === validPages.length;
      selectedPageIds.clear();
      if (!allOn) validPages.forEach((p) => selectedPageIds.add(p.id));
      for (const box of pageGrid.querySelectorAll('.mkt-page-check')) {
        const cb = box.querySelector('input[type="checkbox"]');
        const on = selectedPageIds.has(box.dataset.id);
        if (cb) cb.checked = on;
        box.classList.toggle('is-on', on);
      }
      syncPageCountLbl();
      syncAllBtnText();
      syncRunNowLock();
      setActiveStep(4);
      updateLivePreview();
    });
    pageHeadActs.append(allBtn);
  }
  const managePagesBtn = el('button', 'btn btn--sm');
  managePagesBtn.type = 'button';
  managePagesBtn.append(withIcon('radio', 'Thêm / Quản lý Page'));
  managePagesBtn.addEventListener('click', () => setTab('channels'));
  pageHeadActs.append(managePagesBtn);
  pageHead.append(pageCountLbl, pageHeadActs);

  const pageGrid = el('div', 'mkt-page-picker');
  for (const fp of validPages) {
    const on = selectedPageIds.has(fp.id);
    const lbl = el('label', `mkt-page-check${on ? ' is-on' : ''}`);
    lbl.dataset.id = fp.id;
    const cb = el('input');
    cb.type = 'checkbox';
    cb.checked = on;
    cb.addEventListener('change', () => {
      if (cb.checked) selectedPageIds.add(fp.id);
      else selectedPageIds.delete(fp.id);
      lbl.classList.toggle('is-on', cb.checked);
      if (fSchPage?.sel) fSchPage.sel.value = [...selectedPageIds][0] || '';
      syncPageCountLbl();
      syncRunNowLock();
      setActiveStep(4);
      updateLivePreview();
    });
    const nameEl = el('span', 'mkt-page-name', fp.name);
    const platEl = el('span', 'mkt-code', fp.platform);
    lbl.append(cb, nameEl, platEl);
    pageGrid.append(lbl);
  }
  syncPageCountLbl();
  pageField.append(pageHead, pageGrid);

  const gSchedule = el('div', 'mkt-grid2');
  gSchedule.append(fTitle.wrap, fCad.wrap);
  if (accounts.length && fSchAcc) {
    c4.append(fSchAcc.wrap, pageField, gSchedule, rowTiming);
  } else {
    c4.append(pageField, gSchedule, rowTiming);
  }
  for (const inp of [fTitle.inp, fCad.sel, fTime.inp, fWeek.sel, fHours.inp]) {
    inp.addEventListener('focus', () => setActiveStep(4));
  }
  form.append(c4);

  // Bottom Wizard Footer
  const footer = el('div', 'mkt-wiz-footer');
  const resetBtn = el('button', 'btn');
  resetBtn.type = 'button';
  resetBtn.append(withIcon('back', 'Làm mới lựa chọn'));

  const rightActs = el('div', 'mkt-row');
  const runNowBtn = el('button', 'btn btn--confirm');
  runNowBtn.type = 'button';

  syncRunNowLock = () => {
    const hasContent = Boolean(fPrompt.inp.value.trim());
    const hasPages = selectedPageIds.size > 0;
    const canRun = hasSocialConn && hasPages && hasContent;
    runNowBtn.disabled = !canRun;
    runNowBtn.title = !hasSocialConn
      ? 'Kết nối Fanpage trước'
      : !hasPages
        ? 'Tích chọn ít nhất 1 Fanpage'
        : !hasContent
          ? 'Nhập nội dung hoặc chọn mẫu AI ở Bước 2 để mở khóa'
          : 'Chạy và đăng bài ngay';
    runNowBtn.replaceChildren(withIcon(
      canRun ? 'play' : 'lock',
      canRun ? 'Chạy ngay bây giờ' : (!hasContent ? 'Nhập nội dung để chạy' : 'Chạy ngay bây giờ'),
    ));
  };
  syncRunNowLock();

  const saveBtn = el('button', 'btn btn--wiz-primary');
  saveBtn.type = 'submit';
  saveBtn.disabled = !hasSocialConn;
  saveBtn.append(withIcon(hasSocialConn ? 'rocket' : 'lock', hasSocialConn ? 'Lưu lịch định kỳ →' : 'Kết nối Fanpage trước'));
  rightActs.append(runNowBtn, saveBtn);
  footer.append(resetBtn, rightActs);
  form.append(footer);

  const collectWizardPayload = () => {
    const styleObj = SCHEDULE_POST_STYLES.find((x) => x.id === curPostStyle);
    const chosenProducts = catalog.filter((item) => selectedCross.has(item.sku || item.name)).map((item) => ({
      name: item.name,
      price: item.price || '',
      unit: item.unit || '',
      imageUrl: item.imageUrl || '',
      link: item.link || '',
    }));
    const chosenMain = curPostStyle !== 'color_comments' ? getMainProduct() : null;
    const finalTitle = fTitle.inp.value.trim()
      || (chosenMain ? `${styleObj?.label || 'Đăng'} · ${chosenMain.name} (${fTime.inp.value || '08:30'})` : `${styleObj?.label || 'Bài tự động'} (${fTime.inp.value || '08:30'})`);
    const finalPrompt = fPrompt.inp.value.trim() || styleObj?.samplePrompt || 'Tự động tạo bài viết ngắn gọn kiểu Shop bám sát Kho Sản Phẩm.';
    return {
      styleObj,
      chosenMain,
      payload: {
        division: div.id,
        accountId: fSchAcc?.sel.value || '',
        fanpageIds: [...selectedPageIds],
        postStyle: curPostStyle,
        bgColor: curPostStyle === 'color_comments' ? curBgColor : '',
        seedComments,
        commentLink: seedComments ? fCmtLink.inp.value.trim() : '',
        commentProducts: seedComments ? chosenProducts : [],
        product: chosenMain ? chosenMain.name : '',
        mediaSpec: curPostStyle === 'photo' && chosenMain?.imageUrl ? chosenMain.imageUrl : '',
        seoKeywords: fSeo.inp.value.trim(),
        contentType: styleObj ? styleObj.contentType : '',
        tone: 'Ngắn gọn, đời thường kiểu Shop (2–4 câu, giá rõ, không văn mẫu)',
        title: finalTitle,
        deptId: fDept.sel.value,
        cadence: fCad.sel.value,
        time: fTime.inp.value,
        weekday: Number(fWeek.sel.value),
        intervalHours: Number(fHours.inp.value) || 6,
        prompt: finalPrompt,
      },
    };
  };

  const wizStatus = el('div', 'mkt-run-meter');
  wizStatus.hidden = true;
  form.append(wizStatus);
  paintRunMeter(wizStatus, runMeterState.get('wizard'), () => setTab('calendar'));

  resetBtn.addEventListener('click', () => {
    fTitle.inp.value = '';
    fPrompt.inp.value = '';
    fSeo.inp.value = '';
    runMeterState.delete('wizard');
    paintRunMeter(wizStatus, null);
    updateCounter();
    updateLivePreview();
    setActiveStep(1, true);
  });

  runNowBtn.addEventListener('click', async () => {
    if (!hasSocialConn) { toast('Vui lòng kết nối Facebook và chọn ít nhất 1 Fanpage hợp lệ trước.'); return; }
    if (!selectedPageIds.size) { toast('Vui lòng tích chọn ít nhất 1 Fanpage để đăng.'); return; }
    if (!fPrompt.inp.value.trim()) {
      toast('Vui lòng nhập nội dung hoặc chọn mẫu bài viết ở Bước 2 trước khi chạy.');
      setActiveStep(2, true);
      return;
    }
    runNowBtn.disabled = true;
    saveBtn.disabled = true;
    runNowBtn.replaceChildren(withIcon('clock', 'Đang chạy…'));
    const { payload } = collectWizardPayload();
    const r = await runWithProgressMeter(
      'wizard',
      wizStatus,
      () => apiPost('/api/social/posts/publish-direct', {
        ...payload,
        body: fPrompt.inp.value.trim(),
        useExactBody: selectedVariantIdx >= 0 && !!fPrompt.inp.value.trim(),
      }),
      () => setTab('calendar'),
    );
    saveBtn.disabled = !hasSocialConn;
    syncRunNowLock();
    if (r?.campaign?.id) selectedCampaignId = r.campaign.id;
    await loadState();
    toast(r?.ok ? `Thành công 100% — đã gửi ${r.publishedCount || 1} bài qua Make / Facebook!` : (r?.error || 'Chưa đăng được bài — xem chi tiết ở Lịch đăng.'));
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!hasSocialConn) { toast('Vui lòng kết nối Facebook và chọn ít nhất 1 Fanpage hợp lệ trước.'); return; }
    if (!selectedPageIds.size) { toast('Vui lòng tích chọn ít nhất 1 Fanpage để lưu lịch.'); return; }
    saveBtn.disabled = true;
    const { payload } = collectWizardPayload();
    const r = await apiPost('/api/marketing/schedule', payload);
    saveBtn.disabled = false;
    if (!r?.ok) { toast(r?.error || 'Không tạo được lịch định kỳ'); return; }
    toast('Đã lưu lịch định kỳ! Đang chuyển sang Lịch đăng…');
    await loadState();
    setTab('calendar');
  });

  updateLivePreview();
  return form;
}

function renderScheduleModeCard(depts, div) {
  const frag = document.createDocumentFragment();
  const isSocialAuto = div.id === 'social-auto';

  const deptOpts = [{ value: 'all', label: `Toàn bộ ${div.name} (${depts.length} AI phối hợp)` }].concat(
    depts.map((d) => ({ value: d.id, label: d.name }))
  );
  const schPresets = SCHEDULE_PRESETS[div.id] || SCHEDULE_PRESETS.marketing;
  const fDept = mkSelectField('mkt-s-dept', 'Nhân sự AI thực hiện *', deptOpts, schPresets[0]?.deptId || 'all');
  const fTitle = mkFormField('mkt-s-title', 'Tên kế hoạch định kỳ *', isSocialAuto ? 'VD: Đăng hàng ngày kiểu Kèm ảnh thật' : 'Ví dụ: Mỗi sáng phân tích doanh thu & tồn kho');
  const fCad = mkSelectField('mkt-s-cad', 'Tần suất lặp lại', [
    { value: 'daily', label: 'Hàng ngày (theo giờ cố định)' },
    { value: 'weekly', label: 'Hàng tuần (chọn thứ & giờ)' },
    { value: 'hourly', label: 'Theo chu kỳ nhiều giờ / lần' },
  ], 'daily');
  const fTime = mkTimePeriodField('mkt-s-time', 'Giờ chạy (Chọn Sáng / Chiều)', schPresets[0]?.time || '08:30');
  const fWeek = mkSelectField('mkt-s-week', 'Ngày trong tuần', WEEKDAY_NAMES.map((name, idx) => ({ value: String(idx), label: name })), '1');
  const fHours = mkFormField('mkt-s-hrs', 'Lặp lại mỗi (giờ)', '6', false, '6');
  const fPrompt = mkFormField('mkt-s-prompt', 'Nội dung công việc tự động *', 'Mô tả báo cáo hoặc đầu việc AI cần tự chạy đúng lịch...', true);

  const rowTiming = el('div', 'mkt-grid2');
  const syncTimingFields = () => {
    rowTiming.replaceChildren();
    if (fCad.sel.value === 'hourly') {
      rowTiming.append(fHours.wrap);
    } else if (fCad.sel.value === 'weekly') {
      rowTiming.append(fWeek.wrap, fTime.wrap);
    } else {
      rowTiming.append(fTime.wrap);
    }
  };
  fCad.sel.addEventListener('change', syncTimingFields);
  syncTimingFields();

  if (isSocialAuto) {
    const social = mktState.social || {};
    const accounts = (social.accounts || []).filter((a) => a.status === 'connected');
    const connIds = new Set(accounts.map((a) => a.id));
    const validPages = (social.fanpages || []).filter((fp) => fp.enabled && fp.hasToken && fp.status === 'connected' && (fp.accountId ? connIds.has(fp.accountId) : fp.canPublish));
    const hasSocialConn = validPages.length > 0 && (accounts.length > 0 || validPages.some((fp) => !fp.accountId));
    const fSchAcc = mkSelectField('mkt-s-acc', 'Tài khoản kết nối *', accounts.length ? accounts.map((a) => ({ value: a.id, label: a.name })) : [{ value: '', label: hasSocialConn ? 'Kết nối trực tiếp (Webhook / Token)' : 'Chưa kết nối Facebook' }], accounts[0]?.id || '');
    const fSchPage = mkSelectField('mkt-s-fp', 'Fanpage áp dụng *', validPages.length ? validPages.map((p) => ({ value: p.id, label: `${p.name} (${p.platform})` })) : [{ value: '', label: 'Chưa có Fanpage hợp lệ' }], (validPages.find((p) => p.isDefault) || validPages[0])?.id || '');
    frag.append(renderSocialScheduleWizard({
      div, schPresets, accounts, validPages, hasSocialConn,
      fSchAcc, fSchPage, fTitle, fDept, fCad, fTime, fWeek, fHours, fPrompt, rowTiming, syncTimingFields,
    }));
  } else {
    const card = el('div', 'mkt-card');
    const form = el('form', 'mkt-form');
    const presetWrap = el('div', 'mkt-field');
    presetWrap.append(el('label', null, 'Gợi ý lịch định kỳ chuẩn quy trình:'));
    const presets = el('div', 'mkt-presets');
    for (const p of schPresets) {
      const b = el('button', 'btn btn--sm');
      b.type = 'button';
      b.append(withIcon(p.icon, p.label));
      b.addEventListener('click', () => {
        fDept.sel.value = p.deptId;
        fTitle.inp.value = p.title;
        fCad.sel.value = p.cadence;
        fTime.inp.value = p.time;
        fWeek.sel.value = String(p.weekday);
        fPrompt.inp.value = p.prompt;
        syncTimingFields();
      });
      presets.append(b);
    }
    presetWrap.append(presets);
    const saveBtn = el('button', 'btn btn--confirm');
    saveBtn.type = 'submit';
    saveBtn.append(withIcon('calendar', 'Lưu kế hoạch định kỳ'));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      saveBtn.disabled = true;
      const r = await apiPost('/api/marketing/schedule', {
        division: div.id,
        title: fTitle.inp.value,
        deptId: fDept.sel.value,
        cadence: fCad.sel.value,
        time: fTime.inp.value,
        weekday: Number(fWeek.sel.value),
        intervalHours: Number(fHours.inp.value) || 6,
        prompt: fPrompt.inp.value,
      });
      saveBtn.disabled = false;
      if (!r?.ok) { toast(r?.error || 'Không tạo được lịch định kỳ'); return; }
      toast('Đã lưu kế hoạch định kỳ!');
      await loadState();
    });
    form.append(presetWrap, fTitle.wrap, fDept.wrap, fCad.wrap, rowTiming, fPrompt.wrap, saveBtn);
    const schTitle = el('h3', 'mkt-title mkt-title-ic');
    schTitle.append(withIcon('calendar', `Lập kế hoạch định kỳ (${div.name})`));
    card.append(schTitle, el('p', 'mkt-muted', 'Hệ thống tự động kiểm tra và chạy đúng lịch khi server văn phòng đang mở, hoặc bạn có thể bấm Chạy ngay bất cứ lúc nào.'), form);
    frag.append(card);
  }

  // Saved schedules card for this division
  const schedules = (mktState.schedules || []).filter((s) => (s.division || 'marketing') === div.id);
  const listCard = el('div', 'mkt-card');
  listCard.append(el('h3', 'mkt-title', `Danh sách lịch định kỳ — ${div.name} (${schedules.length})`));
  if (!schedules.length) {
    listCard.append(el('p', 'mkt-muted', 'Chưa có lịch định kỳ nào trong phòng ban này. Chọn gợi ý phía trên hoặc tự tạo lịch mới.'));
  } else {
    const list = el('div', 'mkt-sched-list');
    for (const sch of schedules) {
      const item = el('div', `mkt-sched${sch.enabled ? '' : ' is-paused'}`);
      const head = el('div', 'mkt-sched-head');
      const dName = sch.deptId === 'all' ? `Toàn bộ ${div.name}` : (depts.find((d) => d.id === sch.deptId)?.name || sch.deptId);
      const stMeta = SCHEDULE_POST_STYLES.find((x) => x.id === sch.postStyle);
      const headRight = el('div', 'mkt-row');
      if (stMeta) {
        const stTag = el('span', 'mkt-code mkt-ic-inline');
        stTag.append(withIcon(stMeta.icon, stMeta.label));
        headRight.append(stTag);
      }
      if (sch.seedComments) {
        const cmtTag = el('span', 'mkt-code mkt-ic-inline');
        cmtTag.append(withIcon('chat', sch.commentProducts?.length ? `Rải ${sch.commentProducts.length} SP` : 'Rải cmt'));
        headRight.append(cmtTag);
      }
      headRight.append(el('span', `mkt-pill ${sch.enabled ? 'is-ok' : ''}`, sch.enabled ? 'Đang bật' : 'Tạm dừng'));
      head.append(el('strong', null, sch.title), headRight);
      const lastTxt = sch.lastRunAt ? ` · Chạy gần nhất: ${new Date(sch.lastRunAt).toLocaleString('vi-VN')}` : ' · Chưa chạy lần nào';
      const meta = el('div', 'mkt-muted', `${formatCadenceLabel(sch)} · ${dName}${lastTxt}`);
      const desc = el('div', 'mkt-path', sch.prompt);

      const row = el('div', 'mkt-row');
      const cardMeter = el('div', 'mkt-run-meter');
      cardMeter.hidden = true;
      paintRunMeter(cardMeter, runMeterState.get(sch.id), () => setTab('calendar'));

      const runBtn = el('button', 'btn btn--confirm btn--sm');
      runBtn.type = 'button';
      runBtn.append(withIcon('play', isSocialAuto ? 'Chạy & Đăng ngay' : 'Chạy ngay'));
      runBtn.addEventListener('click', async () => {
        runBtn.disabled = true;
        if (isSocialAuto) {
          runBtn.replaceChildren(withIcon('clock', 'Đang đăng…'));
          const r = await runWithProgressMeter(
            sch.id,
            cardMeter,
            () => apiPost('/api/social/posts/publish-direct', { scheduleId: sch.id }),
            () => setTab('calendar'),
          );
          runBtn.disabled = false;
          runBtn.replaceChildren(withIcon('play', 'Chạy & Đăng ngay'));
          if (r?.campaign?.id) selectedCampaignId = r.campaign.id;
          await loadState();
          toast(r?.ok ? `Thành công 100% — đã gửi "${sch.title}" sang Make / Facebook!` : (r?.error || 'Chưa đăng được — xem lỗi ở Lịch đăng.'));
          return;
        }
        const r = await apiPost('/api/marketing/schedule/run', { id: sch.id });
        runBtn.disabled = false;
        if (!r?.ok) { toast(r?.error || 'Không chạy được lịch'); return; }
        selectedCampaignId = r.campaign.id;
        selectedDeptId = Object.keys(r.campaign.departments || {})[0] || 'ceo';
        toast(`Đang chạy: ${sch.title}`);
        await loadState();
        setTab('campaigns');
      });

      const toggleBtn = el('button', 'btn btn--sm');
      toggleBtn.type = 'button';
      toggleBtn.append(withIcon(sch.enabled ? 'pause' : 'play', sch.enabled ? 'Tạm dừng' : 'Bật lại'));
      toggleBtn.addEventListener('click', async () => {
        const r = await apiPost('/api/marketing/schedule/toggle', { id: sch.id });
        if (r?.ok) { toast(r.schedule.enabled ? 'Đã bật lịch' : 'Đã tạm dừng lịch'); await loadState(); }
      });

      const delBtn = el('button', 'btn btn--sm');
      delBtn.type = 'button';
      delBtn.append(withIcon('trash', 'Xoá'));
      delBtn.addEventListener('click', async () => {
        const r = await apiPost('/api/marketing/schedule/delete', { id: sch.id });
        if (r?.ok) { toast('Đã xoá lịch định kỳ'); await loadState(); }
      });

      row.append(runBtn, toggleBtn, delBtn);
      item.append(head, meta, desc, row, cardMeter);
      list.append(item);
    }
    listCard.append(list);
  }
  frag.append(listCard);

  if (isSocialAuto) {
    const directPosts = (mktState.social?.posts || [])
      .filter((p) => String(p.campaignId || '').includes('-direct-') || p.status === 'published' || p.status === 'failed')
      .slice()
      .sort((a, b) => Number(b.publishedAt || b.updatedAt || b.createdAt || 0) - Number(a.publishedAt || a.updatedAt || a.createdAt || 0));
    const histCard = el('div', 'mkt-card');
    const histHead = el('div', 'mkt-sched-head');
    const histTitle = el('h3', 'mkt-title mkt-title-ic');
    histTitle.append(withIcon('clock', `Lịch sử chạy thử ngay (${directPosts.length})`));
    const goCalBtn = el('button', 'btn btn--sm');
    goCalBtn.type = 'button';
    goCalBtn.append(withIcon('calendar', 'Mở Lịch đăng →'));
    goCalBtn.addEventListener('click', () => setTab('calendar'));
    histHead.append(histTitle, goCalBtn);
    histCard.append(histHead);

    if (!directPosts.length) {
      histCard.append(el('p', 'mkt-muted', 'Chưa có lượt chạy thử nào. Bấm "Chạy ngay bây giờ" ở bước 4 để test và xem kết quả ngay tại đây.'));
    } else {
      const hList = el('div', 'mkt-sched-list');
      const pager = el('div', 'mkt-pager');
      const totalPages = Math.max(1, Math.ceil(directPosts.length / DIRECT_HIST_PAGE_SIZE));
      if (directHistPage > totalPages) directHistPage = totalPages;
      if (directHistPage < 1) directHistPage = 1;

      const renderHistPage = () => {
        const start = (directHistPage - 1) * DIRECT_HIST_PAGE_SIZE;
        const pageItems = directPosts.slice(start, start + DIRECT_HIST_PAGE_SIZE);
        hList.replaceChildren();
        for (const p of pageItems) {
          const item = el('div', 'mkt-sched');
          const head = el('div', 'mkt-sched-head');
          const right = el('div', 'mkt-row');
          const stMeta = SCHEDULE_POST_STYLES.find((x) => x.id === (p.postStyle || 'photo'));
          if (stMeta) {
            const stTag = el('span', 'mkt-code mkt-ic-inline');
            stTag.append(withIcon(stMeta.icon, stMeta.label));
            right.append(stTag);
          }
          if (p.comments?.length) {
            const cmtTag = el('span', 'mkt-code mkt-ic-inline');
            cmtTag.append(withIcon('chat', `Rải ${p.comments.length} cmt`));
            right.append(cmtTag);
          }
          const ok = p.status === 'published';
          const fail = p.status === 'failed';
          const statusTxt = ok ? 'Thành công' : fail ? 'Thất bại' : p.status === 'publishing' ? 'Đang chạy' : 'Đã lên lịch';
          right.append(el('span', `mkt-pill ${ok ? 'is-ok' : fail ? 'is-warn' : ''}`, statusTxt));
          head.append(el('strong', null, p.title || 'Bài chạy ngay'), right);

          const ts = Number(p.publishedAt || p.updatedAt || p.createdAt || 0);
          const timeStr = ts ? new Date(ts).toLocaleString('vi-VN') : '';
          const fpName = p.fanpageName || (mktState.social?.fanpages || []).find((f) => f.id === p.fanpageId)?.name || 'Kênh đăng';
          const meta = el('div', 'mkt-muted', [fpName, timeStr].filter(Boolean).join(' · '));
          const bodyPreview = String(p.body || '').replace(/\s+/g, ' ').trim();
          const desc = el('div', 'mkt-path', bodyPreview.length > 140 ? `${bodyPreview.slice(0, 140)}…` : bodyPreview);

          item.append(head, meta, desc);
          if (fail && p.lastError) {
            item.append(el('div', 'mkt-banner mkt-banner--warn', `Lỗi: ${p.lastError}`));
          }
          hList.append(item);
        }

        pager.hidden = totalPages <= 1;
        if (totalPages > 1) {
          const prevBtn = el('button', 'btn btn--sm');
          prevBtn.type = 'button';
          prevBtn.disabled = directHistPage <= 1;
          prevBtn.append(withIcon('back', 'Trước'));
          prevBtn.addEventListener('click', () => {
            if (directHistPage > 1) { directHistPage -= 1; renderHistPage(); }
          });

          const info = el('span', 'mkt-pager-info', `Trang ${directHistPage} / ${totalPages} (${directPosts.length} lượt)`);

          const nextBtn = el('button', 'btn btn--sm');
          nextBtn.type = 'button';
          nextBtn.disabled = directHistPage >= totalPages;
          nextBtn.append(withIcon('chevron', 'Sau'));
          nextBtn.addEventListener('click', () => {
            if (directHistPage < totalPages) { directHistPage += 1; renderHistPage(); }
          });
          pager.replaceChildren(prevBtn, info, nextBtn);
        }
      };

      renderHistPage();
      histCard.append(hList, pager);
    }
    frag.append(histCard);
  }
  return frag;
}

function renderChannelsTab() {
  const frag = document.createDocumentFragment();
  if (DEMO) {
    frag.append(el('div', 'mkt-banner mkt-banner--warn', 'Chế độ ?demo tĩnh không hỗ trợ kết nối kênh thực tế.'));
    return frag;
  }
  const social = mktState.social || {};
  const oauthCard = renderSocialConnectionCard({
    social,
    oauthConnecting,
    setOauthConnecting: (v) => { oauthConnecting = !!v; render(); },
    onToggleSetup: () => render(),
    hideQuickWebhook: true,
    apiGet,
    apiPost,
    toast,
    loadState,
  });
  frag.append(renderFanpageManager({ social, apiGet, apiPost, toast, loadState, oauthNode: oauthCard }));
  return frag;
}

function renderNewTab() {
  const div = activeDivision();
  const frag = document.createDocumentFragment();
  const modes = NEW_MODES[div.id] || NEW_MODES.marketing;
  if (!modes.some((m) => m.id === newMode)) newMode = modes[0].id;
  const modeBar = el('div', 'mkt-modes-compact');
  for (const m of modes) {
    const b = el('button', `mkt-mode${newMode === m.id ? ' is-on' : ''}`);
    b.type = 'button';
    const mt = el('div', 'mkt-mode-title mkt-ic-inline');
    mt.append(withIcon(m.icon, m.title));
    b.append(mt, el('div', 'mkt-mode-desc', m.desc));
    b.addEventListener('click', () => { newMode = m.id; render(); });
    modeBar.append(b);
  }
  frag.append(modeBar);

  const depts = divDepts(div.id);
  if (newMode === 'quick') frag.append(renderQuickModeCard(depts, div));
  else if (newMode === 'schedule' && div.id !== 'social-auto') frag.append(renderScheduleModeCard(depts, div));
  else frag.append(renderCampaignModeCard(depts, div));
  return frag;
}

function renderDataTab() {
  const frag = document.createDocumentFragment();
  if (DEMO) {
    frag.append(el('div', 'mkt-banner mkt-banner--warn', 'Chế độ ?demo tĩnh không hỗ trợ lưu Kho dữ liệu chung.'));
    return frag;
  }

  const items = mktState.companyData || [];
  const intro = el('div', 'mkt-card');
  const upRow = el('div', 'mkt-row');
  const fileIn = el('input');
  fileIn.type = 'file';
  fileIn.accept = '.md,.txt,.csv,.json';
  fileIn.hidden = true;
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files?.[0];
    if (!f) return;
    const text = await f.text();
    const r = await apiPost('/api/marketing/data/upload', { name: f.name, content: text });
    fileIn.value = '';
    if (r?.ok) {
      mktState = { ...mktState, companyData: r.items };
      selectedDataId = `custom:${r.file}`;
      syncBadge();
      toast(`Đã tải lên ${r.file} vào Kho dữ liệu chung!`);
      render();
    } else toast(r?.error || 'Không tải lên được tệp');
  });
  const upBtn = el('button', 'btn btn--sm');
  upBtn.type = 'button';
  upBtn.append(withIcon('upload', 'Tải tệp từ máy (.md / .txt / .csv / .json)'));
  upBtn.addEventListener('click', () => fileIn.click());
  const dataTitle = el('h3', 'mkt-title mkt-title-ic');
  dataTitle.append(withIcon('database', 'Kho Dữ Liệu Chung (dùng chung cho cả 7 phòng ban)'));
  upRow.append(dataTitle, upBtn, fileIn);
  intro.append(
    upRow,
    el('p', 'mkt-muted', 'Dữ liệu thật từ Pancake, TikTok Shop, Shopee, Facebook, Kho sản phẩm và Báo cáo kinh doanh lưu tại thư mục company-data/. Cả 7 phòng ban AI sẽ tự đọc dữ liệu này trước khi làm việc.'),
  );
  frag.append(intro);

  const split = el('div', 'mkt-split');
  const sideCol = el('div', 'mkt-split-side');
  const mainCol = el('div', 'mkt-split-main');

  const listWrap = el('div', 'mkt-dept-grid');
  if (!items.some((x) => x.id === selectedDataId)) selectedDataId = items[0]?.id || 'products';
  for (const it of items) {
    const b = el('button', `mkt-dept${selectedDataId === it.id ? ' is-sel' : ''}`);
    b.type = 'button';
    const info = el('span', 'mkt-dept-info');
    info.append(el('b', null, it.title), el('small', null, `${it.source} · ${it.file}`));
    const pill = el('span', 'mkt-pill', it.customized ? 'Đã nhập' : 'Mẫu trống');
    pill.dataset.st = it.customized ? 'approved' : 'queued';
    b.append(info, pill);
    b.addEventListener('click', () => { selectedDataId = it.id; render(); });
    listWrap.append(b);
  }
  sideCol.append(listWrap);

  const cur = items.find((x) => x.id === selectedDataId) || items[0];
  if (cur) {
    if (cur.id === 'products') {
      mainCol.append(renderProductCatalogCard({
        cur,
        apiPost,
        toast,
        onSaved: (nextItems) => {
          mktState = { ...mktState, companyData: nextItems };
          syncBadge();
          render();
        },
      }));
    } else {
      const ed = el('div', 'mkt-card');
      const head = el('div', 'mkt-row');
      head.append(el('h3', 'mkt-title', cur.title), el('span', 'mkt-path', `company-data/${cur.file}`));
      const ta = el('textarea');
      ta.rows = 16;
      ta.style.width = '100%';
      ta.style.boxSizing = 'border-box';
      ta.style.padding = '10px';
      ta.style.borderRadius = '9px';
      ta.style.border = '1px solid var(--line-2)';
      ta.style.background = '#0E141E';
      ta.style.color = 'var(--ink)';
      ta.style.fontFamily = 'var(--mono)';
      ta.style.fontSize = '.78rem';
      ta.value = cur.content || '';
      ta.addEventListener('keydown', (e) => e.stopPropagation());

      const acts = el('div', 'mkt-row');
      const saveBtn = el('button', 'btn btn--confirm');
      saveBtn.type = 'button';
      saveBtn.append(withIcon('save', 'Lưu vào Kho Dữ Liệu Chung'));
      saveBtn.addEventListener('click', async () => {
        saveBtn.disabled = true;
        const r = await apiPost('/api/marketing/data', { id: cur.id, content: ta.value });
        saveBtn.disabled = false;
        if (r?.ok) {
          mktState = { ...mktState, companyData: r.items };
          syncBadge();
          toast(`Đã lưu ${cur.file}! Cả 7 phòng ban sẽ dùng dữ liệu này.`);
          render();
        } else toast(r?.error || 'Không lưu được dữ liệu');
      });
      acts.append(saveBtn);
      if (cur.id === 'facebook_ads') {
        const voiceBtn = el('button', 'btn btn--sm');
        voiceBtn.type = 'button';
        voiceBtn.append(withIcon('sparkle', 'Chèn mẫu giọng THU BÙI SHOP'));
        voiceBtn.addEventListener('click', () => {
          ta.value = SHOP_VOICE_PRESET;
          toast('Đã chèn mẫu giọng văn ngắn gọn — nhớ bấm Lưu!');
        });
        acts.append(voiceBtn);
      }
      if (cur.custom) {
        const delBtn = el('button', 'btn btn--danger btn--sm');
        delBtn.type = 'button';
        delBtn.append(withIcon('trash', 'Xoá tệp này'));
        delBtn.addEventListener('click', async () => {
          const r = await apiPost('/api/marketing/data/delete', { id: cur.id });
          if (r?.ok) { mktState = { ...mktState, companyData: r.items }; selectedDataId = 'products'; syncBadge(); render(); }
        });
        acts.append(delBtn);
      }
      ed.append(head, ta, acts);
      mainCol.append(ed);
    }
  }
  split.append(sideCol, mainCol);
  frag.append(split);
  return frag;
}

function renderConfigTab() {
  const llm = mktState.llm || {};
  const card = el('div', 'mkt-card');
  const form = el('form', 'mkt-form');

  const pWrap = el('div', 'mkt-field');
  pWrap.append(el('label', null, 'Nhà cung cấp AI ưu tiên'));
  const pSel = el('select');
  for (const [val, text] of [['auto', 'Tự động (ưu tiên key nào đã nhập)'], ['gemini', 'Google Gemini API'], ['openai', 'OpenAI / Tương thích OpenAI'], ['anthropic', 'Anthropic Claude API']]) {
    const o = document.createElement('option');
    o.value = val; o.textContent = text; o.selected = llm.provider === val;
    pSel.append(o);
  }
  pWrap.append(pSel);

  const mk = (label, type, placeholder, val = '', clearField = '') => {
    const w = el('div', 'mkt-field');
    const row = el('div', 'mkt-row');
    row.append(el('label', null, label));
    if (clearField) {
      const clr = el('button', 'btn btn--sm');
      clr.type = 'button';
      clr.append(withIcon('trash', 'Xóa key'));
      clr.addEventListener('click', async () => {
        clr.disabled = true;
        const r = await apiPost('/api/marketing/config', { [clearField]: '' });
        if (r?.ok) {
          mktState = { ...mktState, llm: r.llm };
          syncBadge();
          toast('Đã xóa key cũ!');
          render();
        } else clr.disabled = false;
      });
      row.append(clr);
    }
    const i = el('input');
    i.type = type;
    i.placeholder = placeholder;
    i.value = val;
    i.autocomplete = 'off';
    i.addEventListener('keydown', (e) => e.stopPropagation());
    w.append(row, i);
    return { w, i };
  };

  const gKey = mk(`Google Gemini API Key ${llm.hasGemini ? `(đang lưu: ${llm.geminiMasked})` : ''}`, 'password', 'AIza... (để nguyên hoặc nhập mới)', '', llm.hasGemini ? 'geminiKey' : '');
  const gMod = mk('Gemini Model', 'text', 'gemini-3.5-flash-lite', llm.geminiModel || 'gemini-3.5-flash-lite');
  const oKey = mk(`OpenAI / ModelAPI Key ${llm.hasOpenai ? `(đang lưu: ${llm.openaiMasked})` : ''}`, 'password', 'sk-... (để trống nếu giữ key đang lưu)', '', llm.hasOpenai ? 'openaiKey' : '');
  const oMod = mk('OpenAI / Proxy Model', 'text', 'gpt-6-luna hoặc gpt-4o-mini', llm.openaiModel || 'gpt-4o-mini');
  const oBase = mk('OpenAI Base URL (tùy chọn)', 'text', 'https://api.openai.com/v1 hoặc https://modelapi.vn/v1', llm.openaiBaseUrl || 'https://api.openai.com/v1');
  const aKey = mk(`Anthropic Claude API Key ${llm.hasAnthropic ? `(đang lưu: ${llm.anthropicMasked})` : ''}`, 'password', 'sk-ant-...', '', llm.hasAnthropic ? 'anthropicKey' : '');
  const aMod = mk('Claude Model', 'text', 'claude-sonnet-4-5', llm.anthropicModel || 'claude-sonnet-4-5');

  const modelApiBtn = el('button', 'btn btn--sm');
  modelApiBtn.type = 'button';
  modelApiBtn.append(withIcon('zap', 'Điền nhanh cho ModelAPI.vn (codex_peak_1)'));
  modelApiBtn.addEventListener('click', () => {
    pSel.value = 'openai';
    oBase.i.value = 'https://modelapi.vn/v1';
    oMod.i.value = 'gpt-6-luna';
    toast('Đã điền cấu hình ModelAPI.vn (model gpt-6-luna). Hãy bấm Lưu cấu hình API!');
  });

  const saveBtn = el('button', 'btn btn--confirm');
  saveBtn.type = 'submit';
  saveBtn.append(withIcon('save', 'Lưu cấu hình API'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    saveBtn.disabled = true;
    // If the user explicitly entered a new key while leaving selector on 'auto', prefer that provider when another key existed.
    let chosenProvider = pSel.value;
    if (chosenProvider === 'auto') {
      if (oKey.i.value.trim() && !gKey.i.value.trim()) chosenProvider = 'openai';
      else if (aKey.i.value.trim() && !gKey.i.value.trim() && !oKey.i.value.trim()) chosenProvider = 'anthropic';
    }
    const payload = {
      provider: chosenProvider,
      geminiModel: gMod.i.value,
      openaiModel: oMod.i.value,
      openaiBaseUrl: oBase.i.value,
      anthropicModel: aMod.i.value,
    };
    if (gKey.i.value.trim()) payload.geminiKey = gKey.i.value.trim();
    if (oKey.i.value.trim()) payload.openaiKey = oKey.i.value.trim();
    if (aKey.i.value.trim()) payload.anthropicKey = aKey.i.value.trim();

    const r = await apiPost('/api/marketing/config', payload);
    saveBtn.disabled = false;
    if (r?.ok) {
      mktState = { ...mktState, llm: r.llm };
      syncBadge();
      toast(`Đã lưu! Bộ não AI hiện tại: ${r.llm.activeProvider.toUpperCase()}`);
      render();
    } else {
      toast(r?.error || 'Không lưu được cấu hình API');
    }
  });

  const statusText = llm.activeProvider === 'preview'
    ? 'Trạng thái hiện tại: Chưa có API key (đang chạy Preview khung mẫu).'
    : `Trạng thái hiện tại: Đang dùng ${llm.activeProvider.toUpperCase()} (${llm.activeProvider === 'openai' ? `${llm.openaiModel} @ ${llm.openaiBaseUrl}` : llm.activeProvider === 'gemini' ? llm.geminiModel : llm.anthropicModel}).`;
  const banner = el('div', `mkt-banner ${llm.activeProvider === 'preview' ? 'mkt-banner--warn' : 'mkt-banner--ok'}`, statusText);

  const conflictWarn = llm.provider === 'auto' && llm.hasGemini && llm.hasOpenai
    ? (() => {
      const b = el('div', 'mkt-banner mkt-banner--warn mkt-ic-inline');
      b.append(withIcon('alert', 'Bạn đang lưu cả Gemini Key và OpenAI Key ở chế độ Tự động (nên hệ thống ưu tiên Gemini trước). Hãy chọn đích danh "OpenAI / Tương thích OpenAI" hoặc bấm Xóa key Gemini cũ.'));
      return b;
    })()
    : null;

  form.append(pWrap, modelApiBtn, oKey.w, oBase.w, oMod.w, gKey.w, gMod.w, aKey.w, aMod.w, saveBtn);
  const cfgTitle = el('h3', 'mkt-title mkt-title-ic');
  cfgTitle.append(withIcon('key', 'Kết nối bộ não AI cho các phòng ban'));
  card.append(
    cfgTitle,
    banner,
    ...(conflictWarn ? [conflictWarn] : []),
    el('p', 'mkt-muted', 'Key được lưu cục bộ trong data/marketing-config.json (hoặc bạn có thể đặt GEMINI_API_KEY / OPENAI_API_KEY / ANTHROPIC_API_KEY trong file .env.local).'),
    form
  );

  // Show loaded skills from marketing-skills/ so the Director can see what each department is trained on.
  const sk = mktState.skills;
  if (sk) {
    const skCard = el('div', 'mkt-card');
    const skTitle = el('h3', 'mkt-title mkt-title-ic');
    skTitle.append(withIcon('book', `Kho Skills đã nạp (${sk.totalCount} skills)`));
    skCard.append(
      skTitle,
      el('p', 'mkt-muted', `Đọc tự động từ thư mục ${sk.dir}/. Bạn có thể chép thêm file .md vào marketing-skills/shared hoặc thư mục từng ban để huấn luyện thêm.`),
    );
    const autoSkillSrc = { auto_lead: 'ceo', auto_research: 'research', auto_content: 'product', auto_design: 'creative', auto_qc: 'customers', auto_scheduler: 'customers', auto_analytics: 'analytics' };
    const lines = [
      `• Dùng chung (shared): ${(sk.shared || []).map((x) => x.file).join(', ') || 'Chưa có'}`,
      ...(mktState.departments || []).map((d) => {
        const arr = sk.byDept?.[d.id]?.length ? sk.byDept[d.id] : (sk.byDept?.[autoSkillSrc[d.id]] || []);
        const suffix = !sk.byDept?.[d.id]?.length && arr.length ? ' (kế thừa)' : '';
        return `• ${d.name}: ${arr.map((x) => x.file).join(', ') || 'Chưa có'}${suffix}`;
      }),
    ];
    if (sk.brain?.installed) {
      lines.push(`• Marketing Brain (${sk.brain.dir}): ${sk.brain.domains} domains · ${sk.brain.cards} evidence cards · ${sk.brain.catalog} research sources · ${sk.brain.workflows} workflows`);
    }
    for (const ln of lines) skCard.append(el('p', 'mkt-path', ln));
    const wrap = document.createDocumentFragment();
    wrap.append(card, skCard);
    return wrap;
  }
  return card;
}

function renderSocialView(viewId) {
  const frag = document.createDocumentFragment();
  if (DEMO) {
    frag.append(el('div', 'mkt-banner mkt-banner--warn', 'Chế độ ?demo tĩnh không hỗ trợ kết nối và xuất bản thực tế.'));
    return frag;
  }
  const list = divCampaigns('social-auto');
  const social = mktState.social || { fanpages: [], posts: [], metas: {}, metricsSummary: {}, logs: [] };
  const c = list.find((x) => x.id === selectedCampaignId) || list[0] || null;
  if (c) selectedCampaignId = c.id;

  if (list.length > 1) {
    const pick = el('div', 'mkt-card');
    const row = el('div', 'mkt-row');
    const sel = el('select', 'mkt-select');
    sel.setAttribute('aria-label', 'Lọc theo chiến dịch');
    for (const camp of list) {
      const opt = document.createElement('option');
      opt.value = camp.id;
      opt.textContent = `${camp.title} (${new Date(camp.createdAt).toLocaleDateString('vi-VN')})`;
      opt.selected = camp.id === selectedCampaignId;
      sel.append(opt);
    }
    sel.addEventListener('change', () => { selectedCampaignId = sel.value; syncBadge(); render(); });
    row.append(sel);
    pick.append(row);
    frag.append(pick);
  }

  if (viewId === 'approval') {
    frag.append(renderApprovalCenter({ campaign: c, social, companyData: mktState.companyData || [], apiPost, toast, loadState }));
  } else if (viewId === 'calendar') {
    frag.append(renderCalendarAndQueue({ campaign: c, social, apiPost, toast, loadState }));
  } else {
    frag.append(renderReportsAndLogs({
      campaign: c,
      social,
      apiPost,
      toast,
      loadState,
      onViewCeoReport: () => {
        selectedDeptId = 'auto_lead';
        setTab('campaigns');
      },
    }));
  }
  return frag;
}

function render() {
  if (!bodyEl) return;
  bodyEl.replaceChildren();
  if (tabNow === 'autopost') bodyEl.append(renderScheduleModeCard(divDepts(selectedDivision), activeDivision()));
  else if (tabNow === 'campaigns') bodyEl.append(renderCampaignsTab());
  else if (tabNow === 'approval' || tabNow === 'calendar' || tabNow === 'analytics') bodyEl.append(renderSocialView(tabNow));
  else if (tabNow === 'new') bodyEl.append(renderNewTab());
  else if (tabNow === 'channels') bodyEl.append(renderChannelsTab());
  else if (tabNow === 'data') bodyEl.append(renderDataTab());
  else bodyEl.append(renderConfigTab());
}

export function setup() {
  drMkt = $('dr-mkt');
  btnMkt = $('btn-mkt');
  badgeEl = $('mkt-badge');
  subEl = $('mkt-sub');
  titleEl = $('mkt-view-title');
  divsEl = $('mkt-divs');
  tabsEl = $('mkt-tabs');
  sysTabsEl = $('mkt-sys-tabs');
  bodyEl = $('mkt-body');
  if (!drMkt || !btnMkt) return;

  btnMkt.addEventListener('click', () => (drMkt.hidden ? openDrawer() : closeMarketing()));
  drMkt.querySelector('[data-close]')?.addEventListener('click', closeMarketing);
  const expandTop = $('mkt-expand');
  expandTop?.addEventListener('click', () => {
    compactMode = !compactMode;
    drMkt.classList.toggle('is-compact', compactMode);
    expandTop.replaceChildren(withIcon(compactMode ? 'maximize' : 'panel', compactMode ? 'Toàn màn hình' : 'Cửa sổ gọn'));
  });
  syncBadge();
}
