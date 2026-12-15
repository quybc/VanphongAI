// Competitor Intelligence Connectors: Apify (Facebook Posts Scraper / Search) + Meta Ad Library (ads_archive).

function pickName(val) {
  if (!val) return '';
  if (typeof val === 'string') {
    const s = val.trim();
    return s === '[object Object]' ? '' : s;
  }
  if (typeof val === 'object') {
    return pickName(val.name || val.title || val.pageName || val.fullName || val.username || '');
  }
  return '';
}

function pageFromUrl(url) {
  const m = /facebook\.com\/([^/?#]+)/i.exec(String(url || ''));
  if (!m || ['groups', 'watch', 'reel', 'share', 'permalink.php', 'story.php', 'photo'].includes(m[1].toLowerCase())) return '';
  return m[1];
}

const APIFY_BASE = 'https://api.apify.com/v2';

async function fetchJson(url, opts = {}, timeoutMs = 60_000) {
  const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(timeoutMs) });
  const raw = await res.text();
  let data = null;
  try { data = JSON.parse(raw); } catch { data = null; }
  if (!res.ok) {
    const msg = data?.error?.message || data?.message || raw.slice(0, 240) || `HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

/**
 * Fetches competitor posts from Apify (`apify~facebook-posts-scraper` for Page URLs,
 * or `apify~facebook-search-scraper` / `danek~facebook-search-ppr` for keyword search).
 */
export async function fetchApifyCompetitorPosts({ token, mode = 'pages', targets = [], maxItems = 20, newerThanDays = 30 } = {}) {
  const cleanTok = String(token || '').trim();
  if (!cleanTok) throw new Error('Chưa cấu hình Apify API Token.');
  const cleanTargets = (Array.isArray(targets) ? targets : String(targets || '').split(/[\r\n,]+/))
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 10);
  if (!cleanTargets.length) throw new Error('Hãy nhập ít nhất 1 link Fanpage đối thủ hoặc từ khóa chủ đề.');

  const limit = Math.max(5, Math.min(50, Number(maxItems) || 20));
  const actorId = mode === 'search' ? 'apify~facebook-search-scraper' : 'apify~facebook-posts-scraper';
  const days = Number(newerThanDays) || 0;
  const input = mode === 'search'
    ? { categories: cleanTargets, searchType: 'posts', resultsLimit: limit }
    : {
      startUrls: cleanTargets.map((u) => ({ url: /^https?:\/\//i.test(u) ? u : `https://www.facebook.com/${u}` })),
      resultsLimit: limit,
      ...(days > 0 ? { onlyPostsNewerThan: `${days} days` } : {}),
    };

  const url = `${APIFY_BASE}/acts/${actorId}/run-sync-get-dataset-items?token=${encodeURIComponent(cleanTok)}&timeout=55`;
  const rows = await fetchJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  }, 60_000);

  if (!Array.isArray(rows)) return [];
  return rows.map((r, idx) => {
    const likes = Number(r.likes || r.likesCount || r.reactionsCount || 0);
    const comments = Number(r.comments || r.commentsCount || 0);
    const shares = Number(r.shares || r.sharesCount || 0);
    const media = Array.isArray(r.media) ? r.media[0] : null;
    const isVideo = Boolean(r.isVideo || r.video || media?.is_video || media?.__typename === 'Video' || String(r.url || '').includes('/videos/') || String(r.url || '').includes('/reel/'));
    const postUrl = String(r.url || r.postUrl || r.topLevelUrl || '');
    const rawPage = pickName(r.pageName)
      || pickName(r.user)
      || pickName(r.author)
      || pickName(r.authorName)
      || pickName(r.pageTitle)
      || pageFromUrl(postUrl)
      || 'Fanpage đối thủ';
    const rawTs = r.timestamp ? (Number(r.timestamp) < 1e12 ? Number(r.timestamp) * 1000 : Number(r.timestamp)) : 0;
    const parsedTime = rawTs || (r.time ? Date.parse(r.time) : 0) || (r.createdTime ? Date.parse(r.createdTime) : 0) || Date.now();
    return {
      id: `apify-${String(r.postId || r.id || idx).replace(/[^a-zA-Z0-9_-]/g, '')}`,
      source: 'apify',
      pageName: rawPage,
      postUrl,
      message: String(r.text || r.message || r.caption || '').trim(),
      mediaType: isVideo ? 'video' : (r.image || media?.thumbnail ? 'photo' : 'text'),
      mediaUrl: String(r.video || media?.playable_url || media?.browser_native_hd_url || r.image || media?.thumbnail || ''),
      thumbUrl: String(r.image || media?.thumbnail || r.videoThumbnail || ''),
      likes,
      comments,
      shares,
      adsDays: 0,
      score: likes + comments * 3 + shares * 5,
      createdAt: parsedTime,
    };
  }).filter((p) => p.postUrl || p.message);
}

/**
 * Fetches active/winning ads from Meta Ad Library (`ads_archive`) for a keyword or competitor query.
 * Free to use with a valid Facebook User Access Token.
 */
export async function fetchMetaAdLibraryPosts({ accessToken, query = '', country = 'VN', limit = 25, apiVersion = 'v21.0' } = {}) {
  const cleanTok = String(accessToken || '').trim();
  if (!cleanTok) throw new Error('Chưa có Facebook Access Token để truy vấn Meta Ad Library (hãy kết nối Facebook ở Kênh đăng).');
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) throw new Error('Hãy nhập từ khóa chủ đề hoặc tên thương hiệu đối thủ để tìm trong Meta Ad Library.');

  const base = process.env.OFFICE_FB_GRAPH_BASE || `https://graph.facebook.com/${apiVersion}`;
  const params = new URLSearchParams({
    access_token: cleanTok,
    ad_reached_countries: JSON.stringify([country || 'VN']),
    ad_active_status: 'ACTIVE',
    ad_type: 'ALL',
    search_terms: cleanQuery,
    fields: 'id,page_name,ad_creative_bodies,ad_creative_link_titles,ad_delivery_start_time,ad_snapshot_url,publisher_platforms',
    limit: String(Math.max(5, Math.min(50, Number(limit) || 25))),
  });
  const data = await fetchJson(`${base}/ads_archive?${params.toString()}`, {}, 30_000);
  const rows = Array.isArray(data?.data) ? data.data : [];
  const now = Date.now();
  return rows.map((ad) => {
    const startMs = ad.ad_delivery_start_time ? Date.parse(ad.ad_delivery_start_time) || now : now;
    const adsDays = Math.max(1, Math.round((now - startMs) / 86_400_000));
    const bodies = Array.isArray(ad.ad_creative_bodies) ? ad.ad_creative_bodies : [];
    const titles = Array.isArray(ad.ad_creative_link_titles) ? ad.ad_creative_link_titles : [];
    const msg = [titles[0], bodies[0]].filter(Boolean).join('\n').trim();
    return {
      id: `meta-ad-${String(ad.id || '')}`,
      source: 'meta_ad_library',
      pageName: String(ad.page_name || 'Nhà quảng cáo'),
      postUrl: String(ad.ad_snapshot_url || ''),
      message: msg || '(Mẫu quảng cáo hình ảnh/video)',
      mediaType: 'ad',
      mediaUrl: String(ad.ad_snapshot_url || ''),
      thumbUrl: '',
      likes: 0,
      comments: 0,
      shares: 0,
      adsDays,
      score: adsDays * 15,
      createdAt: startMs,
    };
  }).filter((x) => x.id);
}

/** Fallback: scrapes public Meta Ad Library URL via Apify when Graph API `ads_archive` lacks App Review permission. */
export async function fetchApifyMetaAdsFallback({ token, query = '', country = 'VN', limit = 20 } = {}) {
  const cleanTok = String(token || '').trim();
  const cleanQ = String(query || '').trim();
  if (!cleanTok || !cleanQ) return [];
  const adLibUrl = `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${encodeURIComponent(country || 'VN')}&q=${encodeURIComponent(cleanQ)}`;
  const url = `${APIFY_BASE}/acts/apify~facebook-ads-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(cleanTok)}&timeout=85`;
  const rows = await fetchJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ startUrls: [{ url: adLibUrl }], count: Math.max(5, Math.min(15, Number(limit) || 12)) }),
  }, 90_000);
  if (!Array.isArray(rows)) return [];
  const now = Date.now();
  return rows.map((ad, idx) => {
    const startMs = ad.startDate ? (Number(ad.startDate) < 1e12 ? Number(ad.startDate) * 1000 : Date.parse(ad.startDate) || now) : now;
    const adsDays = Math.max(1, Math.round((now - startMs) / 86_400_000));
    const snap = ad.snapshot || {};
    const msg = String(snap.body?.text || ad.adCreativeBody || snap.title || ad.title || '').trim();
    return {
      id: `apify-ad-${String(ad.adArchiveID || ad.id || idx).replace(/[^a-zA-Z0-9_-]/g, '')}`,
      source: 'meta_ad_library',
      pageName: pickName(ad.pageName || snap.pageName) || 'Nhà quảng cáo',
      postUrl: String(ad.url || ad.adSnapshotUrl || adLibUrl),
      message: msg || '(Mẫu quảng cáo trên Meta Ad Library)',
      mediaType: 'ad',
      mediaUrl: String(snap.videos?.[0]?.videoHdUrl || snap.images?.[0]?.originalImageUrl || ''),
      thumbUrl: String(snap.images?.[0]?.resizedImageUrl || snap.videos?.[0]?.videoPreviewImageUrl || ''),
      likes: 0,
      comments: 0,
      shares: 0,
      adsDays,
      score: adsDays * 15,
      createdAt: startMs,
    };
  }).filter((x) => x.id);
}
