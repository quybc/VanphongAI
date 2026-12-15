// Official Social API Publisher & Metrics Connector (Facebook Graph API, Instagram, Threads, TikTok, Signed Webhook).
import fsp from 'node:fs/promises';
import path from 'node:path';
import { normalizePostComments, PUBLISH_ROLES } from './store.mjs';

const FB_PERM_CODES = new Set([10, 102, 190, 200, 368]);
const FB_SPAM_BLOCK_CODES = new Set([368]);
const FB_RATE_LIMIT_CODES = new Set([4, 17, 32, 613]);

function isPermanentHttpError(status, errJson) {
  const code = Number(errJson?.error?.code || errJson?.code || 0);
  if (FB_PERM_CODES.has(code)) return true;
  // 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found are non-retryable config/content errors.
  return status === 400 || status === 401 || status === 403 || status === 404;
}

function buildPostMessage(post) {
  const bodyStr = String(post.body || '').trim();
  const parts = [bodyStr];
  if (post.ctaLink && !bodyStr.includes(post.ctaLink) && !/^\[CẦN ĐIỀN/i.test(post.ctaLink)) {
    parts.push(`👉 ${post.ctaLink}`);
  }
  const rawTags = String(post.hashtags || '').trim();
  if (rawTags) {
    const missingTags = rawTags
      .split(/\s+/)
      .filter((t) => t && !bodyStr.toLowerCase().includes(t.toLowerCase()));
    if (missingTags.length) parts.push(missingTags.join(' '));
  }
  return parts.filter(Boolean).join('\n').trim();
}

function graphBase(fanpage) {
  return process.env.OFFICE_FB_GRAPH_BASE || `https://graph.facebook.com/${fanpage.api_version || 'v21.0'}`;
}

function threadsBase() {
  return process.env.OFFICE_THREADS_BASE || 'https://graph.threads.net/v1.0';
}

function tiktokBase() {
  return process.env.OFFICE_TIKTOK_BASE || 'https://open.tiktokapis.com/v2';
}

async function fetchJson(url, opts = {}, timeoutMs = 25_000) {
  const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(timeoutMs) });
  const raw = await res.text();
  let data = null;
  try { data = JSON.parse(raw); } catch { data = null; }
  if (!res.ok) {
    const msg = data?.error?.message || data?.error?.error_user_msg || data?.message || raw.slice(0, 240) || `HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    err.code = Number(data?.error?.code || data?.code || 0);
    err.permanent = isPermanentHttpError(res.status, data);
    err.authExpired = res.status === 401 || [190, 102, 10, 200].includes(err.code);
    err.spamBlocked = FB_SPAM_BLOCK_CODES.has(err.code);
    err.rateLimited = res.status === 429 || FB_RATE_LIMIT_CODES.has(err.code);
    throw err;
  }
  return data || {};
}

function toPublicMediaUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  const base = String(process.env.OFFICE_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (!base || !s.startsWith('/')) return '';
  return `${base}${encodeURI(s)}`;
}

async function readLocalMediaFile(rawUrl, rootDir) {
  const s = String(rawUrl || '').trim();
  if (!s.startsWith('/api/marketing/data/image')) return null;
  try {
    const u = new URL(s, 'http://localhost');
    const file = path.basename(String(u.searchParams.get('file') || ''));
    if (!file) return null;
    const baseDir = path.resolve(rootDir || process.cwd(), 'company-data', 'media');
    const full = path.resolve(baseDir, file);
    if (!full.startsWith(baseDir + path.sep)) return null;
    const buf = await fsp.readFile(full);
    const ext = path.extname(file).slice(1).toLowerCase();
    const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg';
    return { buf, fileName: file, mime };
  } catch {
    return null;
  }
}

/** Publishes a single product comment (with optional image) under an existing Facebook post. */
export async function publishFacebookComment({ externalPostId, fanpage, comment, rootDir = '' }) {
  if (!externalPostId || !fanpage?.access_token) {
    const err = new Error('Thiếu externalPostId hoặc Access Token để gửi bình luận.');
    err.permanent = true;
    throw err;
  }
  const base = graphBase(fanpage);
  const text = String(comment?.text || '').trim();
  const rawImg = String(comment?.rawImageUrl || comment?.imageUrl || '').trim();
  const pubImg = toPublicMediaUrl(rawImg);
  if (!text && !rawImg && !pubImg) return { skipped: true, id: '' };

  const localCmt = await readLocalMediaFile(rawImg, rootDir);
  if (localCmt) {
    const cForm = new FormData();
    cForm.append('source', new Blob([localCmt.buf], { type: localCmt.mime }), localCmt.fileName);
    if (text) cForm.append('message', text);
    cForm.append('access_token', fanpage.access_token);
    return fetchJson(`${base}/${encodeURIComponent(externalPostId)}/comments`, {
      method: 'POST',
      body: cForm,
    });
  }
  const cParams = new URLSearchParams({ access_token: fanpage.access_token });
  if (text) cParams.set('message', text);
  if (pubImg) cParams.set('attachment_url', pubImg);
  return fetchJson(`${base}/${encodeURIComponent(externalPostId)}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: cParams,
  });
}

/** Publishes a post to the configured Official Platform API (or Webhook bridge) with idempotency key. */
export async function dispatchToOfficialApi({ post, fanpage, rootDir = '', deferComments = false }) {
  if (!fanpage) {
    const err = new Error('Chưa gắn Fanpage hợp lệ cho bài đăng này.');
    err.permanent = true;
    throw err;
  }
  if (!fanpage.enabled) {
    const err = new Error(`Fanpage "${fanpage.name}" đang tắt hoạt động.`);
    err.permanent = true;
    throw err;
  }
  if (!PUBLISH_ROLES.has(fanpage.role_scope || 'publisher')) {
    const err = new Error(`Tài khoản Fanpage "${fanpage.name}" chỉ có quyền "${fanpage.role_scope}", không có quyền xuất bản.`);
    err.permanent = true;
    throw err;
  }

  const message = buildPostMessage(post);
  const publicMediaUrls = Array.isArray(post.mediaUrls)
    ? post.mediaUrls.map((u) => toPublicMediaUrl(u) || String(u || '')).filter(Boolean)
    : [];
  const firstImage = Array.isArray(post.mediaUrls)
    ? (post.mediaUrls.map((u) => toPublicMediaUrl(u)).find(Boolean) || '')
    : '';
  const platform = String(fanpage.platform || post.platform || '').toLowerCase();
  const rawComments = normalizePostComments(post.comments);
  const comments = rawComments.map((c, idx) => ({
    index: idx + 1,
    text: c.text,
    imageUrl: toPublicMediaUrl(c.imageUrl),
    rawImageUrl: c.imageUrl,
  }));
  const postStyle = post.postStyle || (comments.length ? 'color_comments' : firstImage ? 'photo' : 'text');

  // Optional webhook bridge (Make / n8n / Zalo / Shopee / custom official relay) or explicit webhook platform
  if (platform === 'webhook' || (!fanpage.access_token && fanpage.webhook_url)) {
    if (!fanpage.webhook_url) {
      const err = new Error(`Fanpage "${fanpage.name}" chưa cấu hình Webhook URL hoặc Access Token chính thức.`);
      err.permanent = true;
      throw err;
    }
    const headers = {
      'Content-Type': 'application/json',
      'Idempotency-Key': post.dedupKey || post.id,
    };
    if (fanpage.access_token) headers.Authorization = `Bearer ${fanpage.access_token}`;
    const res = await fetchJson(fanpage.webhook_url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        event: 'social_post.publish',
        postId: post.id,
        dedupKey: post.dedupKey,
        campaignId: post.campaignId,
        fanpageId: fanpage.id,
        pageId: fanpage.page_id,
        platform,
        title: post.title,
        message,
        hashtags: post.hashtags,
        ctaLink: post.ctaLink,
        postStyle,
        bgColor: post.bgColor || '',
        imageUrl: firstImage,
        hasImage: Boolean(firstImage),
        mediaUrls: publicMediaUrls,
        comments: comments.map(({ index, text, imageUrl }) => ({ index, text, imageUrl })),
        commentCount: comments.length,
        scheduledAt: post.scheduledAt,
      }),
    });
    const extId = String(res.postId || res.post_id || res.fbPostId || res.id || `${platform}-${Date.now()}`);
    return { externalPostId: extId, externalUrl: String(res.url || res.permalink_url || res.postUrl || '') };
  }

  if (!fanpage.access_token) {
    const err = new Error(`Fanpage "${fanpage.name}" (${platform}) chưa có Access Token API chính thức.`);
    err.permanent = true;
    throw err;
  }

  if (platform === 'facebook') {
    if (!fanpage.page_id) {
      const err = new Error(`Fanpage "${fanpage.name}" thiếu Facebook Page ID.`);
      err.permanent = true;
      throw err;
    }
    const base = graphBase(fanpage);
    const allMedia = Array.isArray(post.mediaUrls) ? post.mediaUrls.map((u) => String(u || '').trim()).filter(Boolean) : [];
    let pid = '';
    if (allMedia.length > 1) {
      // Multi-photo Facebook post: upload each photo unpublished, then attach to /{page_id}/feed
      const attached = [];
      for (const rawM of allMedia.slice(0, 8)) {
        const lm = await readLocalMediaFile(rawM, rootDir);
        const pubUrl = toPublicMediaUrl(rawM);
        let upRes = null;
        if (lm) {
          const form = new FormData();
          form.append('source', new Blob([lm.buf], { type: lm.mime }), lm.fileName);
          form.append('published', 'false');
          form.append('access_token', fanpage.access_token);
          upRes = await fetchJson(`${base}/${encodeURIComponent(fanpage.page_id)}/photos`, { method: 'POST', body: form });
        } else if (pubUrl) {
          const body = new URLSearchParams({ url: pubUrl, published: 'false', access_token: fanpage.access_token });
          upRes = await fetchJson(`${base}/${encodeURIComponent(fanpage.page_id)}/photos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body,
          });
        }
        if (upRes?.id) attached.push(String(upRes.id));
      }
      if (!attached.length) {
        const err = new Error('Missing or invalid image file');
        err.permanent = true;
        throw err;
      }
      const feedParams = new URLSearchParams({ message, access_token: fanpage.access_token });
      attached.forEach((fid, idx) => feedParams.set(`attached_media[${idx}]`, JSON.stringify({ media_fbid: fid })));
      const res = await fetchJson(`${base}/${encodeURIComponent(fanpage.page_id)}/feed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: feedParams,
      });
      pid = String(res.id || '');
    } else {
      const rawFirstMedia = allMedia[0] || '';
      const localMedia = await readLocalMediaFile(rawFirstMedia, rootDir);
      if (localMedia) {
        const form = new FormData();
        form.append('source', new Blob([localMedia.buf], { type: localMedia.mime }), localMedia.fileName);
        if (message) form.append('caption', message);
        form.append('access_token', fanpage.access_token);
        const res = await fetchJson(`${base}/${encodeURIComponent(fanpage.page_id)}/photos`, {
          method: 'POST',
          body: form,
        });
        pid = String(res.post_id || res.id || '');
      } else if (firstImage) {
        const body = new URLSearchParams({
          url: firstImage,
          caption: message,
          access_token: fanpage.access_token,
        });
        const res = await fetchJson(`${base}/${encodeURIComponent(fanpage.page_id)}/photos`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body,
        });
        pid = String(res.post_id || res.id || '');
      } else {
        const params = { message, access_token: fanpage.access_token };
        if (post.ctaLink && /^https?:\/\//i.test(post.ctaLink)) params.link = post.ctaLink;
        const res = await fetchJson(`${base}/${encodeURIComponent(fanpage.page_id)}/feed`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(params),
        });
        pid = String(res.id || '');
      }
    }

    // Either defer comments to the anti-spam background drip queue or publish sequentially.
    if (pid && comments.length) {
      if (deferComments) {
        return {
          externalPostId: pid,
          externalUrl: `https://www.facebook.com/${pid.replace('_', '/posts/')}`,
          pendingComments: comments,
        };
      }
      for (const c of comments) {
        if (!c.text && !c.imageUrl && !c.rawImageUrl) continue;
        try {
          await publishFacebookComment({ externalPostId: pid, fanpage, comment: c, rootDir });
        } catch (err) {
          if (err?.spamBlocked || err?.authExpired) break;
          /* non-fatal per comment so primary published ID is preserved */
        }
      }
    }

    return {
      externalPostId: pid,
      externalUrl: pid ? `https://www.facebook.com/${pid.replace('_', '/posts/')}` : '',
    };
  }

  if (platform === 'instagram') {
    if (!fanpage.page_id || !firstImage) {
      const err = new Error(`Instagram Business yêu cầu IG User ID và ít nhất 1 URL ảnh/video hợp lệ.`);
      err.permanent = true;
      throw err;
    }
    const base = graphBase(fanpage);
    const container = await fetchJson(`${base}/${encodeURIComponent(fanpage.page_id)}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ image_url: firstImage, caption: message, access_token: fanpage.access_token }),
    });
    const published = await fetchJson(`${base}/${encodeURIComponent(fanpage.page_id)}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ creation_id: container.id, access_token: fanpage.access_token }),
    });
    const pid = String(published.id || '');
    return { externalPostId: pid, externalUrl: '' };
  }

  if (platform === 'threads') {
    if (!fanpage.page_id) {
      const err = new Error('Threads yêu cầu Threads User ID.');
      err.permanent = true;
      throw err;
    }
    const base = threadsBase();
    const cParams = { media_type: firstImage ? 'IMAGE' : 'TEXT', text: message, access_token: fanpage.access_token };
    if (firstImage) cParams.image_url = firstImage;
    const container = await fetchJson(`${base}/${encodeURIComponent(fanpage.page_id)}/threads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(cParams),
    });
    const published = await fetchJson(`${base}/${encodeURIComponent(fanpage.page_id)}/threads_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ creation_id: container.id, access_token: fanpage.access_token }),
    });
    return { externalPostId: String(published.id || ''), externalUrl: '' };
  }

  if (platform === 'tiktok') {
    const videoUrl = Array.isArray(post.mediaUrls) ? post.mediaUrls.find((u) => /^https?:\/\//i.test(String(u || ''))) : '';
    if (!videoUrl) {
      const err = new Error('TikTok Content Posting API yêu cầu URL video hợp lệ (mediaUrls).');
      err.permanent = true;
      throw err;
    }
    const res = await fetchJson(`${tiktokBase()}/post/publish/video/init/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${fanpage.access_token}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({
        post_info: { title: String(post.title || message).slice(0, 150), privacy_level: 'PUBLIC_TO_EVERYONE' },
        source_info: { source: 'PULL_FROM_URL', video_url: videoUrl },
      }),
    });
    return { externalPostId: String(res.data?.publish_id || ''), externalUrl: '' };
  }

  const err = new Error(`Nền tảng "${platform}" chưa hỗ trợ Token trực tiếp — hãy cấu hình Webhook URL chính thức (Zalo OA / Shopee / Make / n8n).`);
  err.permanent = true;
  throw err;
}

/** Fetches live engagement & reach metrics from Facebook Graph API for a published post. */
export async function fetchOfficialMetrics({ post, fanpage }) {
  if (!post.externalPostId || !fanpage?.access_token) {
    return { ok: false, error: 'Thiếu externalPostId hoặc Access Token để đồng bộ chỉ số.' };
  }
  const platform = String(fanpage.platform || post.platform || '').toLowerCase();
  if (platform !== 'facebook') {
    return { ok: false, error: `Chưa hỗ trợ kéo metrics tự động cho "${platform}". Hãy cập nhật số liệu thực tế.` };
  }

  const base = graphBase(fanpage);
  const pid = encodeURIComponent(post.externalPostId);
  const tok = encodeURIComponent(fanpage.access_token);
  const detail = await fetchJson(`${base}/${pid}?fields=reactions.summary(true),likes.summary(true),comments.summary(true),shares,attachments{target{id},media_type,type}&access_token=${tok}`);
  let impressions = 0;
  let reach = 0;
  let clicks = 0;
  let insightsError = '';

  const applyInsightRow = (row) => {
    const val = Number(row?.values?.[0]?.value || 0);
    if ((row.name === 'post_media_view' || row.name === 'post_impressions' || row.name === 'total_video_views' || row.name === 'blue_reels_play_count' || row.name === 'total_video_impressions') && val > impressions) {
      impressions = val;
    }
    if ((row.name === 'post_impressions_unique' || row.name === 'total_video_impressions_unique') && val > reach) {
      reach = val;
    }
    if (row.name === 'post_clicks' && val > clicks) clicks = val;
  };

  // Query metrics individually on #100 so one deprecated metric (e.g. post_impressions on Reels) doesn't block valid ones.
  const metricCandidates = ['post_media_view', 'post_impressions_unique', 'post_impressions', 'post_clicks'];
  try {
    const ins = await fetchJson(`${base}/${pid}/insights?metric=${metricCandidates.join(',')}&access_token=${tok}`);
    for (const row of ins?.data || []) applyInsightRow(row);
  } catch (batchErr) {
    let anyOk = false;
    for (const m of metricCandidates) {
      try {
        const one = await fetchJson(`${base}/${pid}/insights?metric=${m}&access_token=${tok}`);
        for (const row of one?.data || []) applyInsightRow(row);
        anyOk = true;
      } catch (e) {
        if (!insightsError) insightsError = e?.message || batchErr?.message || '';
      }
    }
    if (anyOk) insightsError = '';
  }

  // Fallback for Video / Reel attachments: pull video views / video_insights if post insights returned 0.
  const att = detail?.attachments?.data?.[0];
  const mediaId = att?.target?.id ? String(att.target.id) : '';
  const isVideo = att?.media_type === 'video' || String(att?.type || '').includes('video') || String(att?.type || '').includes('reel');
  if (mediaId && isVideo && impressions === 0) {
    try {
      const vObj = await fetchJson(`${base}/${encodeURIComponent(mediaId)}?fields=views&access_token=${tok}`);
      if (Number(vObj?.views || 0) > impressions) impressions = Number(vObj.views);
    } catch { /* ignore if video object doesn't expose views */ }
    if (impressions === 0 || reach === 0) {
      for (const vm of ['blue_reels_play_count', 'total_video_views', 'total_video_impressions', 'total_video_impressions_unique']) {
        try {
          const vi = await fetchJson(`${base}/${encodeURIComponent(mediaId)}/video_insights?metric=${vm}&access_token=${tok}`);
          for (const row of vi?.data || []) applyInsightRow(row);
        } catch { /* ignore unsupported video insight metric */ }
      }
    }
    if (impressions > 0) insightsError = '';
  }

  const reactionsCnt = Number(detail?.reactions?.summary?.total_count || 0);
  const likesCnt = Number(detail?.likes?.summary?.total_count || 0);

  return {
    ok: true,
    insightsError,
    metrics: {
      impressions,
      reach,
      likes: Math.max(reactionsCnt, likesCnt),
      comments: Number(detail?.comments?.summary?.total_count || 0),
      shares: Number(detail?.shares?.count || 0),
      clicks,
    },
  };
}

/** Exponential backoff for controlled retries: 2m -> 10m -> 30m. */
export function retryBackoffMs(retryCount = 0) {
  const table = [2 * 60_000, 10 * 60_000, 30 * 60_000];
  return table[Math.min(retryCount, table.length - 1)];
}

/** Fetches recent published posts from a connected Facebook Page for targeted comment seeding. */
export async function fetchFacebookPagePosts({ fanpage, limit = 25 } = {}) {
  if (!fanpage?.page_id || !fanpage?.access_token) {
    const err = new Error('Fanpage chưa có Page ID hoặc Access Token Facebook.');
    err.permanent = true;
    throw err;
  }
  const base = graphBase(fanpage);
  const safeLimit = Math.max(1, Math.min(50, Number(limit) || 25));
  const params = new URLSearchParams({
    fields: 'id,message,story,created_time,permalink_url,full_picture',
    limit: String(safeLimit),
    access_token: fanpage.access_token,
  });
  const data = await fetchJson(`${base}/${encodeURIComponent(fanpage.page_id)}/published_posts?${params.toString()}`);
  const rows = Array.isArray(data?.data) ? data.data : [];
  return rows.map((p) => ({
    id: String(p.id || ''),
    message: String(p.message || p.story || '').trim(),
    createdTime: p.created_time || '',
    permalinkUrl: String(p.permalink_url || ''),
    pictureUrl: String(p.full_picture || ''),
  })).filter((p) => p.id);
}

/** Publishes a video (from remote URL or local file) with description & credit to a Facebook Page. */
export async function publishFacebookVideo({ fanpage, videoUrl = '', localFilePath = '', description = '' } = {}) {
  if (!fanpage?.page_id || !fanpage?.access_token) {
    const err = new Error('Fanpage chưa có Page ID hoặc Access Token Facebook.');
    err.permanent = true;
    throw err;
  }
  const base = graphBase(fanpage);
  const pageId = encodeURIComponent(fanpage.page_id);
  const desc = String(description || '').trim();

  if (localFilePath) {
    const buf = await fsp.readFile(localFilePath);
    const fileName = path.basename(localFilePath) || 'video.mp4';
    const form = new FormData();
    form.append('source', new Blob([buf], { type: 'video/mp4' }), fileName);
    if (desc) form.append('description', desc);
    form.append('access_token', fanpage.access_token);
    const res = await fetchJson(`${base}/${pageId}/videos`, { method: 'POST', body: form }, 90_000);
    return { externalPostId: String(res?.id || '') };
  }

  const cleanUrl = String(videoUrl || '').trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    const err = new Error('Cần URL video công khai (https://...) hoặc tải tệp video lên để đăng Facebook.');
    err.permanent = true;
    throw err;
  }
  const params = new URLSearchParams({
    file_url: cleanUrl,
    access_token: fanpage.access_token,
  });
  if (desc) params.set('description', desc);
  const res = await fetchJson(`${base}/${pageId}/videos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  }, 90_000);
  return { externalPostId: String(res?.id || '') };
}
