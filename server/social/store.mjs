// Persistent SQLite store (data/social-auto.sqlite) for Phòng 07 – Social Media Automation:
// Fanpages & permissions, Content Calendar & Queue posts, Official metrics, Campaign meta, and Audit Logs.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseEnvFile } from '../marketing/llm.mjs';

export const PLATFORMS = ['facebook', 'instagram', 'threads', 'tiktok', 'shopee', 'zalo', 'webhook'];
export const ROLE_SCOPES = ['admin', 'publisher', 'editor', 'viewer'];
export const PUBLISH_ROLES = new Set(['admin', 'publisher']);
export const POST_STYLES = ['photo', 'color_comments', 'text'];
export const MAX_POST_COMMENTS = 200;
export const COMMENT_DRIP_DEFAULTS = {
  initialDelayMs: 6_000,
  minDelayMs: 12_000,
  maxDelayMs: 20_000,
  batchSize: 10,
  batchPauseMinMs: 45_000,
  batchPauseMaxMs: 75_000,
};

function randBetween(min, max) {
  const lo = Math.max(0, Number(min) || 0);
  const hi = Math.max(lo, Number(max) || lo);
  return lo + Math.floor(Math.random() * (hi - lo + 1));
}

export function normalizePostComments(raw) {
  let list = raw;
  if (typeof raw === 'string') {
    try { list = JSON.parse(raw); } catch { list = []; }
  }
  if (!Array.isArray(list)) return [];
  return list
    .map((c) => {
      if (typeof c === 'string') return { text: c.trim().slice(0, 1000), imageUrl: '' };
      return {
        text: String(c?.text || c?.message || '').trim().slice(0, 1000),
        imageUrl: String(c?.imageUrl || c?.image || c?.url || '').trim().slice(0, 500),
      };
    })
    .filter((c) => c.text || c.imageUrl)
    .slice(0, MAX_POST_COMMENTS);
}

function maskSecret(token) {
  const s = String(token || '').trim();
  if (!s) return '';
  if (s.length <= 10) return '••••';
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

function sha16(text) {
  return crypto.createHash('sha256').update(String(text || '')).digest('hex').slice(0, 16);
}

function safeJson(raw, fallback) {
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

/** Creates or opens the SQLite store for Social Media Automation inside dataDir/social-auto.sqlite. */
export function createSocialStore(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'social-auto.sqlite');
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS fanpages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      platform TEXT NOT NULL,
      page_id TEXT DEFAULT '',
      account_name TEXT DEFAULT '',
      role_scope TEXT DEFAULT 'publisher',
      access_token TEXT DEFAULT '',
      api_version TEXT DEFAULT 'v21.0',
      webhook_url TEXT DEFAULT '',
      default_tone TEXT DEFAULT '',
      default_schedule_days TEXT DEFAULT 'Mon,Wed,Fri',
      default_schedule_time TEXT DEFAULT '20:00',
      auto_publish_allowed INTEGER DEFAULT 0,
      enabled INTEGER DEFAULT 1,
      status TEXT DEFAULT 'connected',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS campaign_meta (
      campaign_id TEXT PRIMARY KEY,
      paused INTEGER DEFAULT 0,
      approval_mode TEXT DEFAULT 'manual',
      fanpage_ids_json TEXT DEFAULT '[]',
      brief_fields_json TEXT DEFAULT '{}',
      analytics_ran_at INTEGER DEFAULT 0,
      ceo_reported_at INTEGER DEFAULT 0,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS social_posts (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL,
      fanpage_id TEXT DEFAULT '',
      platform TEXT NOT NULL,
      post_code TEXT NOT NULL,
      title TEXT NOT NULL,
      content_type TEXT DEFAULT 'post',
      body TEXT NOT NULL,
      seo_keywords TEXT DEFAULT '',
      hashtags TEXT DEFAULT '',
      media_prompt TEXT DEFAULT '',
      media_urls_json TEXT DEFAULT '[]',
      cta_link TEXT DEFAULT '',
      scheduled_at INTEGER DEFAULT 0,
      approval_mode TEXT DEFAULT 'manual',
      status TEXT DEFAULT 'pending_approval',
      qc_status TEXT DEFAULT 'warn',
      qc_notes TEXT DEFAULT '',
      dedup_key TEXT UNIQUE,
      external_post_id TEXT DEFAULT '',
      external_url TEXT DEFAULT '',
      retry_count INTEGER DEFAULT 0,
      max_retries INTEGER DEFAULT 3,
      next_retry_at INTEGER DEFAULT 0,
      last_error TEXT DEFAULT '',
      approved_by TEXT DEFAULT '',
      approved_at INTEGER DEFAULT 0,
      published_at INTEGER DEFAULT 0,
      metrics_json TEXT DEFAULT '{}',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_posts_campaign ON social_posts(campaign_id);
    CREATE INDEX IF NOT EXISTS idx_posts_status_sched ON social_posts(status, scheduled_at);

    CREATE TABLE IF NOT EXISTS post_metrics (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      fanpage_id TEXT DEFAULT '',
      platform TEXT NOT NULL,
      impressions INTEGER DEFAULT 0,
      reach INTEGER DEFAULT 0,
      likes INTEGER DEFAULT 0,
      comments INTEGER DEFAULT 0,
      shares INTEGER DEFAULT 0,
      clicks INTEGER DEFAULT 0,
      orders INTEGER DEFAULT 0,
      revenue REAL DEFAULT 0,
      source TEXT DEFAULT 'api',
      synced_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_metrics_post ON post_metrics(post_id, synced_at);

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      campaign_id TEXT DEFAULT '',
      post_id TEXT DEFAULT '',
      fanpage_id TEXT DEFAULT '',
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      detail TEXT DEFAULT '',
      level TEXT DEFAULT 'info',
      meta_json TEXT DEFAULT '{}',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS oauth_apps (
      provider TEXT PRIMARY KEY,
      app_id TEXT DEFAULT '',
      app_secret TEXT DEFAULT '',
      redirect_uri TEXT DEFAULT '',
      api_version TEXT DEFAULT 'v21.0',
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS social_accounts (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL DEFAULT 'facebook',
      fb_user_id TEXT DEFAULT '',
      name TEXT NOT NULL,
      avatar_url TEXT DEFAULT '',
      user_access_token TEXT DEFAULT '',
      token_expires_at INTEGER DEFAULT 0,
      granted_scopes_json TEXT DEFAULT '[]',
      status TEXT DEFAULT 'connected',
      last_error TEXT DEFAULT '',
      connected_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_logs_created ON activity_logs(created_at DESC);

    CREATE TABLE IF NOT EXISTS comment_jobs (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      fanpage_id TEXT DEFAULT '',
      external_post_id TEXT NOT NULL,
      comment_index INTEGER NOT NULL,
      text TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      status TEXT DEFAULT 'pending',
      next_run_at INTEGER NOT NULL,
      retry_count INTEGER DEFAULT 0,
      last_error TEXT DEFAULT '',
      external_comment_id TEXT DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_comment_jobs_due ON comment_jobs(status, next_run_at);
    CREATE INDEX IF NOT EXISTS idx_comment_jobs_post ON comment_jobs(post_id, comment_index);

    CREATE TABLE IF NOT EXISTS competitor_config (
      key TEXT PRIMARY KEY,
      value TEXT DEFAULT '',
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS competitor_posts (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      page_name TEXT DEFAULT '',
      post_url TEXT DEFAULT '',
      message TEXT DEFAULT '',
      media_type TEXT DEFAULT 'text',
      media_url TEXT DEFAULT '',
      thumb_url TEXT DEFAULT '',
      likes INTEGER DEFAULT 0,
      comments INTEGER DEFAULT 0,
      shares INTEGER DEFAULT 0,
      ads_days INTEGER DEFAULT 0,
      score REAL DEFAULT 0,
      ai_note TEXT DEFAULT '',
      created_at INTEGER NOT NULL,
      scanned_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reup_drafts (
      id TEXT PRIMARY KEY,
      title TEXT DEFAULT '',
      video_url TEXT DEFAULT '',
      local_file TEXT DEFAULT '',
      source_author TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      caption TEXT DEFAULT '',
      audit_verdict TEXT DEFAULT 'pending',
      audit_report TEXT DEFAULT '',
      audit_json TEXT DEFAULT '{}',
      status TEXT DEFAULT 'draft',
      fanpage_id TEXT DEFAULT '',
      external_post_id TEXT DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  // Non-destructive column migrations for existing databases
  for (const sql of [
    "ALTER TABLE fanpages ADD COLUMN account_id TEXT DEFAULT ''",
    "ALTER TABLE fanpages ADD COLUMN avatar_url TEXT DEFAULT ''",
    "ALTER TABLE fanpages ADD COLUMN tasks_json TEXT DEFAULT '[]'",
    'ALTER TABLE fanpages ADD COLUMN is_default INTEGER DEFAULT 0',
    "ALTER TABLE social_posts ADD COLUMN post_style TEXT DEFAULT 'photo'",
    "ALTER TABLE social_posts ADD COLUMN bg_color TEXT DEFAULT ''",
    "ALTER TABLE social_posts ADD COLUMN comments_json TEXT DEFAULT '[]'",
  ]) {
    try { db.exec(sql); } catch { /* column already exists */ }
  }

  function pubFanpage(row) {
    if (!row) return null;
    return {
      id: row.id,
      accountId: row.account_id || '',
      name: row.name,
      platform: row.platform,
      pageId: row.page_id || '',
      accountName: row.account_name || '',
      avatarUrl: row.avatar_url || '',
      tasks: safeJson(row.tasks_json, []),
      roleScope: row.role_scope || 'publisher',
      canPublish: PUBLISH_ROLES.has(row.role_scope || 'publisher'),
      hasToken: !!(row.access_token || row.webhook_url),
      tokenMasked: maskSecret(row.access_token),
      apiVersion: row.api_version || 'v21.0',
      webhookUrl: row.webhook_url || '',
      defaultTone: row.default_tone || '',
      defaultScheduleDays: row.default_schedule_days || 'Mon,Wed,Fri',
      defaultScheduleTime: row.default_schedule_time || '20:00',
      autoPublishAllowed: !!row.auto_publish_allowed,
      isDefault: !!row.is_default,
      enabled: !!row.enabled,
      status: row.status || 'connected',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function pubAccount(row) {
    if (!row) return null;
    const expiredByTime = row.token_expires_at > 0 && row.token_expires_at <= Date.now();
    const status = expiredByTime && row.status === 'connected' ? 'expired' : (row.status || 'connected');
    return {
      id: row.id,
      provider: row.provider || 'facebook',
      fbUserId: row.fb_user_id || '',
      name: row.name,
      avatarUrl: row.avatar_url || '',
      hasToken: !!row.user_access_token,
      tokenMasked: maskSecret(row.user_access_token),
      tokenExpiresAt: row.token_expires_at || 0,
      grantedScopes: safeJson(row.granted_scopes_json, []),
      status,
      lastError: row.last_error || (expiredByTime ? 'Token đã hết hạn' : ''),
      connectedAt: row.connected_at,
      updatedAt: row.updated_at,
    };
  }

  function getCommentProgressMap(postIds = null) {
    const out = new Map();
    const rows = Array.isArray(postIds) && postIds.length
      ? db.prepare(`
        SELECT post_id,
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) AS sent,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
          SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,
          SUM(CASE WHEN status = 'paused' THEN 1 ELSE 0 END) AS paused,
          MIN(CASE WHEN status = 'pending' THEN next_run_at ELSE NULL END) AS next_run_at,
          MAX(CASE WHEN status IN ('paused', 'failed') AND last_error != '' THEN last_error ELSE '' END) AS last_error
        FROM comment_jobs
        WHERE post_id IN (${postIds.map(() => '?').join(',')})
        GROUP BY post_id
      `).all(...postIds)
      : db.prepare(`
        SELECT post_id,
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) AS sent,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
          SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,
          SUM(CASE WHEN status = 'paused' THEN 1 ELSE 0 END) AS paused,
          MIN(CASE WHEN status = 'pending' THEN next_run_at ELSE NULL END) AS next_run_at,
          MAX(CASE WHEN status IN ('paused', 'failed') AND last_error != '' THEN last_error ELSE '' END) AS last_error
        FROM comment_jobs
        GROUP BY post_id
      `).all();
    for (const r of rows) {
      out.set(r.post_id, {
        total: Number(r.total) || 0,
        sent: Number(r.sent) || 0,
        pending: Number(r.pending) || 0,
        failed: Number(r.failed) || 0,
        paused: Number(r.paused) || 0,
        nextRunAt: Number(r.next_run_at) || 0,
        lastError: String(r.last_error || ''),
      });
    }
    return out;
  }

  function listCommentSeedRuns(limit = 20) {
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
    const rows = db.prepare(`
      SELECT post_id,
        MAX(fanpage_id) AS fanpage_id,
        MAX(external_post_id) AS external_post_id,
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) AS sent,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,
        SUM(CASE WHEN status = 'paused' THEN 1 ELSE 0 END) AS paused,
        MIN(CASE WHEN status = 'pending' THEN next_run_at ELSE NULL END) AS next_run_at,
        MAX(CASE WHEN status IN ('paused', 'failed') AND last_error != '' THEN last_error ELSE '' END) AS last_error,
        MIN(created_at) AS created_at,
        MAX(updated_at) AS updated_at
      FROM comment_jobs
      WHERE post_id LIKE 'fb-seed:%'
      GROUP BY post_id
      ORDER BY created_at DESC
      LIMIT ?
    `).all(safeLimit);
    return rows.map((r) => ({
      postId: r.post_id,
      fanpageId: String(r.fanpage_id || ''),
      externalPostId: String(r.external_post_id || ''),
      total: Number(r.total) || 0,
      sent: Number(r.sent) || 0,
      pending: Number(r.pending) || 0,
      failed: Number(r.failed) || 0,
      paused: Number(r.paused) || 0,
      nextRunAt: Number(r.next_run_at) || 0,
      lastError: String(r.last_error || ''),
      createdAt: Number(r.created_at) || 0,
      updatedAt: Number(r.updated_at) || 0,
    }));
  }

  function pubPost(row, progressMap = null) {
    if (!row) return null;
    const progress = progressMap ? (progressMap.get(row.id) || null) : (getCommentProgressMap([row.id]).get(row.id) || null);
    return {
      id: row.id,
      campaignId: row.campaign_id,
      fanpageId: row.fanpage_id,
      platform: row.platform,
      postCode: row.post_code,
      title: row.title,
      contentType: row.content_type || 'post',
      body: row.body,
      seoKeywords: row.seo_keywords || '',
      hashtags: row.hashtags || '',
      mediaPrompt: row.media_prompt || '',
      mediaUrls: safeJson(row.media_urls_json, []),
      postStyle: POST_STYLES.includes(row.post_style) ? row.post_style : 'photo',
      bgColor: row.bg_color || '',
      comments: normalizePostComments(row.comments_json),
      commentProgress: progress,
      ctaLink: row.cta_link || '',
      scheduledAt: row.scheduled_at || 0,
      approvalMode: row.approval_mode || 'manual',
      status: row.status,
      qcStatus: row.qc_status || 'warn',
      qcNotes: row.qc_notes || '',
      dedupKey: row.dedup_key || '',
      externalPostId: row.external_post_id || '',
      externalUrl: row.external_url || '',
      retryCount: row.retry_count || 0,
      maxRetries: row.max_retries ?? 3,
      nextRetryAt: row.next_retry_at || 0,
      lastError: row.last_error || '',
      approvedBy: row.approved_by || '',
      approvedAt: row.approved_at || 0,
      publishedAt: row.published_at || 0,
      publishedEarly: !!(row.status === 'published' && row.published_at > 0 && row.scheduled_at > 0 && row.published_at < row.scheduled_at - 60_000),
      fbConfirmed: !!(row.status === 'published' && row.external_post_id && !String(row.external_post_id).startsWith('webhook-')),
      metrics: safeJson(row.metrics_json, {}),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function logActivity({ campaignId = '', postId = '', fanpageId = '', actor = 'system', action, detail = '', level = 'info', meta = {} }) {
    const id = `log-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
    const now = Date.now();
    db.prepare(`
      INSERT INTO activity_logs (id, campaign_id, post_id, fanpage_id, actor, action, detail, level, meta_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, campaignId, postId, fanpageId, String(actor), String(action), String(detail).slice(0, 1200), level, JSON.stringify(meta || {}), now);
    return id;
  }

  function listLogs({ campaignId = '', limit = 120 } = {}) {
    const max = Math.max(1, Math.min(500, Number(limit) || 120));
    const rows = campaignId
      ? db.prepare('SELECT * FROM activity_logs WHERE campaign_id = ? ORDER BY created_at DESC LIMIT ?').all(campaignId, max)
      : db.prepare('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT ?').all(max);
    return rows.map((r) => ({
      id: r.id,
      campaignId: r.campaign_id,
      postId: r.post_id,
      fanpageId: r.fanpage_id,
      actor: r.actor,
      action: r.action,
      detail: r.detail,
      level: r.level,
      meta: safeJson(r.meta_json, {}),
      createdAt: r.created_at,
    }));
  }

  function listFanpages() {
    const rows = db.prepare('SELECT * FROM fanpages ORDER BY created_at DESC').all();
    return rows.map(pubFanpage);
  }

  function getFanpageSecret(id) {
    return db.prepare('SELECT * FROM fanpages WHERE id = ?').get(String(id || '')) || null;
  }

  function saveFanpage(input) {
    const now = Date.now();
    const id = String(input?.id || '').trim() || `fp-${now.toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
    const existing = getFanpageSecret(id);
    const webhookUrl = typeof input?.webhookUrl === 'string' ? input.webhookUrl.trim() : (existing?.webhook_url || '');
    const pageIdClean = String(input?.pageId ?? existing?.page_id ?? '').trim().slice(0, 120);
    const rawName = String(input?.name || existing?.name || '').trim().slice(0, 120);
    const name = rawName || (webhookUrl ? (pageIdClean ? `Make Webhook (${pageIdClean})` : 'Kênh Make Webhook') : '');
    const platform = PLATFORMS.includes(input?.platform) ? input.platform : (existing?.platform || 'facebook');
    if (!name) return { ok: false, error: 'Vui lòng nhập tên Fanpage / kênh hoặc dán Link Webhook.' };

    const roleScope = ROLE_SCOPES.includes(input?.roleScope) ? input.roleScope : (existing?.role_scope || 'publisher');
    const rawToken = typeof input?.accessToken === 'string' ? input.accessToken.trim() : undefined;
    const token = rawToken === undefined ? (existing?.access_token || '') : (rawToken.includes('••••') ? (existing?.access_token || '') : rawToken);
    const autoAllowed = input?.autoPublishAllowed !== undefined
      ? (input.autoPublishAllowed && PUBLISH_ROLES.has(roleScope) ? 1 : 0)
      : (existing?.auto_publish_allowed && PUBLISH_ROLES.has(roleScope) ? 1 : 0);

    const record = {
      id,
      name,
      platform,
      pageId: pageIdClean,
      accountName: String(input?.accountName ?? existing?.account_name ?? '').trim().slice(0, 120),
      roleScope,
      token,
      apiVersion: String(input?.apiVersion ?? existing?.api_version ?? 'v21.0').trim().slice(0, 20) || 'v21.0',
      webhookUrl: webhookUrl.slice(0, 500),
      defaultTone: String(input?.defaultTone ?? existing?.default_tone ?? '').trim().slice(0, 200),
      defaultScheduleDays: String(input?.defaultScheduleDays ?? existing?.default_schedule_days ?? 'Mon,Wed,Fri').trim().slice(0, 100),
      defaultScheduleTime: /^\d{1,2}:\d{2}$/.test(String(input?.defaultScheduleTime || ''))
        ? String(input.defaultScheduleTime).padStart(5, '0')
        : (existing?.default_schedule_time || '20:00'),
      autoAllowed,
      enabled: input?.enabled !== undefined ? (input.enabled ? 1 : 0) : (existing ? existing.enabled : 1),
      status: token || webhookUrl ? 'connected' : 'missing_token',
    };

    if (existing) {
      db.prepare(`
        UPDATE fanpages SET name=?, platform=?, page_id=?, account_name=?, role_scope=?, access_token=?,
          api_version=?, webhook_url=?, default_tone=?, default_schedule_days=?, default_schedule_time=?,
          auto_publish_allowed=?, enabled=?, status=?, updated_at=?
        WHERE id=?
      `).run(
        record.name, record.platform, record.pageId, record.accountName, record.roleScope, record.token,
        record.apiVersion, record.webhookUrl, record.defaultTone, record.defaultScheduleDays, record.defaultScheduleTime,
        record.autoAllowed, record.enabled, record.status, now, id
      );
      logActivity({ fanpageId: id, actor: 'director', action: 'fanpage.updated', detail: `Cập nhật ${record.name} (${record.platform}, quyền: ${record.roleScope})` });
    } else {
      db.prepare(`
        INSERT INTO fanpages (id, name, platform, page_id, account_name, role_scope, access_token, api_version,
          webhook_url, default_tone, default_schedule_days, default_schedule_time, auto_publish_allowed, enabled, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, record.name, record.platform, record.pageId, record.accountName, record.roleScope, record.token,
        record.apiVersion, record.webhookUrl, record.defaultTone, record.defaultScheduleDays, record.defaultScheduleTime,
        record.autoAllowed, record.enabled, record.status, now, now
      );
      logActivity({ fanpageId: id, actor: 'director', action: 'fanpage.created', detail: `Thêm Fanpage ${record.name} (${record.platform}, quyền: ${record.roleScope})` });
    }

    return { ok: true, fanpage: pubFanpage(getFanpageSecret(id)), fanpages: listFanpages() };
  }

  function deleteFanpage(id) {
    const cur = getFanpageSecret(id);
    if (!cur) return { ok: false, error: 'Không tìm thấy Fanpage.' };
    db.prepare('DELETE FROM fanpages WHERE id = ?').run(String(id));
    logActivity({ fanpageId: id, actor: 'director', action: 'fanpage.deleted', detail: `Xoá Fanpage ${cur.name}`, level: 'warn' });
    return { ok: true, fanpages: listFanpages() };
  }

  function getCampaignMeta(campaignId) {
    const r = db.prepare('SELECT * FROM campaign_meta WHERE campaign_id = ?').get(String(campaignId || ''));
    if (!r) return null;
    return {
      campaignId: r.campaign_id,
      paused: !!r.paused,
      approvalMode: r.approval_mode || 'manual',
      fanpageIds: safeJson(r.fanpage_ids_json, []),
      briefFields: safeJson(r.brief_fields_json, {}),
      analyticsRanAt: r.analytics_ran_at || 0,
      ceoReportedAt: r.ceo_reported_at || 0,
      updatedAt: r.updated_at,
    };
  }

  function upsertCampaignMeta(campaignId, patch = {}) {
    const cur = getCampaignMeta(campaignId);
    const now = Date.now();
    const next = {
      paused: patch.paused !== undefined ? (patch.paused ? 1 : 0) : (cur?.paused ? 1 : 0),
      approvalMode: patch.approvalMode || cur?.approvalMode || 'manual',
      fanpageIds: patch.fanpageIds ?? cur?.fanpageIds ?? [],
      briefFields: patch.briefFields ?? cur?.briefFields ?? {},
      analyticsRanAt: patch.analyticsRanAt ?? cur?.analyticsRanAt ?? 0,
      ceoReportedAt: patch.ceoReportedAt ?? cur?.ceoReportedAt ?? 0,
    };
    db.prepare(`
      INSERT INTO campaign_meta (campaign_id, paused, approval_mode, fanpage_ids_json, brief_fields_json, analytics_ran_at, ceo_reported_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(campaign_id) DO UPDATE SET
        paused = excluded.paused,
        approval_mode = excluded.approval_mode,
        fanpage_ids_json = excluded.fanpage_ids_json,
        brief_fields_json = excluded.brief_fields_json,
        analytics_ran_at = excluded.analytics_ran_at,
        ceo_reported_at = excluded.ceo_reported_at,
        updated_at = excluded.updated_at
    `).run(
      campaignId,
      next.paused,
      next.approvalMode,
      JSON.stringify(next.fanpageIds),
      JSON.stringify(next.briefFields),
      next.analyticsRanAt,
      next.ceoReportedAt,
      now
    );
    return getCampaignMeta(campaignId);
  }

  function listCampaignMetas() {
    const out = {};
    for (const r of db.prepare('SELECT campaign_id FROM campaign_meta').all()) {
      out[r.campaign_id] = getCampaignMeta(r.campaign_id);
    }
    return out;
  }

  function listCommentSeedRuns(limit = 20) {
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
    const rows = db.prepare(`
      SELECT post_id,
        MAX(fanpage_id) AS fanpage_id,
        MAX(external_post_id) AS external_post_id,
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) AS sent,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,
        SUM(CASE WHEN status = 'paused' THEN 1 ELSE 0 END) AS paused,
        MIN(CASE WHEN status = 'pending' THEN next_run_at ELSE NULL END) AS next_run_at,
        MAX(CASE WHEN status IN ('paused', 'failed') AND last_error != '' THEN last_error ELSE '' END) AS last_error,
        MIN(created_at) AS created_at,
        MAX(updated_at) AS updated_at
      FROM comment_jobs
      WHERE post_id LIKE 'fb-seed:%'
      GROUP BY post_id
      ORDER BY created_at DESC
      LIMIT ?
    `).all(safeLimit);
    return rows.map((r) => ({
      postId: r.post_id,
      fanpageId: String(r.fanpage_id || ''),
      externalPostId: String(r.external_post_id || ''),
      total: Number(r.total) || 0,
      sent: Number(r.sent) || 0,
      pending: Number(r.pending) || 0,
      failed: Number(r.failed) || 0,
      paused: Number(r.paused) || 0,
      nextRunAt: Number(r.next_run_at) || 0,
      lastError: String(r.last_error || ''),
      createdAt: Number(r.created_at) || 0,
      updatedAt: Number(r.updated_at) || 0,
    }));
  }

  function upsertPosts(campaignId, posts = []) {
    const now = Date.now();
    const stmt = db.prepare(`
      INSERT INTO social_posts (
        id, campaign_id, fanpage_id, platform, post_code, title, content_type, body, seo_keywords,
        hashtags, media_prompt, media_urls_json, post_style, bg_color, comments_json, cta_link, scheduled_at, approval_mode, status,
        qc_status, qc_notes, dedup_key, retry_count, max_retries, next_retry_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, ?, ?)
      ON CONFLICT(dedup_key) DO UPDATE SET
        title = excluded.title,
        body = CASE WHEN social_posts.status IN ('published', 'publishing') THEN social_posts.body ELSE excluded.body END,
        seo_keywords = excluded.seo_keywords,
        hashtags = excluded.hashtags,
        media_prompt = excluded.media_prompt,
        media_urls_json = excluded.media_urls_json,
        post_style = CASE WHEN social_posts.status IN ('published', 'publishing') THEN social_posts.post_style ELSE excluded.post_style END,
        bg_color = CASE WHEN social_posts.status IN ('published', 'publishing') THEN social_posts.bg_color ELSE excluded.bg_color END,
        comments_json = CASE WHEN social_posts.status IN ('published', 'publishing') THEN social_posts.comments_json ELSE excluded.comments_json END,
        cta_link = excluded.cta_link,
        qc_status = excluded.qc_status,
        qc_notes = excluded.qc_notes,
        updated_at = excluded.updated_at
    `);
    const saved = [];
    for (const p of posts) {
      const fanpageId = String(p.fanpageId || '');
      const postCode = String(p.postCode || 'POST-01');
      const dedupKey = p.dedupKey || sha16(`${campaignId}|${fanpageId}|${postCode}|${sha16(p.title || p.body)}`);
      const id = p.id || `post-${now.toString(36)}-${sha16(dedupKey).slice(0, 6)}`;
      const mediaArr = Array.isArray(p.mediaUrls) ? p.mediaUrls : [];
      const style = POST_STYLES.includes(p.postStyle) ? p.postStyle : (mediaArr.length ? 'photo' : 'text');
      const commentsArr = normalizePostComments(p.comments);
      stmt.run(
        id,
        campaignId,
        fanpageId,
        String(p.platform || 'facebook'),
        postCode,
        String(p.title || postCode).slice(0, 200),
        String(p.contentType || 'post'),
        String(p.body || ''),
        String(p.seoKeywords || ''),
        String(p.hashtags || ''),
        String(p.mediaPrompt || ''),
        JSON.stringify(mediaArr),
        style,
        String(p.bgColor || '').slice(0, 32),
        JSON.stringify(commentsArr),
        String(p.ctaLink || ''),
        Number(p.scheduledAt) || 0,
        String(p.approvalMode || 'manual'),
        String(p.status || 'pending_approval'),
        String(p.qcStatus || 'warn'),
        String(p.qcNotes || ''),
        dedupKey,
        Math.max(1, Math.min(5, Number(p.maxRetries) || 3)),
        now,
        now
      );
      const row = db.prepare('SELECT * FROM social_posts WHERE dedup_key = ?').get(dedupKey);
      if (row) saved.push(pubPost(row));
    }
    return saved;
  }

  function listPosts({ campaignId = '', fanpageId = '', status = '' } = {}) {
    const clauses = [];
    const args = [];
    if (campaignId) { clauses.push('campaign_id = ?'); args.push(campaignId); }
    if (fanpageId) { clauses.push('fanpage_id = ?'); args.push(fanpageId); }
    if (status) { clauses.push('status = ?'); args.push(status); }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db.prepare(`SELECT * FROM social_posts ${where} ORDER BY CASE WHEN scheduled_at > 0 THEN scheduled_at ELSE created_at END ASC, created_at ASC`).all(...args);
    const progressMap = rows.length ? getCommentProgressMap(rows.map((r) => r.id)) : new Map();
    return rows.map((r) => pubPost(r, progressMap));
  }

  function getPost(id) {
    return pubPost(db.prepare('SELECT * FROM social_posts WHERE id = ?').get(String(id || '')));
  }

  function updatePost(id, patch = {}, actor = 'director') {
    const cur = getPost(id);
    if (!cur) return { ok: false, error: 'Không tìm thấy bài đăng.' };
    if (cur.status === 'published' && (patch.body !== undefined || patch.fanpageId !== undefined)) {
      return { ok: false, error: 'Bài đã xuất bản không thể chỉnh sửa nội dung gốc.' };
    }
    const now = Date.now();
    const next = {
      title: patch.title !== undefined ? String(patch.title).trim().slice(0, 200) : cur.title,
      body: patch.body !== undefined ? String(patch.body) : cur.body,
      hashtags: patch.hashtags !== undefined ? String(patch.hashtags) : cur.hashtags,
      mediaPrompt: patch.mediaPrompt !== undefined ? String(patch.mediaPrompt) : cur.mediaPrompt,
      mediaUrls: patch.mediaUrls !== undefined ? patch.mediaUrls : cur.mediaUrls,
      postStyle: patch.postStyle !== undefined && POST_STYLES.includes(patch.postStyle) ? patch.postStyle : cur.postStyle,
      bgColor: patch.bgColor !== undefined ? String(patch.bgColor).trim().slice(0, 32) : cur.bgColor,
      comments: patch.comments !== undefined ? normalizePostComments(patch.comments) : cur.comments,
      ctaLink: patch.ctaLink !== undefined ? String(patch.ctaLink).trim() : cur.ctaLink,
      scheduledAt: patch.scheduledAt !== undefined ? Number(patch.scheduledAt) || 0 : cur.scheduledAt,
      fanpageId: patch.fanpageId !== undefined ? String(patch.fanpageId) : cur.fanpageId,
      platform: patch.platform !== undefined ? String(patch.platform) : cur.platform,
      status: patch.status !== undefined ? String(patch.status) : cur.status,
      qcStatus: patch.qcStatus !== undefined ? String(patch.qcStatus) : cur.qcStatus,
      qcNotes: patch.qcNotes !== undefined ? String(patch.qcNotes) : cur.qcNotes,
    };
    db.prepare(`
      UPDATE social_posts SET title=?, body=?, hashtags=?, media_prompt=?, media_urls_json=?, post_style=?, bg_color=?, comments_json=?, cta_link=?,
        scheduled_at=?, fanpage_id=?, platform=?, status=?, qc_status=?, qc_notes=?, updated_at=?
      WHERE id=?
    `).run(
      next.title, next.body, next.hashtags, next.mediaPrompt, JSON.stringify(next.mediaUrls), next.postStyle, next.bgColor, JSON.stringify(next.comments), next.ctaLink,
      next.scheduledAt, next.fanpageId, next.platform, next.status, next.qcStatus, next.qcNotes, now, id
    );
    logActivity({ campaignId: cur.campaignId, postId: id, fanpageId: next.fanpageId, actor, action: 'post.updated', detail: `Cập nhật bài "${next.title}"` });
    return { ok: true, post: getPost(id) };
  }

  function approvePosts(ids = [], actor = 'director') {
    const now = Date.now();
    const out = [];
    for (const id of ids) {
      const cur = getPost(id);
      if (!cur || cur.status === 'published' || cur.status === 'publishing') continue;
      const nextStatus = cur.scheduledAt > 0 ? 'scheduled' : 'approved';
      db.prepare(`
        UPDATE social_posts SET status=?, approved_by=?, approved_at=?, last_error='', updated_at=? WHERE id=?
      `).run(nextStatus, actor, now, now, id);
      logActivity({ campaignId: cur.campaignId, postId: id, fanpageId: cur.fanpageId, actor, action: 'post.approved', detail: `Duyệt bài "${cur.title}" (${nextStatus})`, level: 'success' });
      out.push(getPost(id));
    }
    return out;
  }

  function listCommentSeedRuns(limit = 20) {
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
    const rows = db.prepare(`
      SELECT post_id,
        MAX(fanpage_id) AS fanpage_id,
        MAX(external_post_id) AS external_post_id,
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) AS sent,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,
        SUM(CASE WHEN status = 'paused' THEN 1 ELSE 0 END) AS paused,
        MIN(CASE WHEN status = 'pending' THEN next_run_at ELSE NULL END) AS next_run_at,
        MAX(CASE WHEN status IN ('paused', 'failed') AND last_error != '' THEN last_error ELSE '' END) AS last_error,
        MIN(created_at) AS created_at,
        MAX(updated_at) AS updated_at
      FROM comment_jobs
      WHERE post_id LIKE 'fb-seed:%'
      GROUP BY post_id
      ORDER BY created_at DESC
      LIMIT ?
    `).all(safeLimit);
    return rows.map((r) => ({
      postId: r.post_id,
      fanpageId: String(r.fanpage_id || ''),
      externalPostId: String(r.external_post_id || ''),
      total: Number(r.total) || 0,
      sent: Number(r.sent) || 0,
      pending: Number(r.pending) || 0,
      failed: Number(r.failed) || 0,
      paused: Number(r.paused) || 0,
      nextRunAt: Number(r.next_run_at) || 0,
      lastError: String(r.last_error || ''),
      createdAt: Number(r.created_at) || 0,
      updatedAt: Number(r.updated_at) || 0,
    }));
  }

  function rejectPost(id, reason = '', actor = 'director') {
    const cur = getPost(id);
    if (!cur) return { ok: false, error: 'Không tìm thấy bài đăng.' };
    if (cur.status === 'published') return { ok: false, error: 'Bài đã xuất bản.' };
    const now = Date.now();
    db.prepare('UPDATE social_posts SET status=?, last_error=?, updated_at=? WHERE id=?').run('rejected', String(reason || 'Từ chối từ Approval Center'), now, id);
    logActivity({ campaignId: cur.campaignId, postId: id, fanpageId: cur.fanpageId, actor, action: 'post.rejected', detail: `Từ chối "${cur.title}": ${reason || 'Không đạt'}`, level: 'warn' });
    return { ok: true, post: getPost(id) };
  }

  /** Cancels and removes an un-published post from the schedule/queue cleanly. */
  function deletePost(id, actor = 'director') {
    const cur = getPost(id);
    if (!cur) return { ok: false, error: 'Không tìm thấy lịch đăng.' };
    if (cur.status === 'published' || cur.status === 'publishing') {
      return { ok: false, error: 'Bài đã xuất bản hoặc đang gửi, không thể hủy lịch.' };
    }
    db.prepare('DELETE FROM comment_jobs WHERE post_id = ?').run(id);
    db.prepare('DELETE FROM social_posts WHERE id = ?').run(id);
    logActivity({
      campaignId: cur.campaignId,
      postId: id,
      fanpageId: cur.fanpageId,
      actor,
      action: 'post.cancelled',
      detail: `Đã hủy lịch đăng "${cur.title}".`,
      level: 'info',
    });
    return { ok: true, deletedId: id };
  }

  /** Atomically acquires a publish lock preventing duplicate sends for the same dedup_key. */
  function acquirePublishLock(id, now = Date.now()) {
    const cur = getPost(id);
    if (!cur) return { ok: false, error: 'Không tìm thấy bài đăng.' };
    if (cur.externalPostId || cur.status === 'published') return { ok: false, error: 'Bài này đã được xuất bản trước đó (chống đăng trùng).' };

    const meta = getCampaignMeta(cur.campaignId);
    if (meta?.paused) return { ok: false, error: 'Chiến dịch đang tạm dừng.' };

    // Prevent another row with the exact same dedupKey from publishing twice
    const dup = db.prepare('SELECT id FROM social_posts WHERE dedup_key = ? AND published_at > 0').get(cur.dedupKey);
    if (dup) return { ok: false, error: 'Phát hiện bài trùng nội dung đã xuất bản (dedup_key).' };

    const res = db.prepare(`
      UPDATE social_posts SET status = 'publishing', updated_at = ?
      WHERE id = ? AND status IN ('approved', 'scheduled', 'failed') AND external_post_id = ''
    `).run(now, id);
    if (!res.changes) return { ok: false, error: 'Bài chưa được duyệt hoặc đang được tiến trình khác xuất bản.' };
    return { ok: true, post: getPost(id) };
  }

  function markPublished(id, { externalPostId, externalUrl = '' }, actor = 'publisher') {
    const now = Date.now();
    const cur = getPost(id);
    const earlyNote = cur?.scheduledAt > 0 && now < cur.scheduledAt - 60_000 ? ' · đăng sớm trước lịch' : '';
    db.prepare(`
      UPDATE social_posts SET status='published', external_post_id=?, external_url=?, published_at=?, last_error='', next_retry_at=0, updated_at=?
      WHERE id=?
    `).run(String(externalPostId || id), String(externalUrl || ''), now, now, id);
    logActivity({
      campaignId: cur?.campaignId || '',
      postId: id,
      fanpageId: cur?.fanpageId || '',
      actor,
      action: 'post.published',
      detail: `Xuất bản thành công "${cur?.title || id}" (ID ngoài: ${externalPostId || id}${earlyNote})`,
      level: 'success',
      meta: { externalPostId, externalUrl, early: !!earlyNote },
    });
    return getPost(id);
  }

  function markPublishFailed(id, errorMsg, { permanent = false, backoffMs = 120_000 } = {}, actor = 'publisher') {
    const now = Date.now();
    const cur = getPost(id);
    if (!cur) return null;
    const nextRetryCount = (cur.retryCount || 0) + 1;
    const exhausted = permanent || nextRetryCount >= (cur.maxRetries || 3);
    const nextRetryAt = exhausted ? 0 : now + backoffMs;
    db.prepare(`
      UPDATE social_posts SET status='failed', retry_count=?, next_retry_at=?, last_error=?, updated_at=? WHERE id=?
    `).run(nextRetryCount, nextRetryAt, String(errorMsg || 'Publish error').slice(0, 500), now, id);
    logActivity({
      campaignId: cur.campaignId,
      postId: id,
      fanpageId: cur.fanpageId,
      actor,
      action: exhausted ? 'post.failed_permanent' : 'post.failed_retry_scheduled',
      detail: `${cur.title}: ${errorMsg} (lần ${nextRetryCount}/${cur.maxRetries || 3}${exhausted ? ' — dừng retry' : ''})`,
      level: 'error',
    });
    return getPost(id);
  }

  function listDueForPublish(now = Date.now()) {
    const rows = db.prepare(`
      SELECT p.* FROM social_posts p
      LEFT JOIN campaign_meta m ON m.campaign_id = p.campaign_id
      WHERE COALESCE(m.paused, 0) = 0
        AND p.external_post_id = ''
        AND (
          (p.status = 'scheduled' AND p.scheduled_at > 0 AND p.scheduled_at <= ?)
          OR (p.status = 'failed' AND p.next_retry_at > 0 AND p.next_retry_at <= ? AND p.retry_count < p.max_retries)
        )
      ORDER BY p.scheduled_at ASC
    `).all(now, now);
    return rows.map(pubPost);
  }

  /** Enqueues product comments for slow anti-spam dripping under an already-published Facebook post. */
  function enqueueCommentJobs({ postId, fanpageId = '', externalPostId, comments = [], now = Date.now(), pacing = {} } = {}) {
    if (!postId || !externalPostId || !Array.isArray(comments) || !comments.length) return [];
    const existing = db.prepare('SELECT COUNT(*) AS cnt FROM comment_jobs WHERE post_id = ?').get(String(postId));
    if (Number(existing?.cnt || 0) > 0) {
      return db.prepare('SELECT * FROM comment_jobs WHERE post_id = ? ORDER BY comment_index ASC').all(String(postId));
    }
    const cfg = { ...COMMENT_DRIP_DEFAULTS, ...pacing };
    const cleanItems = comments
      .map((c) => ({
        text: String(c?.text || '').trim().slice(0, 1000),
        imageUrl: String(c?.rawImageUrl || c?.imageUrl || '').trim().slice(0, 500),
      }))
      .filter((c) => c.text || c.imageUrl)
      .slice(0, MAX_POST_COMMENTS);
    if (!cleanItems.length) return [];

    const tail = db.prepare("SELECT MAX(next_run_at) AS max_at FROM comment_jobs WHERE fanpage_id = ? AND status = 'pending'").get(String(fanpageId || ''));
    let cursor = Math.max(now + cfg.initialDelayMs, (Number(tail?.max_at) || 0) + cfg.minDelayMs);
    const stmt = db.prepare(`
      INSERT INTO comment_jobs (id, post_id, fanpage_id, external_post_id, comment_index, text, image_url, status, next_run_at, retry_count, last_error, external_comment_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, 0, '', '', ?, ?)
    `);

    const inserted = [];
    for (let i = 0; i < cleanItems.length; i++) {
      if (i > 0) {
        cursor += randBetween(cfg.minDelayMs, cfg.maxDelayMs);
        if (cfg.batchSize > 0 && i % cfg.batchSize === 0) {
          cursor += randBetween(cfg.batchPauseMinMs, cfg.batchPauseMaxMs);
        }
      }
      const jid = `cj-${now.toString(36)}-${String(i + 1).padStart(3, '0')}-${crypto.randomBytes(2).toString('hex')}`;
      stmt.run(jid, String(postId), String(fanpageId || ''), String(externalPostId), i + 1, cleanItems[i].text, cleanItems[i].imageUrl, cursor, now, now);
      inserted.push({ id: jid, commentIndex: i + 1, nextRunAt: cursor });
    }
    return inserted;
  }

  /** Lists at most 1 due pending comment job per Fanpage, enforcing minimum gap since the last sent comment. */
  function listDueCommentJobs(now = Date.now(), minGapMs = COMMENT_DRIP_DEFAULTS.minDelayMs) {
    const rows = db.prepare(`
      SELECT cj.* FROM comment_jobs cj
      LEFT JOIN social_posts sp ON sp.id = cj.post_id
      LEFT JOIN campaign_meta cm ON cm.campaign_id = sp.campaign_id
      WHERE cj.status = 'pending'
        AND cj.next_run_at <= ?
        AND COALESCE(cm.paused, 0) = 0
      ORDER BY cj.next_run_at ASC, cj.comment_index ASC
    `).all(now);
    const picked = [];
    const seenPage = new Set();
    for (const r of rows) {
      const fpKey = String(r.fanpage_id || r.post_id);
      if (seenPage.has(fpKey)) continue;
      if (minGapMs > 0 && r.fanpage_id) {
        const lastSent = db.prepare("SELECT MAX(updated_at) AS last_at FROM comment_jobs WHERE fanpage_id = ? AND status = 'sent'").get(r.fanpage_id);
        if (lastSent?.last_at && now - Number(lastSent.last_at) < minGapMs) continue;
      }
      seenPage.add(fpKey);
      picked.push({
        id: r.id,
        postId: r.post_id,
        fanpageId: r.fanpage_id,
        externalPostId: r.external_post_id,
        commentIndex: r.comment_index,
        text: r.text,
        imageUrl: r.image_url,
        retryCount: r.retry_count || 0,
        nextRunAt: r.next_run_at,
      });
    }
    return picked;
  }

  function markCommentJobSent(jobId, externalCommentId = '', now = Date.now(), minGapMs = COMMENT_DRIP_DEFAULTS.minDelayMs) {
    const cur = db.prepare('SELECT * FROM comment_jobs WHERE id = ?').get(String(jobId || ''));
    if (!cur) return null;
    db.prepare(`
      UPDATE comment_jobs SET status = 'sent', external_comment_id = ?, last_error = '', updated_at = ? WHERE id = ?
    `).run(String(externalCommentId || ''), now, cur.id);
    if (minGapMs > 0) {
      const rest = db.prepare("SELECT id, next_run_at FROM comment_jobs WHERE fanpage_id = ? AND status = 'pending' ORDER BY next_run_at ASC, comment_index ASC").all(cur.fanpage_id);
      let floor = now + minGapMs;
      const upd = db.prepare('UPDATE comment_jobs SET next_run_at = ?, updated_at = ? WHERE id = ?');
      for (const r of rest) {
        if (r.next_run_at < floor) {
          upd.run(floor, now, r.id);
          floor += minGapMs;
        } else {
          floor = r.next_run_at + minGapMs;
        }
      }
    }
    return cur;
  }

  function markCommentJobRetry(jobId, errorMsg = '', backoffMs = 300_000, now = Date.now()) {
    const cur = db.prepare('SELECT * FROM comment_jobs WHERE id = ?').get(String(jobId || ''));
    if (!cur) return { exhausted: true };
    const nextRetry = (cur.retry_count || 0) + 1;
    if (nextRetry >= 3) {
      db.prepare("UPDATE comment_jobs SET status = 'failed', retry_count = ?, last_error = ?, updated_at = ? WHERE id = ?")
        .run(nextRetry, String(errorMsg || 'Comment failed').slice(0, 400), now, cur.id);
      return { exhausted: true, retryCount: nextRetry };
    }
    const nextAt = now + backoffMs;
    db.prepare('UPDATE comment_jobs SET retry_count = ?, next_run_at = ?, last_error = ?, updated_at = ? WHERE id = ?')
      .run(nextRetry, nextAt, String(errorMsg || 'Rate limit').slice(0, 400), now, cur.id);
    db.prepare("UPDATE comment_jobs SET next_run_at = MAX(next_run_at, ?), updated_at = ? WHERE fanpage_id = ? AND status = 'pending' AND id != ?")
      .run(nextAt + COMMENT_DRIP_DEFAULTS.minDelayMs, now, cur.fanpage_id, cur.id);
    return { exhausted: false, retryCount: nextRetry, nextRunAt: nextAt };
  }

  function markCommentJobFailed(jobId, errorMsg = '', now = Date.now()) {
    db.prepare("UPDATE comment_jobs SET status = 'failed', last_error = ?, updated_at = ? WHERE id = ?")
      .run(String(errorMsg || 'Comment error').slice(0, 400), now, String(jobId || ''));
  }

  function pauseCommentJobs(postId, reason = '', actor = 'director', now = Date.now()) {
    const curPost = getPost(postId);
    const res = db.prepare("UPDATE comment_jobs SET status = 'paused', last_error = ?, updated_at = ? WHERE post_id = ? AND status = 'pending'")
      .run(String(reason || 'Đã tạm dừng rải bình luận').slice(0, 400), now, String(postId || ''));
    if (res.changes > 0) {
      logActivity({
        campaignId: curPost?.campaignId || '',
        postId: String(postId || ''),
        fanpageId: curPost?.fanpageId || '',
        actor,
        action: 'comments.paused',
        detail: `Tạm dừng ${res.changes} bình luận chờ rải${reason ? `: ${reason}` : ''}`,
        level: 'warn',
      });
    }
    return { ok: true, pausedCount: res.changes || 0, post: getPost(postId) };
  }

  function resumeCommentJobs(postId, actor = 'director', now = Date.now(), pacing = {}) {
    const curPost = getPost(postId);
    if (!curPost) return { ok: false, error: 'Không tìm thấy bài đăng.' };
    const pausedRows = db.prepare("SELECT id FROM comment_jobs WHERE post_id = ? AND status = 'paused' ORDER BY comment_index ASC").all(String(postId));
    if (!pausedRows.length) return { ok: false, error: 'Không có bình luận nào đang tạm dừng.' };
    const cfg = { ...COMMENT_DRIP_DEFAULTS, ...pacing };
    let cursor = now + Math.min(cfg.initialDelayMs, 5_000);
    const stmt = db.prepare("UPDATE comment_jobs SET status = 'pending', next_run_at = ?, last_error = '', updated_at = ? WHERE id = ?");
    pausedRows.forEach((r, idx) => {
      if (idx > 0) {
        cursor += randBetween(cfg.minDelayMs, cfg.maxDelayMs);
        if (cfg.batchSize > 0 && idx % cfg.batchSize === 0) {
          cursor += randBetween(cfg.batchPauseMinMs, cfg.batchPauseMaxMs);
        }
      }
      stmt.run(cursor, now, r.id);
    });
    logActivity({
      campaignId: curPost.campaignId || '',
      postId: String(postId),
      fanpageId: curPost.fanpageId || '',
      actor,
      action: 'comments.resumed',
      detail: `Tiếp tục rải từ từ ${pausedRows.length} bình luận còn lại`,
      level: 'info',
    });
    return { ok: true, resumedCount: pausedRows.length, post: getPost(postId) };
  }

  function getNextPendingCommentAt() {
    const row = db.prepare("SELECT MIN(next_run_at) AS next_at FROM comment_jobs WHERE status = 'pending'").get();
    return Number(row?.next_at || 0);
  }

  function saveMetrics(postId, metrics = {}, source = 'api') {
    const cur = getPost(postId);
    if (!cur) return { ok: false, error: 'Không tìm thấy bài đăng.' };
    const now = Date.now();
    const clean = {
      impressions: Math.max(0, Number(metrics.impressions) || 0),
      reach: Math.max(0, Number(metrics.reach) || 0),
      likes: Math.max(0, Number(metrics.likes) || 0),
      comments: Math.max(0, Number(metrics.comments) || 0),
      shares: Math.max(0, Number(metrics.shares) || 0),
      clicks: Math.max(0, Number(metrics.clicks) || 0),
      orders: Math.max(0, Number(metrics.orders) || 0),
      revenue: Math.max(0, Number(metrics.revenue) || 0),
      syncedAt: now,
      source,
    };
    const mid = `met-${now.toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
    db.prepare(`
      INSERT INTO post_metrics (id, post_id, fanpage_id, platform, impressions, reach, likes, comments, shares, clicks, orders, revenue, source, synced_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(mid, postId, cur.fanpageId, cur.platform, clean.impressions, clean.reach, clean.likes, clean.comments, clean.shares, clean.clicks, clean.orders, clean.revenue, source, now);
    db.prepare('UPDATE social_posts SET metrics_json=?, updated_at=? WHERE id=?').run(JSON.stringify(clean), now, postId);
    logActivity({ campaignId: cur.campaignId, postId, fanpageId: cur.fanpageId, actor: source, action: 'metrics.synced', detail: `Cập nhật chỉ số: ${clean.impressions} hiển thị, ${clean.likes} thích, ${clean.comments} bình luận, ${clean.orders} đơn` });
    return { ok: true, post: getPost(postId), metrics: clean };
  }

  function getMetricsSummary() {
    const row = db.prepare(`
      SELECT
        COUNT(*) as publishedCount,
        COALESCE(SUM(json_extract(metrics_json, '$.impressions')), 0) as impressions,
        COALESCE(SUM(json_extract(metrics_json, '$.reach')), 0) as reach,
        COALESCE(SUM(json_extract(metrics_json, '$.likes')), 0) as likes,
        COALESCE(SUM(json_extract(metrics_json, '$.comments')), 0) as comments,
        COALESCE(SUM(json_extract(metrics_json, '$.shares')), 0) as shares,
        COALESCE(SUM(json_extract(metrics_json, '$.clicks')), 0) as clicks,
        COALESCE(SUM(json_extract(metrics_json, '$.orders')), 0) as orders,
        COALESCE(SUM(json_extract(metrics_json, '$.revenue')), 0) as revenue
      FROM social_posts
      WHERE status = 'published'
    `).get();
    return row || { publishedCount: 0, impressions: 0, reach: 0, likes: 0, comments: 0, shares: 0, clicks: 0, orders: 0, revenue: 0 };
  }

  function upsertEnvLocal(rootDir, entries) {
    if (!rootDir) return;
    const envPath = path.join(rootDir, '.env.local');
    let lines = [];
    try { lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/); } catch { lines = []; }
    const remaining = new Map(Object.entries(entries).filter(([, v]) => v !== undefined));
    const updated = lines.map((line) => {
      const m = /^([A-Za-z_][A-Za-z0-9_]*)=/.exec(line);
      if (m && remaining.has(m[1])) {
        const val = String(remaining.get(m[1]) || '').replace(/[\r\n]/g, '');
        remaining.delete(m[1]);
        process.env[m[1]] = val;
        return `${m[1]}=${val}`;
      }
      return line;
    });
    for (const [k, v] of remaining.entries()) {
      const val = String(v || '').replace(/[\r\n]/g, '');
      process.env[k] = val;
      updated.push(`${k}=${val}`);
    }
    const content = `${updated.filter((l, i, arr) => i < arr.length - 1 || l !== '').join('\n')}\n`;
    const tmp = `${envPath}.tmp`;
    fs.writeFileSync(tmp, content, 'utf8');
    fs.renameSync(tmp, envPath);
  }

  function getMetaAppConfigSecret({ rootDir = '' } = {}) {
    const envVars = {
      ...(rootDir ? parseEnvFile(path.join(rootDir, '.env')) : {}),
      ...(rootDir ? parseEnvFile(path.join(rootDir, '.env.local')) : {}),
      ...process.env,
    };
    const row = db.prepare("SELECT * FROM oauth_apps WHERE provider = 'facebook'").get();
    const appId = String(envVars.META_APP_ID || envVars.FACEBOOK_APP_ID || row?.app_id || '').trim();
    const appSecret = String(envVars.META_APP_SECRET || envVars.FACEBOOK_APP_SECRET || row?.app_secret || '').trim();
    const redirectUri = String(envVars.META_REDIRECT_URI || row?.redirect_uri || '').trim();
    const apiVersion = String(envVars.META_API_VERSION || row?.api_version || 'v21.0').trim() || 'v21.0';
    return { appId, appSecret, redirectUri, apiVersion };
  }

  function pubMetaAppConfig({ rootDir = '' } = {}) {
    const cfg = getMetaAppConfigSecret({ rootDir });
    return {
      appId: cfg.appId,
      hasAppSecret: !!cfg.appSecret,
      appSecretMasked: maskSecret(cfg.appSecret),
      redirectUri: cfg.redirectUri,
      apiVersion: cfg.apiVersion,
      configured: !!(cfg.appId && cfg.appSecret),
      storedInEnv: !!(rootDir && fs.existsSync(path.join(rootDir, '.env.local'))),
    };
  }

  function saveMetaAppConfig(input = {}, { rootDir = '' } = {}) {
    const cur = getMetaAppConfigSecret({ rootDir });
    const now = Date.now();
    const appId = typeof input.appId === 'string' ? input.appId.trim() : cur.appId;
    const rawSecret = typeof input.appSecret === 'string' ? input.appSecret.trim() : '';
    const appSecret = !rawSecret || rawSecret.includes('••••') ? cur.appSecret : rawSecret;
    const redirectUri = typeof input.redirectUri === 'string' ? input.redirectUri.trim() : cur.redirectUri;
    const apiVersion = typeof input.apiVersion === 'string' && input.apiVersion.trim() ? input.apiVersion.trim() : (cur.apiVersion || 'v21.0');
    if (rootDir) {
      upsertEnvLocal(rootDir, {
        META_APP_ID: appId,
        META_APP_SECRET: appSecret,
        ...(redirectUri ? { META_REDIRECT_URI: redirectUri } : {}),
        META_API_VERSION: apiVersion,
      });
    }
    // Keep only non-secret metadata in SQLite when .env.local is available.
    const dbSecret = rootDir ? '' : appSecret;
    db.prepare(`
      INSERT INTO oauth_apps (provider, app_id, app_secret, redirect_uri, api_version, updated_at)
      VALUES ('facebook', ?, ?, ?, ?, ?)
      ON CONFLICT(provider) DO UPDATE SET
        app_id = excluded.app_id,
        app_secret = excluded.app_secret,
        redirect_uri = excluded.redirect_uri,
        api_version = excluded.api_version,
        updated_at = excluded.updated_at
    `).run(appId, dbSecret, redirectUri, apiVersion, now);
    logActivity({ actor: 'director', action: 'meta_app.updated', detail: `Cập nhật Meta App ID (${appId || 'trống'}) vào .env.local` });
    return { ok: true, metaApp: pubMetaAppConfig({ rootDir }) };
  }

  function listSocialAccounts() {
    const rows = db.prepare('SELECT * FROM social_accounts ORDER BY updated_at DESC').all();
    return rows.map(pubAccount);
  }

  function getSocialAccountSecret(id) {
    return db.prepare('SELECT * FROM social_accounts WHERE id = ?').get(String(id || '')) || null;
  }

  function saveSocialAccount(input = {}) {
    const now = Date.now();
    const id = String(input.id || '').trim() || `fb-${now.toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
    const existing = getSocialAccountSecret(id);
    const name = String(input.name ?? existing?.name ?? 'Facebook Account').trim().slice(0, 120);
    const rawTok = typeof input.userAccessToken === 'string' ? input.userAccessToken.trim() : undefined;
    const token = rawTok === undefined ? (existing?.user_access_token || '') : (rawTok.includes('••••') ? (existing?.user_access_token || '') : rawTok);
    const scopes = Array.isArray(input.grantedScopes) ? input.grantedScopes : safeJson(existing?.granted_scopes_json, []);
    const expiresAt = input.tokenExpiresAt !== undefined ? Number(input.tokenExpiresAt) || 0 : (existing?.token_expires_at || 0);
    const status = String(input.status || existing?.status || 'connected');
    const lastError = String(input.lastError ?? '');

    if (existing) {
      db.prepare(`
        UPDATE social_accounts SET fb_user_id=?, name=?, avatar_url=?, user_access_token=?, token_expires_at=?,
          granted_scopes_json=?, status=?, last_error=?, updated_at=?
        WHERE id=?
      `).run(
        String(input.fbUserId ?? existing.fb_user_id ?? ''),
        name,
        String(input.avatarUrl ?? existing.avatar_url ?? ''),
        token,
        expiresAt,
        JSON.stringify(scopes),
        status,
        lastError,
        now,
        id
      );
    } else {
      db.prepare(`
        INSERT INTO social_accounts (id, provider, fb_user_id, name, avatar_url, user_access_token, token_expires_at,
          granted_scopes_json, status, last_error, connected_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        String(input.provider || 'facebook'),
        String(input.fbUserId || ''),
        name,
        String(input.avatarUrl || ''),
        token,
        expiresAt,
        JSON.stringify(scopes),
        status,
        lastError,
        now,
        now
      );
    }
    return pubAccount(getSocialAccountSecret(id));
  }

  /** Pauses scheduled queue items linked to an account when token expires, is revoked, or is disconnected (keeps published history intact). */
  function pauseAccountDependencies(accountId, status, reason = '') {
    const now = Date.now();
    const pages = db.prepare('SELECT id, name FROM fanpages WHERE account_id = ?').all(String(accountId || ''));
    if (!pages.length) return 0;
    const pageIds = pages.map((p) => p.id);
    const placeholders = pageIds.map(() => '?').join(',');

    db.prepare(`UPDATE fanpages SET status = ?, enabled = 0, access_token = CASE WHEN ? = 'disconnected' THEN '' ELSE access_token END, updated_at = ? WHERE account_id = ?`)
      .run(status, status, now, String(accountId));

    const res = db.prepare(`UPDATE social_posts SET status = 'paused', last_error = ?, updated_at = ? WHERE fanpage_id IN (${placeholders}) AND status IN ('approved', 'scheduled')`)
      .run(String(reason || 'Kết nối Facebook hết hạn hoặc đã ngắt'), now, ...pageIds);
    return res.changes || 0;
  }

  function markAccountStatus(accountId, status, reason = '', grantedScopes = null) {
    const acc = getSocialAccountSecret(accountId);
    if (!acc) return null;
    const now = Date.now();
    const scopesJson = Array.isArray(grantedScopes) ? JSON.stringify(grantedScopes) : acc.granted_scopes_json;
    db.prepare('UPDATE social_accounts SET status=?, last_error=?, granted_scopes_json=?, updated_at=? WHERE id=?')
      .run(status, String(reason || ''), scopesJson, now, acc.id);
    let pausedCount = 0;
    if (['expired', 'revoked', 'disconnected'].includes(status)) {
      pausedCount = pauseAccountDependencies(acc.id, status, reason);
      logActivity({
        actor: 'system',
        action: `account.${status}`,
        detail: `${acc.name}: ${reason || status}${pausedCount ? ` (tạm dừng ${pausedCount} lịch chờ đăng)` : ''}`,
        level: 'warn',
      });
    }
    return { account: pubAccount(getSocialAccountSecret(acc.id)), pausedPosts: pausedCount };
  }

  function disconnectSocialAccount(accountId, actor = 'director') {
    const acc = getSocialAccountSecret(accountId);
    if (!acc) return { ok: false, error: 'Không tìm thấy tài khoản kết nối.' };
    const now = Date.now();
    db.prepare("UPDATE social_accounts SET status='disconnected', user_access_token='', token_expires_at=0, last_error='', updated_at=? WHERE id=?")
      .run(now, acc.id);
    const pausedPosts = pauseAccountDependencies(acc.id, 'disconnected', 'Tài khoản Facebook đã ngắt kết nối');
    logActivity({
      actor,
      action: 'account.disconnected',
      detail: `Ngắt kết nối Facebook ${acc.name}. Đã tạm dừng ${pausedPosts} bài chờ đăng (lịch sử bài đã đăng được giữ nguyên).`,
      level: 'warn',
    });
    return { ok: true, accounts: listSocialAccounts(), fanpages: listFanpages(), pausedPosts };
  }

  /** Upserts OAuth-synced Facebook Pages for an account and disables pages no longer accessible. */
  function syncAccountFanpages(accountId, accountName, pages = []) {
    const now = Date.now();
    const activePageIds = new Set(pages.map((p) => String(p.pageId)));
    const existingForAcc = db.prepare('SELECT * FROM fanpages WHERE account_id = ?').all(String(accountId));
    for (const row of existingForAcc) {
      if (!activePageIds.has(String(row.page_id))) {
        db.prepare("UPDATE fanpages SET status='revoked', enabled=0, updated_at=? WHERE id=?").run(now, row.id);
      }
    }

    const hasAnyDefault = !!db.prepare('SELECT 1 FROM fanpages WHERE is_default = 1 LIMIT 1').get();
    pages.forEach((p, idx) => {
      const existing = db.prepare("SELECT * FROM fanpages WHERE platform='facebook' AND page_id=? LIMIT 1").get(String(p.pageId));
      const id = existing?.id || `fp-fb-${String(p.pageId).replace(/[^a-zA-Z0-9_-]/g, '')}`;
      const isDefault = existing ? existing.is_default : (!hasAnyDefault && idx === 0 ? 1 : 0);
      if (existing) {
        db.prepare(`
          UPDATE fanpages SET account_id=?, name=?, account_name=?, avatar_url=?, tasks_json=?,
            access_token=?, role_scope='publisher', status='connected', enabled=1, is_default=?, updated_at=?
          WHERE id=?
        `).run(accountId, p.name, accountName, p.avatarUrl || '', JSON.stringify(p.tasks || []), p.accessToken, isDefault, now, id);
      } else {
        db.prepare(`
          INSERT INTO fanpages (id, account_id, name, platform, page_id, account_name, avatar_url, tasks_json, role_scope, access_token,
            api_version, webhook_url, default_tone, default_schedule_days, default_schedule_time, auto_publish_allowed, is_default, enabled, status, created_at, updated_at)
          VALUES (?, ?, ?, 'facebook', ?, ?, ?, ?, 'publisher', ?, 'v21.0', '', '', 'Mon,Wed,Fri', '20:00', 0, ?, 1, 'connected', ?, ?)
        `).run(id, accountId, p.name, String(p.pageId), accountName, p.avatarUrl || '', JSON.stringify(p.tasks || []), p.accessToken, isDefault, now, now);
      }
    });
    return listFanpages().filter((f) => f.accountId === accountId && f.enabled);
  }

  function setDefaultFanpage(id) {
    const cur = getFanpageSecret(id);
    if (!cur) return { ok: false, error: 'Không tìm thấy Fanpage.' };
    const now = Date.now();
    db.prepare('UPDATE fanpages SET is_default = 0').run();
    db.prepare('UPDATE fanpages SET is_default = 1, updated_at = ? WHERE id = ?').run(now, cur.id);
    logActivity({ fanpageId: cur.id, actor: 'director', action: 'fanpage.default_set', detail: `Đặt "${cur.name}" làm Fanpage mặc định.` });
    return { ok: true, fanpages: listFanpages() };
  }

  /* ---------- Competitor Intelligence & Safe Reup Storage ---------- */
  function getCompetitorTokenSecret() {
    const row = db.prepare("SELECT value FROM competitor_config WHERE key = 'apify_token'").get();
    return String(row?.value || process.env.APIFY_API_TOKEN || '').trim();
  }

  function pubCompetitorConfig() {
    const tok = getCompetitorTokenSecret();
    return { apifyConfigured: Boolean(tok), apifyMasked: maskSecret(tok) };
  }

  function saveCompetitorToken(token) {
    const clean = String(token || '').trim();
    const now = Date.now();
    db.prepare(`
      INSERT INTO competitor_config (key, value, updated_at) VALUES ('apify_token', ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `).run(clean, now);
    return pubCompetitorConfig();
  }

  function saveCompetitorPosts(items = []) {
    const now = Date.now();
    const stmt = db.prepare(`
      INSERT INTO competitor_posts (id, source, page_name, post_url, message, media_type, media_url, thumb_url, likes, comments, shares, ads_days, score, ai_note, created_at, scanned_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        page_name=excluded.page_name, post_url=excluded.post_url, message=excluded.message,
        media_type=excluded.media_type, media_url=excluded.media_url, thumb_url=excluded.thumb_url,
        likes=excluded.likes, comments=excluded.comments, shares=excluded.shares,
        ads_days=excluded.ads_days, score=excluded.score, ai_note=CASE WHEN excluded.ai_note != '' THEN excluded.ai_note ELSE competitor_posts.ai_note END,
        scanned_at=excluded.scanned_at
    `);
    for (const p of items) {
      stmt.run(
        String(p.id), String(p.source || 'apify'), String(p.pageName || ''), String(p.postUrl || ''),
        String(p.message || ''), String(p.mediaType || 'text'), String(p.mediaUrl || ''), String(p.thumbUrl || ''),
        Number(p.likes || 0), Number(p.comments || 0), Number(p.shares || 0), Number(p.adsDays || 0),
        Number(p.score || 0), String(p.aiNote || ''), Number(p.createdAt || now), now,
      );
    }
    return listCompetitorPosts();
  }

  function listCompetitorPosts(limit = 30) {
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 30));
    return db.prepare('SELECT * FROM competitor_posts ORDER BY score DESC, scanned_at DESC LIMIT ?').all(safeLimit).map((r) => ({
      id: r.id,
      source: r.source,
      pageName: r.page_name,
      postUrl: r.post_url,
      message: r.message,
      mediaType: r.media_type,
      mediaUrl: r.media_url,
      thumbUrl: r.thumb_url,
      likes: Number(r.likes || 0),
      comments: Number(r.comments || 0),
      shares: Number(r.shares || 0),
      adsDays: Number(r.ads_days || 0),
      score: Number(r.score || 0),
      aiNote: String(r.ai_note || ''),
      createdAt: Number(r.created_at || 0),
      scannedAt: Number(r.scanned_at || 0),
    }));
  }

  function clearCompetitorPosts() {
    db.prepare('DELETE FROM competitor_posts').run();
  }

  function mapReupRow(r) {
    if (!r) return null;
    return {
      id: r.id,
      title: String(r.title || ''),
      videoUrl: String(r.video_url || ''),
      localFile: String(r.local_file || ''),
      sourceAuthor: String(r.source_author || ''),
      sourceUrl: String(r.source_url || ''),
      caption: String(r.caption || ''),
      auditVerdict: String(r.audit_verdict || 'pending'),
      auditReport: String(r.audit_report || ''),
      auditData: safeJson(r.audit_json, {}),
      status: String(r.status || 'draft'),
      fanpageId: String(r.fanpage_id || ''),
      externalPostId: String(r.external_post_id || ''),
      createdAt: Number(r.created_at || 0),
      updatedAt: Number(r.updated_at || 0),
    };
  }

  function listReupDrafts(limit = 30) {
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 30));
    return db.prepare('SELECT * FROM reup_drafts ORDER BY updated_at DESC LIMIT ?').all(safeLimit).map(mapReupRow);
  }

  function getReupDraft(id) {
    return mapReupRow(db.prepare('SELECT * FROM reup_drafts WHERE id = ?').get(String(id || '')));
  }

  function saveReupDraft(input = {}) {
    const now = Date.now();
    const cur = input.id ? getReupDraft(input.id) : null;
    const id = cur?.id || `reup-${now.toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
    const sourceAuthor = String(input.sourceAuthor ?? cur?.sourceAuthor ?? '').trim();
    const sourceUrl = String(input.sourceUrl ?? cur?.sourceUrl ?? '').trim();
    const videoUrl = String(input.videoUrl ?? cur?.videoUrl ?? '').trim();
    const localFile = String(input.localFile ?? cur?.localFile ?? '').trim();
    const caption = String(input.caption ?? cur?.caption ?? '').trim();
    const title = String(input.title ?? cur?.title ?? (sourceAuthor ? `Reup từ ${sourceAuthor}` : 'Video Reup')).trim();
    // Reset audit if source/caption/video changed
    const contentChanged = cur && (
      sourceAuthor !== cur.sourceAuthor
      || sourceUrl !== cur.sourceUrl
      || caption !== cur.caption
      || videoUrl !== cur.videoUrl
      || localFile !== cur.localFile
    );
    const auditVerdict = input.auditVerdict ?? (contentChanged ? 'pending' : (cur?.auditVerdict || 'pending'));
    const auditReport = input.auditReport ?? (contentChanged ? '' : (cur?.auditReport || ''));
    const auditJson = input.auditData ? JSON.stringify(input.auditData) : (contentChanged ? '{}' : JSON.stringify(cur?.auditData || {}));
    const status = String(input.status ?? cur?.status ?? 'draft');
    const fanpageId = String(input.fanpageId ?? cur?.fanpageId ?? '');
    const externalPostId = String(input.externalPostId ?? cur?.externalPostId ?? '');

    if (cur) {
      db.prepare(`
        UPDATE reup_drafts SET title=?, video_url=?, local_file=?, source_author=?, source_url=?, caption=?,
          audit_verdict=?, audit_report=?, audit_json=?, status=?, fanpage_id=?, external_post_id=?, updated_at=?
        WHERE id=?
      `).run(title, videoUrl, localFile, sourceAuthor, sourceUrl, caption, auditVerdict, auditReport, auditJson, status, fanpageId, externalPostId, now, id);
    } else {
      db.prepare(`
        INSERT INTO reup_drafts (id, title, video_url, local_file, source_author, source_url, caption, audit_verdict, audit_report, audit_json, status, fanpage_id, external_post_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, title, videoUrl, localFile, sourceAuthor, sourceUrl, caption, auditVerdict, auditReport, auditJson, status, fanpageId, externalPostId, now, now);
    }
    return getReupDraft(id);
  }

  function deleteReupDraft(id) {
    db.prepare('DELETE FROM reup_drafts WHERE id = ?').run(String(id || ''));
    return { ok: true };
  }

  function close() {
    try { db.close(); } catch { /* ignore */ }
  }

  return {
    dbPath,
    getMetaAppConfigSecret,
    pubMetaAppConfig,
    saveMetaAppConfig,
    listSocialAccounts,
    getSocialAccountSecret,
    saveSocialAccount,
    markAccountStatus,
    disconnectSocialAccount,
    syncAccountFanpages,
    setDefaultFanpage,
    listFanpages,
    getFanpageSecret,
    saveFanpage,
    deleteFanpage,
    getCampaignMeta,
    upsertCampaignMeta,
    listCampaignMetas,
    upsertPosts,
    listPosts,
    getPost,
    updatePost,
    approvePosts,
    rejectPost,
    deletePost,
    acquirePublishLock,
    markPublished,
    markPublishFailed,
    listDueForPublish,
    enqueueCommentJobs,
    listDueCommentJobs,
    markCommentJobSent,
    markCommentJobRetry,
    markCommentJobFailed,
    pauseCommentJobs,
    resumeCommentJobs,
    getNextPendingCommentAt,
    getCommentProgressMap,
    listCommentSeedRuns,
    saveMetrics,
    getMetricsSummary,
    logActivity,
    listLogs,
    getCompetitorTokenSecret,
    pubCompetitorConfig,
    saveCompetitorToken,
    saveCompetitorPosts,
    listCompetitorPosts,
    clearCompetitorPosts,
    listReupDrafts,
    getReupDraft,
    saveReupDraft,
    deleteReupDraft,
    close,
  };
}
