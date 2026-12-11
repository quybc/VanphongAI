// Parses AI deliverables into per-Fanpage Content Calendar & Approval Center posts,
// preserves product/price integrity against Shared Company Data, and assigns per-Fanpage slots.

import { normalizePostComments, POST_STYLES } from './store.mjs';

const DAY_INDEX = { sun: 0, cn: 0, mon: 1, t2: 1, tue: 2, t3: 2, wed: 3, t4: 3, thu: 4, t5: 4, fri: 5, t6: 5, sat: 6, t7: 6 };

function parseDaySet(daysStr = 'Mon,Wed,Fri') {
  const out = new Set();
  for (const part of String(daysStr || '').toLowerCase().split(/[,;\s]+/)) {
    const k = part.slice(0, 3);
    if (k in DAY_INDEX) out.add(DAY_INDEX[k]);
    else if (part in DAY_INDEX) out.add(DAY_INDEX[part]);
  }
  if (!out.size) { out.add(1); out.add(3); out.add(5); }
  return out;
}

function extractFencedJson(md) {
  const re = /```json\s*([\s\S]*?)```/gi;
  let match;
  let lastParsed = null;
  while ((match = re.exec(String(md || '')))) {
    try {
      const j = JSON.parse(match[1]);
      if (j && (Array.isArray(j) || Array.isArray(j.posts))) lastParsed = Array.isArray(j) ? j : j.posts;
    } catch { /* ignore malformed block */ }
  }
  return lastParsed;
}

function parseMarkdownPosts(contentMd = '', designMd = '') {
  const jsonPosts = extractFencedJson(contentMd);
  if (jsonPosts?.length) return jsonPosts;

  // Fallback parser for `[POST-01]` or `## Bài` sections
  const posts = [];
  const headingRe = /^#{2,3}\s+.*(?:\[?POST[-_\s]*\d+\]?|Bài\s+\d+)/im;
  const raw = String(contentMd || '');
  const sections = raw.split(/(?=^#{2,3}\s+.*(?:\[?POST[-_\s]*\d+\]?|Bài\s+\d+))/gim).filter((s) => headingRe.test(s.trim()));
  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i].trim();
    const lines = sec.split(/\r?\n/);
    const heading = lines[0].replace(/^#+\s*/, '').trim();
    const codeMatch = /POST[-_\s]*(\d+)/i.exec(heading);
    const code = codeMatch ? `POST-${String(codeMatch[1]).padStart(2, '0')}` : `POST-${String(i + 1).padStart(2, '0')}`;
    const body = lines.slice(1).join('\n').trim();
    const tagMatch = body.match(/#[a-zA-Z0-9_\u00C0-\u024F]+/g);
    posts.push({
      postCode: code,
      title: heading.slice(0, 160),
      body: body || sec,
      hashtags: tagMatch ? [...new Set(tagMatch)].join(' ') : '',
      mediaPrompt: extractDesignHint(designMd, code),
    });
  }
  return posts;
}

function extractDesignHint(designMd, postCode) {
  if (!designMd) return '';
  const idx = String(designMd).toUpperCase().indexOf(postCode.toUpperCase());
  if (idx < 0) return String(designMd).slice(0, 320).trim();
  return String(designMd).slice(idx, idx + 450).trim();
}

function parseQcMap(qcMd = '') {
  const map = new Map();
  const lines = String(qcMd || '').split(/\r?\n/);
  for (const ln of lines) {
    const m = /POST[-_\s]*(\d+)/i.exec(ln);
    if (!m) continue;
    const code = `POST-${String(m[1]).padStart(2, '0')}`;
    const upper = ln.toUpperCase();
    const status = /FAIL|BLOCKED|LỖI|SAI GIÁ|VI PHẠM/.test(upper)
      ? 'fail'
      : /WARN|CẦN SỬA|CHÚ Ý|CẦN ĐIỀN/.test(upper)
        ? 'warn'
        : 'pass';
    map.set(code, { status, note: ln.replace(/\|/g, ' ').trim().slice(0, 260) });
  }
  const hasGlobalPass = /\bPASS\b|ĐẠT TẤT CẢ/i.test(qcMd) && !/BLOCKED|SAI GIÁ|VI PHẠM NGHIÊM TRỌNG/i.test(qcMd);
  return { byCode: map, defaultStatus: hasGlobalPass ? 'pass' : 'warn' };
}

/** Extracts product names, SKUs, prices, units, links, and real image URLs from Shared Company Data. */
export function extractProductCatalog(companyDataMd = '') {
  const out = [];
  let hasUnitCol = false;
  for (const rawLine of String(companyDataMd || '').split(/\r?\n/)) {
    const ln = rawLine.trim();
    if (!ln.startsWith('|')) continue;
    const cols = ln.split('|').slice(1, -1).map((c) => c.trim());
    if (cols.length < 3 || /^-+$/.test(cols[0])) continue;
    if (/^mã\s*sku$/i.test(cols[0])) {
      hasUnitCol = cols.some((c) => /bán\s*theo|đơn\s*vị|quy\s*cách/i.test(c));
      continue;
    }
    const name = cols[1] || '';
    if (!name || /^\[.*\]$/.test(name)) continue;
    const off = hasUnitCol ? 1 : 0;
    const imgCol = cols[6 + off] || '';
    const urlMatch = /(https?:\/\/[^\s|]+|\/api\/marketing\/data\/image\?file=[^\s|]+)/i.exec(imgCol);
    const linkCol = cols[7 + off] || '';
    const linkMatch = /(https?:\/\/[^\s|]+)/i.exec(linkCol);
    out.push({
      sku: cols[0] || '',
      name,
      price: /^\[.*\]$/.test(cols[2] || '') ? '' : (cols[2] || ''),
      unit: hasUnitCol && !/^\[.*\]$/.test(cols[3] || '') ? (cols[3] || '') : '',
      note: /^\[.*\]$/.test(cols[5 + off] || '') ? '' : (cols[5 + off] || ''),
      imageUrl: urlMatch ? urlMatch[1] : '',
      link: linkMatch ? linkMatch[1] : '',
    });
  }
  return out;
}

/** Extracts numeric price tokens from Shared Company Data (`company-data/`) to flag mismatches without altering source prices. */
export function checkProductIntegrity(body, companyDataMd = '') {
  const warnings = [];
  if (!companyDataMd) return warnings;
  const priceRe = /(?<![\d.,])\d{1,3}(?:[.,]\d{3})+(?:\s*(?:đ|vnd|vnđ|k))?(?![\d.,])/gi;
  const officialPrices = new Set(
    (String(companyDataMd).match(priceRe) || [])
      .map((x) => x.replace(/[^\d]/g, ''))
      .filter((x) => x.length >= 4)
  );
  if (!officialPrices.size) return warnings;
  const bodyPriceRe = /(?<![\d.,])\d{1,3}(?:[.,]\d{3})+\s*(?:đ|vnd|vnđ)(?![a-z\u00C0-\u024F\d])/gi;
  const bodyPrices = (String(body || '').match(bodyPriceRe) || [])
    .map((x) => ({ raw: x, norm: x.replace(/[^\d]/g, '') }));
  for (const bp of bodyPrices) {
    if (bp.norm.length >= 4 && !officialPrices.has(bp.norm)) {
      warnings.push(`Giá "${bp.raw}" không khớp với giá niêm yết trong Kho Dữ Liệu Chung`);
    }
  }
  return warnings;
}

/** Computes upcoming timestamp slots matching a Fanpage's allowed weekdays, HH:MM time, and campaign date window. */
export function computeFanpageSlots({ count = 1, startDate = '', endDate = '', days = 'Mon,Wed,Fri', time = '20:00', now = Date.now() }) {
  const allowedDays = parseDaySet(days);
  const [hh, mm] = String(time || '20:00').split(':').map((n) => Number(n));
  const hour = Number.isFinite(hh) ? Math.max(0, Math.min(23, hh)) : 20;
  const min = Number.isFinite(mm) ? Math.max(0, Math.min(59, mm)) : 0;

  const startMs = startDate ? new Date(`${startDate}T00:00:00`).getTime() : now;
  const endMs = endDate ? new Date(`${endDate}T23:59:59`).getTime() : 0;
  const slots = [];
  let cursor = new Date(Math.max(startMs, now));
  cursor.setSeconds(0, 0);

  for (let guard = 0; guard < 90 && slots.length < count; guard++) {
    cursor.setHours(hour, min, 0, 0);
    const ts = cursor.getTime();
    if (ts >= Math.max(startMs, now + 60_000) && allowedDays.has(cursor.getDay())) {
      if (!endMs || ts <= endMs) slots.push(ts);
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  while (slots.length < count) {
    const base = slots.length ? slots[slots.length - 1] : Math.max(startMs, now + 3600_000);
    slots.push(base + 86_400_000);
  }
  return slots;
}

/** Builds structured per-Fanpage post rows ready for SQLite `social_posts` & Approval Center. */
export function buildSocialPostsFromDeliverables({
  campaign,
  meta = {},
  fanpages = [],
  contentMd = '',
  designMd = '',
  qcMd = '',
  companyDataMd = '',
}) {
  const fields = meta.briefFields || {};
  const parsed = parseMarkdownPosts(contentMd, designMd);
  const qc = parseQcMap(qcMd);
  const catalog = extractProductCatalog(companyDataMd);
  const explicitStyle = POST_STYLES.includes(fields.postStyle)
    ? fields.postStyle
    : (POST_STYLES.includes(campaign.postStyle) ? campaign.postStyle : '');
  const wantsComments = /xả kho|cmt|bình luận|nền nổi/i.test(`${fields.contentType || ''} ${campaign.contentType || ''}`);
  const targetPages = fanpages.length
    ? fanpages
    : [{ id: '', name: 'Kênh mặc định', platform: 'facebook', defaultScheduleDays: fields.publishDays || 'Mon,Wed,Fri', defaultScheduleTime: fields.publishTime || '20:00', defaultTone: fields.tone || '' }];

  const targetCount = Math.max(1, Number(fields.postCount) || parsed.length || 1);
  const basePosts = parsed.length
    ? parsed.slice(0, Math.max(targetCount, parsed.length))
    : Array.from({ length: targetCount }, (_, i) => ({
      postCode: `POST-${String(i + 1).padStart(2, '0')}`,
      title: `${campaign.title} — Bài ${i + 1}`,
      body: contentMd.slice(0, 1500) || `${campaign.product}`,
      hashtags: '',
      mediaPrompt: designMd.slice(0, 350),
    }));

  const rows = [];
  for (const fp of targetPages) {
    // Filter posts targeted specifically to this fanpage if `fanpageId` / `platform` is specified by AI
    const matched = basePosts.filter((p) => !p.fanpageId || p.fanpageId === fp.id);
    const forPage = matched.length ? matched : basePosts;
    const slots = computeFanpageSlots({
      count: forPage.length,
      startDate: fields.startDate || '',
      endDate: fields.endDate || '',
      days: fields.publishDays || fp.defaultScheduleDays || 'Mon,Wed,Fri',
      time: fields.publishTime || fp.defaultScheduleTime || '20:00',
    });

    for (let i = 0; i < forPage.length; i++) {
      const p = forPage[i];
      const code = p.postCode || `POST-${String(i + 1).padStart(2, '0')}`;
      const qcInfo = qc.byCode.get(code) || { status: qc.defaultStatus, note: '' };
      const bodyText = String(p.body || '').trim();
      const priceIssues = checkProductIntegrity(bodyText, companyDataMd);
      const qcStatus = priceIssues.length ? 'fail' : qcInfo.status;
      const qcNotes = [qcInfo.note, ...priceIssues].filter(Boolean).join(' | ');
      const matchedCatalog = catalog.find((c) => {
        if (!c.imageUrl) return false;
        const hay = `${p.title || ''} ${bodyText} ${campaign.product || ''}`.toLowerCase();
        return (c.name && c.name.length >= 2 && hay.includes(c.name.toLowerCase()))
          || (c.sku && c.sku.length >= 2 && hay.includes(c.sku.toLowerCase()));
      });
      const isImg = (u) => /^(https?:\/\/|\/api\/marketing\/data\/image\?)/i.test(String(u || '').trim());
      const mediaUrls = []
        .concat(Array.isArray(p.mediaUrls) ? p.mediaUrls : [])
        .concat(Array.isArray(fields.mediaUrls) ? fields.mediaUrls : [])
        .concat(fields.mediaSpec && isImg(fields.mediaSpec) ? [fields.mediaSpec.trim()] : [])
        .concat(matchedCatalog?.imageUrl ? [matchedCatalog.imageUrl] : []);
      const dedupMedia = [...new Set(mediaUrls.filter(Boolean))];
      let comments = normalizePostComments(p.comments);
      const inferredStyle = explicitStyle
        || (POST_STYLES.includes(p.postStyle)
          ? p.postStyle
          : (wantsComments || comments.length ? 'color_comments' : dedupMedia.length ? 'photo' : 'text'));
      const finalMediaUrls = inferredStyle === 'text'
        ? []
        : inferredStyle === 'color_comments'
          ? [...new Set([].concat(Array.isArray(p.mediaUrls) ? p.mediaUrls : []).concat(fields.mediaSpec && isImg(fields.mediaSpec) ? [fields.mediaSpec.trim()] : []).filter(Boolean))]
          : dedupMedia;
      const seedCfg = typeof fields.seedComments === 'boolean'
        ? fields.seedComments
        : (typeof campaign.seedComments === 'boolean' ? campaign.seedComments : null);
      const shouldSeed = seedCfg === true || (seedCfg === null && inferredStyle === 'color_comments');
      const customSeedItems = Array.isArray(fields.commentProducts) && fields.commentProducts.length
        ? fields.commentProducts
        : (Array.isArray(campaign.commentProducts) ? campaign.commentProducts : []);
      const fallbackCmtLink = String(fields.commentLink || campaign.commentLink || fields.ctaLink || p.ctaLink || '').trim();
      if (shouldSeed && !comments.length) {
        const sourceItems = customSeedItems.length ? customSeedItems : catalog;
        comments = sourceItems.slice(0, 200).map((c) => {
          const itemLink = String(c.link || fallbackCmtLink || '').trim();
          const priceStr = [c.price, c.unit].filter(Boolean).join('/');
          const base = [c.name, priceStr].filter(Boolean).join(' — ');
          if (!base) return { text: '', imageUrl: '' };
          return {
            text: `🔥 ${base}${itemLink ? `\n👉 Link săn: ${itemLink}` : ''}`,
            imageUrl: c.imageUrl || '',
          };
        }).filter((c) => c.text);
      }
      const bgColor = String(
        inferredStyle === 'color_comments'
          ? (fields.bgColor || campaign.bgColor || p.bgColor || '#D80027')
          : (p.bgColor || '')
      ).trim().slice(0, 32);

      rows.push({
        campaignId: campaign.id,
        fanpageId: fp.id || '',
        platform: fp.platform || p.platform || 'facebook',
        postCode: `${fp.id ? `${fp.id}:` : ''}${code}`,
        title: `${fp.name ? `[${fp.name}] ` : ''}${p.title || code}`,
        contentType: fields.contentType || p.contentType || 'post',
        body: bodyText,
        seoKeywords: fields.seoKeywords || p.seoKeywords || '',
        hashtags: String(p.hashtags || ''),
        mediaPrompt: p.mediaPrompt || extractDesignHint(designMd, code) || fields.mediaSpec || '',
        mediaUrls: finalMediaUrls,
        postStyle: inferredStyle,
        bgColor,
        comments,
        ctaLink: fields.ctaLink || p.ctaLink || '',
        scheduledAt: slots[i] || 0,
        approvalMode: meta.approvalMode || fields.approvalMode || 'manual',
        status: 'pending_approval',
        qcStatus,
        qcNotes,
      });
    }
  }
  return rows;
}
