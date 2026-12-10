// Official Meta (Facebook) OAuth 2.0 + Graph API Page Discovery & Permission Health Inspector.
import crypto from 'node:crypto';

export const META_REQUIRED_SCOPES = [
  'pages_show_list',
  'pages_read_engagement',
  'pages_manage_posts',
  'pages_manage_engagement',
  'read_insights',
];

export const META_SCOPE_DESCRIPTIONS = [
  { scope: 'pages_show_list', desc: 'Đọc danh sách Fanpage mà tài khoản quản lý' },
  { scope: 'pages_read_engagement', desc: 'Đọc thông tin cơ bản & tương tác của Fanpage' },
  { scope: 'pages_manage_posts', desc: 'Đăng bài viết / ảnh hợp lệ lên Fanpage được chọn' },
  { scope: 'pages_manage_engagement', desc: 'Tạo & rải bình luận tự động dưới bài viết Fanpage' },
  { scope: 'read_insights', desc: 'Đọc dữ liệu thống kê lượt xem, tiếp cận cho Analytics AI' },
];

function graphBase(version = 'v21.0') {
  return process.env.OFFICE_FB_GRAPH_BASE || `https://graph.facebook.com/${version}`;
}

function oauthDialogBase(version = 'v21.0') {
  return process.env.OFFICE_META_OAUTH_BASE || `https://www.facebook.com/${version}/dialog/oauth`;
}

async function fetchMetaJson(url, opts = {}, timeoutMs = 20_000) {
  const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(timeoutMs) });
  const raw = await res.text();
  let json = null;
  try { json = JSON.parse(raw); } catch { json = null; }
  if (!res.ok) {
    const errObj = json?.error || {};
    const err = new Error(errObj.message || json?.message || raw.slice(0, 240) || `HTTP ${res.status}`);
    err.status = res.status;
    err.code = Number(errObj.code || 0);
    err.subcode = Number(errObj.error_subcode || 0);
    throw err;
  }
  return json || {};
}

/** Manages CSRF OAuth states, Meta OAuth code exchange, token verification, and Graph API Page sync. */
export function createFacebookOAuthManager({ store, rootDir = '', onAccountExpired = null } = {}) {
  // Pending CSRF OAuth state tokens with 10-minute TTL
  const pendingStates = new Map();

  function sweepExpiredStates(now = Date.now()) {
    for (const [st, info] of pendingStates.entries()) {
      if (now - info.createdAt > 10 * 60_000) pendingStates.delete(st);
    }
  }

  function resolveAppConfig(origin = '') {
    const saved = store.getMetaAppConfigSecret({ rootDir });
    const redirectUri = saved.redirectUri || (origin ? `${origin.replace(/\/+$/, '')}/api/social/facebook/callback` : '');
    return {
      ...saved,
      redirectUri,
      requiredScopes: META_REQUIRED_SCOPES,
      scopeDocs: META_SCOPE_DESCRIPTIONS,
    };
  }

  /** Step 1: Creates an official Meta OAuth authorization URL with single-use CSRF state. */
  function createAuthSession({ origin = '', accountId = '' } = {}) {
    sweepExpiredStates();
    const cfg = resolveAppConfig(origin);
    if (!cfg.appId || !cfg.appSecret) {
      return {
        ok: false,
        error: 'Chưa cấu hình Meta App ID và App Secret (META_APP_ID / META_APP_SECRET hoặc nhập ở mục Cấu hình Meta App).',
      };
    }
    const state = crypto.randomBytes(24).toString('hex');
    pendingStates.set(state, {
      createdAt: Date.now(),
      redirectUri: cfg.redirectUri,
      accountId: String(accountId || ''),
    });

    const params = new URLSearchParams({
      client_id: cfg.appId,
      redirect_uri: cfg.redirectUri,
      state,
      scope: META_REQUIRED_SCOPES.join(','),
      response_type: 'code',
      auth_type: 'rerequest',
    });
    return {
      ok: true,
      state,
      url: `${oauthDialogBase(cfg.apiVersion)}?${params.toString()}`,
      redirectUri: cfg.redirectUri,
      requiredScopes: META_REQUIRED_SCOPES,
    };
  }

  /** Syncs managed Fanpages from Meta Graph API (`GET /me/accounts`), keeping only pages with publish/admin access. */
  async function syncAccountFanpages(accountId) {
    const acc = store.getSocialAccountSecret(accountId);
    if (!acc) return { ok: false, error: 'Không tìm thấy tài khoản Facebook.' };
    if (!acc.user_access_token || ['disconnected', 'revoked', 'expired'].includes(acc.status)) {
      return { ok: false, error: 'Tài khoản Facebook chưa kết nối hoặc token đã hết hạn.' };
    }
    if (acc.token_expires_at && acc.token_expires_at <= Date.now()) {
      const reason = 'User Access Token Facebook đã hết hạn. Vui lòng đăng nhập lại.';
      store.markAccountStatus(acc.id, 'expired', reason);
      await onAccountExpired?.(acc.id, reason);
      return { ok: false, expired: true, error: reason };
    }

    const base = graphBase();
    try {
      const data = await fetchMetaJson(
        `${base}/me/accounts?fields=id,name,access_token,tasks,picture{url}&limit=100&access_token=${encodeURIComponent(acc.user_access_token)}`
      );
      const rawPages = Array.isArray(data?.data) ? data.data : [];
      // Filter to pages where the user was actually granted page management/publishing tasks
      const accessible = rawPages.filter((p) => {
        if (!p?.id || !p?.access_token) return false;
        const tasks = Array.isArray(p.tasks) ? p.tasks : [];
        return !tasks.length || tasks.some((t) => ['MANAGE', 'CREATE_CONTENT', 'MODERATE', 'ADVERTISE'].includes(String(t).toUpperCase()));
      });

      const synced = store.syncAccountFanpages(acc.id, acc.name, accessible.map((p) => ({
        pageId: String(p.id),
        name: String(p.name || `Page ${p.id}`),
        accessToken: String(p.access_token || ''),
        avatarUrl: String(p.picture?.data?.url || ''),
        tasks: Array.isArray(p.tasks) ? p.tasks : [],
      })));

      store.logActivity({
        actor: acc.name || 'facebook_oauth',
        action: 'fanpages.synced',
        detail: `Đồng bộ ${synced.length} Fanpage hợp lệ từ tài khoản Facebook ${acc.name}.`,
        level: 'success',
      });
      return { ok: true, fanpages: synced, totalFound: rawPages.length };
    } catch (err) {
      if (err.status === 401 || [190, 102, 10, 200].includes(err.code)) {
        const reason = `Token hoặc quyền Facebook hết hạn/bị thu hồi: ${err.message}`;
        store.markAccountStatus(acc.id, err.code === 190 ? 'expired' : 'revoked', reason);
        await onAccountExpired?.(acc.id, reason);
        return { ok: false, expired: true, error: reason };
      }
      return { ok: false, error: `Không lấy được danh sách Fanpage: ${err.message}` };
    }
  }

  /** Verifies token validity, expiry, and granted Meta scopes (`GET /me` + `/me/permissions`). */
  async function inspectAccountHealth(accountId) {
    const acc = store.getSocialAccountSecret(accountId);
    if (!acc) return { ok: false, error: 'Không tìm thấy tài khoản Facebook.' };
    if (!acc.user_access_token || acc.status === 'disconnected') {
      return { ok: false, error: 'Tài khoản Facebook đang ngắt kết nối.' };
    }
    if (acc.token_expires_at && acc.token_expires_at <= Date.now()) {
      const reason = 'Token Facebook đã hết hạn sử dụng.';
      store.markAccountStatus(acc.id, 'expired', reason);
      await onAccountExpired?.(acc.id, reason);
      return { ok: false, expired: true, error: reason, account: store.listSocialAccounts().find((a) => a.id === acc.id) };
    }

    const base = graphBase();
    try {
      const [me, perms] = await Promise.all([
        fetchMetaJson(`${base}/me?fields=id,name,picture{url}&access_token=${encodeURIComponent(acc.user_access_token)}`),
        fetchMetaJson(`${base}/me/permissions?access_token=${encodeURIComponent(acc.user_access_token)}`),
      ]);
      const granted = (perms?.data || []).filter((p) => p.status === 'granted').map((p) => p.permission);
      const missingPublish = ['pages_show_list', 'pages_manage_posts'].filter((s) => !granted.includes(s));
      if (missingPublish.length) {
        const reason = `Tài khoản thiếu hoặc đã bị thu hồi quyền bắt buộc: ${missingPublish.join(', ')}`;
        store.markAccountStatus(acc.id, 'revoked', reason, granted);
        await onAccountExpired?.(acc.id, reason);
        return { ok: false, revoked: true, error: reason, grantedScopes: granted };
      }

      const updated = store.saveSocialAccount({
        id: acc.id,
        fbUserId: me.id || acc.fb_user_id,
        name: me.name || acc.name,
        avatarUrl: me.picture?.data?.url || acc.avatar_url,
        grantedScopes: granted,
        status: 'connected',
        lastError: '',
      });
      return { ok: true, account: updated, grantedScopes: granted };
    } catch (err) {
      const isAuth = err.status === 401 || [190, 102, 10, 200].includes(err.code);
      if (isAuth) {
        const reason = `Token Facebook không còn hiệu lực: ${err.message}`;
        store.markAccountStatus(acc.id, 'expired', reason);
        await onAccountExpired?.(acc.id, reason);
        return { ok: false, expired: true, error: reason };
      }
      return { ok: false, error: `Không kiểm tra được token: ${err.message}` };
    }
  }

  /** Step 2: Handles the backend OAuth callback: verifies CSRF state, exchanges code -> long-lived token, checks perms, syncs Pages. */
  async function handleOAuthCallback({ code = '', state = '', error = '', errorDescription = '', origin = '' } = {}) {
    sweepExpiredStates();
    const pending = state ? pendingStates.get(String(state)) : null;
    if (state) pendingStates.delete(String(state));

    if (!pending) {
      return { ok: false, csrfError: true, error: 'Phiên xác thực OAuth không hợp lệ hoặc đã hết hạn (CSRF state mismatch).' };
    }

    if (error) {
      const msg = error === 'access_denied'
        ? 'Bạn đã từ chối cấp quyền Facebook cho ứng dụng.'
        : (errorDescription || error);
      store.logActivity({ actor: 'facebook_oauth', action: 'oauth.denied', detail: msg, level: 'warn' });
      return { ok: false, denied: true, error: msg };
    }

    if (!code) {
      return { ok: false, error: 'Thiếu mã xác thực authorization code từ Facebook.' };
    }

    const cfg = resolveAppConfig(origin);
    const redirectUri = pending.redirectUri || cfg.redirectUri;
    const base = graphBase(cfg.apiVersion);

    try {
      // 1. Exchange authorization code for short-lived User Access Token
      const tokUrl = `${base}/oauth/access_token?${new URLSearchParams({
        client_id: cfg.appId,
        redirect_uri: redirectUri,
        client_secret: cfg.appSecret,
        code: String(code),
      }).toString()}`;
      const shortTok = await fetchMetaJson(tokUrl);
      let userToken = String(shortTok.access_token || '');
      let expiresIn = Number(shortTok.expires_in || 0);

      // 2. Upgrade to long-lived (~60 day) User Access Token if supported
      try {
        const longUrl = `${base}/oauth/access_token?${new URLSearchParams({
          grant_type: 'fb_exchange_token',
          client_id: cfg.appId,
          client_secret: cfg.appSecret,
          fb_exchange_token: userToken,
        }).toString()}`;
        const longTok = await fetchMetaJson(longUrl);
        if (longTok?.access_token) {
          userToken = String(longTok.access_token);
          expiresIn = Number(longTok.expires_in || expiresIn || 5_184_000);
        }
      } catch { /* fallback to short-lived token if endpoint doesn't exchange */ }

      // 3. Fetch profile & granted scopes
      const [me, perms] = await Promise.all([
        fetchMetaJson(`${base}/me?fields=id,name,picture{url}&access_token=${encodeURIComponent(userToken)}`),
        fetchMetaJson(`${base}/me/permissions?access_token=${encodeURIComponent(userToken)}`),
      ]);
      const grantedScopes = (perms?.data || []).filter((p) => p.status === 'granted').map((p) => p.permission);
      const tokenExpiresAt = expiresIn > 0 ? Date.now() + expiresIn * 1000 : Date.now() + 60 * 864e5;

      const missing = ['pages_show_list', 'pages_manage_posts'].filter((s) => !grantedScopes.includes(s));
      const status = missing.length ? 'revoked' : 'connected';
      const lastError = missing.length ? `Thiếu quyền bắt buộc: ${missing.join(', ')}` : '';

      const account = store.saveSocialAccount({
        id: pending.accountId || `fb-${me.id || Date.now().toString(36)}`,
        provider: 'facebook',
        fbUserId: String(me.id || ''),
        name: String(me.name || `Facebook User ${me.id || ''}`),
        avatarUrl: String(me.picture?.data?.url || ''),
        userAccessToken: userToken,
        tokenExpiresAt,
        grantedScopes,
        status,
        lastError,
      });

      let fanpages = [];
      if (status === 'connected') {
        const syncRes = await syncAccountFanpages(account.id);
        fanpages = syncRes.fanpages || [];
      }

      store.logActivity({
        actor: account.name,
        action: 'oauth.connected',
        detail: status === 'connected'
          ? `Kết nối Facebook thành công (${account.name}), đồng bộ ${fanpages.length} Fanpage.`
          : `Kết nối Facebook thiếu quyền: ${lastError}`,
        level: status === 'connected' ? 'success' : 'warn',
      });

      return { ok: status === 'connected', account, fanpages, error: lastError };
    } catch (err) {
      store.logActivity({ actor: 'facebook_oauth', action: 'oauth.error', detail: err.message, level: 'error' });
      return { ok: false, error: `Lỗi xác thực Facebook OAuth: ${err.message}` };
    }
  }

  return {
    resolveAppConfig,
    createAuthSession,
    handleOAuthCallback,
    syncAccountFanpages,
    inspectAccountHealth,
  };
}
