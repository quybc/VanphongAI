import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DIVISIONS, MARKETING_DEPTS, SOCIAL_AUTO_DEPTS, buildDeptPrompt } from '../../server/marketing/departments.mjs';
import { createLlmConfig, maskKey, normalizeOpenaiBaseUrl } from '../../server/marketing/llm.mjs';
import { createMarketingAgency } from '../../server/marketing/agency.mjs';
import { createSocialStore } from '../../server/social/store.mjs';
import { buildDeptSkillsContext, cleanSkillText, listMarketingSkills } from '../../server/marketing/skills.mjs';
import { getBrainStats, retrieveBrainContext } from '../../server/marketing/brain-retriever.mjs';
import { createCompanyDataStore } from '../../server/marketing/company-data.mjs';

test('MARKETING_DEPTS defines 7 unique units (AI CEO + 01..06) and deliverable filenames', () => {
  assert.equal(MARKETING_DEPTS.length, 7);
  assert.deepEqual(MARKETING_DEPTS.map((d) => d.id), ['ceo', 'research', 'product', 'creative', 'ads', 'customers', 'analytics']);
  assert.equal(new Set(MARKETING_DEPTS.map((d) => d.file)).size, 7);
  const prompt = buildDeptPrompt({
    dept: MARKETING_DEPTS[2],
    briefMd: '# Brief',
    companyDataMd: '## KHO DỮ LIỆU CHUNG\nSP-01: 299k',
    upstreamContext: '## PHÂN CÔNG TỪ AI CEO\nTập trung Shopee SEO',
    previousMd: '# Old',
    feedback: 'Make it shorter',
  });
  assert.match(prompt, /Make it shorter/);
  assert.match(prompt, /SP-01: 299k/);
  assert.match(prompt, /Tập trung Shopee SEO/);
});

test('createCompanyDataStore manages 5 default sources, custom uploads, and context block', async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'mkt-data-'));
  try {
    const store = createCompanyDataStore(dir);
    const initial = store.list();
    assert.equal(initial.length, 5);
    assert.equal(initial.every((x) => !x.customized), true);
    assert.match(store.buildContextBlock(), /chưa điền số liệu thật/);

    await store.saveSection('products', '| SP-01 | Đĩa xoay eo | 199.000 | 75.000 | 240 |');
    const up = await store.uploadCustomFile('shopee-export.csv', 'sku,sold\nSP-01,85');
    assert.equal(up.ok, true);
    assert.equal(up.items.length, 6);

    const ctx = store.buildContextBlock();
    assert.match(ctx, /Đĩa xoay eo/);
    assert.match(ctx, /shopee-export\.csv/);

    const del = await store.deleteCustomFile('custom:shopee-export.csv');
    assert.equal(del.ok, true);
    assert.equal(del.items.length, 5);

    const png1x1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const imgRes = await store.saveProductImage({ name: 'lap xuong.png', dataUrl: png1x1 });
    assert.equal(imgRes.ok, true);
    assert.match(imgRes.url, /^\/api\/marketing\/data\/image\?file=/);
    const resolved = store.resolveProductImageFile(imgRes.file);
    assert.equal(fs.existsSync(resolved), true);
    assert.equal(store.resolveProductImageFile('../secret.png'), '');
  } finally {
    await fsp.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
  }
});

test('createLlmConfig masks API keys and persists config atomically', async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'mkt-llm-'));
  try {
    await fsp.writeFile(path.join(dir, '.env.local'), 'GEMINI_API_KEY=AIzaTest1234567890\n', 'utf8');
    const cfg = createLlmConfig({ rootDir: dir, dataDir: path.join(dir, 'data') });
    assert.equal(cfg.pub().hasGemini, true);
    assert.equal(cfg.pub().activeProvider, 'gemini');
    assert.equal(maskKey('AIzaTest1234567890'), 'AIza••••7890');

    const saved = await cfg.save({ provider: 'openai', openaiKey: 'sk-test-abcdef9999', openaiBaseUrl: 'https://modelapi.vn' });
    assert.equal(saved.activeProvider, 'openai');
    assert.equal(saved.openaiMasked, 'sk-t••••9999');
    assert.equal(saved.openaiBaseUrl, 'https://modelapi.vn/v1');
    assert.equal(normalizeOpenaiBaseUrl('https://modelapi.vn/v1/chat/completions'), 'https://modelapi.vn/v1');

    const cleared = await cfg.save({ geminiKey: '' });
    assert.equal(cleared.hasGemini, false);
  } finally {
    await fsp.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
  }
});

test('createMarketingAgency runs 5-stage CEO workflow across 7 departments and supports approve/revise/retry', async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'mkt-agency-'));
  let agency = null;
  try {
    const sessions = new Map();
    const events = [];
    const chats = [];
    const newSession = (key) => ({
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
    agency = createMarketingAgency({
      rootDir: dir,
      dataDir: path.join(dir, 'data'),
      sessions,
      newSession,
      pub: (s) => s,
      broadcast: (m) => events.push(m),
      chat: { say: (from, text) => chats.push({ from, text }), system: (text) => chats.push({ from: 'sys', text }) },
      pushFeed: () => {},
      stats: { prompts: 0 },
    });

    agency.init({ startScheduler: false });
    assert.equal(sessions.size, 14);
    assert.equal(sessions.has('mkt:ceo'), true);
    assert.equal(sessions.has('mkt:analytics'), true);
    assert.equal(sessions.has('mkt:auto_lead'), true);
    assert.equal(sessions.has('mkt:auto_analytics'), true);

    await agency.saveCompanyData('products', '| SP-01 | Đĩa xoay eo 360 | 249.000 | 90.000 | 300 |');

    const created = await agency.createCampaign({
      title: 'Chiến dịch Đĩa xoay eo',
      product: 'Đĩa xoay eo 360',
      audience: 'Nữ văn phòng 22-40',
      budget: '20M',
    });
    assert.equal(created.ok, true);
    const cid = created.campaign.id;

    // Wait for all 5 stages in preview mode (5 * 1.5s = ~7.5s).
    const deadline = Date.now() + 14_000;
    while (Date.now() < deadline) {
      const c = agency.getState().campaigns.find((x) => x.id === cid);
      const done = Object.values(c.departments).every((d) => d.status === 'pending_review');
      if (done) break;
      await new Promise((r) => setTimeout(r, 200));
    }

    const afterRun = agency.getState().campaigns.find((x) => x.id === cid);
    for (const d of MARKETING_DEPTS) {
      assert.equal(afterRun.departments[d.id].status, 'pending_review');
      assert.equal(fs.existsSync(path.join(dir, 'campaigns', cid, d.file)), true);
    }

    const ceoRes = await agency.readDeliverable(cid, 'ceo');
    assert.match(ceoRes.content, /Kế hoạch Phân công Ban đầu của AI CEO/);

    const revRes = await agency.reviseDeliverable(cid, 'product', 'Bổ sung combo 2 cái freeship');
    assert.equal(revRes.ok, true);
    const revDeadline = Date.now() + 5000;
    while (Date.now() < revDeadline) {
      const c = agency.getState().campaigns.find((x) => x.id === cid);
      if (c.departments.product.status === 'pending_review' && c.departments.product.revisions >= 2) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    const afterRev = await agency.readDeliverable(cid, 'product');
    assert.match(afterRev.content, /Bổ sung combo 2 cái freeship/);

    afterRun.departments.ads.status = 'error';
    afterRun.departments.ads.error = 'Simulated error';
    const retryRes = await agency.retryCampaign(cid, 'ads');
    assert.equal(retryRes.ok, true);
    const retryDeadline = Date.now() + 5000;
    while (Date.now() < retryDeadline) {
      const c = agency.getState().campaigns.find((x) => x.id === cid);
      if (c.departments.ads.status === 'pending_review') break;
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.equal(agency.getState().campaigns.find((x) => x.id === cid).departments.ads.status, 'pending_review');

    const appAll = await agency.approveAll(cid);
    assert.equal(appAll.ok, true);
    for (const d of MARKETING_DEPTS) {
      assert.equal(appAll.campaign.departments[d.id].status, 'approved');
    }
    assert.ok(chats.length >= 7);
    assert.ok(events.some((e) => e.k === 'marketing'));
  } finally {
    agency.close();
    await fsp.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
  }
});

test('marketing-skills loader lists all 7 department folders + shared and retrieves marketing-brain context', () => {
  const cleaned = cleanSkillText('---\nname: demo\n---\n# Title\n```text\npython scripts/retrieve.py\n```\nKeep me');
  assert.equal(cleaned, '# Title\n\nKeep me');

  const rootDir = path.resolve(process.cwd());
  const list = listMarketingSkills(rootDir);
  assert.equal(list.totalCount, 18);
  assert.equal(list.shared.length, 3);
  assert.equal(list.byDept.ceo.length, 1);
  assert.equal(list.byDept.research.length, 2);
  assert.equal(list.byDept.product.length, 2);
  assert.equal(list.byDept.creative.length, 4);
  assert.equal(list.byDept.ads.length, 2);
  assert.equal(list.byDept.customers.length, 3);
  assert.equal(list.byDept.analytics.length, 1);

  const brain = getBrainStats(rootDir);
  assert.equal(brain.installed, true);
  assert.equal(brain.domains, 12);
  assert.equal(brain.cards, 21);

  const retrieved = retrieveBrainContext({ rootDir, deptId: 'analytics', query: 'doanh thu lợi nhuận tồn kho shopee tiktok' });
  assert.ok(retrieved.cardIds.length >= 1);
  assert.ok(retrieved.domains.includes('measurement-analytics'));

  const ctx = buildDeptSkillsContext({ rootDir, deptId: 'analytics', query: 'bán hàng online' });
  assert.equal(ctx.loaded.length, 4); // 1 analytics + 3 shared
  assert.match(ctx.promptBlock, /BỘ KỸ NĂNG MARKETING/);
  assert.match(ctx.promptBlock, /TRI THỨC THỰC NGHIỆM TỪ MARKETING BRAIN/);
});

test('createQuickTask, subset createCampaign, and recurring schedules work end-to-end', async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'mkt-modes-test-'));
  let agency = null;
  try {
    const sessions = new Map();
    const newSession = (key) => ({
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
    agency = createMarketingAgency({
      rootDir: dir,
      dataDir: path.join(dir, 'data'),
      sessions,
      newSession,
      pub: (s) => s,
      broadcast: () => {},
      chat: { say: () => {}, system: () => {} },
      pushFeed: () => {},
      stats: { prompts: 0 },
    });

    agency.init({ startScheduler: false });

    // Validation check on invalid deptId / empty prompt
    const badQuick = await agency.createQuickTask({ deptId: 'unknown', title: 'Test', prompt: 'Hello' });
    assert.equal(badQuick.ok, false);

    // Quick task on single department
    const quickRes = await agency.createQuickTask({
      deptId: 'product',
      title: 'Viết mô tả SEO 10 SP',
      prompt: 'Viết mô tả chuẩn SEO cho 10 sản phẩm chủ lực trên Shopee.',
    });
    assert.equal(quickRes.ok, true);
    assert.equal(quickRes.campaign.kind, 'quick');
    assert.deepEqual(Object.keys(quickRes.campaign.departments), ['product']);

    const qDeadline = Date.now() + 5000;
    while (Date.now() < qDeadline) {
      const c = agency.getState().campaigns.find((x) => x.id === quickRes.campaign.id);
      if (c?.departments?.product?.status === 'pending_review') break;
      await new Promise((r) => setTimeout(r, 120));
    }
    const qAfter = agency.getState().campaigns.find((x) => x.id === quickRes.campaign.id);
    assert.equal(qAfter.departments.product.status, 'pending_review');

    // Subset campaign creation
    const subRes = await agency.createCampaign({
      title: 'Chiến dịch gọn 3 nhóm',
      product: 'Đai xoay eo',
      deptIds: ['ceo', 'research', 'creative'],
    });
    assert.equal(subRes.ok, true);
    assert.deepEqual(Object.keys(subRes.campaign.departments), ['ceo', 'research', 'creative']);

    // Recurring schedule creation, due check, toggle, and deletion
    const schRes = await agency.createSchedule({
      title: 'Báo cáo doanh thu sáng',
      deptId: 'analytics',
      cadence: 'daily',
      time: '08:30',
      prompt: 'Tổng hợp doanh thu và tồn kho hôm qua.',
    });
    assert.equal(schRes.ok, true);
    const sch = schRes.schedule;
    const beforeDue = new Date(2026, 11, 7, 8, 15, 0).getTime();
    const afterDue = new Date(2026, 11, 7, 8, 45, 0).getTime();
    assert.equal(agency.isScheduleDue(sch, beforeDue), false);
    assert.equal(agency.isScheduleDue(sch, afterDue), true);

    const triggered = await agency.checkSchedules(afterDue);
    assert.deepEqual(triggered, [sch.id]);
    // Same day shouldn't trigger again
    assert.equal(agency.isScheduleDue(sch, afterDue + 60_000), false);

    // Toggle off and delete
    const toggled = await agency.toggleSchedule(sch.id);
    assert.equal(toggled.ok, true);
    assert.equal(toggled.schedule.enabled, false);

    const deleted = await agency.deleteSchedule(sch.id);
    assert.equal(deleted.ok, true);
    assert.equal(agency.getState().schedules.length, 0);

    // Wait briefly for subset campaign background writes before temp cleanup
    const sDeadline = Date.now() + 8000;
    while (Date.now() < sDeadline) {
      const c = agency.getState().campaigns.find((x) => x.id === subRes.campaign.id);
      if (Object.values(c.departments).every((d) => d.status === 'pending_review')) break;
      await new Promise((r) => setTimeout(r, 150));
    }
  } finally {
    agency.close();
    await fsp.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
  }
});

test('legacy 5-dept campaigns support reviseDeliverable and retryCampaign', async () => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'mkt-legacy-test-'));
  let agency = null;
  try {
    const legacyId = '2026-12-06-legacy-camp';
    const campDir = path.join(dir, 'campaigns', legacyId);
    await fsp.mkdir(campDir, { recursive: true });
    await fsp.writeFile(path.join(campDir, '05-social-cs.md'), '# Bản cũ\nNội dung ban đầu\n', 'utf8');
    await fsp.writeFile(
      path.join(campDir, 'campaign.json'),
      JSON.stringify({
        id: legacyId,
        title: 'Xoay eo cũ',
        product: 'Đĩa xoay eo',
        createdAt: Date.now(),
        dir: `campaigns/${legacyId}`,
        departments: {
          cmo: { id: 'cmo', name: 'Ban Chiến lược (CMO)', title: 'Kế hoạch Tổng thể', file: '01-cmo-strategy.md', status: 'pending_review', revisions: 1 },
          social: { id: 'social', name: 'Ban Social Media & CSKH', title: 'Lịch Đăng bài & CSKH', file: '05-social-cs.md', status: 'pending_review', revisions: 1 },
        },
      }),
      'utf8'
    );

    const sessions = new Map();
    const newSession = (key) => ({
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
    agency = createMarketingAgency({
      rootDir: dir,
      dataDir: path.join(dir, 'data'),
      sessions,
      newSession,
      pub: (s) => s,
      broadcast: () => {},
      chat: { say: () => {}, system: () => {} },
      pushFeed: () => {},
      stats: { prompts: 0 },
    });
    agency.init({ startScheduler: false });

    const revRes = await agency.reviseDeliverable(legacyId, 'social', 'Cập nhật lại theo kênh TikTok Shop');
    assert.equal(revRes.ok, true);
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const c = agency.getState().campaigns.find((x) => x.id === legacyId);
      if (c.departments.social.revisions >= 2 && c.departments.social.status === 'pending_review') break;
      await new Promise((r) => setTimeout(r, 120));
    }
    const updated = await agency.readDeliverable(legacyId, 'social');
    assert.match(updated.content, /Cập nhật lại theo kênh TikTok Shop/);
  } finally {
    agency.close();
    await fsp.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
  }
});

test('Social Media Automation enforces Approval Center gate before Scheduler and blocks Analytics before publish', async () => {
  assert.deepEqual(DIVISIONS.map((d) => d.id), ['marketing', 'social-auto']);
  assert.equal(SOCIAL_AUTO_DEPTS.length, 7);
  assert.deepEqual(SOCIAL_AUTO_DEPTS.map((d) => d.id), [
    'auto_lead',
    'auto_research',
    'auto_content',
    'auto_design',
    'auto_qc',
    'auto_scheduler',
    'auto_analytics',
  ]);
  assert.equal(new Set(SOCIAL_AUTO_DEPTS.map((d) => d.file)).size, 7);

  const rootDir = path.resolve(process.cwd());
  const qcSkills = buildDeptSkillsContext({ rootDir, deptId: 'auto_qc', query: 'shopee tiktok quang cao' });
  assert.ok(qcSkills.loaded.length >= 3);
  assert.match(qcSkills.promptBlock, /MARKETING BRAIN/);

  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'mkt-auto-div-test-'));
  let agency = null;
  try {
    const sessions = new Map();
    const newSession = (key) => ({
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
    agency = createMarketingAgency({
      rootDir: dir,
      dataDir: path.join(dir, 'data'),
      sessions,
      newSession,
      pub: (s) => s,
      broadcast: () => {},
      chat: { say: () => {}, system: () => {} },
      pushFeed: () => {},
      stats: { prompts: 0 },
    });
    agency.init({ startScheduler: false });

    // Gate check: cannot create Social Media Automation campaign before connecting Facebook + Fanpage
    const blocked = await agency.createCampaign({
      division: 'social-auto',
      title: 'Chưa kết nối',
      product: 'Đai xoay eo',
    });
    assert.equal(blocked.ok, false);
    assert.match(blocked.error, /kết nối/i);

    const tmpStore = createSocialStore(path.join(dir, 'data'));
    const acc = tmpStore.saveSocialAccount({
      fbUserId: 'fb-100',
      name: 'Quy Test',
      userAccessToken: 'tok-user-100',
      grantedScopes: ['pages_show_list', 'pages_manage_posts'],
      status: 'connected',
    });
    tmpStore.syncAccountFanpages(acc.id, acc.name, [{
      pageId: 'pg-100',
      name: 'Page Test',
      accessToken: 'tok-pg-100',
      tasks: ['MANAGE', 'CREATE_CONTENT'],
    }]);
    tmpStore.close();

    const created = await agency.createCampaign({
      division: 'social-auto',
      title: 'Chuỗi 5 bài Tự Đăng Tuần 1',
      product: 'Đai xoay eo 360 độ',
      channels: 'TikTok, Facebook, Shopee Feed',
    });
    assert.equal(created.ok, true);
    assert.equal(created.campaign.division, 'social-auto');
    assert.deepEqual(Object.keys(created.campaign.departments), SOCIAL_AUTO_DEPTS.map((d) => d.id));

    // Runs Lead -> Research -> [Content+Design] -> QC, then pauses at Approval Center!
    const deadline = Date.now() + 14_000;
    while (Date.now() < deadline) {
      const c = agency.getState().campaigns.find((x) => x.id === created.campaign.id);
      if (c.departments.auto_qc.status === 'pending_review' && c.departments.auto_lead.status === 'pending_review') break;
      await new Promise((r) => setTimeout(r, 150));
    }

    const gated = agency.getState().campaigns.find((x) => x.id === created.campaign.id);
    for (const id of ['auto_lead', 'auto_research', 'auto_content', 'auto_design', 'auto_qc']) {
      assert.equal(gated.departments[id].status, 'pending_review');
    }
    assert.equal(gated.departments.auto_scheduler.status, 'queued');
    assert.equal(gated.departments.auto_analytics.status, 'queued');
    assert.ok(agency.getSocialState().posts.some((p) => p.campaignId === created.campaign.id && p.status === 'pending_approval'));
  } finally {
    agency?.close();
    await fsp.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
  }
});
