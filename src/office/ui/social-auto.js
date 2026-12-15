// Phòng 07 – Social Media Automation UI:
// Campaign form, Facebook-preview Approval Center (3 post styles + comments), Content Calendar, Channel Manager & Audit Logs.
import { el } from '../core/env.js';
import { compressImageToDataUrl, parseProductTableRows } from './company-data-ui.js';
import { icon, withIcon } from './icons.js';

const POST_STYLE_META = {
  photo: { icon: 'image', label: 'Kèm ảnh thật' },
  color_comments: { icon: 'chat', label: 'Nền màu + Rải cmt' },
  text: { icon: 'file', label: 'Bài chữ' },
};
const BG_SWATCHES = ['#D80027', '#D97706', '#1D4ED8', '#7C3AED', '#15803D'];

function getCatalogProducts(companyData = []) {
  const sec = (companyData || []).find((x) => x.id === 'products');
  if (!sec?.content) return [];
  return parseProductTableRows(sec.content, sec.customized).rows.filter((r) => r.name.trim());
}

/** Formats a concise status label for background comment seeding progress. */
export function formatCommentProgressBadge(post) {
  const cp = post?.commentProgress;
  if (!cp || !cp.total) {
    return post?.comments?.length ? `Rải ${post.comments.length} cmt` : '';
  }
  if (cp.paused > 0) return `Tạm dừng rải cmt (${cp.sent}/${cp.total})`;
  if (cp.pending > 0) return `Đang rải ${cp.sent}/${cp.total} cmt (~12–20s/cmt)`;
  if (cp.failed > 0) return `Rải ${cp.sent}/${cp.total} cmt (${cp.failed} lỗi)`;
  return `Đã rải đủ ${cp.sent}/${cp.total} cmt`;
}

/** Appends Pause / Resume controls for background comment seeding when active or paused. */
export function appendCommentProgressControls(rowEl, post, { apiPost, toast, loadState }) {
  const cp = post?.commentProgress;
  if (!cp || (!cp.pending && !cp.paused)) return;
  const isPaused = cp.paused > 0 && cp.pending === 0;
  const btn = el('button', 'btn btn--sm');
  btn.type = 'button';
  btn.append(withIcon(isPaused ? 'play' : 'pause', isPaused ? `Tiếp tục rải (${cp.paused} cmt)` : `Tạm dừng rải (${cp.pending} cmt)`));
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    const ep = isPaused ? '/api/social/posts/comments/resume' : '/api/social/posts/comments/pause';
    const r = await apiPost(ep, { postId: post.id });
    if (r?.ok) {
      toast(isPaused ? `Đã tiếp tục rải từ từ ${r.resumedCount || cp.paused} bình luận!` : `Đã tạm dừng rải ${r.pausedCount || cp.pending} bình luận.`);
      await loadState();
    } else {
      btn.disabled = false;
      toast(r?.error || 'Không cập nhật được trạng thái rải bình luận.');
    }
  });
  rowEl.append(btn);
}

/** Renders a realistic Facebook post preview card (Photo / Colored card / Comments). */
function renderFbMockCard({ post, fanpage }) {
  const box = el('div', 'mkt-fb-mock');
  const pageName = fanpage?.name || 'Fanpage của Shop';
  const head = el('div', 'mkt-fb-head');
  const author = el('div', 'mkt-fb-author');
  const av = el('div', 'mkt-fb-av');
  if (fanpage?.avatarUrl) {
    const img = el('img');
    img.src = fanpage.avatarUrl;
    img.alt = pageName;
    av.append(img);
  } else {
    av.textContent = (pageName.trim()[0] || 'F').toUpperCase();
  }
  const nameCol = el('div', 'mkt-fb-name');
  const schedTxt = post.scheduledAt ? new Date(post.scheduledAt).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'Sắp đăng';
  nameCol.append(el('b', null, pageName), (() => { const s = el('small', 'mkt-ic-inline'); s.append(document.createTextNode(`${schedTxt} · `), icon('globe')); return s; })());
  author.append(av, nameCol);

  const style = post.postStyle || (post.comments?.length ? 'color_comments' : post.mediaUrls?.length ? 'photo' : 'text');
  const styleMeta = POST_STYLE_META[style] || POST_STYLE_META.photo;
  const styleTag = el('span', 'mkt-code mkt-ic-inline');
  styleTag.append(withIcon(styleMeta.icon, styleMeta.label));
  head.append(author, styleTag);
  box.append(head);

  const fullText = [post.body || '', post.hashtags || ''].filter(Boolean).join('\n');
  const firstImg = Array.isArray(post.mediaUrls) ? post.mediaUrls.find((u) => /^(https?:\/\/|\/api\/marketing\/data\/image\?)/i.test(String(u || ''))) : '';

  if (style === 'color_comments') {
    const colorCard = el('div', 'mkt-fb-colorcard', post.body || '(Chưa có nội dung)');
    colorCard.style.background = post.bgColor || '#D80027';
    box.append(colorCard);
    if (post.hashtags) box.append(el('p', 'mkt-fb-body', post.hashtags));
  } else {
    box.append(el('p', 'mkt-fb-body', fullText || '(Chưa có nội dung)'));
    if (firstImg) {
      const im = el('img', 'mkt-fb-photo');
      im.src = firstImg;
      im.alt = post.title || 'Ảnh bài đăng';
      im.onerror = () => { im.hidden = true; };
      box.append(im);
    }
  }

  const cmts = Array.isArray(post.comments) ? post.comments : [];
  if (cmts.length) {
    const cmtsEl = el('div', 'mkt-fb-cmts');
    for (const c of cmts.slice(0, 10)) {
      const row = el('div', 'mkt-fb-cmt');
      const bubble = el('div', 'mkt-fb-cmt-bubble');
      bubble.append(el('b', null, `${pageName} · Tác giả`));
      if (c.text) bubble.append(el('span', null, c.text));
      if (c.imageUrl && /^(https?:\/\/|\/api\/marketing\/data\/image\?)/i.test(c.imageUrl)) {
        const ci = el('img', 'mkt-fb-cmt-img');
        ci.src = c.imageUrl;
        ci.alt = c.text || 'Ảnh bình luận';
        bubble.append(ci);
      }
      row.append(bubble);
      cmtsEl.append(row);
    }
    if (cmts.length > 10) {
      cmtsEl.append(el('div', 'mkt-muted', `+ ${cmts.length - 10} bình luận sản phẩm nữa (tổng ${cmts.length} bình luận)`));
    }
    box.append(cmtsEl);
  }
  return box;
}

const POST_STATUS_LABEL = {
  pending_approval: 'Chờ duyệt',
  approved: 'Đã duyệt',
  scheduled: 'Đã lên lịch',
  publishing: 'Đang xuất bản…',
  published: 'Đã xuất bản',
  failed: 'Lỗi xuất bản',
  rejected: 'Từ chối',
  paused: 'Tạm dừng',
};

const QC_LABEL = {
  pass: 'QC ĐẠT',
  warn: 'Cần lưu ý',
  fail: 'Cần sửa / Lỗi giá',
};

function isEarlyPost(p) {
  return typeof p.publishedEarly === 'boolean'
    ? p.publishedEarly
    : !!(p.status === 'published' && p.publishedAt > 0 && p.scheduledAt > 0 && p.publishedAt < p.scheduledAt - 60_000);
}

function isFbConfirmed(p) {
  return typeof p.fbConfirmed === 'boolean'
    ? p.fbConfirmed
    : !!(p.status === 'published' && p.externalPostId && !String(p.externalPostId).startsWith('webhook-'));
}

function getPostStatusBadge(p) {
  if (p.status === 'published') {
    const early = isEarlyPost(p);
    const fbOk = isFbConfirmed(p);
    if (fbOk && early) return { icon: 'zap', label: 'Đã lên FB (đăng sớm)', pillSt: 'early' };
    if (fbOk) return { icon: 'check', label: 'Đã lên FB', pillSt: 'approved' };
    if (early) return { icon: 'zap', label: 'Đã gửi Make (đăng sớm)', pillSt: 'early' };
    return { icon: 'send', label: 'Đã gửi Make', pillSt: 'webhook_sent' };
  }
  const pillSt = p.status === 'failed' || p.status === 'rejected' ? 'error' : p.status === 'scheduled' ? 'working' : 'pending_review';
  return { icon: p.status === 'failed' || p.status === 'rejected' ? 'alert' : 'clock', label: POST_STATUS_LABEL[p.status] || p.status, pillSt };
}

function formatShortDt(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatEarlyDelta(scheduledAt, publishedAt) {
  const diffMin = Math.max(1, Math.round((scheduledAt - publishedAt) / 60_000));
  if (diffMin < 60) return `sớm ${diffMin} phút`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `sớm ${hrs} giờ`;
  const days = Math.floor(hrs / 24);
  const remH = hrs % 24;
  return remH ? `sớm ${days} ngày ${remH} giờ` : `sớm ${days} ngày`;
}

function stopKey(node) {
  node.addEventListener('keydown', (e) => e.stopPropagation());
  return node;
}

function mkInput(id, label, type = 'text', value = '', placeholder = '') {
  const wrap = el('div', 'mkt-field');
  const lb = el('label', null, label);
  lb.htmlFor = id;
  const inp = stopKey(el(type === 'textarea' ? 'textarea' : 'input'));
  inp.id = id;
  if (type === 'textarea') inp.rows = 3;
  else inp.type = type;
  inp.value = value ?? '';
  inp.placeholder = placeholder;
  wrap.append(lb, inp);
  return { wrap, inp };
}

function mkSelect(id, label, options, value = '') {
  const wrap = el('div', 'mkt-field');
  const lb = el('label', null, label);
  lb.htmlFor = id;
  const sel = stopKey(el('select'));
  sel.id = id;
  for (const o of options) {
    const opt = el('option');
    opt.value = o.value;
    opt.textContent = o.label;
    if (String(o.value) === String(value)) opt.selected = true;
    sel.append(opt);
  }
  wrap.append(lb, sel);
  return { wrap, sel };
}

function toDatetimeLocal(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function getConnectionStatusSummary(social, oauthConnecting = false) {
  const accounts = social?.accounts || [];
  const connected = accounts.filter((a) => a.status === 'connected');
  const expired = accounts.filter((a) => a.status === 'expired' || a.status === 'revoked');
  const directPages = (social?.fanpages || []).filter((fp) => !fp.accountId && fp.enabled && fp.hasToken && fp.canPublish && fp.status === 'connected');
  if (oauthConnecting) return { code: 'connecting', label: 'Đang kết nối…', pillSt: 'working', connected, expired, accounts, directPages };
  if (connected.length) return { code: 'connected', label: 'Đã kết nối', pillSt: 'approved', connected, expired, accounts, directPages };
  if (directPages.length) return { code: 'direct', label: `Kênh trực tiếp (${directPages.length})`, pillSt: 'approved', connected, expired, accounts, directPages };
  if (expired.length) return { code: 'expired', label: 'Hết hạn quyền', pillSt: 'error', connected, expired, accounts, directPages };
  return { code: 'not_connected', label: 'Chưa kết nối', pillSt: 'queued', connected, expired, accounts, directPages };
}

let metaSetupOpen = false;
let connTab = ''; // 'webhook' | 'facebook' (auto-picks sensible default)
let connManageOpen = false;

/** Social Account Connection card at the top of Phòng 07 Giao việc mới & Fanpage tab. */
export function renderSocialConnectionCard({
  social,
  oauthConnecting,
  setOauthConnecting,
  onToggleSetup,
  hideQuickWebhook = false,
  apiGet,
  apiPost,
  toast,
  loadState,
}) {
  const card = el('div', 'mkt-card mkt-conn-card');
  const st = getConnectionStatusSummary(social, oauthConnecting);
  const metaApp = social?.metaApp || {};
  const connectedIds = new Set(st.connected.map((a) => a.id));
  const pages = (social?.fanpages || []).filter((fp) => fp.enabled && fp.hasToken && (!fp.accountId || connectedIds.has(fp.accountId)));
  const activeTab = connTab || ((st.connected.length || metaApp.configured) && !pages.some((p) => p.webhookUrl && !p.accountId) ? 'facebook' : 'webhook');

  // Compact 1-row strip when channels are already connected and user isn't editing connection
  if (pages.length && !connManageOpen && !oauthConnecting && !metaSetupOpen) {
    const strip = el('div', 'mkt-conn-strip');
    const left = el('div', 'mkt-conn-chips');
    const pill = el('span', 'mkt-pill');
    pill.append(withIcon('check', `Sẵn sàng · ${pages.length} kênh`));
    pill.dataset.st = 'approved';
    left.append(pill);
    for (const fp of pages.slice(0, 4)) {
      const chip = el('span', 'mkt-chk');
      if (fp.avatarUrl) {
        const av = el('img', 'mkt-avatar');
        av.src = fp.avatarUrl;
        av.alt = fp.name;
        chip.append(av);
      }
      const via = fp.webhookUrl && fp.platform === 'webhook' ? 'Make/Webhook' : fp.platform;
      chip.append(document.createTextNode(`${fp.name} (${via})`));
      left.append(chip);
    }
    if (pages.length > 4) left.append(el('span', 'mkt-muted', `+${pages.length - 4} kênh`));

    const manageBtn = el('button', 'btn btn--sm');
    manageBtn.type = 'button';
    manageBtn.append(withIcon('gear', 'Thêm / Đổi kênh'));
    manageBtn.addEventListener('click', () => { connManageOpen = true; onToggleSetup?.(); });
    strip.append(left, manageBtn);
    card.append(strip);
    return card;
  }

  const head = el('div', 'mkt-sched-head');
  const pillText = st.code === 'connected' && pages.length ? `${st.label} · ${pages.length} Page` : st.label;
  const pill = el('span', 'mkt-pill', pillText);
  pill.dataset.st = st.pillSt;
  const headRight = el('div', 'mkt-row');
  headRight.append(pill);
  if (pages.length && connManageOpen) {
    const doneBtn = el('button', 'btn btn--sm', 'Thu gọn');
    doneBtn.type = 'button';
    doneBtn.addEventListener('click', () => { connManageOpen = false; metaSetupOpen = false; onToggleSetup?.(); });
    headRight.append(doneBtn);
  }
  const connHeadTitle = el('h3', 'mkt-title mkt-title-ic');
  connHeadTitle.append(withIcon('link', 'Kết nối kênh đăng bài'));
  head.append(connHeadTitle, headRight);
  card.append(head);

  if (st.expired.length && !st.connected.length) {
    const errText = st.expired[0]?.lastError || 'Token hoặc quyền Facebook đã hết hạn. Các lịch đăng phụ thuộc đã tạm dừng — vui lòng kết nối lại.';
    const warnEl = el('div', 'mkt-banner mkt-banner--warn mkt-ic-inline');
    warnEl.append(withIcon('alert', errText));
    card.append(warnEl);
  }

  if (!hideQuickWebhook) {
    const seg = el('div', 'mkt-seg');
    const bHook = el('button', `mkt-seg-btn${activeTab === 'webhook' ? ' is-on' : ''}`);
    bHook.type = 'button';
    bHook.append(withIcon('link', 'Qua Make / Webhook (Nhanh)'));
    bHook.addEventListener('click', () => { connTab = 'webhook'; metaSetupOpen = false; onToggleSetup?.(); });
    const bFb = el('button', `mkt-seg-btn${activeTab === 'facebook' ? ' is-on' : ''}`);
    bFb.type = 'button';
    bFb.append(withIcon('key', 'Qua Facebook (Meta App)'));
    bFb.type = 'button';
    bFb.addEventListener('click', () => { connTab = 'facebook'; onToggleSetup?.(); });
    seg.append(bHook, bFb);
    card.append(seg);
  }

  // Tab 1: Fast inline Make / Webhook setup (3 fields only)
  if (!hideQuickWebhook && activeTab === 'webhook') {
    const qForm = el('form', 'mkt-form');
    const qName = mkInput('quick-fp-name', 'Tên Fanpage / Website *', 'text', '', 'Ví dụ: Page Test Make');
    const qHook = mkInput('quick-fp-hook', 'Link Webhook Make *', 'text', '', 'https://hook.eu1.make.com/...');
    const qPid = mkInput('quick-fp-pid', 'Page ID (nếu có)', 'text', '', 'Ví dụ: 924401704089759');
    const qGrid = el('div', 'mkt-grid2');
    qGrid.append(qHook.wrap, qPid.wrap);
    const qSave = el('button', 'btn btn--confirm btn--sm');
    qSave.type = 'submit';
    qSave.append(withIcon('zap', 'Lưu & Kết nối Make ngay'));
    qForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!qHook.inp.value.trim()) {
        toast('Vui lòng dán đường link Webhook URL từ Make.');
        return;
      }
      qSave.disabled = true;
      const r = await apiPost('/api/social/fanpages', {
        name: qName.inp.value.trim() || 'Kênh Make Webhook',
        platform: 'webhook',
        pageId: qPid.inp.value.trim(),
        webhookUrl: qHook.inp.value.trim(),
        roleScope: 'publisher',
      });
      qSave.disabled = false;
      if (!r?.ok) { toast(r?.error || 'Không lưu được kết nối Make'); return; }
      connManageOpen = false;
      toast('Đã kết nối Make Webhook! Bạn có thể giao việc đăng bài ngay bên dưới.');
      await loadState();
    });
    qForm.append(
      el('p', 'mkt-muted', 'Không cần tạo Meta App — chỉ cần dán Webhook URL từ Make để đăng lên nhiều Fanpage hoặc website.'),
      qName.wrap,
      qGrid,
      qSave
    );
    card.append(qForm);
    return card;
  }

  // Tab 2: Facebook OAuth (Meta Developers)
  const actions = el('div', 'mkt-row');
  const leftBtns = el('div', 'mkt-row');
  const loginBtn = el('button', 'btn btn--primary btn--sm');
  loginBtn.type = 'button';
  loginBtn.append(withIcon(st.connected.length ? 'plus' : 'key', st.connected.length ? 'Thêm tài khoản FB' : 'Đăng nhập Facebook'));
  loginBtn.disabled = oauthConnecting;
  loginBtn.addEventListener('click', async () => {
    setOauthConnecting?.(true);
    const r = await apiGet('/api/social/facebook/auth-url');
    if (!r?.ok || !r.url) {
      setOauthConnecting?.(false);
      metaSetupOpen = true;
      toast(r?.error || 'Hãy nhập Meta App ID & App Secret để bật đăng nhập Facebook.');
      onToggleSetup?.();
      return;
    }
    const popup = window.open(r.url, 'fb-oauth-popup', 'width=560,height=680');
    if (!popup) {
      setOauthConnecting?.(false);
      toast('Trình duyệt chặn popup. Hãy cho phép popup rồi bấm lại.');
      return;
    }
    const onMsg = async (ev) => {
      if (ev.origin !== window.location.origin || ev.data?.type !== 'fb-oauth-done') return;
      window.removeEventListener('message', onMsg);
      setOauthConnecting?.(false);
      if (ev.data.ok) {
        connManageOpen = false;
        toast(`Kết nối Facebook ${ev.data.accountName || ''} thành công (${ev.data.fanpageCount || 0} Fanpage)!`);
      } else {
        toast(ev.data.error || 'Chưa hoàn tất kết nối Facebook.');
      }
      await loadState();
    };
    window.addEventListener('message', onMsg);
    const watch = setInterval(() => {
      if (popup.closed) {
        clearInterval(watch);
        window.removeEventListener('message', onMsg);
        setOauthConnecting?.(false);
        loadState();
      }
    }, 600);
  });
  leftBtns.append(loginBtn);

  if (st.connected.length) {
    const syncBtn = el('button', 'btn btn--sm');
    syncBtn.type = 'button';
    syncBtn.append(withIcon('refresh', 'Làm mới Page'));
    syncBtn.addEventListener('click', async () => {
      syncBtn.disabled = true;
      let total = 0;
      let failMsg = '';
      for (const acc of st.connected) {
        const r = await apiPost('/api/social/facebook/pages/sync', { accountId: acc.id });
        if (r?.ok) total += (r.fanpages?.length || 0);
        else failMsg = r?.error || 'Lỗi đồng bộ Page';
      }
      syncBtn.disabled = false;
      toast(failMsg ? failMsg : `Đã làm mới ${total} Fanpage từ Facebook Graph API!`);
      await loadState();
    });

    const discBtn = el('button', 'btn btn--sm');
    discBtn.type = 'button';
    discBtn.append(withIcon('plug', 'Ngắt kết nối'));
    discBtn.addEventListener('click', async () => {
      const target = st.connected[0];
      if (!target) return;
      discBtn.disabled = true;
      const r = await apiPost('/api/social/facebook/accounts/disconnect', { accountId: target.id });
      discBtn.disabled = false;
      toast(r?.ok ? `Đã ngắt kết nối ${target.name} (tạm dừng ${r.pausedPosts || 0} lịch chờ đăng).` : (r?.error || 'Không ngắt được kết nối'));
      await loadState();
    });
    leftBtns.append(syncBtn, discBtn);
  }

  const setupBtn = el('button', `btn btn--sm${metaSetupOpen ? ' is-on' : ''}`);
  setupBtn.type = 'button';
  setupBtn.append(withIcon('gear', metaApp.configured ? 'Meta App' : 'Cài đặt Meta App'));
  setupBtn.addEventListener('click', () => {
    metaSetupOpen = !metaSetupOpen;
    onToggleSetup?.();
  });

  actions.append(leftBtns, setupBtn);
  card.append(actions);

  // Connected & expired accounts list
  if (st.accounts.some((a) => a.status !== 'disconnected')) {
    const accList = el('div', 'mkt-sched-list');
    for (const acc of st.accounts) {
      if (acc.status === 'disconnected') continue;
      const row = el('div', 'mkt-conn-acc');
      const left = el('div', 'mkt-conn-id');
      if (acc.avatarUrl) {
        const img = el('img', 'mkt-avatar');
        img.src = acc.avatarUrl;
        img.alt = acc.name;
        left.append(img);
      }
      const expTxt = acc.tokenExpiresAt ? `Hết hạn: ${new Date(acc.tokenExpiresAt).toLocaleDateString('vi-VN')}` : 'Chưa rõ hạn';
      const info = el('div', null);
      info.append(
        el('strong', null, `${acc.name} · ${acc.fbUserId || acc.id}`),
        el('div', 'mkt-muted', `${expTxt} · ${(acc.grantedScopes || []).length} quyền`)
      );
      left.append(info);

      const right = el('div', 'mkt-row');
      const ap = el('span', 'mkt-pill', acc.status === 'connected' ? 'Hoạt động' : acc.status === 'revoked' ? 'Thu hồi quyền' : 'Hết hạn');
      ap.dataset.st = acc.status === 'connected' ? 'approved' : 'error';
      const chkBtn = el('button', 'btn btn--sm');
      chkBtn.type = 'button';
      chkBtn.append(withIcon('search', 'Kiểm tra'));
      chkBtn.addEventListener('click', async () => {
        const r = await apiPost('/api/social/facebook/accounts/check', { accountId: acc.id });
        toast(r?.ok ? `Token & quyền tài khoản ${acc.name} đang hợp lệ.` : (r?.error || 'Token không hợp lệ'));
        await loadState();
      });
      const rmBtn = el('button', 'btn btn--sm', 'Ngắt');
      rmBtn.type = 'button';
      rmBtn.addEventListener('click', async () => {
        const r = await apiPost('/api/social/facebook/accounts/disconnect', { accountId: acc.id });
        if (r?.ok) { toast(`Đã ngắt ${acc.name}`); await loadState(); }
      });
      right.append(ap, chkBtn, rmBtn);
      row.append(left, right);
      accList.append(row);
    }
    card.append(accList);
  }

  // Clean toggleable Meta App OAuth Configuration panel
  if (metaSetupOpen) {
    const box = el('div', 'mkt-conn-setup');
    const cfgForm = el('form', 'mkt-form');
    const fAppId = mkInput('meta-app-id', 'Meta App ID *', 'text', metaApp.appId || '', 'Ví dụ: 123456789012345');
    const fSecret = mkInput('meta-app-secret', 'Meta App Secret * (chỉ lưu Backend)', 'password', '', metaApp.hasAppSecret ? `Đã lưu (${metaApp.appSecretMasked})` : 'Nhập App Secret từ developers.facebook.com');
    const gRow = el('div', 'mkt-grid2');
    gRow.append(fAppId.wrap, fSecret.wrap);

    const cbUrl = `${window.location.origin}/api/social/facebook/callback`;
    const uriBox = el('div', 'mkt-uri-box');
    uriBox.append(
      el('code', null, cbUrl),
      (() => {
        const cp = el('button', 'btn btn--sm');
        cp.type = 'button';
        cp.append(withIcon('copy', 'Copy URI'));
        cp.addEventListener('click', () => navigator.clipboard?.writeText(cbUrl).then(() => toast('Đã chép Redirect URI'), () => {}));
        return cp;
      })()
    );
    const uriField = el('div', 'mkt-field');
    uriField.append(el('label', null, 'Redirect URI dán vào Meta Developers → Facebook Login → Settings:'), uriBox);

    const scopeWrap = el('div', 'mkt-field');
    scopeWrap.append(el('label', null, '4 quyền Meta OAuth tối thiểu:'));
    const scopeGrid = el('div', 'mkt-scope-grid');
    for (const s of (social?.scopeDocs || [])) {
      const item = el('div', 'mkt-scope-item');
      item.append(el('code', null, s.scope), el('span', null, s.desc));
      scopeGrid.append(item);
    }
    scopeWrap.append(scopeGrid);

    const saveRow = el('div', 'mkt-row');
    const closeBtn = el('button', 'btn btn--sm', 'Thu gọn');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => { metaSetupOpen = false; onToggleSetup?.(); });
    const saveCfgBtn = el('button', 'btn btn--confirm btn--sm');
    saveCfgBtn.type = 'submit';
    saveCfgBtn.append(withIcon('save', 'Lưu Meta App OAuth'));
    saveRow.append(closeBtn, saveCfgBtn);

    cfgForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      saveCfgBtn.disabled = true;
      const payload = { appId: fAppId.inp.value };
      if (fSecret.inp.value.trim()) payload.appSecret = fSecret.inp.value.trim();
      const r = await apiPost('/api/social/facebook/app', payload);
      saveCfgBtn.disabled = false;
      if (r?.ok) {
        metaSetupOpen = false;
        toast('Đã lưu Meta App OAuth! Bây giờ bấm "Đăng nhập Facebook".');
      } else {
        toast(r?.error || 'Không lưu được Meta App');
      }
      await loadState();
    });

    cfgForm.append(gRow, uriField, scopeWrap, saveRow);
    box.append(cfgForm);
    card.append(box);
  }

  return card;
}

/** Full workflow form for Phòng 07 – Social Media Automation with mandatory Facebook & Fanpage gate. */
export function renderSocialAutoCampaignForm({ depts, div, social, companyData, apiPost, toast, loadState, onCreated, onOpenChannels }) {
  const card = el('div', 'mkt-card');
  const form = el('form', 'mkt-form');
  const accounts = (social?.accounts || []).filter((a) => a.status === 'connected');
  const connectedIds = new Set(accounts.map((a) => a.id));
  const validFanpages = (social?.fanpages || []).filter(
    (fp) => fp.enabled && fp.hasToken && fp.status === 'connected' && (fp.accountId ? connectedIds.has(fp.accountId) : fp.canPublish)
  );
  const hasConnection = validFanpages.length > 0 && (accounts.length > 0 || validFanpages.some((fp) => !fp.accountId));

  // Section 6 new fields: Connected Facebook Account, Default Fanpage, Campaign Fanpages, Posting Mode
  const accOpts = accounts.length
    ? accounts.map((a) => ({ value: a.id, label: `${a.name} (${a.fbUserId || a.id})` }))
    : [{ value: '', label: hasConnection ? 'Kết nối trực tiếp (Webhook / Token)' : 'Chưa kết nối tài khoản Facebook' }];
  const fAccount = mkSelect('sa-fb-acc', 'Tài khoản Facebook kết nối *', accOpts, accounts[0]?.id || '');

  const defaultFp = validFanpages.find((f) => f.isDefault) || validFanpages[0];
  const defFpOpts = validFanpages.length
    ? validFanpages.map((f) => ({ value: f.id, label: `${f.name} (${f.platform})` }))
    : [{ value: '', label: 'Chưa có Fanpage hợp lệ' }];
  const fDefaultFp = mkSelect('sa-def-fp', 'Fanpage mặc định', defFpOpts, defaultFp?.id || '');
  fDefaultFp.sel.addEventListener('change', async () => {
    if (!fDefaultFp.sel.value) return;
    const r = await apiPost('/api/social/fanpages/default', { id: fDefaultFp.sel.value });
    if (r?.ok) { toast('Đã đổi Fanpage mặc định!'); await loadState(); }
  });

  const fTitle = mkInput('sa-title', 'Tên kế hoạch đăng bài *', 'text', '', 'Ví dụ: Chuỗi bài Tự động Bán Đai Xoay Eo Tuần 2');
  const fProduct = mkInput('sa-prod', 'Sản phẩm / Chủ đề chính *', 'text', '', 'Ví dụ: Đai xoay eo 360 độ chịu lực 150kg');

  const skuSources = [{ value: '', label: 'Tự động đọc Kho Dữ Liệu Chung (AI đề xuất)' }]
    .concat((companyData || []).map((x) => ({ value: x.title || x.id, label: `${x.title} (${x.customized ? 'Đã có dữ liệu' : 'Mẫu'})` })));
  const fSkuSel = mkSelect('sa-sku-sel', 'Nguồn Kho Dữ Liệu', skuSources, '');
  const fSku = mkInput('sa-sku', 'Mã SKU cụ thể (nếu cần)', 'text', '', 'Ví dụ: SKU XOAYEO-360');

  // 4. Fanpages applied to this campaign: clean dropdown picker + optional multi-select
  const fpWrap = el('div', 'mkt-field');
  const fpLbl = el('label', null, 'Chọn Fanpage / Kênh đăng bài * (bấm để xổ danh sách):');
  fpLbl.htmlFor = 'sa-fp-pick';
  fpWrap.append(fpLbl);
  const fpSel = stopKey(el('select'));
  fpSel.id = 'sa-fp-pick';
  const fpBox = el('div', 'mkt-checks');
  fpBox.hidden = true;
  const fpChecks = new Map();

  const getFilteredPages = () => {
    const accFilter = fAccount.sel.value;
    return validFanpages.filter((fp) => !accFilter || !fp.accountId || fp.accountId === accFilter);
  };

  const renderPagePicker = () => {
    fpSel.replaceChildren();
    fpBox.replaceChildren();
    fpChecks.clear();
    const shown = getFilteredPages();
    if (!shown.length) {
      const opt = el('option');
      opt.value = '';
      opt.textContent = 'Chưa có kênh / Fanpage nào — hãy thêm ở tab "Kênh đăng"';
      fpSel.append(opt);
      fpBox.hidden = true;
      return;
    }
    if (shown.length > 1) {
      const allOpt = el('option');
      allOpt.value = '__ALL__';
      allOpt.textContent = `Tất cả Fanpage đang bật (${shown.length} trang)`;
      fpSel.append(allOpt);
    }
    for (const fp of shown) {
      const opt = el('option');
      opt.value = fp.id;
      const tag = fp.pageId ? `ID ${fp.pageId}` : (fp.platform === 'webhook' ? 'Make Webhook' : fp.platform);
      opt.textContent = `${fp.name} (${tag})`;
      if (shown.length === 1 || fp.id === defaultFp?.id) opt.selected = shown.length === 1;
      fpSel.append(opt);

      const lb = el('label', 'mkt-chk');
      const cb = stopKey(el('input'));
      cb.type = 'checkbox';
      cb.checked = true;
      cb.value = fp.id;
      lb.append(cb);
      if (fp.avatarUrl) {
        const av = el('img', 'mkt-avatar');
        av.src = fp.avatarUrl;
        av.alt = fp.name;
        lb.append(av);
      }
      lb.append(document.createTextNode(fp.name));
      fpBox.append(lb);
      fpChecks.set(fp.id, cb);
    }
    if (shown.length > 1) {
      const multiOpt = el('option');
      multiOpt.value = '__MULTI__';
      multiOpt.textContent = 'Tích chọn nhiều trang cụ thể…';
      fpSel.append(multiOpt);
      if (defaultFp?.id && shown.some((x) => x.id === defaultFp.id)) fpSel.value = defaultFp.id;
    }
    fpBox.hidden = fpSel.value !== '__MULTI__';
  };
  fpSel.addEventListener('change', () => {
    fpBox.hidden = fpSel.value !== '__MULTI__';
  });
  renderPagePicker();
  fAccount.sel.addEventListener('change', renderPagePicker);
  fpWrap.append(fpSel, fpBox);

  const fPostingMode = mkSelect('sa-post-mode', 'Chế độ đăng bài', [
    { value: 'schedule', label: 'Đăng theo lịch khung giờ vàng từng Fanpage' },
    { value: 'immediate_after_approve', label: 'Đưa vào hàng đợi đăng ngay sau khi Approval Center duyệt' },
    { value: 'draft', label: 'Tạo bài & giữ tại Approval Center / Hàng đợi thủ công' },
  ], 'schedule');

  const fType = mkSelect('sa-type', 'Loại nội dung', [
    { value: 'Bài ngắn 1 sản phẩm + Ảnh thật (Kiểu Shop thật)', label: 'Bài ngắn 1 sản phẩm + Ảnh thật (Kiểu Shop thật)' },
    { value: 'Bài Xả kho nền nổi + Kêu gọi xem bình luận', label: 'Bài Xả kho nền nổi + Kêu gọi xem bình luận' },
    { value: '', label: 'AI tự đề xuất (Đa dạng định dạng)' },
    { value: 'Bài bán hàng chuyển đổi', label: 'Bài bán hàng chuyển đổi' },
    { value: 'Storytelling / Nỗi đau khách hàng', label: 'Storytelling / Nỗi đau khách hàng' },
    { value: 'Review / Feedback thực tế', label: 'Review / Feedback thực tế' },
    { value: 'Video ngắn Reels / TikTok', label: 'Video ngắn Reels / TikTok' },
  ], 'Bài ngắn 1 sản phẩm + Ảnh thật (Kiểu Shop thật)');
  const fCount = mkInput('sa-count', 'Số lượng bài', 'number', '5', '5');
  fCount.inp.min = '1';
  fCount.inp.max = '30';

  const fStart = mkInput('sa-start', 'Ngày bắt đầu', 'date', '');
  const fEnd = mkInput('sa-end', 'Ngày kết thúc', 'date', '');
  const fDays = mkInput('sa-days', 'Ngày đăng trong tuần', 'text', '', 'Mon,Wed,Fri (trống = theo từng Fanpage)');
  const fTime = mkInput('sa-time', 'Giờ đăng ưu tiên (HH:MM)', 'time', '');

  const fSeo = mkInput('sa-seo', 'Từ khóa SEO', 'text', '', 'Ví dụ: lạp xưởng, đồ ăn vặt, xả kho');
  const fTone = mkSelect('sa-tone', 'Giọng văn', [
    { value: 'Ngắn gọn, đời thường kiểu Shop (2–4 câu, giá rõ, không văn mẫu)', label: 'Ngắn gọn đời thường kiểu Shop (2–4 câu, giá rõ)' },
    { value: '', label: 'AI tự đề xuất phù hợp từng kênh' },
    { value: 'Gần gũi, chân thật, bắt trend', label: 'Gần gũi, chân thật, bắt trend' },
    { value: 'Chốt đơn nhanh, nhấn ưu đãi', label: 'Chốt đơn nhanh, nhấn ưu đãi' },
    { value: 'Kể chuyện đời thường, cảm xúc', label: 'Kể chuyện đời thường, cảm xúc' },
  ], 'Ngắn gọn, đời thường kiểu Shop (2–4 câu, giá rõ, không văn mẫu)');

  const fMedia = mkInput('sa-media', 'Ảnh / Video (URL hoặc mô tả)', 'text', '', 'Dán link https://... hoặc để trống cho Design AI');
  const fCta = mkInput('sa-cta', 'Link sản phẩm / CTA', 'text', '', 'Ví dụ: https://shopee.vn/... hoặc Nhắn tin nhận tư vấn');
  const fApproval = mkSelect('sa-approval', 'Phê duyệt bài viết', [
    { value: 'manual', label: 'Duyệt tay trước khi đăng (An toàn)' },
    { value: 'auto_rule', label: 'Tự động đăng nếu QC ĐẠT' },
  ], 'manual');
  const fNotes = mkInput('sa-notes', 'Lưu ý đặc biệt / Ràng buộc nội dung', 'textarea', '', 'Ví dụ: Giữ nguyên giá từ Kho Dữ Liệu Chung, không cam kết quá đà...');

  // Department checkboxes
  const deptWrap = el('div', 'mkt-field');
  deptWrap.append(el('label', null, '7 nhân sự AI Phòng 07 tham gia:'));
  const checksBox = el('div', 'mkt-checks');
  const chkMap = new Map();
  for (const d of depts) {
    const lb = el('label', 'mkt-chk');
    const cb = stopKey(el('input'));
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
  sampleBtn.append(withIcon('sparkle', 'Điền mẫu ngắn kiểu Shop'));
  sampleBtn.addEventListener('click', () => {
    fTitle.inp.value = 'Đăng hàng hằng ngày — Đồ ăn & Gia dụng giá mềm';
    fProduct.inp.value = 'Lạp xưởng thịt heo 79k/gói, Túi thơm 19k/2túi, Gối công thái học 75k';
    fSku.inp.value = 'Lấy toàn bộ từ Kho sản phẩm 01';
    fType.sel.value = 'Bài ngắn 1 sản phẩm + Ảnh thật (Kiểu Shop thật)';
    fCount.inp.value = '3';
    fDays.inp.value = 'Mon,Wed,Fri';
    fTime.inp.value = '20:00';
    fSeo.inp.value = 'lạp xưởng, xả kho, giá rẻ';
    fTone.sel.value = 'Ngắn gọn, đời thường kiểu Shop (2–4 câu, giá rõ, không văn mẫu)';
    fCta.inp.value = '';
    fNotes.inp.value = 'Viết ngắn 2-4 câu tự nhiên kiểu shop bán hàng thật, chốt thẳng giá và quy cách từ Kho sản phẩm, không viết văn mẫu dài dòng.';
    toast('Đã điền mẫu ngắn gọn kiểu Shop!');
  });

  const submitBtn = el('button', 'btn btn--confirm');
  submitBtn.type = 'submit';
  submitBtn.disabled = !hasConnection;
  submitBtn.append(withIcon(hasConnection ? 'rocket' : 'lock', hasConnection ? 'Giao Trưởng phòng 07 khởi chạy quy trình' : 'Kết nối Facebook & chọn Fanpage trước'));
  btnRow.append(sampleBtn, submitBtn);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!hasConnection) { toast('Vui lòng kết nối tài khoản Facebook và chọn ít nhất 1 Fanpage hợp lệ.'); return; }
    const deptIds = [...chkMap.entries()].filter(([, cb]) => cb.checked).map(([id]) => id);
    if (!deptIds.length) { toast('Vui lòng chọn ít nhất 1 nhân sự AI.'); return; }
    const shownPages = getFilteredPages();
    const selVal = fpSel.value;
    const fanpageIds = selVal === '__ALL__'
      ? shownPages.map((f) => f.id)
      : selVal === '__MULTI__'
        ? [...fpChecks.entries()].filter(([, cb]) => cb.checked).map(([id]) => id)
        : (selVal ? [selVal] : []);
    if (!fanpageIds.length) { toast('Vui lòng xổ chọn ít nhất 1 Fanpage / kênh đăng bài.'); return; }
    const skuSource = [fSkuSel.sel.value, fSku.inp.value.trim()].filter(Boolean).join(' · ');

    submitBtn.disabled = true;
    const r = await apiPost('/api/marketing/campaign', {
      division: div.id,
      accountId: fAccount.sel.value,
      defaultFanpageId: (selVal && selVal !== '__ALL__' && selVal !== '__MULTI__') ? selVal : (fanpageIds[0] || fDefaultFp.sel.value),
      fanpageIds,
      postingMode: fPostingMode.sel.value,
      title: fTitle.inp.value,
      product: fProduct.inp.value,
      skuSource,
      contentType: fType.sel.value,
      postCount: Number(fCount.inp.value) || 0,
      startDate: fStart.inp.value,
      endDate: fEnd.inp.value,
      publishDays: fDays.inp.value,
      publishTime: fTime.inp.value,
      seoKeywords: fSeo.inp.value,
      tone: fTone.sel.value,
      mediaSpec: fMedia.inp.value,
      ctaLink: fCta.inp.value,
      approvalMode: fApproval.sel.value,
      notes: fNotes.inp.value,
      deptIds,
    });
    submitBtn.disabled = false;
    if (!r?.ok) { toast(r?.error || 'Không tạo được kế hoạch'); return; }
    toast('Đã khởi chạy Phòng 07! Khi QC xong bài sẽ vào Approval Center để bạn duyệt.');
    await loadState();
    onCreated?.(r.campaign);
  });

  const sec1 = el('div', 'mkt-sec');
  const gTitleProd = el('div', 'mkt-grid2'); gTitleProd.append(fTitle.wrap, fProduct.wrap);
  const gSkuCount = el('div', 'mkt-grid2'); gSkuCount.append(fSkuSel.wrap, fCount.wrap);
  const gMode = el('div', 'mkt-grid2'); gMode.append(fPostingMode.wrap, fApproval.wrap);
  if (accounts.length) {
    const gConn = el('div', 'mkt-grid2');
    gConn.append(fAccount.wrap, fDefaultFp.wrap);
    sec1.append(el('div', 'mkt-sec-head', 'Thông tin & Kênh đăng chính'), gConn, fpWrap, gTitleProd, gSkuCount, gMode);
  } else {
    sec1.append(el('div', 'mkt-sec-head', 'Thông tin & Kênh đăng chính'), fpWrap, gTitleProd, gSkuCount, gMode);
  }

  const advBox = el('details', 'mkt-adv-box');
  const advBody = el('div', 'mkt-adv-body');
  const gTypeTone = el('div', 'mkt-grid2'); gTypeTone.append(fType.wrap, fTone.wrap);
  const gSeoCta = el('div', 'mkt-grid2'); gSeoCta.append(fSeo.wrap, fCta.wrap);
  const gSkuMedia = el('div', 'mkt-grid2'); gSkuMedia.append(fSku.wrap, fMedia.wrap);
  const gDate = el('div', 'mkt-grid2'); gDate.append(fStart.wrap, fEnd.wrap);
  const gSched = el('div', 'mkt-grid2'); gSched.append(fDays.wrap, fTime.wrap);
  advBody.append(gTypeTone, gSeoCta, gSkuMedia, gDate, gSched, fNotes.wrap, deptWrap);
  const advSum = el('summary', null);
  advSum.append((() => { const s = el('span', 'mkt-ic-inline'); s.append(withIcon('gear', `Tùy chọn nâng cao: Lịch đăng, SEO, giọng văn, CTA & ${depts.length} nhân sự AI`)); return s; })());
  advBox.append(advSum, advBody);

  if (!hasConnection) {
    const warn = el('div', 'mkt-banner mkt-banner--warn mkt-row');
    const warnLbl = el('span', 'mkt-ic-inline');
    warnLbl.append(withIcon('lock', 'Chưa có kênh đăng nào — hãy kết nối ở tab Kênh đăng trước.'));
    warn.append(warnLbl);
    if (onOpenChannels) {
      const goBtn = el('button', 'btn btn--sm');
      goBtn.type = 'button';
      goBtn.append(withIcon('radio', 'Mở tab Kênh đăng'));
      goBtn.addEventListener('click', onOpenChannels);
      warn.append(goBtn);
    }
    card.append(warn);
  }

  form.append(sec1, advBox, btnRow);
  const campTitle = el('h3', 'mkt-title mkt-title-ic');
  campTitle.append(withIcon('rocket', 'Tạo kế hoạch Tự Động Đăng Bài'));
  card.append(
    campTitle,
    el('p', 'mkt-muted', 'Chỉ cần chọn kênh, tên kế hoạch & sản phẩm — lịch, SEO và ảnh AI tự đề xuất nếu bỏ trống.'),
    form
  );
  return card;
}

/** Approval Center view: Facebook-style preview + 3 post styles + image & comment-seeding editor. */
export function renderApprovalCenter({ campaign, social, companyData = [], apiPost, toast, loadState }) {
  const frag = document.createDocumentFragment();
  const fanpages = new Map((social?.fanpages || []).map((f) => [f.id, f]));
  const posts = (social?.posts || []).filter((p) => !campaign || p.campaignId === campaign.id);
  const pending = posts.filter((p) => p.status === 'pending_approval');
  const catalog = getCatalogProducts(companyData);

  const top = el('div', 'mkt-card');
  const row = el('div', 'mkt-row');
  row.append(
    (() => { const d = el('div', 'mkt-title-ic'); d.append(withIcon('check', `Duyệt bài (${pending.length} chờ duyệt · ${posts.length} tổng)`)); return d; })(),
    (() => {
      const b = el('button', 'btn btn--primary btn--sm');
      b.type = 'button';
      b.append(withIcon('checks', `Duyệt tất cả (${pending.length})`));
      b.disabled = !pending.length;
      b.addEventListener('click', async () => {
        b.disabled = true;
        const r = await apiPost('/api/social/posts/approve', { postIds: pending.map((x) => x.id), campaignId: campaign?.id });
        if (r?.ok) { toast(`Đã duyệt ${r.approved?.length || 0} bài và chuyển sang Scheduler AI!`); await loadState(); }
        else { toast(r?.error || 'Không duyệt được'); b.disabled = false; }
      });
      return b;
    })()
  );
  const makeGuide = el('details', 'mkt-adv-box');
  const makeGuideSum = el('summary', null);
  makeGuideSum.append((() => { const s = el('span', 'mkt-ic-inline'); s.append(withIcon('book', 'Cách nối Make để tự động đăng cả Ảnh (imageUrl) & Bình luận rải món (comments[])')); return s; })());
  makeGuide.append(
    makeGuideSum,
    el('div', 'mkt-adv-body', [
      '• Đăng ảnh: Đổi/thêm module Facebook Pages → Create a Post with Photos, gắn imageUrl vào URL và thông báo vào Caption.',
      '• Thả bình luận dưới bài: Nối thêm Flow Control → Iterator (chọn mảng comments[]) → Facebook Pages → Create a Comment (Post ID: 2.id, Message: text, Attachment URL: imageUrl).',
    ].map((t) => el('div', 'mkt-muted', t)).reduce((f, n) => { f.append(n); return f; }, document.createDocumentFragment()))
  );
  top.append(row, makeGuide);
  frag.append(top);

  if (!posts.length) {
    frag.append(el('div', 'mkt-card', 'Chưa có bài viết nào cần duyệt trong kế hoạch này. Chờ AI viết & QC xong bài sẽ tự động hiện ở đây.'));
    return frag;
  }

  const cardsGrid = el('div', 'mkt-cards-grid');
  for (const p of posts) {
    const fp = fanpages.get(p.fanpageId);
    const card = el('div', 'mkt-card');
    const head = el('div', 'mkt-sched-head');
    const qcCls = p.qcStatus === 'pass' ? 'approved' : p.qcStatus === 'fail' ? 'error' : 'pending_review';
    const qcPill = el('span', 'mkt-pill', QC_LABEL[p.qcStatus] || p.qcStatus);
    qcPill.dataset.st = qcCls;
    const stBadge = getPostStatusBadge(p);
    const stPill = el('span', 'mkt-pill');
    stPill.append(withIcon(stBadge.icon, stBadge.label));
    stPill.dataset.st = stBadge.pillSt;

    head.append(
      el('strong', null, p.title),
      (() => { const g = el('div', 'mkt-row'); g.append(el('span', 'mkt-code', fp ? fp.name : p.platform), qcPill, stPill); return g; })()
    );
    card.append(head);

    if (p.qcNotes) card.append(el('div', `mkt-banner ${p.qcStatus === 'fail' ? 'mkt-banner--warn' : ''}`, `QC: ${p.qcNotes}`));
    if (p.lastError) card.append(el('div', 'mkt-banner mkt-banner--warn', `Lỗi xuất bản: ${p.lastError} (${p.retryCount}/${p.maxRetries})`));

    // Facebook-style live post preview
    card.append(renderFbMockCard({ post: p, fanpage: fp }));
    const hasLocalOnlyImg = (p.mediaUrls || []).some((u) => String(u).startsWith('/api/marketing/data/image'));
    if (hasLocalOnlyImg) {
      const imgWarn = el('div', 'mkt-muted mkt-ic-inline');
      imgWarn.append(withIcon('alert', 'Ảnh đang lưu cục bộ trên máy — muốn Make tự đăng ảnh lên Facebook hãy dán link ảnh https://... công khai.'));
      card.append(imgWarn);
    }

    // Collapsible edit panel with 3 post styles, photo uploader, and comments[] editor
    const editBox = el('div', 'mkt-post-edit');
    editBox.hidden = true;
    const readonly = p.status === 'published' || p.status === 'publishing';

    let curStyle = p.postStyle || (p.comments?.length ? 'color_comments' : p.mediaUrls?.length ? 'photo' : 'text');
    let curBg = p.bgColor || '#D80027';
    let curComments = Array.isArray(p.comments) ? p.comments.map((c) => ({ text: c.text || '', imageUrl: c.imageUrl || '' })) : [];

    const styleBar = el('div', 'mkt-modes-compact');
    const styleBtns = new Map();
    const swatchWrap = el('div', 'mkt-field');
    swatchWrap.append(el('label', null, 'Màu nền bài xả kho:'));
    const swatchRow = el('div', 'mkt-swatches');
    for (const hex of BG_SWATCHES) {
      const sw = el('button', `mkt-swatch${curBg === hex ? ' is-on' : ''}`);
      sw.type = 'button';
      sw.style.background = hex;
      sw.title = hex;
      sw.addEventListener('click', () => {
        curBg = hex;
        for (const x of swatchRow.children) x.classList.toggle('is-on', x === sw);
      });
      swatchRow.append(sw);
    }
    swatchWrap.append(swatchRow);

    const enabledPages = (social?.fanpages || []).filter((f) => f.enabled && f.hasToken);
    const fPostTarget = mkSelect(
      `ap-fp-${p.id}`,
      'Kênh / Fanpage nhận bài (xổ để đổi trang)',
      enabledPages.length
        ? enabledPages.map((f) => ({ value: f.id, label: `${f.name}${f.pageId ? ` (ID ${f.pageId})` : ` (${f.platform})`}` }))
        : [{ value: p.fanpageId, label: fp ? fp.name : p.platform }],
      p.fanpageId
    );
    const fBody = mkInput(`ap-b-${p.id}`, 'Nội dung bài viết / Caption', 'textarea', p.body);
    fBody.inp.rows = 3;
    const fTags = mkInput(`ap-t-${p.id}`, 'Hashtags', 'text', p.hashtags);
    const fCta = mkInput(`ap-c-${p.id}`, 'Link / CTA', 'text', p.ctaLink);
    const fSched = mkInput(`ap-s-${p.id}`, 'Lịch đăng dự kiến', 'datetime-local', toDatetimeLocal(p.scheduledAt));
    const fMedia = mkInput(`ap-m-${p.id}`, 'Link ảnh bài chính (https://... hoặc tải từ máy)', 'text', (p.mediaUrls || [])[0] || '', 'https://...');

    // Quick photo upload & catalog photo picker
    const mediaTools = el('div', 'mkt-row');
    const mediaFileIn = el('input');
    mediaFileIn.type = 'file';
    mediaFileIn.accept = 'image/jpeg,image/png,image/webp,image/gif';
    mediaFileIn.hidden = true;
    const mediaUpBtn = el('button', 'btn btn--sm');
    mediaUpBtn.type = 'button';
    mediaUpBtn.append(withIcon('image', 'Tải ảnh từ máy'));
    mediaUpBtn.addEventListener('click', () => mediaFileIn.click());
    mediaFileIn.addEventListener('change', async () => {
      const file = mediaFileIn.files?.[0];
      mediaFileIn.value = '';
      if (!file) return;
      mediaUpBtn.disabled = true;
      try {
        const dataUrl = await compressImageToDataUrl(file);
        const r = await apiPost('/api/marketing/data/image', { name: file.name, dataUrl });
        if (r?.ok && r.url) { fMedia.inp.value = r.url; toast('Đã gắn ảnh vào bài!'); }
        else toast(r?.error || 'Không tải được ảnh');
      } catch (err) { toast(err?.message || 'Lỗi đọc ảnh'); }
      finally { mediaUpBtn.disabled = false; }
    });
    mediaTools.append(mediaUpBtn, mediaFileIn);

    const catImgs = catalog.filter((x) => x.imageUrl);
    if (catImgs.length) {
      const catSel = stopKey(el('select'));
      catSel.style.maxWidth = '200px';
      const opt0 = el('option');
      opt0.value = '';
      opt0.textContent = 'Chọn ảnh từ Kho SP…';
      catSel.append(opt0);
      for (const item of catImgs) {
        const o = el('option');
        o.value = item.imageUrl;
        o.textContent = `${item.name}${item.price ? ` (${item.price})` : ''}`;
        catSel.append(o);
      }
      catSel.addEventListener('change', () => {
        if (catSel.value) { fMedia.inp.value = catSel.value; catSel.value = ''; }
      });
      mediaTools.append(catSel);
    }
    const mediaBlock = el('div', 'mkt-form');
    mediaBlock.append(fMedia.wrap, mediaTools);

    // Comments seeding editor (`comments[]`)
    const cmtsWrap = el('div', 'mkt-form');
    const cmtHead = el('div', 'mkt-row');
    const addCmtBtn = el('button', 'btn btn--sm');
    addCmtBtn.type = 'button';
    addCmtBtn.append(withIcon('plus', 'Thêm bình luận'));
    const seedCatBtn = el('button', 'btn btn--sm');
    seedCatBtn.type = 'button';
    seedCatBtn.append(withIcon('database', 'Nạp món từ Kho SP'));
    const cmtActions = el('div', 'mkt-row');
    cmtActions.append(addCmtBtn);
    if (catalog.length) cmtActions.append(seedCatBtn);
    const cmtLbl = el('strong', 'mkt-ic-inline');
    cmtLbl.append(withIcon('chat', 'Bình luận rải sản phẩm (gửi cùng bài sang Make/FB)'));
    cmtHead.append(cmtLbl, cmtActions);
    const cmtList = el('div', 'mkt-form');

    function renderCommentRows() {
      cmtList.replaceChildren();
      curComments.forEach((cm, idx) => {
        const r = el('div', 'mkt-cmt-edit-row');
        const tIn = stopKey(el('input'));
        tIn.type = 'text';
        tIn.value = cm.text;
        tIn.placeholder = 'VD: Túi thơm 19k/2túi';
        tIn.addEventListener('input', () => { cm.text = tIn.value; });

        const uIn = stopKey(el('input'));
        uIn.type = 'text';
        uIn.value = cm.imageUrl;
        uIn.placeholder = 'Link ảnh món (https://...)';
        uIn.addEventListener('input', () => { cm.imageUrl = uIn.value; });

        const act = el('div', 'mkt-row');
        const fi = el('input');
        fi.type = 'file';
        fi.accept = 'image/jpeg,image/png,image/webp,image/gif';
        fi.hidden = true;
        const upB = el('button', 'btn btn--sm');
        upB.type = 'button';
        upB.title = 'Tải ảnh bình luận';
        upB.append(icon('image'));
        upB.addEventListener('click', () => fi.click());
        fi.addEventListener('change', async () => {
          const f = fi.files?.[0];
          fi.value = '';
          if (!f) return;
          upB.disabled = true;
          try {
            const dataUrl = await compressImageToDataUrl(f);
            const res = await apiPost('/api/marketing/data/image', { name: f.name, dataUrl });
            if (res?.ok && res.url) { cm.imageUrl = res.url; uIn.value = res.url; toast('Đã gắn ảnh bình luận!'); }
            else toast(res?.error || 'Không tải được ảnh');
          } catch (err) { toast(err?.message || 'Lỗi đọc ảnh'); }
          finally { upB.disabled = false; }
        });

        const delB = el('button', 'btn btn--sm');
        delB.type = 'button';
        delB.title = 'Xoá bình luận';
        delB.append(icon('trash'));
        delB.addEventListener('click', () => { curComments.splice(idx, 1); renderCommentRows(); });
        act.append(upB, fi, delB);
        r.append(tIn, uIn, act);
        cmtList.append(r);
      });
    }
    renderCommentRows();

    addCmtBtn.addEventListener('click', () => {
      curComments.push({ text: '', imageUrl: '' });
      renderCommentRows();
    });
    seedCatBtn.addEventListener('click', () => {
      const additions = catalog.slice(0, 200).map((item) => ({
        text: [item.name, item.price ? `${item.price}` : ''].filter(Boolean).join(' '),
        imageUrl: item.imageUrl || '',
      }));
      curComments = curComments.concat(additions);
      renderCommentRows();
      toast(`Đã nạp ${additions.length} món từ Kho Sản Phẩm xuống bình luận!`);
    });
    cmtsWrap.append(cmtHead, cmtList);

    function syncStyleUI(nextStyle) {
      curStyle = nextStyle;
      for (const [k, btn] of styleBtns.entries()) btn.classList.toggle('is-on', k === curStyle);
      swatchWrap.hidden = curStyle !== 'color_comments';
      mediaBlock.hidden = curStyle === 'text' || curStyle === 'color_comments';
    }
    for (const [id, meta] of Object.entries(POST_STYLE_META)) {
      const b = el('button', `mkt-mode${curStyle === id ? ' is-on' : ''}`);
      b.type = 'button';
      const inner = el('span', 'mkt-ic-inline');
      inner.append(withIcon(meta.icon, meta.label));
      b.append(inner);
      b.addEventListener('click', () => syncStyleUI(id));
      styleBar.append(b);
      styleBtns.set(id, b);
    }
    syncStyleUI(curStyle);

    const g2 = el('div', 'mkt-grid2'); g2.append(fTags.wrap, fCta.wrap);
    const g3 = el('div', 'mkt-grid2'); g3.append(fPostTarget.wrap, fSched.wrap);

    const saveBtn = el('button', 'btn btn--confirm btn--sm');
    saveBtn.type = 'button';
    saveBtn.append(withIcon('save', 'Lưu thay đổi'));
    saveBtn.disabled = readonly;
    saveBtn.addEventListener('click', async () => {
      const ts = fSched.inp.value ? new Date(fSched.inp.value).getTime() : 0;
      const urls = fMedia.inp.value.split(',').map((s) => s.trim()).filter(Boolean);
      const targetFp = fanpages.get(fPostTarget.sel.value);
      const r = await apiPost('/api/social/posts/update', {
        postId: p.id,
        patch: {
          fanpageId: fPostTarget.sel.value,
          platform: targetFp?.platform || p.platform,
          postStyle: curStyle,
          bgColor: curStyle === 'color_comments' ? curBg : '',
          comments: curComments,
          body: fBody.inp.value,
          hashtags: fTags.inp.value,
          ctaLink: fCta.inp.value,
          scheduledAt: ts,
          mediaUrls: urls,
        },
      });
      if (r?.ok) { toast('Đã lưu bài viết, ảnh & bình luận!'); await loadState(); }
      else toast(r?.error || 'Không lưu được');
    });
    editBox.append(styleBar, swatchWrap, fBody.wrap, mediaBlock, g2, g3, cmtsWrap, saveBtn);
    card.append(editBox);

    const acts = el('div', 'mkt-row');
    const leftActs = el('div', 'mkt-row');

    const appBtn = el('button', 'btn btn--primary btn--sm');
    appBtn.type = 'button';
    appBtn.append(withIcon('check', 'Duyệt & Lên lịch'));
    appBtn.disabled = readonly || p.status === 'scheduled' || p.status === 'approved';
    appBtn.addEventListener('click', async () => {
      appBtn.disabled = true;
      const r = await apiPost('/api/social/posts/approve', { postIds: [p.id] });
      if (r?.ok) { toast('Đã duyệt và chuyển vào Lịch đăng!'); await loadState(); }
      else { toast(r?.error || 'Lỗi khi duyệt'); appBtn.disabled = false; }
    });

    const pubBtn = el('button', 'btn btn--confirm btn--sm');
    pubBtn.type = 'button';
    pubBtn.append(withIcon('rocket', 'Đăng ngay'));
    pubBtn.disabled = readonly || !['approved', 'scheduled', 'failed', 'pending_approval'].includes(p.status);
    pubBtn.addEventListener('click', async () => {
      pubBtn.disabled = true;
      if (p.status === 'pending_approval') {
        const apr = await apiPost('/api/social/posts/approve', { postIds: [p.id] });
        if (!apr?.ok) { toast(apr?.error || 'Chưa duyệt được bài'); pubBtn.disabled = false; return; }
      }
      const r = await apiPost('/api/social/posts/publish-now', { postId: p.id });
      if (r?.ok) { toast('Xuất bản thành công!'); await loadState(); }
      else { toast(r?.error || 'Xuất bản lỗi — xem chi tiết trong thẻ'); await loadState(); }
    });

    const editBtn = el('button', 'btn btn--sm');
    editBtn.type = 'button';
    editBtn.append(withIcon('pencil', 'Sửa'));
    editBtn.disabled = readonly;
    editBtn.addEventListener('click', () => {
      editBox.hidden = !editBox.hidden;
      editBtn.replaceChildren(withIcon('pencil', editBox.hidden ? 'Sửa' : 'Thu gọn'));
    });

    const rejBtn = el('button', 'btn btn--sm');
    rejBtn.type = 'button';
    rejBtn.append(withIcon('x', 'Từ chối'));
    rejBtn.disabled = readonly;
    rejBtn.addEventListener('click', async () => {
      const r = await apiPost('/api/social/posts/reject', { postId: p.id, reason: 'Chưa đạt yêu cầu duyệt' });
      if (r?.ok) { toast('Đã từ chối bài đăng'); await loadState(); }
    });

    leftActs.append(appBtn, pubBtn, editBtn);
    acts.append(leftActs, rejBtn);
    card.append(acts);
    cardsGrid.append(card);
  }
  frag.append(cardsGrid);
  return frag;
}

/** Content Calendar & Publish Queue view grouped by date and Fanpage. */
export function renderCalendarAndQueue({ campaign, social, apiPost, toast, loadState }) {
  const frag = document.createDocumentFragment();
  const fanpages = new Map((social?.fanpages || []).map((f) => [f.id, f]));
  const posts = (social?.posts || []).filter((p) => !campaign || p.campaignId === campaign.id);

  const countOf = (st) => posts.filter((p) => p.status === st).length;
  const earlyCount = posts.filter((p) => isEarlyPost(p)).length;
  const fbOkCount = posts.filter((p) => isFbConfirmed(p)).length;
  const bar = el('div', 'mkt-card');
  const head = el('div', 'mkt-row');
  const calTitle = el('h3', 'mkt-title mkt-title-ic');
  calTitle.append(withIcon('calendar', 'Lịch đăng & Trạng thái xuất bản'));
  head.append(
    calTitle,
    (() => {
      const b = el('button', 'btn btn--confirm btn--sm');
      b.type = 'button';
      b.append(withIcon('zap', 'Chạy hàng đợi đến hạn ngay'));
      b.addEventListener('click', async () => {
        b.disabled = true;
        const r = await apiPost('/api/social/queue/tick', {});
        b.disabled = false;
        if (r?.ok) { toast(`Đã quét hàng đợi (${r.results?.length || 0} bài đến giờ).`); await loadState(); }
      });
      return b;
    })()
  );
  const pubCount = countOf('published');
  const pubBreakdown = pubCount ? ` (${fbOkCount} FB xác nhận · ${earlyCount} đăng sớm)` : '';
  const stats = el('p', 'mkt-muted', `Chờ duyệt: ${countOf('pending_approval')} · Đã lên lịch: ${countOf('scheduled')} · Đã đăng: ${pubCount}${pubBreakdown} · Lỗi: ${countOf('failed')}`);
  bar.append(head, stats);
  frag.append(bar);

  const grouped = new Map();
  for (const p of posts) {
    const dayKey = p.scheduledAt ? new Date(p.scheduledAt).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }) : 'Chưa gán ngày';
    if (!grouped.has(dayKey)) grouped.set(dayKey, []);
    grouped.get(dayKey).push(p);
  }

  if (!grouped.size) {
    frag.append(el('div', 'mkt-card', 'Lịch nội dung đang trống.'));
    return frag;
  }

  const calGrid = el('div', 'mkt-cards-grid');
  for (const [dayLabel, items] of grouped.entries()) {
    const dayCard = el('div', 'mkt-card');
    const dayHead = el('h3', 'mkt-title mkt-title-ic');
    dayHead.append(withIcon('calendar', `${dayLabel} (${items.length} bài)`));
    dayCard.append(dayHead);
    const list = el('div', 'mkt-sched-list');
    for (const p of items) {
      const fp = fanpages.get(p.fanpageId);
      const timeStr = p.scheduledAt ? new Date(p.scheduledAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '--:--';
      const early = isEarlyPost(p);
      const fbOk = isFbConfirmed(p);
      const stBadge = getPostStatusBadge(p);
      const item = el('div', 'mkt-sched');
      const rHead = el('div', 'mkt-sched-head');
      const pill = el('span', 'mkt-pill');
      pill.append(withIcon(stBadge.icon, stBadge.label));
      pill.dataset.st = stBadge.pillSt;
      rHead.append(el('strong', null, `${early ? `Đăng thực tế ${new Date(p.publishedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}` : timeStr} · ${p.title}`), pill);

      const subParts = [`Kênh: ${fp ? fp.name : p.platform}`];
      if (p.mediaUrls?.length) subParts.push('Có ảnh');
      const cmtStatusTxt = formatCommentProgressBadge(p);
      if (cmtStatusTxt) subParts.push(cmtStatusTxt);
      if (p.status === 'published') {
        if (early) subParts.push(`Lịch gốc: ${formatShortDt(p.scheduledAt)} (${formatEarlyDelta(p.scheduledAt, p.publishedAt)})`);
        else if (p.publishedAt) subParts.push(`Lúc ${formatShortDt(p.publishedAt)}`);
        subParts.push(fbOk ? `FB ID: ${p.externalPostId}` : 'Qua Make Webhook (chưa có ID FB trả về)');
      }
      item.append(rHead, el('div', 'mkt-muted', subParts.join(' · ')));
      if (p.commentProgress?.paused > 0 && p.commentProgress?.lastError) {
        item.append(el('div', 'mkt-banner mkt-banner--warn', `Rải bình luận đang tạm dừng: ${p.commentProgress.lastError}`));
      }
      if (p.lastError) item.append(el('div', 'mkt-path', `Lỗi: ${p.lastError} (${p.retryCount}/${p.maxRetries})`));

      // Expandable inline detail viewer
      const detailBox = el('div', 'mkt-post-detail');
      detailBox.hidden = true;

      const fbNote = el('div', `mkt-banner mkt-ic-inline${p.status !== 'published' ? '' : fbOk ? ' mkt-banner--ok' : ' mkt-banner--warn'}`);
      if (p.status !== 'published') {
        fbNote.append(withIcon('clock', `Trạng thái hiện tại: ${stBadge.label}. Chưa gửi qua Facebook/Make.`));
      } else if (fbOk) {
        fbNote.append(withIcon('check', `Facebook đã xác nhận đăng thành công (Post ID: ${p.externalPostId}).`));
      } else {
        fbNote.append(withIcon('send', `Văn phòng AI đã gửi sang Make Webhook thành công (${p.externalPostId}), nhưng Make chưa trả ngược Post ID của Facebook về. Hãy kiểm tra trên Page/Make History (hoặc thêm module Webhook response trả về {"postId": "{{2.id}}"} ở cuối Make để tự xác nhận tại đây).`));
      }
      detailBox.append(fbNote);

      const mkDetRow = (icName, text) => {
        const d = el('div', 'mkt-ic-inline');
        d.append(withIcon(icName, text));
        return d;
      };
      const dGrid = el('div', 'mkt-detail-grid');
      dGrid.append(
        mkDetRow('calendar', `Lịch dự kiến: ${formatShortDt(p.scheduledAt)}`),
        mkDetRow('rocket', `Đăng thực tế: ${p.publishedAt ? `${formatShortDt(p.publishedAt)}${early ? ` (${formatEarlyDelta(p.scheduledAt, p.publishedAt)})` : ''}` : 'Chưa đăng'}`),
        mkDetRow('shield', `QC: ${QC_LABEL[p.qcStatus] || p.qcStatus}${p.qcNotes ? ` — ${p.qcNotes}` : ''}`),
        mkDetRow('link', `CTA: ${p.ctaLink || 'Không có'}`)
      );
      detailBox.append(dGrid, renderFbMockCard({ post: p, fanpage: fp }));

      const dActs = el('div', 'mkt-row');
      if (p.body) {
        const cpBtn = el('button', 'btn btn--sm');
        cpBtn.type = 'button';
        cpBtn.append(withIcon('copy', 'Copy nội dung'));
        cpBtn.addEventListener('click', () => {
          const txt = [p.body, p.ctaLink, p.hashtags].filter(Boolean).join('\n\n');
          navigator.clipboard?.writeText(txt).then(() => toast('Đã copy nội dung bài đăng!'), () => {});
        });
        dActs.append(cpBtn);
      }
      const fbUrl = p.externalUrl || (fbOk && /^\d+_\d+$/.test(String(p.externalPostId)) ? `https://facebook.com/${p.externalPostId}` : '');
      if (fbUrl) {
        const link = el('a', 'btn btn--sm');
        link.href = fbUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.append(withIcon('globe', 'Mở bài trên Facebook'));
        dActs.append(link);
      }
      if (dActs.children.length) detailBox.append(dActs);
      item.append(detailBox);

      const row = el('div', 'mkt-row');
      const detBtn = el('button', 'btn btn--sm');
      detBtn.type = 'button';
      detBtn.append(withIcon('eye', 'Xem chi tiết'));
      detBtn.addEventListener('click', () => {
        detailBox.hidden = !detailBox.hidden;
        detBtn.replaceChildren(withIcon('eye', detailBox.hidden ? 'Xem chi tiết' : 'Thu gọn'));
      });
      row.append(detBtn);
      appendCommentProgressControls(row, p, { apiPost, toast, loadState });

      if (['approved', 'scheduled', 'pending_approval'].includes(p.status)) {
        const pb = el('button', 'btn btn--confirm btn--sm');
        pb.type = 'button';
        pb.append(withIcon('rocket', 'Đăng ngay'));
        pb.addEventListener('click', async () => {
          pb.disabled = true;
          if (p.status === 'pending_approval') {
            const apr = await apiPost('/api/social/posts/approve', { postIds: [p.id] });
            if (!apr?.ok) { toast(apr?.error || 'Chưa duyệt được bài'); pb.disabled = false; return; }
          }
          const r = await apiPost('/api/social/posts/publish-now', { postId: p.id });
          toast(r?.ok ? 'Đã xuất bản!' : (r?.error || 'Lỗi xuất bản'));
          await loadState();
        });
        row.append(pb);
      }
      if (p.status === 'failed') {
        const rb = el('button', 'btn btn--confirm btn--sm');
        rb.type = 'button';
        rb.append(withIcon('refresh', 'Thử lại có kiểm soát'));
        rb.addEventListener('click', async () => {
          const r = await apiPost('/api/social/posts/retry', { postId: p.id });
          toast(r?.ok ? 'Thử lại thành công!' : (r?.error || 'Thử lại thất bại'));
          await loadState();
        });
        row.append(rb);
      }
      if (p.status !== 'published' && p.status !== 'publishing') {
        const cb = el('button', 'btn btn--danger btn--sm');
        cb.type = 'button';
        cb.title = 'Hủy & xoá bài này khỏi lịch đăng';
        cb.append(withIcon('x', 'Hủy lịch'));
        cb.addEventListener('click', async () => {
          cb.disabled = true;
          const r = await apiPost('/api/social/posts/delete', { postId: p.id });
          if (r?.ok) {
            toast('Đã hủy lịch đăng bài này!');
            await loadState();
          } else {
            cb.disabled = false;
            toast(r?.error || 'Không hủy được lịch đăng');
          }
        });
        row.append(cb);
      }
      item.append(row);
      list.append(item);
    }
    dayCard.append(list);
    calGrid.append(dayCard);
  }
  frag.append(calGrid);
  return frag;
}

/** Multi-Fanpage Manager: credentials, roles/permissions, and per-Fanpage schedules. */
export function renderFanpageManager({ social, apiGet, apiPost, toast, loadState, oauthNode = null }) {
  const frag = document.createDocumentFragment();
  const fanpages = social?.fanpages || [];
  const split = el('div', 'mkt-split mkt-split--even');
  const sideCol = el('div', 'mkt-split-side');
  const mainCol = el('div', 'mkt-split-main');

  const card = el('div', 'mkt-card');
  const form = el('form', 'mkt-form');
  let editingId = '';
  let mgrMode = 'webhook'; // 'webhook' | 'direct'

  const seg = el('div', 'mkt-seg');
  const btnHookMode = el('button', 'mkt-seg-btn is-on');
  btnHookMode.type = 'button';
  btnHookMode.append(withIcon('link', 'Make / Webhook / Website'));
  const btnDirectMode = el('button', 'mkt-seg-btn');
  btnDirectMode.type = 'button';
  btnDirectMode.append(withIcon('key', 'Graph API / Token trực tiếp'));
  seg.append(btnHookMode, btnDirectMode);

  const fName = mkInput('fp-name', 'Tên Fanpage / Website *', 'text', '', 'Ví dụ: Page Test Make hoặc Shop Gia Dụng');
  const fPlat = mkSelect('fp-plat', 'Nền tảng API', [
    { value: 'facebook', label: 'Facebook Page (Graph API)' },
    { value: 'instagram', label: 'Instagram Business (Graph API)' },
    { value: 'threads', label: 'Threads (Threads API)' },
    { value: 'tiktok', label: 'TikTok (Content Posting API)' },
    { value: 'webhook', label: 'Webhook / Make / Relay' },
  ], 'webhook');
  const fPageId = mkInput('fp-pid', 'Page ID (tuỳ chọn)', 'text', '', 'Ví dụ: 924401704089759');
  const fAcc = mkInput('fp-acc', 'Tài khoản quản lý', 'text', '', 'Ví dụ: Nguyen Van A');
  const fRole = mkSelect('fp-role', 'Quyền xuất bản', [
    { value: 'publisher', label: 'Publisher (Được phép đăng)' },
    { value: 'admin', label: 'Admin (Toàn quyền & Đăng)' },
    { value: 'editor', label: 'Editor (Chỉ soạn & chờ duyệt)' },
    { value: 'viewer', label: 'Viewer (Chỉ xem)' },
  ], 'publisher');
  const fTok = mkInput('fp-tok', 'Access Token chính thức *', 'password', '', 'Dán Page Access Token / Bearer Token (lưu cục bộ)');
  const fHook = mkInput('fp-hook', 'Link Webhook URL (Make / n8n / Relay) *', 'text', '', 'https://hook.eu1.make.com/...');
  const fTone = mkInput('fp-tone', 'Giọng văn riêng cho kênh này', 'text', '', 'Ví dụ: Thân thiện, chốt đơn qua Inbox');
  const fDays = mkInput('fp-days', 'Ngày đăng mặc định', 'text', 'Mon,Wed,Fri', 'Mon,Tue,Wed,Thu,Fri,Sat,Sun');
  const fTime = mkInput('fp-time', 'Giờ đăng mặc định', 'time', '20:00');
  const fAuto = stopKey(el('input')); fAuto.type = 'checkbox';
  const fAutoLbl = el('label', 'mkt-chk'); fAutoLbl.append(fAuto, document.createTextNode('Cho phép tự động đăng (nếu QC ĐẠT và bật Auto Rule)'));

  const gPlatRole = el('div', 'mkt-grid2'); gPlatRole.append(fPlat.wrap, fRole.wrap);
  const gPidAcc = el('div', 'mkt-grid2'); gPidAcc.append(fPageId.wrap, fAcc.wrap);
  const gDaysTime = el('div', 'mkt-grid2'); gDaysTime.append(fDays.wrap, fTime.wrap);

  const mainSlot = el('div', 'mkt-form');
  const advBox = el('details', 'mkt-adv-box');
  const advBody = el('div', 'mkt-adv-body');
  const advSum = el('summary', null);
  advSum.append((() => { const s = el('span', 'mkt-ic-inline'); s.append(withIcon('gear', 'Cài đặt lịch đăng riêng, giọng văn & tự động đăng (tuỳ chọn)')); return s; })());
  advBox.append(advSum, advBody);

  const submitBtn = el('button', 'btn btn--confirm');
  submitBtn.type = 'submit';
  submitBtn.append(withIcon('save', 'Lưu kênh kết nối'));
  const cancelEditBtn = el('button', 'btn btn--sm', 'Hủy sửa');
  cancelEditBtn.type = 'button';
  cancelEditBtn.hidden = true;
  const actRow = el('div', 'mkt-row');
  actRow.append(submitBtn, cancelEditBtn);

  const fMetaId = mkInput('fp-meta-id', 'App ID *', 'text', social?.metaApp?.appId || '', 'Ví dụ: 1831358484581036');
  const fMetaSecret = mkInput(
    'fp-meta-sec',
    'Khóa bí mật (App Secret) *',
    'password',
    '',
    social?.metaApp?.hasAppSecret ? `Đã lưu (${social.metaApp.appSecretMasked})` : 'Nhập Khóa bí mật từ Meta Developers'
  );
  const metaCheckStatus = el('div', 'mkt-banner');
  metaCheckStatus.hidden = true;
  const metaSaveBtn = el('button', 'btn btn--confirm');
  metaSaveBtn.type = 'button';
  metaSaveBtn.append(withIcon('check', 'Kiểm tra & Thêm Meta App'));
  const metaLoginBtn = el('button', 'btn btn--primary');
  metaLoginBtn.type = 'button';
  metaLoginBtn.append(withIcon('key', 'Đăng nhập Facebook lấy Page'));
  metaLoginBtn.hidden = !social?.metaApp?.configured;
  metaLoginBtn.addEventListener('click', async () => {
    const r = await apiGet('/api/social/facebook/auth-url');
    if (!r?.ok || !r.url) { toast(r?.error || 'Hãy lưu App ID & Khóa bí mật trước.'); return; }
    const popup = window.open(r.url, 'fb-oauth-popup', 'width=560,height=680');
    if (!popup) { toast('Trình duyệt chặn popup. Hãy cho phép popup rồi bấm lại.'); return; }
    const onMsg = async (ev) => {
      if (ev.origin !== window.location.origin || ev.data?.type !== 'fb-oauth-done') return;
      window.removeEventListener('message', onMsg);
      if (ev.data.ok) toast(`Bạn đã thêm thành công ${ev.data.fanpageCount || 0} Fanpage!`);
      else toast(ev.data.error || 'Đăng nhập Facebook thất bại.');
      await loadState();
    };
    window.addEventListener('message', onMsg);
  });
  metaSaveBtn.addEventListener('click', async () => {
    metaSaveBtn.disabled = true;
    metaSaveBtn.replaceChildren(withIcon('clock', 'Đang kiểm tra với Facebook…'));
    metaCheckStatus.hidden = true;
    const payload = { appId: fMetaId.inp.value.trim() };
    if (fMetaSecret.inp.value.trim()) payload.appSecret = fMetaSecret.inp.value.trim();
    const r = await apiPost('/api/social/facebook/app', payload);
    metaSaveBtn.disabled = false;
    metaSaveBtn.replaceChildren(withIcon('check', 'Kiểm tra & Thêm Meta App'));
    metaCheckStatus.hidden = false;
    metaCheckStatus.className = `mkt-banner ${r?.ok ? 'mkt-banner--ok' : 'mkt-banner--warn'}`;
    metaCheckStatus.replaceChildren(withIcon(r?.ok ? 'check' : 'alert', r?.ok
      ? (r.message || 'Bạn đã thêm thành công!')
      : (r?.error || 'Thất bại — App ID hoặc Khóa bí mật không đúng.')));
    if (r?.ok) {
      metaLoginBtn.hidden = false;
      toast('Bạn đã thêm thành công!');
      await loadState();
    } else {
      toast(r?.error || 'Thất bại — kiểm tra lại App ID & Khóa bí mật.');
    }
  });

  function syncMgrUI(nextMode) {
    mgrMode = nextMode;
    btnHookMode.classList.toggle('is-on', mgrMode === 'webhook');
    btnDirectMode.classList.toggle('is-on', mgrMode === 'direct');
    mainSlot.replaceChildren();
    advBody.replaceChildren();
    actRow.hidden = false;
    advBox.hidden = false;

    if (mgrMode === 'webhook') {
      fPlat.sel.value = 'webhook';
      fName.wrap.querySelector('label').textContent = 'Tên Fanpage / Website (bỏ trống = tự đặt)';
      fName.inp.placeholder = 'Có thể để trống — hoặc đặt tên Page (VD: Page Test Make)';
      fPageId.wrap.querySelector('label').textContent = 'Page ID (tuỳ chọn)';
      fHook.wrap.querySelector('label').textContent = 'Link Webhook URL (Make / n8n / Relay) *';
      const gHookMeta = el('div', 'mkt-grid2'); gHookMeta.append(fPageId.wrap, fRole.wrap);
      mainSlot.append(fHook.wrap, fName.wrap, gHookMeta);
      advBody.append(fAcc.wrap, fTone.wrap, gDaysTime, fAutoLbl);
      if (actRow.parentElement && actRow.parentElement !== form) form.append(actRow);
    } else {
      if (fPlat.sel.value === 'webhook') fPlat.sel.value = 'facebook';
      const cbUri = `${window.location.origin}/api/social/facebook/callback`;
      const uriHint = el('div', 'mkt-uri-box');
      const cpBtn = el('button', 'btn btn--sm');
      cpBtn.type = 'button';
      cpBtn.append(withIcon('copy', 'Copy URI'));
      cpBtn.addEventListener('click', () => navigator.clipboard?.writeText(cbUri).then(() => toast('Đã copy Redirect URI'), () => {}));
      uriHint.append(el('code', null, cbUri), cpBtn);

      const metaActRow = el('div', 'mkt-row');
      metaActRow.append(metaSaveBtn, metaLoginBtn);

      const manualTokBox = el('details', 'mkt-adv-box');
      const manualSum = el('summary', null, 'Hoặc dán Page Access Token trực tiếp (nâng cao)');
      const manualBody = el('div', 'mkt-adv-body');
      fName.wrap.querySelector('label').textContent = 'Tên Fanpage / Kênh *';
      fName.inp.placeholder = 'Ví dụ: Shop Gia Dụng Chính Hãng (Page 1)';
      fPageId.wrap.querySelector('label').textContent = 'Page ID / User ID chính thức';
      fHook.wrap.querySelector('label').textContent = 'Webhook URL dự phòng (tuỳ chọn)';
      manualBody.append(fName.wrap, gPlatRole, gPidAcc, fTok.wrap, actRow);
      manualTokBox.append(manualSum, manualBody);

      advBox.hidden = true;
      mainSlot.append(
        fMetaId.wrap,
        fMetaSecret.wrap,
        uriHint,
        metaActRow,
        metaCheckStatus,
        manualTokBox,
      );
    }
  }

  btnHookMode.addEventListener('click', () => syncMgrUI('webhook'));
  btnDirectMode.addEventListener('click', () => syncMgrUI('direct'));

  const resetForm = () => {
    editingId = '';
    cancelEditBtn.hidden = true;
    submitBtn.replaceChildren(withIcon('save', 'Lưu kênh kết nối'));
    fName.inp.value = '';
    fPageId.inp.value = '';
    fAcc.inp.value = '';
    fTok.inp.value = '';
    fHook.inp.value = '';
    fTone.inp.value = '';
    fDays.inp.value = 'Mon,Wed,Fri';
    fTime.inp.value = '20:00';
    fRole.sel.value = 'publisher';
    fAuto.checked = false;
  };
  cancelEditBtn.addEventListener('click', resetForm);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (mgrMode === 'webhook' && !fHook.inp.value.trim()) {
      toast('Vui lòng dán Link Webhook URL (từ Make hoặc Relay).');
      return;
    }
    submitBtn.disabled = true;
    const payload = {
      id: editingId || undefined,
      name: fName.inp.value,
      platform: mgrMode === 'webhook' ? 'webhook' : fPlat.sel.value,
      pageId: fPageId.inp.value,
      accountName: fAcc.inp.value,
      roleScope: fRole.sel.value,
      webhookUrl: fHook.inp.value,
      defaultTone: fTone.inp.value,
      defaultScheduleDays: fDays.inp.value,
      defaultScheduleTime: fTime.inp.value,
      autoPublishAllowed: fAuto.checked,
    };
    if (fTok.inp.value.trim()) payload.accessToken = fTok.inp.value.trim();

    const r = await apiPost('/api/social/fanpages', payload);
    submitBtn.disabled = false;
    if (!r?.ok) { toast(r?.error || 'Không lưu được kênh'); return; }
    resetForm();
    toast('Đã lưu kênh kết nối!');
    await loadState();
  });

  syncMgrUI('webhook');
  form.append(seg, mainSlot, advBox, actRow);
  const fpTitle = el('h3', 'mkt-title mkt-title-ic');
  fpTitle.append(withIcon('radio', 'Thêm Fanpage / Kênh Make Webhook'));
  card.append(
    fpTitle,
    el('p', 'mkt-muted', 'Chọn kiểu kết nối phù hợp: dùng Make / Webhook chỉ cần 3 ô cơ bản, không cần Token Facebook.'),
    form
  );
  sideCol.append(card);
  if (oauthNode) sideCol.append(oauthNode);

  const listCard = el('div', 'mkt-card');
  listCard.append(el('h3', 'mkt-title', `Kênh đã kết nối (${fanpages.length})`));
  if (!fanpages.length) {
    listCard.append(el('p', 'mkt-muted', 'Chưa có kênh nào. Dán Webhook URL của Make hoặc Token ở biểu mẫu trên để bắt đầu.'));
  } else {
    const list = el('div', 'mkt-sched-list');
    for (const fp of fanpages) {
      const item = el('div', 'mkt-fp-item');
      const head = el('div', 'mkt-sched-head');
      const viaHook = !!fp.webhookUrl && (fp.platform === 'webhook' || !fp.tokenMasked);
      const badgeTxt = fp.hasToken ? (viaHook ? 'Make / Webhook' : `API (${fp.tokenMasked || fp.platform})`) : 'Thiếu Webhook/Token';
      const pill = el('span', 'mkt-pill', badgeTxt);
      pill.dataset.st = fp.hasToken ? 'approved' : 'pending_review';
      head.append(el('strong', null, `${fp.name}${fp.isDefault ? ' (Mặc định)' : ''}`), pill);

      const meta = el('div', 'mkt-fp-meta');
      const autoEl = el('span', 'mkt-ic-inline');
      autoEl.append(withIcon(fp.autoPublishAllowed ? 'zap' : 'shield', fp.autoPublishAllowed ? 'Auto khi QC ĐẠT' : 'Duyệt tay'));
      meta.append(
        el('span', null, `Loại: ${fp.platform}`),
        el('span', null, `Page ID: ${fp.pageId || '—'}`),
        el('span', null, `Quyền: ${fp.roleScope}`),
        el('span', null, `Lịch: ${fp.defaultScheduleDays} · ${fp.defaultScheduleTime}`),
        autoEl
      );
      item.append(head, meta);

      const row = el('div', 'mkt-row');
      const editBtn = el('button', 'btn btn--sm');
      editBtn.type = 'button';
      editBtn.append(withIcon('pencil', 'Sửa'));
      editBtn.addEventListener('click', () => {
        editingId = fp.id;
        const isHook = fp.platform === 'webhook' || (!!fp.webhookUrl && !fp.tokenMasked);
        syncMgrUI(isHook ? 'webhook' : 'direct');
        fName.inp.value = fp.name;
        fPlat.sel.value = fp.platform;
        fPageId.inp.value = fp.pageId;
        fAcc.inp.value = fp.accountName;
        fRole.sel.value = fp.roleScope;
        fHook.inp.value = fp.webhookUrl;
        fTone.inp.value = fp.defaultTone;
        fDays.inp.value = fp.defaultScheduleDays;
        fTime.inp.value = fp.defaultScheduleTime;
        fAuto.checked = !!fp.autoPublishAllowed;
        submitBtn.replaceChildren(withIcon('save', 'Cập nhật kênh'));
        cancelEditBtn.hidden = false;
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        toast(`Đang sửa "${fp.name}" ở biểu mẫu phía trên.`);
      });
      const delBtn = el('button', 'btn btn--sm');
      delBtn.type = 'button';
      delBtn.append(withIcon('trash', 'Xoá'));
      delBtn.addEventListener('click', async () => {
        const r = await apiPost('/api/social/fanpages/delete', { id: fp.id });
        if (r?.ok) { toast(`Đã xoá ${fp.name}`); await loadState(); }
      });
      row.append(editBtn);
      if (viaHook && fp.webhookUrl) {
        const cloneBtn = el('button', 'btn btn--sm');
        cloneBtn.type = 'button';
        cloneBtn.append(withIcon('plus', 'Thêm Page dùng link này'));
        cloneBtn.addEventListener('click', () => {
          resetForm();
          syncMgrUI('webhook');
          fHook.inp.value = fp.webhookUrl;
          card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          fName.inp.focus();
          toast('Đã điền sẵn link Make! Nhập Tên Page & Page ID mới rồi bấm Lưu.');
        });
        row.append(cloneBtn);
      }
      row.append(delBtn);
      item.append(row);
      list.append(item);
    }
    listCard.append(list);
  }
  mainCol.append(listCard);
  split.append(sideCol, mainCol);
  frag.append(split);
  return frag;
}

/** Reports, Post Metrics Sync, CEO Summary & Full SQLite Audit Activity Logs. */
const LOG_ACTION_LABELS = {
  'comments.completed': 'Hoàn tất rải bình luận',
  'comments.progress': 'Đang rải bình luận',
  'comments.queued': 'Xếp hàng rải bình luận',
  'comments.paused': 'Tạm dừng rải bình luận',
  'comments.resumed': 'Tiếp tục rải bình luận',
  'comments.backoff': 'Tạm nghỉ chống spam',
  'comments.item_failed': 'Bình luận lỗi',
  'post.published': 'Đăng bài thành công',
  'post.approved': 'Đã duyệt bài đăng',
  'post.failed': 'Đăng bài thất bại',
  'campaign.paused': 'Tạm dừng chiến dịch',
  'campaign.resumed': 'Tiếp tục chiến dịch',
  'fanpage.default_set': 'Đặt Fanpage mặc định',
};

const fmtNum = (n) => Number(n || 0).toLocaleString('vi-VN');

export function renderReportsAndLogs({ campaign, social, apiGet, apiPost, mdBlocks, toast, loadState, onViewCeoReport }) {
  const frag = document.createDocumentFragment();
  const sum = social?.metricsSummary || {};
  const fpById = new Map((social?.fanpages || []).map((f) => [f.id, f.pageName || f.name]));
  const fbPages = (social?.fanpages || []).filter((f) => f.platform === 'facebook' && f.enabled !== false);
  const published = (social?.posts || []).filter((p) => p.status === 'published' && (!campaign || p.campaignId === campaign.id));
  const logs = (social?.logs || []).filter((l) => !campaign || !l.campaignId || l.campaignId === campaign.id);

  // 0. Fanpage Post Selector + AI Performance Evaluation & Improvement Advisor
  const aiCard = el('div', 'mkt-card mkt-page-seed');
  const aiHead = el('div', 'mkt-row');
  const aiTitle = el('h3', 'mkt-title mkt-title-ic');
  aiTitle.append(withIcon('sparkles', 'Đánh giá hiệu quả bài viết Fanpage & Gợi ý AI'));
  aiHead.append(aiTitle, el('span', 'mkt-muted', 'Chọn Page → tải bài → chọn 1 bài để xem chỉ số & phương án cải thiện'));

  const aiControls = el('div', 'mkt-grid2');
  const pageSel = el('select', 'mkt-select');
  pageSel.setAttribute('aria-label', 'Chọn Fanpage để xem hiệu quả bài viết');
  if (!fbPages.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Chưa kết nối Fanpage Facebook nào';
    pageSel.append(opt);
    pageSel.disabled = true;
  } else {
    for (const fp of fbPages) {
      const opt = document.createElement('option');
      opt.value = fp.id;
      opt.textContent = fp.pageName || fp.name;
      if (fp.isDefault) opt.selected = true;
      pageSel.append(opt);
    }
  }

  const filterRow = el('div', 'mkt-row');
  const searchInp = el('input');
  searchInp.type = 'search';
  searchInp.placeholder = 'Lọc bài viết theo nội dung...';
  searchInp.style.flex = '1';
  searchInp.style.minWidth = '160px';
  const loadBtn = el('button', 'btn btn--sm');
  loadBtn.type = 'button';
  loadBtn.disabled = !fbPages.length;
  loadBtn.append(withIcon('refresh', 'Tải bài viết của Page'));
  filterRow.append(searchInp, loadBtn);
  aiControls.append(pageSel, filterRow);

  const postsWrap = el('div', 'mkt-page-posts');
  const actionRow = el('div', 'mkt-row');
  const selSummary = el('span', 'mkt-muted', 'Chưa chọn bài viết nào');
  const analyzeBtn = el('button', 'btn btn--confirm');
  analyzeBtn.type = 'button';
  analyzeBtn.disabled = true;
  analyzeBtn.append(withIcon('sparkles', 'Xem hiệu quả & Đánh giá AI'));
  actionRow.append(selSummary, analyzeBtn);

  const resultBox = el('div', 'mkt-ai-analysis');
  resultBox.hidden = true;

  let loadedPosts = [];
  let loadedForPage = '';
  let loadErr = '';
  let pickedPost = null;

  const syncAnalyzeBtn = () => {
    if (!pickedPost) {
      selSummary.textContent = 'Tích chọn 1 bài viết ở danh sách trên để phân tích';
      analyzeBtn.disabled = true;
    } else {
      const sn = (pickedPost.message || `Bài #${pickedPost.id}`).replace(/\s+/g, ' ').trim();
      selSummary.textContent = `Đã chọn: ${sn.length > 56 ? `${sn.slice(0, 56)}…` : sn}`;
      analyzeBtn.disabled = false;
    }
  };

  const renderPosts = () => {
    postsWrap.replaceChildren();
    if (!fbPages.length) {
      postsWrap.append(el('p', 'mkt-muted', 'Hãy kết nối Fanpage Facebook ở tab Kênh đăng để tải bài viết và phân tích hiệu quả.'));
      syncAnalyzeBtn();
      return;
    }
    if (loadErr) {
      postsWrap.append(el('div', 'mkt-banner mkt-banner--warn', loadErr));
      syncAnalyzeBtn();
      return;
    }
    if (!loadedForPage) {
      postsWrap.append(el('p', 'mkt-muted', 'Chọn Fanpage rồi bấm "Tải bài viết của Page" để xem danh sách bài đã đăng.'));
      syncAnalyzeBtn();
      return;
    }
    const qText = searchInp.value.trim().toLowerCase();
    const filtered = loadedPosts.filter((p) => !qText || (p.message || '').toLowerCase().includes(qText) || p.id.toLowerCase().includes(qText));
    if (!filtered.length) {
      postsWrap.append(el('p', 'mkt-muted', qText ? 'Không có bài viết nào khớp từ khóa lọc.' : 'Fanpage này chưa có bài viết công khai nào.'));
      syncAnalyzeBtn();
      return;
    }
    for (const post of filtered) {
      const on = pickedPost?.id === post.id;
      const item = el('label', `mkt-page-post mkt-page-post--pick${on ? ' is-sel' : ''}`);
      const radio = el('input', 'mkt-page-radio');
      radio.type = 'radio';
      radio.name = 'mkt-analyze-post';
      radio.checked = on;
      radio.addEventListener('change', () => {
        pickedPost = post;
        resultBox.hidden = true;
        renderPosts();
      });

      const main = el('div', 'mkt-page-post-main');
      if (post.pictureUrl) {
        const img = el('img', 'mkt-page-post-thumb');
        img.src = post.pictureUrl;
        img.alt = 'Ảnh bài viết';
        main.append(img);
      }
      const txtCol = el('div', 'mkt-page-post-txt');
      const snippet = (post.message || '(Bài viết không có chữ)').replace(/\s+/g, ' ').trim();
      txtCol.append(el('b', null, snippet.length > 140 ? `${snippet.slice(0, 140)}…` : snippet));
      const metaRow = el('div', 'mkt-row');
      const metaParts = [];
      if (post.createdTime) metaParts.push(new Date(post.createdTime).toLocaleString('vi-VN'));
      metaParts.push(`ID: ${post.id}`);
      metaRow.append(el('small', 'mkt-muted', metaParts.join(' · ')));
      if (post.permalinkUrl) {
        const a = el('a', 'mkt-muted');
        a.href = post.permalinkUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = 'Xem bài ↗';
        a.addEventListener('click', (ev) => ev.stopPropagation());
        metaRow.append(a);
      }
      txtCol.append(metaRow);
      main.append(txtCol);
      item.append(radio, main);
      postsWrap.append(item);
    }
    syncAnalyzeBtn();
  };

  loadBtn.addEventListener('click', async () => {
    const fpId = pageSel.value;
    if (!fpId || !apiGet) return;
    loadBtn.disabled = true;
    loadErr = '';
    pickedPost = null;
    resultBox.hidden = true;
    postsWrap.replaceChildren(el('p', 'mkt-muted', 'Đang tải danh sách bài viết từ Facebook Page...'));
    const r = await apiGet(`/api/social/fanpages/posts?fanpageId=${encodeURIComponent(fpId)}&limit=25`);
    loadBtn.disabled = false;
    loadedForPage = fpId;
    if (r?.ok) loadedPosts = r.posts || [];
    else { loadedPosts = []; loadErr = r?.error || 'Không tải được bài viết của Fanpage.'; }
    renderPosts();
  });

  pageSel.addEventListener('change', () => {
    loadedPosts = [];
    loadedForPage = '';
    loadErr = '';
    pickedPost = null;
    resultBox.hidden = true;
    renderPosts();
  });
  searchInp.addEventListener('input', renderPosts);

  analyzeBtn.addEventListener('click', async () => {
    if (!pickedPost) return;
    analyzeBtn.disabled = true;
    analyzeBtn.replaceChildren(withIcon('sparkles', 'AI đang kéo chỉ số & phân tích…'));
    resultBox.hidden = false;
    resultBox.replaceChildren(el('p', 'mkt-muted', 'Đang lấy số liệu thực tế từ Facebook và nhờ AI đánh giá phương án cải thiện...'));
    const r = await apiPost('/api/social/fanpages/posts/analyze', {
      fanpageId: pageSel.value,
      externalPostId: pickedPost.id,
      message: pickedPost.message || '',
      createdTime: pickedPost.createdTime || '',
      permalinkUrl: pickedPost.permalinkUrl || '',
    });
    analyzeBtn.disabled = false;
    analyzeBtn.replaceChildren(withIcon('sparkles', 'Xem hiệu quả & Đánh giá AI'));
    resultBox.replaceChildren();
    if (!r?.ok) {
      resultBox.append(el('div', 'mkt-banner mkt-banner--warn', r?.error || 'Không phân tích được bài viết.'));
      return;
    }
    const m = r.metrics || {};
    const mHead = el('div', 'mkt-row');
    mHead.append(
      el('b', null, `Kết quả đo lường · ${r.pageName || 'Fanpage'}`),
      el('span', 'mkt-pill', `Tương tác / Reach: ${r.engagementRate || 0}%`),
    );
    const mRow = el('div', 'mkt-perf-metrics');
    for (const [lbl, val] of [
      ['Hiển thị', fmtNum(m.impressions)],
      ['Reach', fmtNum(m.reach)],
      ['Thích', fmtNum(m.likes)],
      ['Bình luận', fmtNum(m.comments)],
      ['Chia sẻ', fmtNum(m.shares)],
      ['Click', fmtNum(m.clicks)],
    ]) {
      const chip = el('span', 'mkt-metric-chip');
      chip.append(document.createTextNode(`${lbl}: `), el('b', null, val));
      mRow.append(chip);
    }
    resultBox.append(mHead, mRow);
    if (r.metricsError) {
      resultBox.append(el('div', 'mkt-banner mkt-banner--warn', `Lưu ý chỉ số Facebook: ${r.metricsError}`));
    }
    if (r.aiError) {
      resultBox.append(el('div', 'mkt-banner mkt-banner--warn', `AI chưa phân tích được: ${r.aiError}`));
    } else if (r.analysis) {
      const aiHeadRow = el('div', 'mkt-row');
      aiHeadRow.append(el('b', null, `Đánh giá & Phương án cải thiện của AI${r.model ? ` (${r.model})` : ''}`));
      const copyBtn = el('button', 'btn btn--sm');
      copyBtn.type = 'button';
      copyBtn.append(withIcon('copy', 'Copy gợi ý'));
      copyBtn.addEventListener('click', () => {
        navigator.clipboard?.writeText(r.analysis).then(() => toast('Đã copy phân tích & gợi ý AI!')).catch(() => {});
      });
      aiHeadRow.append(copyBtn);
      const mdBox = el('div', 'mkt-preview md');
      if (mdBlocks) mdBox.append(mdBlocks(r.analysis));
      else mdBox.textContent = r.analysis;
      resultBox.append(aiHeadRow, mdBox);
    }
  });

  renderPosts();
  aiCard.append(aiHead, aiControls, postsWrap, actionRow, resultBox);
  frag.append(aiCard);

  // 1. KPI Overview Card (Veltra Stat Grid)
  const kpiCard = el('div', 'mkt-card');
  const kpiHead = el('div', 'mkt-row');
  const kpiTitle = el('h3', 'mkt-title mkt-title-ic');
  kpiTitle.append(withIcon('chart', 'Báo cáo Hiệu quả Xuất bản'));
  const kpiActs = el('div', 'mkt-row');
  if (published.length > 0) {
    const syncAllBtn = el('button', 'btn btn--sm');
    syncAllBtn.type = 'button';
    syncAllBtn.append(withIcon('refresh', `Kéo chỉ số tất cả (${published.length})`));
    syncAllBtn.addEventListener('click', async () => {
      syncAllBtn.disabled = true;
      let okCnt = 0;
      for (const p of published) {
        const r = await apiPost('/api/social/posts/metrics', { postId: p.id });
        if (r?.ok) okCnt++;
      }
      syncAllBtn.disabled = false;
      toast(okCnt ? `Đã đồng bộ chỉ số ${okCnt}/${published.length} bài viết!` : 'Chưa kéo được chỉ số từ API');
      await loadState();
    });
    kpiActs.append(syncAllBtn);
  }
  if (campaign?.departments?.auto_lead?.status === 'pending_review' || campaign?.departments?.auto_lead?.status === 'approved') {
    const ceoBtn = el('button', 'btn btn--confirm btn--sm');
    ceoBtn.type = 'button';
    ceoBtn.append(withIcon('clipboard', 'Xem Báo cáo AI CEO'));
    ceoBtn.addEventListener('click', () => onViewCeoReport?.());
    kpiActs.append(ceoBtn);
  }
  kpiHead.append(kpiTitle, kpiActs);

  const kpiGrid = el('div', 'mkt-kpi-grid');
  const kpis = [
    { label: 'Đã xuất bản', val: `${fmtNum(sum.publishedCount)} bài`, sub: campaign ? `Chiến dịch này: ${published.length} bài` : 'Toàn hệ thống' },
    { label: 'Hiển thị', val: fmtNum(sum.impressions), sub: `Reach: ${fmtNum(sum.reach)}` },
    { label: 'Lượt thích', val: fmtNum(sum.likes), sub: 'Tương tác cảm xúc' },
    { label: 'Bình luận', val: fmtNum(sum.comments), sub: 'Bao gồm rải SP' },
    { label: 'Chia sẻ', val: fmtNum(sum.shares), sub: 'Lan tỏa tự nhiên' },
    { label: 'Click / Đơn', val: fmtNum(sum.clicks), sub: `Đơn hàng: ${fmtNum(sum.orders)}` },
  ];
  for (const k of kpis) {
    const tile = el('div', 'mkt-kpi-tile');
    tile.append(el('span', 'mkt-kpi-lbl', k.label), el('b', 'mkt-kpi-val', k.val), el('small', 'mkt-kpi-sub', k.sub));
    kpiGrid.append(tile);
  }
  kpiCard.append(kpiHead, kpiGrid);
  frag.append(kpiCard);

  // 2. Per-Post Performance Cards
  const perfCard = el('div', 'mkt-card');
  const perfHead = el('div', 'mkt-row');
  perfHead.append(el('h3', 'mkt-title', `Hiệu quả từng bài đã xuất bản (${published.length})`));
  perfCard.append(perfHead);
  if (!published.length) {
    perfCard.append(el('p', 'mkt-muted', 'Chưa có bài viết nào xuất bản thực tế trong mục này.'));
  } else {
    const perfList = el('div', 'mkt-sched-list');
    for (const p of published) {
      const m = p.metrics || {};
      const item = el('div', 'mkt-perf-item');
      const top = el('div', 'mkt-perf-head');
      const info = el('div', 'mkt-perf-info');
      const pageName = fpById.get(p.fanpageId);
      const titleRow = el('div', 'mkt-row');
      if (pageName) titleRow.append(el('span', 'mkt-code', pageName));
      titleRow.append(el('b', 'mkt-perf-title', p.title));
      info.append(titleRow);

      const idText = p.externalPostId || p.id;
      const subRow = el('div', 'mkt-row');
      subRow.append(el('small', 'mkt-path', `ID: ${idText}`));
      if (p.externalPostId && p.externalPostId.includes('_')) {
        const fbLink = el('a', 'mkt-muted');
        fbLink.href = `https://www.facebook.com/${encodeURIComponent(p.externalPostId)}`;
        fbLink.target = '_blank';
        fbLink.rel = 'noopener noreferrer';
        fbLink.textContent = 'Xem trên FB ↗';
        subRow.append(fbLink);
      }
      info.append(subRow);

      const syncBtn = el('button', 'btn btn--sm');
      syncBtn.type = 'button';
      syncBtn.append(withIcon('refresh', 'Kéo chỉ số'));
      syncBtn.addEventListener('click', async () => {
        syncBtn.disabled = true;
        const r = await apiPost('/api/social/posts/metrics', { postId: p.id });
        syncBtn.disabled = false;
        toast(r?.ok ? 'Đã đồng bộ chỉ số mới nhất!' : (r?.error || 'Chưa kéo được từ API'));
        await loadState();
      });
      top.append(info, syncBtn);

      const metricsRow = el('div', 'mkt-perf-metrics');
      const chips = [
        ['Hiển thị', fmtNum(m.impressions)],
        ['Reach', fmtNum(m.reach)],
        ['Thích', fmtNum(m.likes)],
        ['Bình luận', fmtNum(m.comments)],
        ['Chia sẻ', fmtNum(m.shares)],
        ['Click', fmtNum(m.clicks)],
        ['Đơn', fmtNum(m.orders)],
      ];
      for (const [lbl, val] of chips) {
        const chip = el('span', 'mkt-metric-chip');
        chip.append(document.createTextNode(`${lbl}: `), el('b', null, val));
        metricsRow.append(chip);
      }
      item.append(top, metricsRow);
      perfList.append(item);
    }
    perfCard.append(perfList);
  }
  frag.append(perfCard);

  // 3. Clean Activity Timeline
  const logCard = el('div', 'mkt-card');
  const logTitle = el('h3', 'mkt-title mkt-title-ic');
  logTitle.append(withIcon('clipboard', `Nhật ký hoạt động (${logs.length})`));
  logCard.append(logTitle);
  if (!logs.length) {
    logCard.append(el('p', 'mkt-muted', 'Chưa có bản ghi nhật ký nào.'));
  } else {
    const list = el('div', 'mkt-log-list');
    for (const lg of logs.slice(0, 40)) {
      const row = el('div', 'mkt-log-row');
      const ts = new Date(lg.createdAt).toLocaleString('vi-VN');
      const head = el('div', 'mkt-row');
      const left = el('div', 'mkt-row');
      const lvl = lg.level === 'success' ? 'approved' : lg.level === 'warn' ? 'pending_review' : lg.level === 'error' ? 'error' : 'working';
      const pill = el('span', 'mkt-pill', LOG_ACTION_LABELS[lg.action] || lg.action);
      pill.dataset.st = lvl;
      left.append(pill, el('small', 'mkt-muted', lg.actor || 'system'));
      head.append(left, el('span', 'mkt-path', ts));
      row.append(head, el('div', 'mkt-log-detail', lg.detail));
      list.append(row);
    }
    logCard.append(list);
  }
  frag.append(logCard);
  return frag;
}
