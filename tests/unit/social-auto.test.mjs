import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createMarketingAgency } from '../../server/marketing/agency.mjs';
import { createSocialStore } from '../../server/social/store.mjs';
import { dispatchToOfficialApi } from '../../server/social/publisher.mjs';
import { buildSocialPostsFromDeliverables, checkProductIntegrity } from '../../server/social/parser.mjs';

function makeSessFactory() {
  return (key) => ({
    id: `id-${key}`,
    key,
    name: '',
    cwd: '',
    desk: -1,
    status: 'rest',
    busy: false,
    counts: { read: 0, edit: 0, cmd: 0, web: 0 },
    subs: {},
    last: null,
  });
}

test('SQLite social store persists Fanpages, masks tokens, checks permissions, and prevents duplicate publish', async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'social-store-test-'));
  let store = createSocialStore(dir);
  try {
    assert.equal(fs.existsSync(path.join(dir, 'social-auto.sqlite')), true);

    const fp1 = store.saveFanpage({
      name: 'Shop Gia Dụng VIP',
      platform: 'facebook',
      pageId: '10011223344',
      accountName: 'Admin Quy',
      roleScope: 'publisher',
      accessToken: 'EAABsbCS1iHgBA_secret_token_9999',
      defaultScheduleDays: 'Mon,Wed,Fri',
      defaultScheduleTime: '20:30',
      autoPublishAllowed: true,
    });
    assert.equal(fp1.ok, true);
    assert.equal(fp1.fanpage.hasToken, true);
    assert.match(fp1.fanpage.tokenMasked, /^EAAB••••/);
    assert.equal('accessToken' in fp1.fanpage, false);
    assert.equal(fp1.fanpage.canPublish, true);

    const fpEditor = store.saveFanpage({
      name: 'Page Chờ Duyệt',
      platform: 'facebook',
      pageId: '999888',
      roleScope: 'editor',
      accessToken: 'tok-editor-1234',
      autoPublishAllowed: true,
    });
    assert.equal(fpEditor.fanpage.canPublish, false);
    assert.equal(fpEditor.fanpage.autoPublishAllowed, false);

    store.close();
    store = createSocialStore(dir);
    assert.equal(store.listFanpages().length, 2);

    const [p] = store.upsertPosts('camp-1', [{
      fanpageId: fp1.fanpage.id,
      platform: 'facebook',
      postCode: 'POST-01',
      title: 'Test Dedup',
      body: 'Nội dung bán hàng',
      status: 'scheduled',
      scheduledAt: Date.now() - 1000,
    }]);
    const lock1 = store.acquirePublishLock(p.id);
    assert.equal(lock1.ok, true);
    const lockWhileBusy = store.acquirePublishLock(p.id);
    assert.equal(lockWhileBusy.ok, false);

    store.markPublished(p.id, { externalPostId: '10011223344_777' });
    const lockAfter = store.acquirePublishLock(p.id);
    assert.equal(lockAfter.ok, false);
    assert.match(lockAfter.error, /chống đăng trùng/);

    const hookAuto = store.saveFanpage({
      name: '',
      platform: 'webhook',
      pageId: '924401704089759',
      webhookUrl: 'https://hook.eu1.make.com/testwebhook123',
      roleScope: 'publisher',
    });
    assert.equal(hookAuto.ok, true);
    assert.equal(hookAuto.fanpage.name, 'Make Webhook (924401704089759)');
    assert.equal(hookAuto.fanpage.hasToken, true);

    const [pEarly] = store.upsertPosts('camp-1', [{
      fanpageId: hookAuto.fanpage.id,
      platform: 'webhook',
      postCode: 'POST-02',
      title: 'Early Future Post',
      body: 'Bài đăng trước lịch dự kiến',
      status: 'scheduled',
      scheduledAt: Date.now() + 24 * 60 * 60_000,
    }]);
    const earlyRes = store.markPublished(pEarly.id, { externalPostId: `webhook-${Date.now()}` });
    assert.equal(earlyRes.publishedEarly, true);
    assert.equal(earlyRes.fbConfirmed, false);

    const [pOnTime] = store.upsertPosts('camp-1', [{
      fanpageId: fp1.fanpage.id,
      platform: 'facebook',
      postCode: 'POST-03',
      title: 'Confirmed Post',
      body: 'Bài đăng đúng lịch xác nhận FB',
      status: 'scheduled',
      scheduledAt: Date.now() - 1000,
    }]);
    const okRes = store.markPublished(pOnTime.id, { externalPostId: '10011223344_999' });
    assert.equal(okRes.publishedEarly, false);
    assert.equal(okRes.fbConfirmed, true);
  } finally {
    store.close();
    await fsp.rm(dir, { recursive: true, force: true });
  }
});

test('Product price integrity guard detects mismatch without mutating source data', () => {
  const companyData = '## KHO SẢN PHẨM\n- Đai xoay eo 360: Giá niêm yết 249.000đ';
  assert.deepEqual(checkProductIntegrity('Đặt mua hôm nay chỉ 249.000đ freeship', companyData), []);
  const bad = checkProductIntegrity('Giảm sốc còn 129.000đ duy nhất hôm nay', companyData);
  assert.equal(bad.length, 1);
  assert.match(bad[0], /129\.000đ/);
});

test('Section-8 full acceptance: Meta OAuth + CSRF + Pages sync + schedule gate + Graph API publish + expiry/disconnect safety', async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'social-oauth-e2e-'));
  const publishedRequests = [];
  let failNextWith503 = false;
  let tokenExpiredMode = false;

  // Local HTTP server acting as official Meta OAuth + Facebook Graph API v21.0
  const mockGraph = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const rawBody = Buffer.concat(chunks).toString('utf8');

      if (req.method === 'GET' && reqUrl.pathname === '/v21.0/oauth/access_token') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        if (reqUrl.searchParams.get('grant_type') === 'fb_exchange_token') {
          res.end(JSON.stringify({ access_token: 'EAAG-long-lived-user-token', expires_in: 5184000 }));
        } else {
          res.end(JSON.stringify({ access_token: 'EAAG-short-user-token', expires_in: 3600 }));
        }
        return;
      }

      if (tokenExpiredMode && reqUrl.pathname !== '/v21.0/oauth/access_token') {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'Session has expired on Monday.', code: 190 } }));
        return;
      }

      if (req.method === 'GET' && reqUrl.pathname === '/v21.0/me') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          id: 'fb-user-999',
          name: 'Cao Quy Admin',
          picture: { data: { url: 'https://example.com/user-avatar.jpg' } },
        }));
        return;
      }

      if (req.method === 'GET' && reqUrl.pathname === '/v21.0/me/permissions') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          data: [
            { permission: 'pages_show_list', status: 'granted' },
            { permission: 'pages_read_engagement', status: 'granted' },
            { permission: 'pages_manage_posts', status: 'granted' },
            { permission: 'read_insights', status: 'granted' },
          ],
        }));
        return;
      }

      if (req.method === 'GET' && reqUrl.pathname === '/v21.0/me/accounts') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          data: [
            {
              id: '555111',
              name: 'Page Chính Shop Xoay Eo',
              access_token: 'EAAG-page-token-555111',
              tasks: ['MANAGE', 'CREATE_CONTENT'],
              picture: { data: { url: 'https://example.com/p1.jpg' } },
            },
            {
              id: '555222',
              name: 'Page Phụ Gia Dụng',
              access_token: 'EAAG-page-token-555222',
              tasks: ['CREATE_CONTENT'],
              picture: { data: { url: 'https://example.com/p2.jpg' } },
            },
            {
              id: '555999',
              name: 'Page Không Có Quyền Đăng',
              access_token: 'EAAG-page-token-readonly',
              tasks: ['ANALYZE'], // insufficient to publish/manage content
            },
          ],
        }));
        return;
      }

      if (req.method === 'POST' && reqUrl.pathname.endsWith('/feed')) {
        if (failNextWith503) {
          failNextWith503 = false;
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: { message: 'Temporary Graph API outage' } }));
          return;
        }
        publishedRequests.push({ url: reqUrl.pathname, body: new URLSearchParams(rawBody) });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: `555111_${publishedRequests.length}` }));
        return;
      }

      if (req.method === 'GET' && reqUrl.pathname.includes('/insights')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          data: [
            { name: 'post_impressions', values: [{ value: 1850 }] },
            { name: 'post_impressions_unique', values: [{ value: 1420 }] },
            { name: 'post_clicks', values: [{ value: 94 }] },
          ],
        }));
        return;
      }

      if (req.method === 'GET' && reqUrl.searchParams.get('fields')?.includes('likes')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          likes: { summary: { total_count: 68 } },
          comments: { summary: { total_count: 14 } },
          shares: { count: 9 },
        }));
        return;
      }

      res.writeHead(404).end('{}');
    });
  });

  await new Promise((resolve) => mockGraph.listen(0, '127.0.0.1', resolve));
  const { port } = mockGraph.address();
  const prevBase = process.env.OFFICE_FB_GRAPH_BASE;
  process.env.OFFICE_FB_GRAPH_BASE = `http://127.0.0.1:${port}/v21.0`;

  let agency = null;
  try {
    agency = createMarketingAgency({
      rootDir: dir,
      dataDir: path.join(dir, 'data'),
      sessions: new Map(),
      newSession: makeSessFactory(),
      pub: (s) => s,
      broadcast: () => {},
      chat: { say: () => {}, system: () => {} },
      pushFeed: () => {},
      stats: { prompts: 0 },
    });
    agency.init({ startScheduler: false });

    // Gate check: cannot create schedule before Facebook OAuth login
    const schedBlocked = await agency.createSchedule({
      division: 'social-auto',
      deptId: 'all',
      title: 'Lịch chưa kết nối',
      prompt: 'Tự đăng hàng ngày',
    });
    assert.equal(schedBlocked.ok, false);

    // Configure Meta App credentials cleanly (App Secret never leaked in public response)
    const appSave = agency.saveMetaApp({ appId: '987654321', appSecret: 'super-secret-meta-key-xyz' });
    assert.equal(appSave.ok, true);
    assert.equal(appSave.metaApp.appId, '987654321');
    assert.equal(appSave.metaApp.hasAppSecret, true);
    assert.equal('appSecret' in appSave.metaApp, false);

    // Step 1: Build OAuth URL with CSRF state & minimal scopes
    const authRes = agency.createFacebookAuthUrl({ origin: 'http://localhost:4310' });
    assert.equal(authRes.ok, true);
    assert.match(authRes.url, /pages_show_list/);
    assert.match(authRes.url, /pages_manage_posts/);

    // Security checks: bad CSRF state rejected; user denial handled cleanly
    const badCsrf = await agency.handleFacebookCallback({ code: 'abc', state: 'invalid-csrf' });
    assert.equal(badCsrf.ok, false);
    assert.equal(badCsrf.csrfError, true);

    const authForDeny = agency.createFacebookAuthUrl({ origin: 'http://localhost:4310' });
    const denied = await agency.handleFacebookCallback({ error: 'access_denied', state: authForDeny.state });
    assert.equal(denied.ok, false);
    assert.equal(denied.denied, true);

    // Step 2 & 3: Successful OAuth callback exchanges token -> fetches profile/perms -> syncs Pages (excluding ANALYZE-only page)
    const cbRes = await agency.handleFacebookCallback({ code: 'valid-oauth-code', state: authRes.state, origin: 'http://localhost:4310' });
    assert.equal(cbRes.ok, true);
    assert.equal(cbRes.account.status, 'connected');
    assert.equal(cbRes.account.name, 'Cao Quy Admin');
    assert.equal('userAccessToken' in cbRes.account, false);
    assert.equal(cbRes.fanpages.length, 2); // excludes Page 555999 (ANALYZE only)
    assert.equal(cbRes.fanpages[0].avatarUrl, 'https://example.com/p1.jpg');

    const [fp1, fp2] = cbRes.fanpages;
    const defRes = agency.setDefaultFanpage(fp2.id);
    assert.equal(defRes.fanpages.find((f) => f.id === fp2.id).isDefault, true);

    // Step 4 & 5: Create recurring schedule & 14-field campaign tied to connected account & Fanpages
    const schOk = await agency.createSchedule({
      division: 'social-auto',
      accountId: cbRes.account.id,
      fanpageIds: [fp1.id],
      deptId: 'all',
      title: 'Lịch mỗi sáng Page Chính',
      cadence: 'daily',
      time: '08:00',
      prompt: 'Tự tạo và đăng bài chuẩn SEO mỗi sáng.',
    });
    assert.equal(schOk.ok, true);

    const created = await agency.createCampaign({
      division: 'social-auto',
      accountId: cbRes.account.id,
      defaultFanpageId: fp2.id,
      fanpageIds: [fp1.id, fp2.id],
      postingMode: 'schedule',
      title: 'Chiến dịch OAuth Đa Fanpage',
      product: 'Đai xoay eo 360',
      postCount: 2,
      seoKeywords: 'đai xoay eo, tập eo tại nhà',
      ctaLink: 'https://shop.example.com/xoay-eo',
      approvalMode: 'manual',
    });
    assert.equal(created.ok, true);
    const cid = created.campaign.id;

    // Wait for Lead -> Research -> Content+Design -> QC
    const qcDeadline = Date.now() + 14_000;
    while (Date.now() < qcDeadline) {
      const c = agency.getState().campaigns.find((x) => x.id === cid);
      if (c.departments.auto_qc.status === 'pending_review' && c.departments.auto_lead.status === 'pending_review') break;
      await new Promise((r) => setTimeout(r, 150));
    }

    // Analytics strictly blocked until published!
    const preGate = agency.getState().campaigns.find((x) => x.id === cid);
    assert.equal(preGate.departments.auto_scheduler.status, 'queued');
    assert.equal(preGate.departments.auto_analytics.status, 'queued');

    const queuedPosts = agency.getSocialState().posts.filter((p) => p.campaignId === cid);
    assert.equal(queuedPosts.length, 4); // 2 posts * 2 synced fanpages
    const postFp1 = queuedPosts.find((p) => p.fanpageId === fp1.id);
    const postFp2 = queuedPosts.find((p) => p.fanpageId === fp2.id);

    // Approve both posts -> Scheduler runs, Analytics still waits for publish
    await agency.approveSocialPosts({ postIds: [postFp1.id, postFp2.id] });
    assert.equal(agency.getState().campaigns.find((x) => x.id === cid).departments.auto_scheduler.status, 'pending_review');
    assert.equal(agency.getState().campaigns.find((x) => x.id === cid).departments.auto_analytics.status, 'queued');

    // Step 6 & 7: Controlled 503 retry then official Graph API publish + anti-duplicate + metrics + Analytics -> CEO Report
    failNextWith503 = true;
    const transient = await agency.publishPostNow(postFp1.id);
    assert.equal(transient.ok, false);
    assert.ok(transient.post.nextRetryAt > Date.now());

    const pubRes = await agency.retrySocialPost(postFp1.id);
    assert.equal(pubRes.ok, true);
    assert.equal(pubRes.post.externalPostId, '555111_1');

    const dupAttempt = await agency.publishPostNow(postFp1.id);
    assert.equal(dupAttempt.ok, false);
    assert.equal(publishedRequests.length, 1);

    const mRes = await agency.syncPostMetrics({ postId: postFp1.id });
    assert.equal(mRes.ok, true);
    assert.equal(mRes.metrics.impressions, 1850);

    const doneDeadline = Date.now() + 8000;
    while (Date.now() < doneDeadline) {
      if (fs.existsSync(path.join(dir, 'campaigns', cid, '07-ceo-report.md'))) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.equal(fs.existsSync(path.join(dir, 'campaigns', cid, '07-ceo-report.md')), true);

    // Step 8: Simulate expired/revoked Facebook token -> auto-pauses scheduled posts & recurring schedules, preserves published history!
    tokenExpiredMode = true;
    const healthFail = await agency.checkFacebookAccount(cbRes.account.id);
    assert.equal(healthFail.ok, false);
    assert.equal(healthFail.expired, true);

    const stateAfterExpiry = agency.getState();
    assert.equal(stateAfterExpiry.social.accounts[0].status, 'expired');
    assert.equal(stateAfterExpiry.schedules.find((s) => s.id === schOk.schedule.id).enabled, false);
    assert.equal(stateAfterExpiry.social.posts.find((p) => p.id === postFp2.id).status, 'paused');
    // Published history MUST remain intact!
    assert.equal(stateAfterExpiry.social.posts.find((p) => p.id === postFp1.id).status, 'published');
  } finally {
    if (prevBase === undefined) delete process.env.OFFICE_FB_GRAPH_BASE;
    else process.env.OFFICE_FB_GRAPH_BASE = prevBase;
    agency?.close();
    await new Promise((resolve) => mockGraph.close(resolve));
    await fsp.rm(dir, { recursive: true, force: true });
  }
});

test('Product catalog parser attaches real product image URLs automatically to parsed posts', () => {
  const companyDataMd = [
    '| Mã SKU | Tên sản phẩm | Giá bán (đ) | Giá vốn (đ) | Tồn kho | Phân loại / Điểm nổi bật | Ảnh thật (URL) |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    '| SP-01 | Lạp xưởng thịt heo | 79.000 | 55.000 | 100 | Chiên hoặc hấp ăn liền | https://cdn.example.com/lap-xuong.jpg |',
  ].join('\n');
  const contentMd = '## [POST-01] Lạp xưởng ngon\nGiờ mà ăn Lạp xưởng thịt heo ta nói ngon nhứt nách #79k';
  const rows = buildSocialPostsFromDeliverables({
    campaign: { id: 'camp-img', title: 'Shop Post', product: 'Lạp xưởng thịt heo' },
    contentMd,
    companyDataMd,
  });
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].mediaUrls, ['https://cdn.example.com/lap-xuong.jpg']);
  assert.equal(rows[0].postStyle, 'photo');
});

test('Gói 2: Clearance color_comments posts persist style/comments and dispatch imageUrl + comments[] to Make webhook', async () => {
  const received = [];
  const srv = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; });
    req.on('end', () => {
      try { received.push(JSON.parse(raw)); } catch { received.push(raw); }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ postId: '924401704089759_888999', url: 'https://facebook.com/924401704089759_888999' }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const { port } = srv.address();
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'social-pkg2-'));
  const store = createSocialStore(dir);
  try {
    const companyDataMd = [
      '| Mã SKU | Tên sản phẩm | Giá bán (đ) | Giá vốn (đ) | Tồn kho | Phân loại / Điểm nổi bật | Ảnh thật (URL) |',
      '| --- | --- | --- | --- | --- | --- | --- |',
      '| SP-01 | Túi thơm | 19k/2túi | 9.000 | 100 | Thơm dịu | https://cdn.example.com/tui-thom.jpg |',
      '| SP-02 | Gối công thái học | 75k | 45.000 | 50 | Êm cổ | https://cdn.example.com/goi.jpg |',
    ].join('\n');
    const built = buildSocialPostsFromDeliverables({
      campaign: { id: 'camp-clr', title: 'Xả kho', product: 'Toàn bộ kho', contentType: 'Bài Xả kho nền nổi + Kêu gọi xem bình luận' },
      contentMd: '## [POST-01] Xả kho\nHôm nay em xả hết kho 10-20-30k, xem chi tiết dưới cmt!!',
      companyDataMd,
    });
    assert.equal(built[0].postStyle, 'color_comments');
    assert.equal(built[0].bgColor, '#D80027');
    assert.equal(built[0].comments.length, 2);
    assert.equal(built[0].comments[0].imageUrl, 'https://cdn.example.com/tui-thom.jpg');

    const [saved] = store.upsertPosts('camp-clr', built);
    const upd = store.updatePost(saved.id, {
      mediaUrls: ['https://cdn.example.com/cover-red.jpg'],
      comments: [{ text: 'Túi thơm 19k/2túi', imageUrl: 'https://cdn.example.com/tui-thom.jpg' }],
    });
    assert.equal(upd.ok, true);
    assert.equal(upd.post.comments.length, 1);

    const fp = store.saveFanpage({
      name: 'THU BÙI SHOP Make',
      platform: 'webhook',
      pageId: '924401704089759',
      webhookUrl: `http://127.0.0.1:${port}/make-hook`,
    });
    const fpSecret = store.getFanpageSecret(fp.fanpage.id);
    const res = await dispatchToOfficialApi({ post: upd.post, fanpage: fpSecret });
    assert.equal(res.externalPostId, '924401704089759_888999');
    assert.equal(received.length, 1);
    assert.equal(received[0].imageUrl, 'https://cdn.example.com/cover-red.jpg');
    assert.equal(received[0].hasImage, true);
    assert.equal(received[0].postStyle, 'color_comments');
    assert.equal(received[0].bgColor, '#D80027');
    assert.equal(received[0].commentCount, 1);
    assert.deepEqual(received[0].comments, [{ index: 1, text: 'Túi thơm 19k/2túi', imageUrl: 'https://cdn.example.com/tui-thom.jpg' }]);
  } finally {
    store.close();
    await new Promise((r) => srv.close(r));
    await fsp.rm(dir, { recursive: true, force: true });
  }
});

test('Recurring schedule persists postStyle (photo / color_comments / text) and parser honors explicit style', async () => {
  const companyDataMd = [
    '| Mã SKU | Tên sản phẩm | Giá bán (đ) | Bán theo | Giá vốn (đ) | Tồn kho | Phân loại / Điểm nổi bật | Ảnh thật (URL) | Link SP |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    '| SP-01 | Lạp xưởng thịt heo | 79k | 1 bịch | 55k | 100 | Ngon nhứt nách | https://cdn.example.com/lx.jpg | https://shopee.vn/lx |',
  ].join('\n');
  const contentMd = '## [POST-01] Lạp xưởng ngon\nGiờ mà ăn Lạp xưởng thịt heo ta nói ngon nhứt nách #79k';

  const photoRows = buildSocialPostsFromDeliverables({
    campaign: { id: 'c1', title: 'P', product: 'Lạp xưởng thịt heo', postStyle: 'photo' },
    contentMd,
    companyDataMd,
  });
  assert.equal(photoRows[0].postStyle, 'photo');
  assert.deepEqual(photoRows[0].mediaUrls, ['https://cdn.example.com/lx.jpg']);

  const clrRows = buildSocialPostsFromDeliverables({
    campaign: { id: 'c2', title: 'C', product: 'Lạp xưởng thịt heo', postStyle: 'color_comments', bgColor: '#1D4ED8' },
    contentMd,
    companyDataMd,
  });
  assert.equal(clrRows[0].postStyle, 'color_comments');
  assert.equal(clrRows[0].bgColor, '#1D4ED8');
  assert.equal(clrRows[0].comments.length, 1);
  assert.match(clrRows[0].comments[0].text, /1 bịch/);
  assert.match(clrRows[0].comments[0].text, /https:\/\/shopee\.vn\/lx/);
  assert.deepEqual(clrRows[0].mediaUrls, []);

  const txtRows = buildSocialPostsFromDeliverables({
    campaign: { id: 'c3', title: 'T', product: 'Lạp xưởng thịt heo', postStyle: 'text' },
    contentMd,
    companyDataMd,
  });
  assert.equal(txtRows[0].postStyle, 'text');
  assert.deepEqual(txtRows[0].mediaUrls, []);

  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'social-sch-style-'));
  let agency = null;
  try {
    agency = createMarketingAgency({
      rootDir: dir,
      dataDir: path.join(dir, 'data'),
      sessions: new Map(),
      newSession: makeSessFactory(),
      pub: (s) => s,
      broadcast: () => {},
      chat: { say: () => {}, system: () => {} },
      pushFeed: () => {},
      stats: { prompts: 0 },
    });
    agency.init({ startScheduler: false });
    const fp = agency.saveFanpage({
      name: 'Make Webhook',
      platform: 'webhook',
      webhookUrl: 'https://hook.eu1.make.com/demo',
    });
    const sch = await agency.createSchedule({
      division: 'social-auto',
      fanpageIds: [fp.fanpage.id],
      deptId: 'all',
      title: 'Lịch Xả Kho Chiều',
      postStyle: 'color_comments',
      bgColor: '#7C3AED',
      cadence: 'daily',
      time: '17:00',
      prompt: 'Tự đăng xả kho ngắn mỗi chiều',
    });
    assert.equal(sch.ok, true);
    assert.equal(sch.schedule.postStyle, 'color_comments');
    assert.equal(sch.schedule.bgColor, '#7C3AED');

    const varsRes = await agency.generatePostVariants({
      postStyle: 'color_comments',
      idea: 'Xả kho cuối tuần',
      seoKeywords: 'xả kho, giá rẻ',
      fanpageName: 'THU BÙI SHOP',
    });
    assert.equal(varsRes.ok, true);
    assert.equal(varsRes.variants.length, 3);
    assert.ok(varsRes.variants.every((v) => v.body && v.angle && /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(v.body)));

    const run = await agency.runScheduleNow(sch.schedule.id);
    assert.equal(run.ok, true);
    assert.equal(run.campaign.postStyle, 'color_comments');
    assert.equal(run.campaign.bgColor, '#7C3AED');

    const dl = Date.now() + 12_000;
    while (Date.now() < dl) {
      const c = agency.getState().campaigns.find((x) => x.id === run.campaign.id);
      if (c?.departments?.auto_qc?.status === 'pending_review' && c?.departments?.auto_lead?.status === 'pending_review') break;
      await new Promise((r) => setTimeout(r, 150));
    }
    const createdPosts = agency.getSocialState().posts.filter((p) => p.campaignId === run.campaign.id);
    assert.ok(createdPosts.length >= 1);
    assert.equal(createdPosts[0].postStyle, 'color_comments');
    assert.equal(createdPosts[0].bgColor, '#7C3AED');
    assert.deepEqual(createdPosts[0].mediaUrls, []);

    const cancelRes = agency.deleteSocialPost(createdPosts[0].id);
    assert.equal(cancelRes.ok, true);
    assert.equal(agency.getSocialState().posts.some((p) => p.id === createdPosts[0].id), false);

    // Direct 1-click publish from wizard ("Chạy ngay bây giờ")
    const directPayloads = [];
    const srvDirect = http.createServer((req, res) => {
      let raw = '';
      req.on('data', (d) => { raw += d; });
      req.on('end', () => {
        try { directPayloads.push(JSON.parse(raw)); } catch { directPayloads.push(raw); }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ postId: '924401704089759_112233' }));
      });
    });
    await new Promise((r) => srvDirect.listen(0, '127.0.0.1', r));
    try {
      const fpDirect = agency.saveFanpage({
        name: 'Direct Webhook',
        platform: 'webhook',
        webhookUrl: `http://127.0.0.1:${srvDirect.address().port}/hook`,
      });
      const directRes = await agency.publishDirectFromWizard({
        fanpageIds: [fpDirect.fanpage.id],
        postStyle: 'photo',
        product: 'Lạp xưởng thịt heo',
        mediaSpec: 'https://cdn.example.com/lx-direct.jpg',
        seedComments: true,
        commentProducts: [{ name: 'Túi thơm', price: '19k', unit: '2 túi', link: 'https://shopee.vn/tt' }],
        prompt: 'Lạp xưởng thơm ngon',
      });
      assert.equal(directRes.ok, true);
      assert.equal(directRes.publishedCount, 1);
      assert.equal(directPayloads.length, 1);
      assert.equal(directPayloads[0].imageUrl, 'https://cdn.example.com/lx-direct.jpg');
      assert.equal(directPayloads[0].commentCount, 1);

      const directFromSch = await agency.publishDirectFromWizard({ scheduleId: sch.schedule.id });
      assert.equal(directFromSch.publishedCount >= 0, true);
    } finally {
      await new Promise((r) => srvDirect.close(r));
    }
  } finally {
    agency?.close?.();
    await fsp.rm(dir, { recursive: true, force: true });
  }
});

test('80-product comment seeding preserves all items and drips slowly to Facebook with spam-block auto-pause', async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'social-80-drip-'));
  const postedComments = [];
  let triggerSpamBlockOnCount = 0;

  const mockGraph = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const rawBody = Buffer.concat(chunks).toString('utf8');
      if (req.method === 'POST' && reqUrl.pathname.endsWith('/feed')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: '999000_12345' }));
        return;
      }
      if (req.method === 'POST' && reqUrl.pathname.endsWith('/comments')) {
        if (triggerSpamBlockOnCount > 0 && postedComments.length >= triggerSpamBlockOnCount) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: { message: 'Temporarily blocked from performing this action.', code: 368 } }));
          return;
        }
        const params = new URLSearchParams(rawBody);
        postedComments.push({ message: params.get('message') || '', time: Date.now() });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: `cmt_${postedComments.length}` }));
        return;
      }
      res.writeHead(404).end('{}');
    });
  });

  await new Promise((r) => mockGraph.listen(0, '127.0.0.1', r));
  const { port } = mockGraph.address();
  const prevBase = process.env.OFFICE_FB_GRAPH_BASE;
  process.env.OFFICE_FB_GRAPH_BASE = `http://127.0.0.1:${port}/v21.0`;

  let agency = null;
  try {
    agency = createMarketingAgency({
      rootDir: dir,
      dataDir: path.join(dir, 'data'),
      sessions: new Map(),
      newSession: makeSessFactory(),
      pub: (s) => s,
      broadcast: () => {},
      chat: { say: () => {}, system: () => {} },
      pushFeed: () => {},
      stats: { prompts: 0 },
      commentPacing: {
        initialDelayMs: 5,
        minDelayMs: 10,
        maxDelayMs: 15,
        batchSize: 10,
        batchPauseMinMs: 20,
        batchPauseMaxMs: 25,
      },
    });
    agency.init({ startScheduler: false });

    const fp = agency.saveFanpage({
      name: 'Page Test 80 SP',
      platform: 'facebook',
      pageId: '999000',
      accessToken: 'EAAG-test-token-80',
      roleScope: 'publisher',
    });
    assert.equal(fp.ok, true);

    const eightyProducts = Array.from({ length: 80 }, (_, idx) => ({
      name: `Sản phẩm ${String(idx + 1).padStart(2, '0')}`,
      price: `${20 + idx}.000`,
      unit: 'cái',
      link: `https://shopee.vn/sp-${idx + 1}`,
    }));

    const pubRes = await agency.publishDirectFromWizard({
      fanpageIds: [fp.fanpage.id],
      postStyle: 'text',
      seedComments: true,
      commentProducts: eightyProducts,
      prompt: 'Bài đăng test rải 80 bình luận từ từ',
      body: 'Bài đăng test rải 80 bình luận từ từ',
      useExactBody: true,
    });

    assert.equal(pubRes.ok, true);
    assert.equal(pubRes.publishedCount, 1);
    // Main post returns immediately while all 80 comments are queued safely in background!
    assert.equal(pubRes.queuedCommentsCount, 80);
    assert.equal(postedComments.length, 0);

    const createdPost = pubRes.social.posts.find((p) => p.externalPostId === '999000_12345');
    assert.ok(createdPost);
    assert.equal(createdPost.comments.length, 80);
    assert.equal(createdPost.commentProgress.total, 80);
    assert.equal(createdPost.commentProgress.pending, 80);
    assert.equal(createdPost.commentProgress.sent, 0);

    // Even if we pass a far-future timestamp, each tick sends at most 1 comment per Fanpage to prevent bursts.
    let fakeNow = Date.now() + 1_000_000;
    for (let step = 0; step < 5; step++) {
      await agency.processCommentQueue(fakeNow);
      fakeNow += 100;
    }
    assert.equal(postedComments.length, 5);
    assert.match(postedComments[0].message, /Sản phẩm 01/);
    assert.match(postedComments[4].message, /Sản phẩm 05/);

    // Simulate Facebook spam-block (code 368) on the 6th comment -> must immediately auto-pause remaining 75!
    triggerSpamBlockOnCount = 5;
    await agency.processCommentQueue(fakeNow);
    assert.equal(postedComments.length, 5);

    const pausedPost = agency.getSocialState().posts.find((p) => p.id === createdPost.id);
    assert.equal(pausedPost.commentProgress.sent, 5);
    assert.equal(pausedPost.commentProgress.pending, 0);
    assert.equal(pausedPost.commentProgress.paused, 75);
    assert.match(pausedPost.commentProgress.lastError, /368/);

    // Clear spam block, resume, and verify remaining 75 comments finish cleanly.
    triggerSpamBlockOnCount = 0;
    const resumed = agency.resumePostComments(createdPost.id);
    assert.equal(resumed.ok, true);
    assert.equal(resumed.resumedCount, 75);

    fakeNow = Date.now() + 10_000;
    for (let i = 0; i < 80; i++) {
      await agency.processCommentQueue(fakeNow);
      fakeNow += 50;
    }
    assert.equal(postedComments.length, 80);
    assert.match(postedComments[79].message, /Sản phẩm 80/);

    const finalPost = agency.getSocialState().posts.find((p) => p.id === createdPost.id);
    assert.equal(finalPost.commentProgress.sent, 80);
    assert.equal(finalPost.commentProgress.pending, 0);
    assert.equal(finalPost.commentProgress.paused, 0);
    assert.equal(finalPost.commentProgress.failed, 0);
  } finally {
    if (prevBase === undefined) delete process.env.OFFICE_FB_GRAPH_BASE;
    else process.env.OFFICE_FB_GRAPH_BASE = prevBase;
    agency?.close?.();
    await new Promise((r) => mockGraph.close(r));
    await fsp.rm(dir, { recursive: true, force: true });
  }
});
