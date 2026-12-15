// 7-Department AI Company orchestrator: AI CEO + 6 specialist teams + Shared Company Data.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { ALL_DEPTS, DEPT_BY_ID, DIVISIONS, DIVISION_BY_ID, buildLeadReviewPrompt, buildDeptPrompt } from './departments.mjs';
import { createLlmConfig, generateDeliverable, generatePostVariants as generateLlmPostVariants } from './llm.mjs';
import { buildDeptSkillsContext, listMarketingSkills } from './skills.mjs';
import { createCompanyDataStore } from './company-data.mjs';
import { createSocialStore, MAX_POST_COMMENTS } from '../social/store.mjs';
import { dispatchToOfficialApi, fetchFacebookPagePosts, fetchOfficialMetrics, publishFacebookComment, publishFacebookVideo, retryBackoffMs } from '../social/publisher.mjs';
import { fetchApifyCompetitorPosts, fetchApifyMetaAdsFallback, fetchMetaAdLibraryPosts } from '../social/competitor-intel.mjs';
import { renderColorCardPng } from '../social/color-card.mjs';
import { buildSocialPostsFromDeliverables, computeFanpageSlots, extractProductCatalog } from '../social/parser.mjs';
import { createFacebookOAuthManager, META_REQUIRED_SCOPES, META_SCOPE_DESCRIPTIONS } from '../social/facebook-oauth.mjs';

function slugify(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'campaign';
}

const LEGACY_DEPT_MAP = {
  cmo: 'ceo',
  content: 'product',
  performance: 'ads',
  social: 'customers',
};

function safeId(id) {
  return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

async function writeJsonAtomic(file, obj) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 6)}`;
  await fsp.writeFile(tmp, JSON.stringify(obj, null, 2) + '\n', 'utf8');
  await fsp.rename(tmp, file);
}

const SCHEDULE_POST_STYLE_LABEL = {
  photo: 'Kèm ảnh thật',
  color_comments: 'Nền màu + Rải cmt',
  text: 'Bài chữ',
};

/** Formats the user's campaign brief into a clean Markdown document stored as 00-brief.md. */
function formatBriefMd(b, fanpageNames = []) {
  const autoHint = 'AI tự đề xuất theo Kho Dữ Liệu Chung';
  const styleDesc = b.postStyle
    ? `${SCHEDULE_POST_STYLE_LABEL[b.postStyle] || b.postStyle}${b.postStyle === 'color_comments' && b.bgColor ? ` (Màu nền ${b.bgColor})` : ''}`
    : '';
  const lines = [
    `# Brief Chiến dịch: ${b.title}`,
    ``,
    `- **Sản phẩm / Dịch vụ:** ${b.product}`,
    `- **SKU / Nguồn dữ liệu:** ${b.skuSource || autoHint}`,
    `- **Fanpage cần đăng:** ${fanpageNames.length ? fanpageNames.join(', ') : (b.channels || autoHint)}`,
    ...(styleDesc ? [`- **Kiểu bài viết:** ${styleDesc}`] : []),
    `- **Loại nội dung:** ${b.contentType || autoHint}`,
    `- **Số lượng bài:** ${b.postCount || autoHint}`,
    `- **Thời gian chạy:** ${b.startDate || autoHint}${b.endDate ? ` → ${b.endDate}` : ''}`,
    `- **Lịch đăng ngày / giờ:** ${(b.publishDays || b.publishTime) ? `${b.publishDays || 'Theo Fanpage'} · ${b.publishTime || 'Giờ vàng'}` : 'Theo lịch riêng từng Fanpage / AI đề xuất'}`,
    `- **Từ khóa SEO:** ${b.seoKeywords || autoHint}`,
    `- **Giọng văn:** ${b.tone || autoHint}`,
    `- **Ảnh / Video:** ${b.mediaSpec || 'Design AI đề xuất concept + prompt'}`,
    `- **Link sản phẩm / CTA:** ${b.ctaLink || '[CẦN ĐIỀN: link sản phẩm / CTA]'}`,
    `- **Chế độ phê duyệt:** ${b.approvalMode === 'auto_rule' ? 'Tự động đăng nếu QC ĐẠT & Fanpage được cấp quyền' : 'Mặc định duyệt trước khi đăng (Approval Center)'}`,
    `- **Khách hàng mục tiêu:** ${b.audience || autoHint}`,
    `- **Ngân sách / Số lượng:** ${b.budget || 'Linh hoạt'}`,
    `- **Kênh ưu tiên:** ${b.channels || 'TikTok Shop, Shopee, Facebook, Pancake'}`,
    `- **Mục tiêu / KPI:** ${b.goal || 'Tăng đơn hàng & tối ưu biên lợi nhuận'}`,
    `- **Ngày tạo:** ${new Date(b.createdAt).toLocaleString('vi-VN')}`,
    ``,
    `## Yêu cầu đặc biệt / Ghi chú từ Chủ công ty`,
    b.notes || '_Không có ghi chú thêm._',
  ];
  return lines.join('\n');
}

function clipText(s, max = 3500) {
  const str = String(s || '').trim();
  return str.length > max ? str.slice(0, max) + '\n…' : str;
}

function sanitizeCommentProducts(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_POST_COMMENTS)
    .map((p) => ({
      name: String(p?.name || '').trim().slice(0, 120),
      price: String(p?.price || '').trim().slice(0, 40),
      unit: String(p?.unit || '').trim().slice(0, 40),
      imageUrl: String(p?.imageUrl || '').trim().slice(0, 400),
      link: String(p?.link || '').trim().slice(0, 400),
    }))
    .filter((p) => p.name);
}

/** Creates the 7-Department AI Company manager wired into My Office state and SSE broadcast. */
export function createMarketingAgency({ rootDir, dataDir, sessions, newSession, pub, broadcast, chat, pushFeed, stats, commentPacing = null }) {
  const campaignsDir = path.join(rootDir, 'campaigns');
  const schedulesFile = path.join(dataDir, 'marketing-schedules.json');
  const llmConfig = createLlmConfig({ rootDir, dataDir });
  const companyData = createCompanyDataStore(rootDir);
  let socialStore = null;
  let fbOAuth = null;
  let closed = false;
  let schedulerStarted = false;
  const campaigns = new Map();
  let schedules = [];
  let schedTimer = null;
  let commentTimer = null;
  let commentTickBusy = false;
  const logs = new Map();
  let seq = 1;

  async function pauseSchedulesForExpiredAccount(accountId, reason = '') {
    let changed = 0;
    const hasHealthyAccount = (socialStore?.listSocialAccounts?.() || []).some((a) => a.status === 'connected');
    for (const sch of schedules) {
      if ((sch.division || 'marketing') !== 'social-auto' || !sch.enabled) continue;
      if (sch.accountId === accountId || !hasHealthyAccount) {
        sch.enabled = false;
        sch.pausedReason = reason || 'Token Facebook hết hạn hoặc bị thu hồi';
        changed++;
      }
    }
    if (changed > 0) await persistSchedules();
    if (reason) chat?.system?.(`⚠️ Kết nối Facebook gặp sự cố: ${reason}. Đã tạm dừng ${changed} lịch đăng tự động để bảo vệ tài khoản — vui lòng kết nối lại.`);
    broadcastCampaigns();
  }

  function ensureSocialStore() {
    if (closed) return null;
    if (!socialStore) {
      socialStore = createSocialStore(dataDir);
      fbOAuth = createFacebookOAuthManager({
        store: socialStore,
        rootDir,
        onAccountExpired: (accId, reason) => pauseSchedulesForExpiredAccount(accId, reason),
      });
    }
    return socialStore;
  }

  function appendLog(sessId, entry) {
    const arr = logs.get(sessId) || [];
    arr.push({ ...entry, ts: Date.now() });
    if (arr.length > 80) arr.splice(0, arr.length - 80);
    logs.set(sessId, arr);
  }

  /** Ensures each department agent across all divisions has a live session in the 3D office. */
  function ensureDepartmentSessions() {
    const validKeys = new Set(ALL_DEPTS.map((d) => `mkt:${d.id}`));
    for (const [k, s] of [...sessions.entries()]) {
      if (k.startsWith('mkt:') && !validKeys.has(k)) {
        sessions.delete(k);
        broadcast({ k: 'gone', id: s.id });
      }
    }
    for (const dept of ALL_DEPTS) {
      const key = `mkt:${dept.id}`;
      let s = sessions.get(key);
      if (!s) {
        s = newSession(key);
        s.agent = dept.agentKind;
        s.division = dept.division;
        s.marketingDept = dept.id;
        s.name = dept.agentName;
        s.title = dept.name;
        s.cwd = path.join(rootDir, 'campaigns', dept.roomName).replace(/\\/g, '/');
        s.origin = 'AI Company';
        s.status = 'rest';
        s.lastEventAt = Date.now();
        sessions.set(key, s);
        broadcast({ k: 'sess', s: pub(s) });
      }
    }
  }

  function emitStep(dept, type, label, status = null) {
    const key = `mkt:${dept.sessionDeptId || dept.id}`;
    const s = sessions.get(key);
    if (!s) return;
    const now = Date.now();
    if (status) s.status = status;
    s.busy = s.status === 'work';
    s.lastEventAt = now;
    if (type !== 'wait' && type !== 'stop') {
      s.last = { type, label };
      if (type === 'read') s.counts.read++;
      if (type === 'write' || type === 'edit') s.counts.edit++;
      if (type === 'web') s.counts.web++;
      if (type === 'bash') s.counts.cmd++;
    }
    if (type === 'prompt') {
      s.taskStart = now;
      s.lastPrompt = label;
      stats.prompts = (stats.prompts || 0) + 1;
      appendLog(s.id, { role: 'user', text: label });
    } else if (type === 'stop') {
      s.doneAt = now;
      appendLog(s.id, { role: 'claude', text: label });
    } else {
      appendLog(s.id, { role: 'tool', type, label });
    }
    const e = { id: `mkt-${++seq}`, ts: now, sess: s.id, name: s.name, type, label, quiet: false };
    pushFeed?.(e);
    broadcast({ k: 'ev', e, s: pub(s), stats });
  }

  function broadcastCampaigns() {
    if (closed) return;
    broadcast({ k: 'marketing', state: getState() });
  }

  const saveChain = new Map();
  function saveCampaign(c) {
    const metaFile = path.join(campaignsDir, c.id, 'campaign.json');
    const prev = saveChain.get(c.id) || Promise.resolve();
    const next = prev.catch(() => {}).then(() => writeJsonAtomic(metaFile, c));
    saveChain.set(c.id, next);
    broadcastCampaigns();
    return next;
  }

  function loadExisting() {
    try {
      if (!fs.existsSync(campaignsDir)) return;
      for (const name of fs.readdirSync(campaignsDir)) {
        const meta = path.join(campaignsDir, name, 'campaign.json');
        if (!fs.existsSync(meta)) continue;
        try {
          const c = JSON.parse(fs.readFileSync(meta, 'utf8'));
          if (c?.id) campaigns.set(c.id, c);
        } catch { /* skip broken campaign file */ }
      }
    } catch { /* ignore */ }
  }

  function deptFileOf(campaign, deptId) {
    return campaign?.departments?.[deptId]?.file || DEPT_BY_ID.get(deptId)?.file || '';
  }

  async function readDeptFile(campaign, deptId) {
    const fileName = deptFileOf(campaign, deptId);
    if (!fileName) return '';
    return fsp.readFile(path.join(campaignsDir, campaign.id, fileName), 'utf8').catch(() => '');
  }

  function campaignDivision(campaign, fallbackDeptId = '') {
    if (DIVISION_BY_ID.has(campaign?.division)) return DIVISION_BY_ID.get(campaign.division);
    const d = DEPT_BY_ID.get(String(fallbackDeptId || ''));
    return DIVISION_BY_ID.get(d?.division || '') || DIVISIONS[0];
  }

  function resolveCampaignDept(campaign, deptId) {
    const id = String(deptId || '');
    const direct = DEPT_BY_ID.get(id);
    const dState = campaign?.departments?.[id];
    if (direct) return direct;
    if (!dState) return null;
    const base = DEPT_BY_ID.get(LEGACY_DEPT_MAP[id] || 'research') || ALL_DEPTS[0];
    return {
      ...base,
      id,
      name: dState.name || base.name,
      shortName: dState.shortName || dState.name || base.shortName,
      title: dState.title || base.title,
      file: dState.file || base.file,
      skillsDeptId: base.id,
      sessionDeptId: base.id,
    };
  }

  /** Builds upstream context from earlier workflow stages within the campaign's division. */
  async function gatherUpstream(campaign, deptId) {
    const div = campaignDivision(campaign, deptId);
    const lookupId = deptId === 'cmo' ? div.leadId : deptId;
    const myStage = div.stages.findIndex((st) => st.includes(lookupId));
    if (myStage <= 0) return '';

    const parts = [];
    for (let si = 0; si < myStage; si++) {
      for (const upId of div.stages[si]) {
        const md = (await readDeptFile(campaign, upId)) || (upId === 'ceo' ? await readDeptFile(campaign, 'cmo') : '');
        if (!md) continue;
        const upDept = DEPT_BY_ID.get(upId);
        const clip = si <= 1 ? 3500 : 2000;
        const heading = upId === div.leadId ? `PHÂN CÔNG TỪ ${upDept.name.toUpperCase()}` : `KẾT QUẢ TỪ ${upDept.name.toUpperCase()}`;
        parts.push(`## ${heading}\n${clipText(md, clip)}`);
      }
    }
    return parts.join('\n\n');
  }

  /** Runs a single department task and writes its .md file. */
  async function runDeptTask(campaign, dept, { feedback = '', overrideUserPrompt = '', nextStatus = 'pending_review', quietChat = false } = {}) {
    const dState = campaign.departments[dept.id];
    const dir = path.join(campaignsDir, campaign.id);
    const outFile = path.join(dir, dept.file);
    let previousMd = '';
    if (feedback && fs.existsSync(outFile)) {
      previousMd = await fsp.readFile(outFile, 'utf8').catch(() => '');
    }

    dState.status = 'working';
    dState.error = '';
    dState.updatedAt = Date.now();
    await saveCampaign(campaign);

    const query = `${campaign.title} ${campaign.product} ${campaign.audience} ${campaign.channels} ${feedback || ''}`;
    const skillDeptId = dept.skillsDeptId || dept.id;
    const { promptBlock: skillsBlock, loaded: skillsUsed, brainCards } = buildDeptSkillsContext({ rootDir, deptId: skillDeptId, query });
    const fullSystemPrompt = skillsBlock ? `${dept.systemPrompt}\n\n${skillsBlock}` : dept.systemPrompt;

    const taskLabel = feedback ? `Sửa ${dept.title} theo góp ý` : `${campaign.title} · ${dept.title}`;
    emitStep(dept, 'prompt', taskLabel, 'work');
    emitStep(dept, 'read', 'company-data/ & 00-brief.md', 'work');
    if (skillsUsed.length || brainCards?.length) {
      emitStep(dept, 'read', `Nạp ${skillsUsed.length} skills + ${brainCards?.length || 0} bằng chứng Marketing Brain`, 'work');
    }

    const companyDataMd = companyData.buildContextBlock({ maxChars: 9000 });
    const upstreamContext = overrideUserPrompt ? '' : await gatherUpstream(campaign, dept.id);
    const userPrompt = overrideUserPrompt || buildDeptPrompt({
      dept,
      briefMd: formatBriefMd(campaign),
      companyDataMd,
      upstreamContext,
      previousMd,
      feedback,
    });

    try {
      emitStep(dept, 'web', `Xử lý ${dept.shortName}`, 'work');
      const res = await generateDeliverable({
        config: llmConfig,
        dept,
        systemPrompt: fullSystemPrompt,
        userPrompt,
        brief: campaign,
        feedback,
      });
      await fsp.writeFile(outFile, res.text + '\n', 'utf8');
      dState.status = nextStatus;
      dState.provider = res.provider;
      dState.model = res.model;
      dState.skillsUsed = skillsUsed;
      dState.updatedAt = Date.now();
      dState.revisions = (dState.revisions || 0) + 1;
      if (feedback) {
        dState.history ||= [];
        dState.history.push({ feedback, at: Date.now() });
      }
      await saveCampaign(campaign);

      const finalAnim = nextStatus === 'working' ? 'work' : 'wait';
      emitStep(dept, 'write', dept.file, finalAnim);
      if (nextStatus === 'pending_review') emitStep(dept, 'wait', `Chờ Chủ công ty duyệt ${dept.file}`, 'wait');

      const s = sessions.get(`mkt:${dept.sessionDeptId || dept.id}`);
      if (s) {
        s.lastReply = `Đã xong ${dept.file} (${res.provider}/${res.model}).`;
        appendLog(s.id, { role: 'claude', text: res.text.slice(0, 1200) });
        broadcast({ k: 'sess', s: pub(s) });
      }
      if (!quietChat) {
        chat?.say?.(s?.id || '__director', `📄 **${dept.name}** đã hoàn thành \`${dept.file}\` cho **${campaign.title}**.`);
      }
      return res.text;
    } catch (err) {
      dState.status = 'error';
      dState.error = String(err?.message || err).slice(0, 300);
      dState.updatedAt = Date.now();
      await saveCampaign(campaign);
      emitStep(dept, 'stop', `Lỗi: ${dState.error}`, 'rest');
      chat?.system?.(`⚠️ ${dept.name} gặp lỗi khi tạo ${dept.file}: ${dState.error}`);
      return '';
    }
  }

  /** Runs the division lead final check & summary across specialist deliverables and saves to the lead file. */
  async function runLeadFinalAudit(campaign, leadPlanMd, div) {
    const leadDept = DEPT_BY_ID.get(div.leadId);
    const teamDepts = ALL_DEPTS.filter((d) => d.division === div.id && d.id !== div.leadId);
    const summaryParts = [];
    for (const d of teamDepts) {
      const md = await readDeptFile(campaign, d.id);
      if (md) summaryParts.push(`### ${d.name} (${d.file})\n${clipText(md, 1800)}`);
    }
    if (!summaryParts.length) {
      if (campaign.departments[leadDept.id]) {
        campaign.departments[leadDept.id].status = 'pending_review';
        await saveCampaign(campaign);
      }
      emitStep(leadDept, 'wait', `Chờ Chủ công ty duyệt ${leadDept.file}`, 'wait');
      return;
    }

    const reviewPrompt = buildLeadReviewPrompt({
      division: div.id,
      leadDept,
      briefMd: formatBriefMd(campaign),
      companyDataMd: companyData.buildContextBlock({ maxChars: 6000 }),
      leadPlanMd: clipText(leadPlanMd, 2500),
      teamSummaries: summaryParts.join('\n\n'),
    });

    const auditText = await runDeptTask(campaign, leadDept, {
      overrideUserPrompt: reviewPrompt,
      nextStatus: 'pending_review',
      quietChat: true,
    });
    if (auditText && leadPlanMd) {
      const combined = [
        auditText,
        '',
        '---',
        '',
        `<details><summary>Kế hoạch Phân công Ban đầu của ${leadDept.name}</summary>`,
        '',
        leadPlanMd,
        '',
        '</details>',
      ].join('\n');
    await fsp.writeFile(path.join(campaignsDir, campaign.id, leadDept.file), combined + '\n', 'utf8');
      await saveCampaign(campaign);
    }
    if (div.id === 'social-auto') {
      const store = ensureSocialStore();
      const ceoReport = [
        `# Báo cáo Tổng kết Phòng 07 (Social Media Automation) gửi AI CEO`,
        ``,
        `- **Chiến dịch:** ${campaign.title}`,
        `- **Sản phẩm:** ${campaign.product}`,
        `- **Thời gian báo cáo:** ${new Date().toLocaleString('vi-VN')}`,
        ``,
        auditText,
      ].join('\n');
      await fsp.writeFile(path.join(campaignsDir, campaign.id, '07-ceo-report.md'), ceoReport + '\n', 'utf8');
      store.upsertCampaignMeta(campaign.id, { ceoReportedAt: Date.now() });
      store.logActivity({
        campaignId: campaign.id,
        actor: '07. Social Media Automation',
        action: 'workflow.ceo_reported',
        detail: `Tổng kết & gửi báo cáo hiệu quả chiến dịch "${campaign.title}" cho AI CEO.`,
        level: 'success',
      });
      chat?.say?.('mkt:ceo', `📨 **07. Social Media Automation** đã gửi báo cáo tổng kết chiến dịch **${campaign.title}** lên **AI CEO** (\`07-ceo-report.md\`).`);
    } else {
      chat?.say?.(`mkt:${leadDept.id}`, `📊 **${leadDept.name}** đã kiểm tra xong toàn bộ nhóm chuyên trách cho **${campaign.title}** — mời Chủ công ty xem & duyệt cuối!`);
    }
  }

  /** Syncs parsed posts from Content/Design/QC deliverables into SQLite Approval Center & Calendar. */
  async function syncPostsFromDeliverables(campaign) {
    const store = ensureSocialStore();
    const meta = store.getCampaignMeta(campaign.id) || { approvalMode: campaign.approvalMode || 'manual', fanpageIds: campaign.fanpageIds || [], briefFields: campaign.briefFields || {} };
    const allFanpages = store.listFanpages();
    const selectedPages = meta.fanpageIds?.length
      ? allFanpages.filter((fp) => meta.fanpageIds.includes(fp.id))
      : allFanpages.filter((fp) => fp.enabled);

    const contentMd = await readDeptFile(campaign, 'auto_content');
    const designMd = await readDeptFile(campaign, 'auto_design');
    const qcMd = await readDeptFile(campaign, 'auto_qc');
    const companyDataMd = companyData.buildContextBlock({ maxChars: 100_000 });

    const built = buildSocialPostsFromDeliverables({
      campaign,
      meta,
      fanpages: selectedPages,
      contentMd,
      designMd,
      qcMd,
      companyDataMd,
    });
    const saved = store.upsertPosts(campaign.id, built);
    store.logActivity({
      campaignId: campaign.id,
      actor: '04. Quality Control AI',
      action: 'approval.queued',
      detail: `Đưa ${saved.length} bài đăng vào Approval Center (chế độ: ${meta.approvalMode === 'auto_rule' ? 'Tự động nếu QC đạt' : 'Duyệt thủ công'}).`,
    });

    // Optional auto-approval only when user explicitly selected auto_rule AND Fanpage permits autoPublish AND QC passed cleanly.
    if (meta.approvalMode === 'auto_rule') {
      const pageMap = new Map(allFanpages.map((p) => [p.id, p]));
      const eligibleIds = saved
        .filter((p) => {
          const fp = pageMap.get(p.fanpageId);
          return p.qcStatus === 'pass' && fp && fp.enabled && fp.autoPublishAllowed && fp.canPublish;
        })
        .map((p) => p.id);
      if (eligibleIds.length) {
        store.approvePosts(eligibleIds, 'auto_rule');
      }
    }
    broadcastCampaigns();
    return store.listPosts({ campaignId: campaign.id });
  }

  /** Runs Analytics AI + Lead Final Summary to AI CEO strictly AFTER >= 1 post has been published. */
  async function completeAnalyticsAndCeoReport(campaignId) {
    const store = ensureSocialStore();
    const campaign = campaigns.get(safeId(campaignId));
    if (!campaign || (campaign.division || 'marketing') !== 'social-auto') return false;

    const meta = store.getCampaignMeta(campaignId);
    if (meta?.analyticsRanAt) return false;
    const posts = store.listPosts({ campaignId });
    const publishedPosts = posts.filter((p) => p.status === 'published');
    if (!publishedPosts.length) return false;

    // Claim idempotent execution before invoking Analytics AI
    store.upsertCampaignMeta(campaignId, { analyticsRanAt: Date.now() });

    const analyticsDept = DEPT_BY_ID.get('auto_analytics');
    const leadDept = DEPT_BY_ID.get('auto_lead');
    const div = DIVISION_BY_ID.get('social-auto');
    if (analyticsDept && campaign.departments?.auto_analytics) {
      const pubLines = publishedPosts.map((p) => {
        const m = p.metrics || {};
        return `- **${p.title}** (${p.platform} · ID: ${p.externalPostId || p.id}): Hiển thị ${m.impressions || 0}, Reach ${m.reach || 0}, Thích ${m.likes || 0}, Bình luận ${m.comments || 0}, Chia sẻ ${m.shares || 0}, Click ${m.clicks || 0}, Đơn ${m.orders || 0}`;
      }).join('\n');
      const analyticsPrompt = [
        `## BÀI ĐÃ XUẤT BẢN THỰC TẾ (${publishedPosts.length}/${posts.length})`,
        pubLines,
        await gatherUpstream(campaign, 'auto_analytics'),
        `Hãy phân tích hiệu quả thực tế các bài đã xuất bản, đánh giá từng Fanpage/khung giờ và đề xuất tối ưu cho bài tiếp theo bằng Markdown tiếng Việt.`,
      ].filter(Boolean).join('\n\n---\n\n');

      await runDeptTask(campaign, analyticsDept, { overrideUserPrompt: analyticsPrompt });
      store.logActivity({
        campaignId,
        actor: '06. Analytics AI',
        action: 'workflow.analytics_completed',
        detail: `Hoàn tất phân tích hiệu quả sau khi ${publishedPosts.length} bài đã xuất bản.`,
        level: 'success',
      });
    }

    if (leadDept && campaign.departments?.auto_lead) {
      const leadPlanMd = await readDeptFile(campaign, 'auto_lead');
      await runLeadFinalAudit(campaign, leadPlanMd, div);
    }
    broadcastCampaigns();
    return true;
  }

  /** Strict Section-2 pipeline for Phòng 07 – Social Media Automation: pauses at Approval Center and never runs Analytics before publish. */
  async function executeSocialAutoPipeline(campaign, onlyIds = null) {
    const store = ensureSocialStore();
    const shouldRun = (id) => !!campaign.departments?.[id] && (!onlyIds || onlyIds.has(id));
    const meta = store.getCampaignMeta(campaign.id);
    if (meta?.paused) {
      store.logActivity({ campaignId: campaign.id, actor: 'system', action: 'workflow.paused', detail: 'Chiến dịch đang tạm dừng.', level: 'warn' });
      return;
    }

    const leadDept = DEPT_BY_ID.get('auto_lead');
    let leadPlanMd = await readDeptFile(campaign, 'auto_lead');
    if (shouldRun('auto_lead')) {
      chat?.say?.('__director', `📱 **${leadDept.name}** đang tiếp nhận **${campaign.title}**, đọc Kho Dữ Liệu Chung và phân công quy trình...`);
      leadPlanMd = await runDeptTask(campaign, leadDept, { nextStatus: 'working', quietChat: true });
      if (!leadPlanMd) return;
      store.logActivity({ campaignId: campaign.id, actor: leadDept.name, action: 'workflow.lead_plan', detail: 'Hoàn tất kế hoạch điều phối ban đầu.' });
    }

    if (shouldRun('auto_research')) {
      await runDeptTask(campaign, DEPT_BY_ID.get('auto_research'));
      store.logActivity({ campaignId: campaign.id, actor: '01. Research AI', action: 'workflow.research_done', detail: 'Hoàn tất nghiên cứu xu hướng & từ khóa.' });
    }

    const parallelDepts = ['auto_content', 'auto_design'].filter(shouldRun).map((id) => DEPT_BY_ID.get(id)).filter(Boolean);
    if (parallelDepts.length) {
      await Promise.all(parallelDepts.map((d) => runDeptTask(campaign, d)));
      store.logActivity({ campaignId: campaign.id, actor: 'Content & Design AI', action: 'workflow.content_design_done', detail: 'Hoàn tất viết bài & thiết kế concept.' });
    }

    if (shouldRun('auto_qc')) {
      await runDeptTask(campaign, DEPT_BY_ID.get('auto_qc'));
      store.logActivity({ campaignId: campaign.id, actor: '04. Quality Control AI', action: 'workflow.qc_done', detail: 'Hoàn tất kiểm duyệt nội dung, hình ảnh & thông tin giá.' });
    }

    // Build per-Fanpage posts in SQLite and enforce Approval Center gate BEFORE Scheduler / Analytics!
    const posts = await syncPostsFromDeliverables(campaign);
    const hasApprovedOrScheduled = posts.some((p) => p.status === 'approved' || p.status === 'scheduled');

    if (!hasApprovedOrScheduled) {
      if (campaign.departments.auto_scheduler) campaign.departments.auto_scheduler.status = 'queued';
      if (campaign.departments.auto_analytics) campaign.departments.auto_analytics.status = 'queued';
      if (campaign.departments.auto_lead) campaign.departments.auto_lead.status = 'pending_review';
      await saveCampaign(campaign);
      emitStep(leadDept, 'wait', 'Chờ Chủ công ty duyệt bài ở Approval Center', 'wait');
      store.logActivity({ campaignId: campaign.id, actor: 'Approval Center', action: 'workflow.awaiting_approval', detail: `Tạm dừng quy trình chờ duyệt ${posts.length} bài trước khi Scheduler & Publisher chạy.` });
      chat?.say?.('mkt:auto_lead', `🛡️ **04. Quality Control AI** đã xong! Có **${posts.length} bài** đang chờ bạn duyệt trong **Approval Center** trước khi **Scheduler AI** xếp lịch đăng.`);
      return;
    }

    if (shouldRun('auto_scheduler') && campaign.departments?.auto_scheduler) {
      await runDeptTask(campaign, DEPT_BY_ID.get('auto_scheduler'));
      store.logActivity({ campaignId: campaign.id, actor: '05. Scheduler AI', action: 'workflow.scheduled', detail: 'Đã xếp lịch đăng tự động cho các bài được phép.' });
    }

    // NEVER run Analytics before at least 1 post is actually published!
    const hasPublished = posts.some((p) => p.status === 'published');
    if (hasPublished) {
      await completeAnalyticsAndCeoReport(campaign.id);
    } else if (campaign.departments?.auto_analytics) {
      campaign.departments.auto_analytics.status = 'queued';
      await saveCampaign(campaign);
      store.logActivity({ campaignId: campaign.id, actor: 'system', action: 'workflow.analytics_blocked', detail: 'Khóa 06. Analytics AI cho đến khi có bài được xuất bản thực tế.' });
    }
  }

  /** Executes a division workflow stage-by-stage (parallel within each stage), followed by lead final review. */
  async function executeCampaign(campaign, onlyIds = null) {
    const div = campaignDivision(campaign);
    if (div.id === 'social-auto') {
      await executeSocialAutoPipeline(campaign, onlyIds);
      return;
    }
    const shouldRun = (id) => !!campaign.departments?.[id] && (!onlyIds || onlyIds.has(id));
    const leadDept = DEPT_BY_ID.get(div.leadId);

    let leadPlanMd = await readDeptFile(campaign, div.leadId);
    if (shouldRun(div.leadId)) {
      chat?.say?.('__director', `👑 **${leadDept.name}** đang tiếp nhận yêu cầu **${campaign.title}**, đọc Kho Dữ Liệu Chung và phân công các nhóm chuyên trách...`);
      leadPlanMd = await runDeptTask(campaign, leadDept, { nextStatus: 'working', quietChat: true });
      if (!leadPlanMd) return;
    }

    for (const stageIds of div.stages.slice(1)) {
      const active = stageIds.filter(shouldRun).map((id) => DEPT_BY_ID.get(id)).filter(Boolean);
      if (active.length) await Promise.all(active.map((d) => runDeptTask(campaign, d)));
    }

    if (shouldRun(div.leadId)) {
      await runLeadFinalAudit(campaign, leadPlanMd, div);
    }
  }

  /** Enforces Section 1 & 6: Social Media Automation requires an active Facebook OAuth account OR valid direct Fanpage/Webhook channel. */
  function validateSocialConnection({ accountId = '', fanpageIds = [], defaultFanpageId = '' } = {}) {
    const store = ensureSocialStore();
    const accounts = store.listSocialAccounts();
    const connectedAccs = accounts.filter((a) => a.status === 'connected');
    const allPages = store.listFanpages();
    const directValidPages = allPages.filter((p) => !p.accountId && p.enabled && p.hasToken && p.canPublish && p.status === 'connected');

    if (!connectedAccs.length && !directValidPages.length) {
      const hasExpired = accounts.some((a) => a.status === 'expired' || a.status === 'revoked');
      return {
        ok: false,
        error: hasExpired
          ? 'Tài khoản Facebook đã hết hạn hoặc bị thu hồi quyền. Vui lòng đăng nhập kết nối lại trước khi tạo lịch đăng.'
          : 'Vui lòng kết nối Facebook (hoặc gắn Webhook Make/n8n / Page Token hợp lệ trong 📡 Fanpage) trước khi tạo kế hoạch hoặc lịch đăng tự động.',
      };
    }

    if (accountId && !connectedAccs.some((a) => a.id === accountId)) {
      return { ok: false, error: 'Tài khoản Facebook được chọn hiện chưa kết nối hoặc đã hết hạn quyền.' };
    }

    const candidateIds = (Array.isArray(fanpageIds) && fanpageIds.length ? fanpageIds : (defaultFanpageId ? [defaultFanpageId] : []))
      .map(String)
      .filter(Boolean);
    const selectedPages = candidateIds.length
      ? allPages.filter((p) => candidateIds.includes(p.id))
      : allPages.filter((p) => p.enabled && (!accountId || p.accountId === accountId));

    const validPages = selectedPages.filter((p) => (
      p.enabled
      && p.hasToken
      && p.status === 'connected'
      && (p.accountId ? connectedAccs.some((a) => a.id === p.accountId) : p.canPublish)
    ));
    if (!validPages.length) {
      return { ok: false, error: 'Vui lòng chọn ít nhất 1 Fanpage hợp lệ đang hoạt động trước khi tạo lịch đăng bài.' };
    }
    return {
      ok: true,
      accountId: accountId || validPages[0].accountId || connectedAccs[0]?.id || '',
      fanpageIds: validPages.map((p) => p.id),
      fanpages: validPages,
    };
  }

  /** Creates a new campaign/workflow inside the selected division and runs selected departments (default all in division). */
  async function createCampaign(input) {
    ensureDepartmentSessions();
    const title = String(input?.title || '').trim().slice(0, 120);
    const product = String(input?.product || '').trim().slice(0, 300);
    if (!title || !product) return { ok: false, error: 'Vui lòng nhập Tên chiến dịch và Sản phẩm/Dịch vụ.' };

    const inferredDiv = Array.isArray(input?.deptIds) && input.deptIds[0] ? DEPT_BY_ID.get(input.deptIds[0])?.division : '';
    const division = DIVISION_BY_ID.has(input?.division) ? input.division : (DIVISION_BY_ID.has(inferredDiv) ? inferredDiv : 'marketing');

    let validatedSocial = null;
    if (division === 'social-auto') {
      validatedSocial = validateSocialConnection({
        accountId: input?.accountId,
        fanpageIds: input?.fanpageIds,
        defaultFanpageId: input?.defaultFanpageId,
      });
      if (!validatedSocial.ok) return validatedSocial;
    }

    const divDepts = ALL_DEPTS.filter((d) => d.division === division);

    const reqIds = Array.isArray(input?.deptIds) && input.deptIds.length
      ? divDepts.filter((d) => input.deptIds.includes(d.id)).map((d) => d.id)
      : divDepts.map((d) => d.id);
    const activeIds = reqIds.length ? reqIds : divDepts.map((d) => d.id);

    const now = Date.now();
    const day = new Date(now).toLocaleDateString('sv-SE');
    const id = `${day}-${slugify(title)}-${Math.random().toString(36).slice(2, 6)}`;
    const dir = path.join(campaignsDir, id);
    await fsp.mkdir(dir, { recursive: true });

    const departments = {};
    for (const d of divDepts) {
      if (!activeIds.includes(d.id)) continue;
      departments[d.id] = {
        id: d.id,
        code: d.code,
        name: d.name,
        shortName: d.shortName,
        title: d.title,
        file: d.file,
        status: 'queued',
        revisions: 0,
        updatedAt: now,
        history: [],
      };
    }

    const briefFields = {
      accountId: validatedSocial?.accountId || String(input?.accountId || ''),
      defaultFanpageId: String(input?.defaultFanpageId || ''),
      skuSource: String(input?.skuSource || '').trim().slice(0, 200),
      fanpageIds: validatedSocial?.fanpageIds || (Array.isArray(input?.fanpageIds) ? input.fanpageIds.map(String) : []),
      postingMode: ['schedule', 'immediate_after_approve', 'draft'].includes(input?.postingMode) ? input.postingMode : 'schedule',
      postStyle: ['photo', 'color_comments', 'text'].includes(input?.postStyle) ? input.postStyle : '',
      bgColor: String(input?.bgColor || '').trim().slice(0, 32),
      seedComments: typeof input?.seedComments === 'boolean' ? input.seedComments : null,
      commentLink: String(input?.commentLink || '').trim().slice(0, 400),
      commentProducts: sanitizeCommentProducts(input?.commentProducts),
      contentType: String(input?.contentType || '').trim().slice(0, 120),
      postCount: Number(input?.postCount) > 0 ? Math.min(30, Number(input.postCount)) : 0,
      startDate: String(input?.startDate || '').trim().slice(0, 20),
      endDate: String(input?.endDate || '').trim().slice(0, 20),
      publishDays: String(input?.publishDays || '').trim().slice(0, 80),
      publishTime: String(input?.publishTime || '').trim().slice(0, 10),
      seoKeywords: String(input?.seoKeywords || '').trim().slice(0, 300),
      tone: String(input?.tone || '').trim().slice(0, 120),
      mediaSpec: String(input?.mediaSpec || '').trim().slice(0, 500),
      ctaLink: String(input?.ctaLink || '').trim().slice(0, 300),
      approvalMode: input?.approvalMode === 'auto_rule' ? 'auto_rule' : 'manual',
    };

    const store = division === 'social-auto' ? ensureSocialStore() : null;
    const fanpageNames = store && briefFields.fanpageIds.length
      ? store.listFanpages().filter((f) => briefFields.fanpageIds.includes(f.id)).map((f) => `${f.name} (${f.platform})`)
      : [];

    const campaign = {
      id,
      kind: 'campaign',
      division,
      title,
      product,
      ...briefFields,
      audience: String(input?.audience || '').trim().slice(0, 300),
      budget: String(input?.budget || '').trim().slice(0, 120),
      channels: String(input?.channels || '').trim().slice(0, 200),
      goal: String(input?.goal || '').trim().slice(0, 200),
      notes: String(input?.notes || '').trim().slice(0, 2000),
      createdAt: now,
      dir: `campaigns/${id}`,
      departments,
    };

    await fsp.writeFile(path.join(dir, '00-brief.md'), formatBriefMd(campaign, fanpageNames) + '\n', 'utf8');
    campaigns.set(id, campaign);
    await saveCampaign(campaign);
    if (store) {
      store.upsertCampaignMeta(id, {
        paused: false,
        approvalMode: briefFields.approvalMode,
        fanpageIds: briefFields.fanpageIds,
        briefFields,
      });
      store.logActivity({
        campaignId: id,
        actor: 'director',
        action: 'campaign.created',
        detail: `Tạo chiến dịch Phòng 07 "${title}" (duyệt: ${briefFields.approvalMode}, fanpages: ${briefFields.fanpageIds.length || 'mặc định'})`,
        level: 'info',
      });
    }

    const onlySet = activeIds.length === divDepts.length ? null : new Set(activeIds);
    executeCampaign(campaign, onlySet).catch((err) => {
      chat?.system?.(`⚠️ Chiến dịch ${campaign.title} gặp lỗi điều phối: ${err.message}`);
    });

    return { ok: true, campaign };
  }

  /** Mode 2: Quick task assigned directly to 1 specialist department without full 7-dept pipeline. */
  async function createQuickTask({ deptId, title, prompt, product = '' }) {
    ensureDepartmentSessions();
    const dept = DEPT_BY_ID.get(String(deptId || ''));
    const cleanPrompt = String(prompt || '').trim().slice(0, 3000);
    if (!dept) return { ok: false, error: 'Vui lòng chọn phòng ban thực hiện.' };
    if (!cleanPrompt) return { ok: false, error: 'Vui lòng nhập nội dung việc cần làm.' };

    const cleanTitle = String(title || '').trim().slice(0, 120) || cleanPrompt.slice(0, 60);
    const now = Date.now();
    const day = new Date(now).toLocaleDateString('sv-SE');
    const id = `${day}-quick-${slugify(cleanTitle)}-${Math.random().toString(36).slice(2, 6)}`;
    const dir = path.join(campaignsDir, id);
    await fsp.mkdir(dir, { recursive: true });

    const campaign = {
      id,
      kind: 'quick',
      division: dept.division,
      title: `⚡ ${cleanTitle}`,
      product: String(product || cleanTitle).trim().slice(0, 200),
      audience: '',
      budget: '',
      channels: 'TikTok Shop, Shopee, Facebook, Pancake',
      goal: cleanTitle,
      notes: cleanPrompt,
      createdAt: now,
      dir: `campaigns/${id}`,
      departments: {
        [dept.id]: {
          id: dept.id,
          code: dept.code,
          name: dept.name,
          shortName: dept.shortName,
          title: dept.title,
          file: dept.file,
          status: 'queued',
          revisions: 0,
          updatedAt: now,
          history: [],
        },
      },
    };

    const quickPrompt = [
      `## YÊU CẦU VIỆC NHANH TỪ CHỦ CÔNG TY`,
      `**Tiêu đề:** ${cleanTitle}`,
      `**Yêu cầu cụ thể:**\n${cleanPrompt}`,
      companyData.buildContextBlock({ maxChars: 9000 }),
      `Hãy hoàn thành xuất sắc yêu cầu trên bằng tiếng Việt rõ ràng, bám sát dữ liệu trong Kho Dữ Liệu Chung (nếu thiếu thông số nào thì đánh dấu \`[CẦN ĐIỀN: ...]\`).`,
    ].join('\n\n---\n\n');

    await fsp.writeFile(path.join(dir, '00-brief.md'), `# Việc nhanh: ${cleanTitle}\n\n${cleanPrompt}\n`, 'utf8');
    campaigns.set(id, campaign);
    await saveCampaign(campaign);

    chat?.say?.('__director', `⚡ Giao việc nhanh cho **${dept.name}**: ${cleanTitle}`);
    runDeptTask(campaign, dept, { overrideUserPrompt: quickPrompt }).catch(() => {});
    return { ok: true, campaign };
  }

  /* ---------- Mode 3: Recurring schedules (data/marketing-schedules.json) ---------- */
  function loadSchedules() {
    try {
      const parsed = JSON.parse(fs.readFileSync(schedulesFile, 'utf8'));
      if (Array.isArray(parsed)) schedules = parsed;
    } catch { schedules = []; }
  }

  async function persistSchedules() {
    await writeJsonAtomic(schedulesFile, schedules);
    broadcastCampaigns();
  }

  function scheduleRunKey(sch, date = new Date()) {
    const dayKey = date.toLocaleDateString('sv-SE');
    if (sch.cadence === 'hourly') {
      const h = String(date.getHours()).padStart(2, '0');
      return `${dayKey}T${h}`;
    }
    return dayKey;
  }

  function isScheduleDue(sch, now = Date.now()) {
    if (!sch?.enabled) return false;
    const d = new Date(now);
    const key = scheduleRunKey(sch, d);
    if (sch.lastRunKey === key) return false;
    if (sch.cadence === 'hourly') {
      const hrs = Math.max(1, Number(sch.intervalHours) || 6);
      return !sch.lastRunAt || now - sch.lastRunAt >= hrs * 3600_000;
    }
    const [hh, mm] = String(sch.time || '08:30').split(':').map(Number);
    const targetMin = (Number.isFinite(hh) ? hh : 8) * 60 + (Number.isFinite(mm) ? mm : 30);
    const curMin = d.getHours() * 60 + d.getMinutes();
    if (curMin < targetMin) return false;
    if (sch.cadence === 'weekly') {
      const wantDays = Array.isArray(sch.weekdays) && sch.weekdays.length
        ? sch.weekdays.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
        : [Number.isInteger(Number(sch.weekday)) ? Number(sch.weekday) : 1];
      if (!wantDays.includes(d.getDay())) return false;
    }
    return true;
  }

  async function runScheduleNow(scheduleId, now = Date.now()) {
    const sch = schedules.find((x) => x.id === String(scheduleId || ''));
    if (!sch) return { ok: false, error: 'Không tìm thấy lịch định kỳ.' };
    if ((sch.division || 'marketing') === 'social-auto') {
      const check = validateSocialConnection({ accountId: sch.accountId, fanpageIds: sch.fanpageIds });
      if (!check.ok) {
        await pauseSchedulesForExpiredAccount(sch.accountId || '', check.error);
        return check;
      }
    }

    sch.lastRunAt = now;
    sch.lastRunKey = scheduleRunKey(sch, new Date(now));
    await persistSchedules();

    const dateLabel = new Date(now).toLocaleDateString('vi-VN');
    const titleWithDate = sch.title.includes(dateLabel) ? sch.title : `📅 ${sch.title} (${dateLabel})`;
    const cmtHint = sch.seedComments
      ? ` — Tự động rải link & bình luận bán chéo${sch.commentProducts?.length ? ` (${sch.commentProducts.map((x) => x.name).join(', ')})` : ' từ Kho SP'}${sch.commentLink ? ` · Link chung: ${sch.commentLink}` : ''}`
      : '';
    const styleNote = sch.postStyle
      ? `\n\n[Kiểu bài viết bắt buộc: ${SCHEDULE_POST_STYLE_LABEL[sch.postStyle] || sch.postStyle}${sch.postStyle === 'color_comments' ? ` (nền ${sch.bgColor || '#D80027'}, KHÔNG ghi tên sản phẩm trên card nền màu, thêm nhiều icon bắt mắt ✅🔥💥👇 và rải link dưới bình luận)` : sch.postStyle === 'photo' ? ' (kèm ảnh thật từ Kho SP & icon bắt mắt)' : ' (bài chữ ngắn gọn, không đính ảnh, kèm icon bắt mắt)'}${cmtHint}]`
      : '';
    if (sch.deptId === 'all') {
      return createCampaign({
        division: sch.division || 'marketing',
        accountId: sch.accountId || '',
        fanpageIds: sch.fanpageIds || [],
        postStyle: sch.postStyle || '',
        bgColor: sch.bgColor || '',
        seedComments: typeof sch.seedComments === 'boolean' ? sch.seedComments : null,
        commentLink: sch.commentLink || '',
        commentProducts: Array.isArray(sch.commentProducts) ? sch.commentProducts : [],
        contentType: sch.contentType || '',
        tone: sch.tone || '',
        seoKeywords: sch.seoKeywords || '',
        mediaSpec: sch.mediaSpec || '',
        mediaUrls: sch.mediaUrls || [],
        title: titleWithDate,
        product: sch.product || sch.title,
        channels: 'TikTok Shop, Shopee, Facebook, Pancake',
        notes: `${sch.prompt}${styleNote}`,
      });
    }
    return createQuickTask({
      deptId: sch.deptId,
      title: titleWithDate,
      prompt: `${sch.prompt}${styleNote}`,
      product: sch.product || sch.title,
    });
  }

  async function createSchedule(input) {
    const title = String(input?.title || '').trim().slice(0, 120);
    const prompt = String(input?.prompt || '').trim().slice(0, 2000);
    const deptId = input?.deptId === 'all' ? 'all' : DEPT_BY_ID.has(String(input?.deptId || '')) ? String(input.deptId) : '';
    const cadence = ['daily', 'weekly', 'hourly'].includes(input?.cadence) ? input.cadence : 'daily';
    if (!title || !prompt || !deptId) return { ok: false, error: 'Vui lòng nhập tên lịch, phòng ban và nội dung việc định kỳ.' };
    const division = deptId !== 'all'
      ? (DEPT_BY_ID.get(deptId)?.division || 'marketing')
      : (DIVISION_BY_ID.has(input?.division) ? input.division : 'marketing');

    let validated = null;
    if (division === 'social-auto') {
      validated = validateSocialConnection({
        accountId: input?.accountId,
        fanpageIds: input?.fanpageIds,
        defaultFanpageId: input?.defaultFanpageId,
      });
      if (!validated.ok) return validated;
    }

    const time = /^\d{1,2}:\d{2}$/.test(String(input?.time || '')) ? String(input.time).padStart(5, '0') : '08:30';
    const rawWeekday = Number.isInteger(Number(input?.weekday)) ? Math.max(0, Math.min(6, Number(input.weekday))) : 1;
    const rawWeekdays = Array.isArray(input?.weekdays)
      ? [...new Set(input.weekdays.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort((a, b) => a - b)
      : [];
    const weekdays = rawWeekdays.length ? rawWeekdays : [rawWeekday];
    const weekday = weekdays[0];
    const intervalHours = Math.max(1, Math.min(24, Number(input?.intervalHours) || 6));
    const postStyle = ['photo', 'color_comments', 'text'].includes(input?.postStyle) ? input.postStyle : '';
    const bgColor = postStyle === 'color_comments' ? (String(input?.bgColor || '#D80027').trim().slice(0, 32) || '#D80027') : '';
    const seedComments = typeof input?.seedComments === 'boolean' ? input.seedComments : postStyle === 'color_comments';
    const commentLink = String(input?.commentLink || '').trim().slice(0, 400);
    const commentProducts = sanitizeCommentProducts(input?.commentProducts);
    const contentType = String(input?.contentType || '').trim().slice(0, 120);
    const tone = String(input?.tone || '').trim().slice(0, 120);
    const seoKeywords = String(input?.seoKeywords || '').trim().slice(0, 300);
    const mediaSpec = String(input?.mediaSpec || '').trim().slice(0, 500);
    const mediaUrls = Array.isArray(input?.mediaUrls)
      ? input.mediaUrls.map((u) => String(u || '').trim()).filter(Boolean).slice(0, 8)
      : (mediaSpec ? [mediaSpec] : []);

    const sch = {
      id: `sch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      division,
      accountId: validated?.accountId || String(input?.accountId || ''),
      fanpageIds: validated?.fanpageIds || [],
      postStyle,
      bgColor,
      seedComments,
      commentLink,
      commentProducts,
      contentType,
      tone,
      seoKeywords,
      mediaSpec,
      mediaUrls,
      title,
      deptId,
      prompt,
      product: String(input?.product || '').trim().slice(0, 200),
      cadence,
      time,
      weekday,
      weekdays,
      intervalHours,
      enabled: true,
      createdAt: Date.now(),
      lastRunAt: 0,
      lastRunKey: '',
    };
    schedules.unshift(sch);
    await persistSchedules();
    return { ok: true, schedule: sch, schedules };
  }

  async function toggleSchedule(id) {
    const sch = schedules.find((x) => x.id === String(id || ''));
    if (!sch) return { ok: false, error: 'Không tìm thấy lịch định kỳ.' };
    sch.enabled = !sch.enabled;
    await persistSchedules();
    return { ok: true, schedule: sch, schedules };
  }

  async function deleteSchedule(id) {
    const before = schedules.length;
    schedules = schedules.filter((x) => x.id !== String(id || ''));
    if (schedules.length === before) return { ok: false, error: 'Không tìm thấy lịch định kỳ.' };
    await persistSchedules();
    return { ok: true, schedules };
  }

  async function checkSchedules(now = Date.now()) {
    const triggered = [];
    for (const sch of schedules) {
      if (isScheduleDue(sch, now)) {
        const res = (sch.division || 'marketing') === 'social-auto' && sch.postStyle
          ? await publishDirectFromWizard({ scheduleId: sch.id, now })
          : await runScheduleNow(sch.id, now);
        if (res.ok || res.campaign) triggered.push(sch.id);
      }
    }
    return triggered;
  }

  /** Re-runs failed/queued departments of an existing campaign (or a single department). */
  async function retryCampaign(campaignId, deptId = '') {
    ensureDepartmentSessions();
    const c = campaigns.get(safeId(campaignId));
    if (!c) return { ok: false, error: 'Không tìm thấy chiến dịch.' };

    if (deptId) {
      const dept = resolveCampaignDept(c, deptId);
      if (!dept || !c.departments?.[dept.id]) return { ok: false, error: 'Không tìm thấy chiến dịch hoặc phòng ban.' };
      runDeptTask(c, dept).catch(() => {});
      return { ok: true, campaign: c };
    }

    const retryIds = new Set();
    for (const d of ALL_DEPTS) {
      const st = c.departments?.[d.id]?.status;
      if (c.departments?.[d.id] && (st === 'error' || st === 'queued')) {
        c.departments[d.id].status = 'queued';
        c.departments[d.id].error = '';
        retryIds.add(d.id);
      }
    }
    if (!retryIds.size) return { ok: false, error: 'Không có phòng ban nào bị lỗi để chạy lại.' };
    await saveCampaign(c);
    executeCampaign(c, retryIds).catch((err) => {
      chat?.system?.(`⚠️ Lỗi chạy lại chiến dịch ${c.title}: ${err.message}`);
    });
    return { ok: true, campaign: c };
  }

  /** Approves a department deliverable (final user sign-off). */
  async function approveDeliverable(campaignId, deptId) {
    const c = campaigns.get(safeId(campaignId));
    const dState = c?.departments?.[String(deptId || '')];
    if (!c || !dState) return { ok: false, error: 'Không tìm thấy chiến dịch hoặc phòng ban.' };
    dState.status = 'approved';
    dState.approvedAt = Date.now();
    dState.updatedAt = Date.now();
    await saveCampaign(c);

    const dept = resolveCampaignDept(c, deptId);
    if (dept) emitStep(dept, 'stop', `Chủ công ty đã duyệt ${dState.file}`, 'rest');
    const s = sessions.get(`mkt:${dept?.sessionDeptId || deptId}`);
    chat?.say?.(s?.id || '__director', `✅ Chủ công ty đã duyệt **${dState.name}** (\`${dState.file}\`) cho **${c.title}**.`);
    return { ok: true, campaign: c };
  }

  /** Approves all pending deliverables in a campaign at once. */
  async function approveAll(campaignId) {
    const c = campaigns.get(safeId(campaignId));
    if (!c) return { ok: false, error: 'Không tìm thấy chiến dịch.' };
    for (const [id, d] of Object.entries(c.departments || {})) {
      if (d && d.status !== 'approved') {
        d.status = 'approved';
        d.approvedAt = Date.now();
        d.updatedAt = Date.now();
        const dept = DEPT_BY_ID.get(id);
        if (dept) emitStep(dept, 'stop', `Chủ công ty đã duyệt ${d.file}`, 'rest');
      }
    }
    await saveCampaign(c);
    chat?.say?.('__director', `🎉 Toàn bộ chiến dịch **${c.title}** đã được Chủ công ty phê duyệt!`);
    return { ok: true, campaign: c };
  }

  /** Requests revisions from a department AI with explicit user feedback. */
  async function reviseDeliverable(campaignId, deptId, feedback) {
    const c = campaigns.get(safeId(campaignId));
    const dept = resolveCampaignDept(c, deptId);
    const fb = String(feedback || '').trim().slice(0, 2000);
    if (!c || !dept || !c.departments?.[dept.id]) return { ok: false, error: 'Không tìm thấy chiến dịch hoặc phòng ban.' };
    if (!fb) return { ok: false, error: 'Vui lòng nhập nội dung góp ý để AI sửa lại.' };

    runDeptTask(c, dept, { feedback }).catch(() => {});
    return { ok: true, campaign: c };
  }

  /** Reads the Markdown file produced by a department (or 00-brief.md). */
  async function readDeliverable(campaignId, deptId) {
    const c = campaigns.get(safeId(campaignId));
    if (!c) return { ok: false, error: 'Không tìm thấy chiến dịch.' };
    const fileName = deptId === 'brief'
      ? '00-brief.md'
      : deptId === 'ceo_report'
        ? '07-ceo-report.md'
        : deptFileOf(c, String(deptId || ''));
    if (!fileName) return { ok: false, error: 'Tài liệu không hợp lệ.' };
    const full = path.join(campaignsDir, c.id, fileName);
    const content = await fsp.readFile(full, 'utf8').catch(() => '');
    return { ok: true, file: `${c.dir}/${fileName}`, fileName, content };
  }

  async function updateDeliverableContent(campaignId, deptId, content) {
    const c = campaigns.get(safeId(campaignId));
    const dState = c?.departments?.[String(deptId || '')];
    if (!c || !dState) return { ok: false, error: 'Không tìm thấy chiến dịch hoặc phòng ban.' };
    const full = path.join(campaignsDir, c.id, dState.file);
    await fsp.writeFile(full, String(content || ''), 'utf8');
    dState.updatedAt = Date.now();
    await saveCampaign(c);
    return { ok: true, campaign: c };
  }

  /* ---------- Social Media Automation: Fanpages, OAuth Accounts, Pause/Resume, Approval Center, Publisher ---------- */
  function getSocialState() {
    const store = ensureSocialStore();
    if (!store) return { metaApp: {}, accounts: [], requiredScopes: META_REQUIRED_SCOPES, scopeDocs: META_SCOPE_DESCRIPTIONS, fanpages: [], posts: [], metas: {}, metricsSummary: {}, logs: [], commentSeedRuns: [] };
    return {
      metaApp: store.pubMetaAppConfig({ rootDir }),
      accounts: store.listSocialAccounts(),
      requiredScopes: META_REQUIRED_SCOPES,
      scopeDocs: META_SCOPE_DESCRIPTIONS,
      fanpages: store.listFanpages(),
      posts: store.listPosts(),
      metas: store.listCampaignMetas(),
      metricsSummary: store.getMetricsSummary(),
      logs: store.listLogs({ limit: 150 }),
      commentSeedRuns: store.listCommentSeedRuns(20),
    };
  }

  async function pauseCampaign(campaignId, actor = 'director') {
    const c = campaigns.get(safeId(campaignId));
    if (!c) return { ok: false, error: 'Không tìm thấy chiến dịch.' };
    const store = ensureSocialStore();
    const meta = store.upsertCampaignMeta(c.id, { paused: true });
    c.paused = true;
    await saveCampaign(c);
    store.logActivity({ campaignId: c.id, actor, action: 'campaign.paused', detail: `Tạm dừng chiến dịch "${c.title}".`, level: 'warn' });
    broadcastCampaigns();
    return { ok: true, campaign: c, meta, social: getSocialState() };
  }

  async function resumeCampaign(campaignId, actor = 'director') {
    const c = campaigns.get(safeId(campaignId));
    if (!c) return { ok: false, error: 'Không tìm thấy chiến dịch.' };
    const store = ensureSocialStore();
    const meta = store.upsertCampaignMeta(c.id, { paused: false });
    c.paused = false;
    await saveCampaign(c);
    store.logActivity({ campaignId: c.id, actor, action: 'campaign.resumed', detail: `Tiếp tục chiến dịch "${c.title}".`, level: 'success' });
    broadcastCampaigns();
    return { ok: true, campaign: c, meta, social: getSocialState() };
  }

  async function approveSocialPosts({ postIds = [], campaignId = '', actor = 'director' } = {}) {
    const store = ensureSocialStore();
    const targets = postIds.length
      ? postIds
      : (campaignId ? store.listPosts({ campaignId, status: 'pending_approval' }).map((p) => p.id) : []);
    if (!targets.length) return { ok: false, error: 'Không có bài nào cần duyệt.' };

    // Ensure every post has a scheduled slot using its Fanpage's custom calendar rules before scheduling
    const pageMap = new Map(store.listFanpages().map((f) => [f.id, f]));
    for (const pid of targets) {
      const p = store.getPost(pid);
      if (p && !p.scheduledAt) {
        const fp = pageMap.get(p.fanpageId);
        const [slot] = computeFanpageSlots({
          count: 1,
          days: fp?.defaultScheduleDays || 'Mon,Wed,Fri',
          time: fp?.defaultScheduleTime || '20:00',
        });
        store.updatePost(pid, { scheduledAt: slot }, actor);
      }
    }

    const approved = store.approvePosts(targets, actor);
    const touchedCampaigns = new Set(approved.map((p) => p.campaignId));
    for (const cid of touchedCampaigns) {
      const c = campaigns.get(cid);
      if (c && c.departments?.auto_scheduler && ['queued', 'error'].includes(c.departments.auto_scheduler.status)) {
        await runDeptTask(c, DEPT_BY_ID.get('auto_scheduler')).catch(() => {});
        store.logActivity({ campaignId: cid, actor: '05. Scheduler AI', action: 'workflow.scheduled', detail: `Xếp lịch ${approved.length} bài vào Content Calendar & Hàng đợi xuất bản.` });
      }
    }
    broadcastCampaigns();
    return { ok: true, approved, social: getSocialState() };
  }

  async function publishPostNow(postId, actor = 'director') {
    const store = ensureSocialStore();
    const lock = store.acquirePublishLock(postId);
    if (!lock.ok) return lock;
    const post = lock.post;
    const fanpage = store.getFanpageSecret(post.fanpageId);

    store.logActivity({
      campaignId: post.campaignId,
      postId: post.id,
      fanpageId: post.fanpageId,
      actor,
      action: 'post.publishing',
      detail: `Đang gửi "${post.title}" lên ${fanpage?.platform || post.platform} qua API chính thức...`,
    });
    broadcastCampaigns();

    try {
      let postToSend = post;
      const useCardRender = post.postStyle === 'color_comments'
        && !(post.mediaUrls && post.mediaUrls.length)
        && ((fanpage?.platform === 'facebook' && !fanpage?.webhook_url && !process.env.OFFICE_FB_GRAPH_BASE) || Boolean(process.env.OFFICE_PUBLIC_URL));
      if (useCardRender) {
        const cardUrl = await renderColorCardPng({ rootDir, postId: post.id, text: post.body, bgColor: post.bgColor });
        if (cardUrl) postToSend = { ...post, body: '', hashtags: '', mediaUrls: [cardUrl] };
      }
      const res = await dispatchToOfficialApi({ post: postToSend, fanpage, rootDir, deferComments: true });
      const updated = store.markPublished(post.id, res, actor);
      let queuedCommentsCount = 0;
      if (Array.isArray(res.pendingComments) && res.pendingComments.length) {
        const queued = store.enqueueCommentJobs({
          postId: post.id,
          fanpageId: post.fanpageId,
          externalPostId: res.externalPostId,
          comments: res.pendingComments,
          pacing: commentPacing || {},
        });
        queuedCommentsCount = queued.length;
        if (queuedCommentsCount > 0) {
          store.logActivity({
            campaignId: post.campaignId,
            postId: post.id,
            fanpageId: post.fanpageId,
            actor,
            action: 'comments.queued',
            detail: `Đã xếp hàng rải từ từ ${queuedCommentsCount} bình luận chống spam Facebook (~12–20s/cmt, nghỉ ~1 phút mỗi 10 cmt).`,
            level: 'info',
          });
          if (schedulerStarted) scheduleNextCommentTick(1000);
        }
      }
      broadcastCampaigns();
      completeAnalyticsAndCeoReport(post.campaignId).catch(() => {});
      return { ok: true, post: store.getPost(post.id) || updated, queuedCommentsCount, social: getSocialState() };
    } catch (err) {
      const permanent = !!err?.permanent;
      const backoffMs = retryBackoffMs(post.retryCount || 0);
      const updated = store.markPublishFailed(post.id, err?.message || String(err), { permanent, backoffMs }, actor);
      if (err?.authExpired && fanpage?.account_id) {
        const status = err.code === 190 ? 'expired' : 'revoked';
        store.markAccountStatus(fanpage.account_id, status, err.message);
        await pauseSchedulesForExpiredAccount(fanpage.account_id, err.message);
      }
      broadcastCampaigns();
      return { ok: false, error: updated?.lastError || err?.message, post: updated, social: getSocialState() };
    }
  }

  async function retrySocialPost(postId, actor = 'director') {
    const store = ensureSocialStore();
    const cur = store.getPost(postId);
    if (!cur) return { ok: false, error: 'Không tìm thấy bài đăng.' };
    if (cur.status === 'published' || cur.externalPostId) return { ok: false, error: 'Bài đã xuất bản trước đó.' };
    store.updatePost(postId, { status: 'scheduled' }, actor);
    store.logActivity({ campaignId: cur.campaignId, postId, fanpageId: cur.fanpageId, actor, action: 'post.retry_manual', detail: `Kích hoạt thử lại thủ công "${cur.title}"` });
    return publishPostNow(postId, actor);
  }

  async function syncPostMetrics({ postId, manualMetrics = null } = {}) {
    const store = ensureSocialStore();
    const post = store.getPost(postId);
    if (!post) return { ok: false, error: 'Không tìm thấy bài đăng.' };
    if (manualMetrics && typeof manualMetrics === 'object') {
      const out = store.saveMetrics(postId, manualMetrics, 'manual');
      broadcastCampaigns();
      return { ...out, social: getSocialState() };
    }
    const fanpage = store.getFanpageSecret(post.fanpageId);
    const fetched = await fetchOfficialMetrics({ post, fanpage }).catch((err) => ({ ok: false, error: err.message }));
    if (!fetched.ok) return { ok: false, error: fetched.error };
    const saved = store.saveMetrics(postId, fetched.metrics, 'api');
    broadcastCampaigns();
    return { ...saved, social: getSocialState() };
  }

  function scheduleNextCommentTick(delayOverrideMs = null) {
    if (closed || !schedulerStarted) return;
    if (commentTimer) { clearTimeout(commentTimer); commentTimer = null; }
    const store = ensureSocialStore();
    const nextAt = store.getNextPendingCommentAt();
    if (!nextAt) return;
    const waitMs = delayOverrideMs !== null
      ? Math.max(50, delayOverrideMs)
      : Math.max(500, Math.min(30_000, nextAt - Date.now() + 200));
    commentTimer = setTimeout(() => {
      commentTimer = null;
      processCommentQueue().catch(() => {});
    }, waitMs);
    commentTimer.unref?.();
  }

  async function processCommentQueue(now = Date.now()) {
    if (closed || commentTickBusy) return [];
    commentTickBusy = true;
    const results = [];
    try {
      const store = ensureSocialStore();
      const minGapMs = commentPacing?.minDelayMs;
      const due = store.listDueCommentJobs(now, minGapMs);
      let shouldBroadcast = false;
      for (const job of due) {
        if (closed) break;
        const fanpage = store.getFanpageSecret(job.fanpageId);
        if (!fanpage || !fanpage.enabled || !fanpage.access_token) {
          store.pauseCommentJobs(job.postId, 'Fanpage đã tắt hoặc thiếu Access Token — tạm dừng rải bình luận.', 'auto_shield');
          shouldBroadcast = true;
          results.push({ id: job.id, postId: job.postId, ok: false, paused: true });
          continue;
        }
        try {
          const sentRes = await publishFacebookComment({
            externalPostId: job.externalPostId,
            fanpage,
            comment: job,
            rootDir,
          });
          store.markCommentJobSent(job.id, String(sentRes?.id || ''), Date.now(), minGapMs);
          shouldBroadcast = true;
          const prog = store.getCommentProgressMap([job.postId]).get(job.postId);
          if (prog && prog.pending === 0 && prog.paused === 0) {
            store.logActivity({
              postId: job.postId,
              fanpageId: job.fanpageId,
              actor: 'auto_commenter',
              action: 'comments.completed',
              detail: `Hoàn tất rải ${prog.sent}/${prog.total} bình luận dưới bài Facebook${prog.failed ? ` (${prog.failed} bình luận lỗi)` : ''}.`,
              level: prog.failed ? 'warn' : 'success',
            });
            shouldBroadcast = true;
          } else if (prog && prog.sent % 5 === 0) {
            store.logActivity({
              postId: job.postId,
              fanpageId: job.fanpageId,
              actor: 'auto_commenter',
              action: 'comments.progress',
              detail: `Đang rải từ từ: ${prog.sent}/${prog.total} bình luận sản phẩm...`,
              level: 'info',
            });
            shouldBroadcast = true;
          }
          results.push({ id: job.id, postId: job.postId, ok: true, commentIndex: job.commentIndex });
        } catch (err) {
          if (err?.spamBlocked) {
            store.pauseCommentJobs(
              job.postId,
              `Facebook cảnh báo giới hạn thao tác (code ${err.code || 368}) — tự động tạm dừng để bảo vệ Page.`,
              'auto_shield',
            );
            shouldBroadcast = true;
          } else if (err?.authExpired) {
            store.pauseCommentJobs(job.postId, `Token Facebook hết hạn hoặc thu hồi: ${err.message}`, 'auto_shield');
            if (fanpage.account_id) {
              const status = err.code === 190 ? 'expired' : 'revoked';
              store.markAccountStatus(fanpage.account_id, status, err.message);
              await pauseSchedulesForExpiredAccount(fanpage.account_id, err.message);
            }
            shouldBroadcast = true;
          } else if (err?.rateLimited || !err?.permanent) {
            const backoffTable = [5 * 60_000, 15 * 60_000, 30 * 60_000];
            const backoffMs = backoffTable[Math.min(job.retryCount || 0, backoffTable.length - 1)];
            const retryRes = store.markCommentJobRetry(job.id, err?.message || 'Rate limit', backoffMs);
            store.logActivity({
              postId: job.postId,
              fanpageId: job.fanpageId,
              actor: 'auto_commenter',
              action: retryRes.exhausted ? 'comments.item_failed' : 'comments.backoff',
              detail: `Bình luận #${job.commentIndex} tạm hoãn (${err?.message || 'giới hạn tốc độ'}) — chờ nghỉ ${Math.round(backoffMs / 60_000)} phút để tránh spam.`,
              level: 'warn',
            });
            shouldBroadcast = true;
          } else {
            store.markCommentJobFailed(job.id, err?.message || 'Lỗi bình luận');
            store.logActivity({
              postId: job.postId,
              fanpageId: job.fanpageId,
              actor: 'auto_commenter',
              action: 'comments.item_failed',
              detail: `Bỏ qua bình luận #${job.commentIndex} (${err?.message || 'lỗi dữ liệu'}) và tiếp tục các món còn lại.`,
              level: 'warn',
            });
          }
          results.push({ id: job.id, postId: job.postId, ok: false, error: err?.message || 'Error' });
        }
      }
      if (shouldBroadcast) broadcastCampaigns();
    } finally {
      commentTickBusy = false;
      if (!closed && schedulerStarted) scheduleNextCommentTick();
    }
    return results;
  }

  function pausePostComments(postId, actor = 'director') {
    const r = ensureSocialStore().pauseCommentJobs(postId, 'Tạm dừng thủ công theo yêu cầu Giám đốc.', actor);
    if (r.ok) broadcastCampaigns();
    return { ...r, social: getSocialState() };
  }

  function resumePostComments(postId, actor = 'director') {
    const r = ensureSocialStore().resumeCommentJobs(postId, actor, Date.now(), commentPacing || {});
    if (r.ok) {
      if (schedulerStarted) scheduleNextCommentTick(500);
      broadcastCampaigns();
    }
    return { ...r, social: getSocialState() };
  }

  async function listFanpagePosts(fanpageId, { limit = 25 } = {}) {
    const store = ensureSocialStore();
    const fanpage = store.getFanpageSecret(fanpageId);
    if (!fanpage) return { ok: false, error: 'Không tìm thấy Fanpage đã chọn.' };
    if (fanpage.platform !== 'facebook') {
      return { ok: false, error: 'Chức năng lấy danh sách bài viết hiện hỗ trợ Fanpage Facebook.' };
    }
    try {
      const posts = await fetchFacebookPagePosts({ fanpage, limit });
      return { ok: true, fanpageId: fanpage.id, pageName: fanpage.page_name || fanpage.name, posts };
    } catch (err) {
      if (err?.authExpired && fanpage.account_id) {
        const status = err.code === 190 ? 'expired' : 'revoked';
        store.markAccountStatus(fanpage.account_id, status, err.message);
      }
      return { ok: false, error: err?.message || 'Không lấy được danh sách bài viết từ Facebook.' };
    }
  }

  async function seedCommentsOnPagePost({
    fanpageId,
    externalPostId,
    postMessage = '',
    comments = [],
    productKeys = [],
    commentLink = '',
    actor = 'director',
  } = {}) {
    const store = ensureSocialStore();
    const fanpage = store.getFanpageSecret(fanpageId);
    if (!fanpage || !fanpage.access_token) {
      return { ok: false, error: 'Fanpage chưa có Access Token Facebook hợp lệ.' };
    }
    const cleanExtId = String(externalPostId || '').trim();
    if (!cleanExtId) return { ok: false, error: 'Thiếu ID bài viết Facebook cần rải bình luận.' };

    let commentItems = Array.isArray(comments)
      ? comments.map((c) => ({
        text: String(c?.text || '').trim(),
        imageUrl: String(c?.rawImageUrl || c?.imageUrl || '').trim(),
      })).filter((c) => c.text || c.imageUrl)
      : [];

    if (!commentItems.length && Array.isArray(productKeys) && productKeys.length) {
      const prodDoc = companyData.list().find((x) => x.id === 'products')?.content || '';
      const catalog = extractProductCatalog(prodDoc);
      const wanted = new Set(productKeys.map((k) => String(k || '').trim()).filter(Boolean));
      const picked = catalog.filter((item) => wanted.has(item.sku || item.name));
      const cleanLink = String(commentLink || '').trim();
      commentItems = picked.map((item) => {
        const priceUnit = [item.price, item.unit].filter(Boolean).join('/');
        const lines = [
          `🔥 ${item.name}${priceUnit ? ` — Giá chỉ ${priceUnit}` : ''}`,
          item.shortDesc || '✅ Hàng sẵn kho, inbox hoặc đặt ngay tại đây:',
          item.link || cleanLink || '',
        ].filter(Boolean);
        return { text: lines.join('\n'), imageUrl: item.imageUrl || '' };
      });
    }

    if (!commentItems.length) {
      return { ok: false, error: 'Chưa có sản phẩm hoặc nội dung bình luận để rải.' };
    }

    const now = Date.now();
    const seedPostId = `fb-seed:${cleanExtId}:${now.toString(36)}`;
    const queued = store.enqueueCommentJobs({
      postId: seedPostId,
      fanpageId: fanpage.id,
      externalPostId: cleanExtId,
      comments: commentItems,
      now,
      pacing: commentPacing || {},
    });

    const snippet = String(postMessage || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    store.logActivity({
      postId: seedPostId,
      fanpageId: fanpage.id,
      actor,
      action: 'comments.queued',
      detail: `Đã xếp hàng rải từ từ ${queued.length} bình luận chống spam (~12–20s/cmt, nghỉ ~1 phút mỗi 10 cmt) vào bài${snippet ? ` "${snippet}"` : ` #${cleanExtId}`}.`,
      level: 'info',
    });
    if (schedulerStarted) scheduleNextCommentTick(1000);
    broadcastCampaigns();
    return {
      ok: true,
      postId: seedPostId,
      externalPostId: cleanExtId,
      queuedCount: queued.length,
      social: getSocialState(),
    };
  }

  async function analyzeFanpagePost({
    fanpageId,
    externalPostId,
    message = '',
    createdTime = '',
    permalinkUrl = '',
  } = {}) {
    const store = ensureSocialStore();
    const fanpage = store.getFanpageSecret(fanpageId);
    if (!fanpage || !fanpage.access_token) {
      return { ok: false, error: 'Fanpage chưa có Access Token Facebook hợp lệ.' };
    }
    const cleanExtId = String(externalPostId || '').trim();
    if (!cleanExtId) return { ok: false, error: 'Thiếu ID bài viết Facebook cần đánh giá.' };

    let metrics = { impressions: 0, reach: 0, likes: 0, comments: 0, shares: 0, clicks: 0 };
    let metricsError = '';
    try {
      const mRes = await fetchOfficialMetrics({ post: { externalPostId: cleanExtId }, fanpage });
      if (mRes?.metrics) metrics = mRes.metrics;
      if (mRes?.insightsError) metricsError = mRes.insightsError;
    } catch (err) {
      if (err?.authExpired && fanpage.account_id) {
        const status = err.code === 190 ? 'expired' : 'revoked';
        store.markAccountStatus(fanpage.account_id, status, err.message);
      }
      metricsError = err?.message || 'Không kéo được chỉ số từ Facebook API.';
    }

    const totalEngage = (metrics.likes || 0) + (metrics.comments || 0) + (metrics.shares || 0);
    const engRate = metrics.reach > 0 ? ((totalEngage / metrics.reach) * 100).toFixed(2) : '0.00';
    const cleanMsg = String(message || '').trim() || '(Bài viết không có nội dung chữ — chỉ có ảnh/video)';
    const analyticsCtx = buildDeptSkillsContext({ rootDir, deptId: 'analytics', query: cleanMsg, maxChars: 6000 });
    const seoCtx = buildDeptSkillsContext({ rootDir, deptId: 'product', query: cleanMsg, maxChars: 8000 });
    const skillsBlock = [analyticsCtx.promptBlock, seoCtx.promptBlock].filter(Boolean).join('\n\n');
    const systemPrompt = [
      'Bạn là Chuyên gia Phân tích Hiệu quả Nội dung, SEO & Tăng trưởng Fanpage Facebook (thuộc Phòng Tự Đăng Bài AI).',
      'Hãy đánh giá bài viết dựa trên NỘI DUNG thực tế, CHỈ SỐ tương tác thực tế từ Facebook API, và bộ kỹ năng SEO / Copywriting / Analytics dưới đây.',
      'Trả lời bằng tiếng Việt ngắn gọn, thực chiến, định dạng Markdown rõ ràng gồm 3 phần:',
      '1. **Đánh giá hiệu quả & Chuẩn SEO** (nhận xét điểm mạnh, điểm yếu của hook, từ khóa/hashtag SEO, nội dung, CTA và tỷ lệ tương tác).',
      '2. **Phương án cải thiện cụ thể (3–5 ý)** (chỉ rõ cần sửa gì ở câu mở đầu, từ khóa tìm kiếm tự nhiên, bố cục, kêu gọi hành động, hoặc cách rải bình luận/khung giờ).',
      '3. **Gợi ý 2 mẫu caption viết lại chuẩn SEO & tối ưu tương tác** để người dùng có thể copy dùng ngay.',
      skillsBlock ? `\n---\n## Kỹ năng Marketing & SEO áp dụng\n${skillsBlock}` : '',
    ].filter(Boolean).join('\n');
    const userPrompt = [
      `Fanpage: ${fanpage.page_name || fanpage.name}`,
      `ID bài viết: ${cleanExtId}`,
      createdTime ? `Ngày đăng: ${new Date(createdTime).toLocaleString('vi-VN')}` : '',
      permalinkUrl ? `Link: ${permalinkUrl}` : '',
      '',
      'CHỈ SỐ THỰC TẾ TỪ FACEBOOK:',
      `- Hiển thị (Impressions): ${metrics.impressions}`,
      `- Tiếp cận (Reach): ${metrics.reach}`,
      `- Lượt thích (Likes): ${metrics.likes}`,
      `- Bình luận (Comments): ${metrics.comments}`,
      `- Chia sẻ (Shares): ${metrics.shares}`,
      `- Lượt click (Clicks): ${metrics.clicks}`,
      `- Tỷ lệ tương tác / Reach: ${engRate}%`,
      metricsError ? `- Lưu ý API chỉ số: ${metricsError}` : '',
      '',
      'NỘI DUNG BÀI VIẾT:',
      cleanMsg.slice(0, 3000),
    ].filter(Boolean).join('\n');

    let analysis = '';
    let aiError = '';
    let provider = '';
    let model = '';
    try {
      const llmRes = await generateDeliverable({
        config: llmConfig,
        dept: { id: 'analytics', name: 'Analytics AI', shortName: 'Analytics' },
        systemPrompt,
        userPrompt,
        brief: { title: 'Đánh giá hiệu quả bài viết Fanpage' },
      });
      analysis = String(llmRes?.text || '').trim();
      provider = llmRes?.provider || '';
      model = llmRes?.model || '';
    } catch (err) {
      aiError = err?.message || 'Chưa cấu hình API AI hoặc AI không phản hồi.';
    }

    return {
      ok: true,
      fanpageId: fanpage.id,
      pageName: fanpage.page_name || fanpage.name,
      externalPostId: cleanExtId,
      metrics,
      engagementRate: Number(engRate),
      metricsError,
      analysis,
      aiError,
      provider,
      model,
    };
  }

  /* ---------- Competitor Intelligence (Apify + Meta Ad Library) & Safe Video Reup ---------- */
  function getCompetitorState() {
    const store = ensureSocialStore();
    if (!store) return { config: { apifyConfigured: false, apifyMasked: '' }, posts: [], topReport: '', drafts: [] };
    return {
      config: store.pubCompetitorConfig(),
      posts: store.listCompetitorPosts(40),
      drafts: store.listReupDrafts(30),
    };
  }

  function saveCompetitorConfig({ apifyToken = '' } = {}) {
    const store = ensureSocialStore();
    const config = store.saveCompetitorToken(apifyToken);
    return { ok: true, config };
  }

  async function scanCompetitorPosts({
    query = '',
    pageUrls = '',
    useApify = true,
    useMetaAds = true,
    apifyMode = 'pages',
    country = 'VN',
    maxItems = 50,
    newerThanDays = 30,
    minScore = 0,
  } = {}) {
    const store = ensureSocialStore();
    let collected = [];
    const errors = [];
    const days = Number(newerThanDays) || 0;
    const minEng = Math.max(0, Number(minScore) || 0);

    if (useApify) {
      const apifyTok = store.getCompetitorTokenSecret();
      const targets = apifyMode === 'search' ? query : (pageUrls || query);
      if (!apifyTok) {
        errors.push('Apify: Chưa nhập Apify API Token.');
      } else if (!String(targets || '').trim()) {
        errors.push('Apify: Hãy nhập link Fanpage đối thủ hoặc từ khóa.');
      } else {
        try {
          const rows = await fetchApifyCompetitorPosts({ token: apifyTok, mode: apifyMode, targets, maxItems, newerThanDays: days });
          collected.push(...rows);
        } catch (err) {
          errors.push(`Apify: ${err?.message || 'Lỗi kết nối Apify'}`);
        }
      }
    }

    if (useMetaAds) {
      const cleanQ = String(query || '').trim();
      const fbAcc = store.listSocialAccounts().find((a) => a.provider === 'facebook' && a.status === 'connected');
      const accSecret = fbAcc ? store.getSocialAccountSecret(fbAcc.id) : null;
      const fpToken = store.listFanpages().find((f) => f.platform === 'facebook' && f.enabled)
        ? store.getFanpageSecret(store.listFanpages().find((f) => f.platform === 'facebook' && f.enabled).id)?.access_token
        : '';
      const metaTok = accSecret?.user_access_token || fpToken || '';
      if (!cleanQ) {
        if (!useApify) errors.push('Meta Ad Library: Hãy nhập từ khóa chủ đề để tìm quảng cáo.');
      } else {
        let metaDone = false;
        if (metaTok) {
          try {
            const rows = await fetchMetaAdLibraryPosts({ accessToken: metaTok, query: cleanQ, country, limit: maxItems });
            collected.push(...rows);
            metaDone = true;
          } catch (err) {
            const apifyTok = store.getCompetitorTokenSecret();
            let fallbackErr = '';
            if (apifyTok) {
              try {
                const fbRows = await fetchApifyMetaAdsFallback({ token: apifyTok, query: cleanQ, country, limit: maxItems });
                if (fbRows.length) { collected.push(...fbRows); metaDone = true; }
              } catch (fbErr) {
                fallbackErr = fbErr?.message || '';
              }
            }
            if (!metaDone) {
              errors.push(fallbackErr ? `Meta Ad Library (Apify): ${fallbackErr}` : `Meta Ad Library: ${err?.message || 'App chưa được cấp quyền Ad Library API.'}`);
            }
          }
        } else {
          const apifyTok = store.getCompetitorTokenSecret();
          if (apifyTok) {
            try {
              const fbRows = await fetchApifyMetaAdsFallback({ token: apifyTok, query: cleanQ, country, limit: maxItems });
              collected.push(...fbRows);
              metaDone = true;
            } catch (err) {
              errors.push(`Meta Ad Library (Apify): ${err?.message || 'Lỗi quét Thư viện quảng cáo'}`);
            }
          }
          if (!metaDone && !errors.length) errors.push('Meta Ad Library: Chưa kết nối Facebook ở tab Kênh đăng.');
        }
      }
    }

    if (days > 0 && collected.length) {
      const cutoff = Date.now() - days * 86_400_000;
      const fresh = collected.filter((p) => !p.createdAt || p.createdAt >= cutoff);
      if (fresh.length) collected = fresh;
    }
    if (minEng > 0 && collected.length) {
      const hot = collected.filter((p) => p.score >= minEng);
      if (hot.length) collected = hot;
      else errors.push(`Không có bài nào đạt mức ≥ ${minEng} điểm tương tác trong kết quả vừa quét — đang hiển thị các bài cao nhất tìm được.`);
    }
    // Sort highest engagement first (likes + 3*comments + 5*shares), newest as tie-breaker
    collected.sort((a, b) => (b.score - a.score) || (b.createdAt - a.createdAt));

    if (collected.length) {
      store.clearCompetitorPosts();
      store.saveCompetitorPosts(collected);
    }

    const top10 = store.listCompetitorPosts(10);
    let topReport = '';
    let aiError = '';
    if (top10.length) {
      const seoCtx = buildDeptSkillsContext({ rootDir, deptId: 'product', query: String(query || ''), maxChars: 5000 });
      const resCtx = buildDeptSkillsContext({ rootDir, deptId: 'research', query: String(query || ''), maxChars: 4000 });
      const systemPrompt = [
        'Bạn là Chuyên gia Phân tích Đối thủ & Tối ưu Chuyển đổi (Phòng Phân tích Đối thủ).',
        'Dựa trên danh sách các bài viết/quảng cáo thu thập từ Apify và Meta Ad Library, hãy chọn & xếp hạng Top bài nổi bật nhất (tối đa 10 bài) có khả năng chuyển đổi / viral tốt nhất.',
        'Trả lời bằng tiếng Việt ngắn gọn, rõ ràng theo Markdown:',
        '1. **Tổng quan xu hướng chủ đề** (khách hàng đang quan tâm điều gì, format nào thắng).',
        '2. **Phân tích Top bài chuyển đổi tốt nhất** (chỉ rõ Hook mở đầu, góc đánh tâm lý, CTA giữ chân).',
        '3. **Đề xuất kịch bản/caption chuẩn SEO để triển khai ngay** cho Fanpage của mình.',
        resCtx.promptBlock || '',
        seoCtx.promptBlock || '',
      ].filter(Boolean).join('\n\n');
      const userPrompt = top10.map((p, i) => (
        `#${i + 1} [${p.source}] ${p.pageName} | Điểm: ${p.score} | Like: ${p.likes}, Cmt: ${p.comments}, Share: ${p.shares}, AdsDays: ${p.adsDays}\nURL: ${p.postUrl}\nNội dung: ${(p.message || '').slice(0, 400)}`
      )).join('\n\n');
      try {
        const aiRes = await generateDeliverable({
          config: llmConfig,
          dept: { id: 'research', name: 'Phân tích Đối thủ', shortName: 'Đối thủ' },
          systemPrompt,
          userPrompt,
          brief: { title: `Top 10 bài đối thủ: ${query || 'Fanpage'}` },
        });
        topReport = String(aiRes?.text || '').trim();
      } catch (err) {
        aiError = err?.message || 'Chưa cấu hình API AI để tổng hợp Top 10.';
      }
    }

    return {
      ok: collected.length > 0 || !errors.length,
      count: collected.length,
      posts: store.listCompetitorPosts(40),
      top10,
      topReport,
      aiError,
      errors,
      config: store.pubCompetitorConfig(),
    };
  }

  async function saveReupVideoDraft(input = {}) {
    const store = ensureSocialStore();
    let localFile = String(input.localFile || '').trim();
    if (input.videoBase64 && input.fileName) {
      const m = /^data:(video\/[a-z0-9.+-]+);base64,(.+)$/i.exec(String(input.videoBase64));
      if (!m) return { ok: false, error: 'Định dạng video không hợp lệ (hỗ trợ MP4, MOV, WEBM).' };
      const buf = Buffer.from(m[2], 'base64');
      if (buf.length > 50 * 1024 * 1024) return { ok: false, error: 'Video vượt quá giới hạn 50MB.' };
      const mediaDir = path.join(rootDir, 'company-data', 'reup-videos');
      await fsp.mkdir(mediaDir, { recursive: true });
      const safeName = `${Date.now().toString(36)}-${path.basename(String(input.fileName)).replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const fullPath = path.join(mediaDir, safeName);
      await fsp.writeFile(fullPath, buf);
      localFile = fullPath;
    }
    const draft = store.saveReupDraft({ ...input, localFile });
    return { ok: true, draft, drafts: store.listReupDrafts(30) };
  }

  async function auditReupVideoDraft(id) {
    const store = ensureSocialStore();
    const draft = store.getReupDraft(id);
    if (!draft) return { ok: false, error: 'Không tìm thấy bản nháp video reup.' };
    if (!draft.sourceAuthor || !draft.sourceUrl) {
      const updated = store.saveReupDraft({
        id: draft.id,
        auditVerdict: 'block',
        auditReport: 'CHẶN ĐĂNG: Thiếu thông tin ghi nguồn bắt buộc (Tên tác giả/Page gốc và Link bài viết gốc). Hãy điền đầy đủ trước khi kiểm duyệt.',
        auditData: { verdict: 'block', missingCredit: true },
      });
      return { ok: true, draft: updated, drafts: store.listReupDrafts(30) };
    }

    const systemPrompt = [
      'Bạn là Chuyên viên Kiểm duyệt Bản quyền & Chính sách Cộng đồng Facebook (Compliance Gate).',
      'Hãy kiểm tra bản nháp Reup Video sau đây (đặc biệt lưu ý các video hoàn cảnh khó khăn / nhân văn / chia sẻ lại từ nguồn khác) theo 2 tiêu chí nghiêm ngặt:',
      '1. **Bản quyền & Ghi nguồn:** Đã ghi rõ tên tác giả/Page gốc và link nguồn chưa? Có nguy cơ dính watermark TikTok/Douyin/CapCut/logo Page khác hoặc reup thô nguyên gốc chưa có giá trị biên tập không? Có nguy cơ nhạc nền bản quyền không?',
      '2. **Chính sách Facebook:** Nội dung có vi phạm tiêu chuẩn cộng đồng không (bóc lột nỗi đau, hình ảnh thương tích/trẻ em nhạy cảm, kêu gọi quyên góp/chuyển khoản cá nhân trái phép, giật tít sai sự thật, câu tương tác spam)?',
      'Trả về đúng JSON hợp lệ (không bọc markdown nếu không cần, hoặc JSON thuần) với cấu trúc:',
      '{"verdict":"pass|warn|block","copyrightRisk":"low|medium|high","policyRisk":"low|medium|high","issues":["..."],"fixes":["..."],"safeCaption":"caption đã chỉnh sửa an toàn kèm dòng Nguồn rõ ràng"}',
    ].join('\n');

    const userPrompt = [
      `Tiêu đề: ${draft.title}`,
      `Nguồn tác giả/Page gốc: ${draft.sourceAuthor}`,
      `Link nguồn gốc: ${draft.sourceUrl}`,
      `Video: ${draft.localFile ? `Tệp cục bộ (${path.basename(draft.localFile)})` : (draft.videoUrl || 'Chưa đính kèm')}`,
      `Caption dự kiến:\n${draft.caption || '(Trống)'}`,
    ].join('\n');

    let verdict = 'warn';
    let auditData = { verdict: 'warn', issues: [], fixes: [], safeCaption: '' };
    let auditReport = '';
    try {
      const res = await generateDeliverable({
        config: llmConfig,
        dept: { id: 'auto_qc', name: 'Kiểm duyệt An toàn FB', shortName: 'QC' },
        systemPrompt,
        userPrompt,
        brief: { title: 'Kiểm duyệt Reup Video' },
      });
      const raw = String(res?.text || '').trim();
      const jsonMatch = /\{[\s\S]*\}/.exec(raw);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (['pass', 'warn', 'block'].includes(parsed?.verdict)) verdict = parsed.verdict;
        auditData = { ...auditData, ...parsed, verdict };
      }
      const lines = [
        `Kết luận: ${verdict === 'pass' ? 'AN TOÀN ĐỂ ĐĂNG' : verdict === 'block' ? 'NGUY CƠ CAO — CHẶN ĐĂNG' : 'CẦN LƯU Ý / CHỈNH SỬA'}`,
        ...(Array.isArray(auditData.issues) && auditData.issues.length ? ['', 'Vấn đề phát hiện:', ...auditData.issues.map((x) => `- ${x}`)] : []),
        ...(Array.isArray(auditData.fixes) && auditData.fixes.length ? ['', 'Cách khắc phục đề xuất:', ...auditData.fixes.map((x) => `- ${x}`)] : []),
      ];
      auditReport = lines.join('\n');
    } catch (err) {
      return { ok: false, error: err?.message || 'Không gọi được AI kiểm duyệt.' };
    }

    const updated = store.saveReupDraft({
      id: draft.id,
      auditVerdict: verdict,
      auditReport,
      auditData,
    });
    return { ok: true, draft: updated, drafts: store.listReupDrafts(30) };
  }

  async function publishReupVideoDraft({ id, fanpageId, actor = 'director' } = {}) {
    const store = ensureSocialStore();
    const draft = store.getReupDraft(id);
    if (!draft) return { ok: false, error: 'Không tìm thấy bản nháp video reup.' };
    if (!draft.sourceAuthor || !draft.sourceUrl) {
      return { ok: false, error: 'Thiếu ghi nguồn (Tên tác giả/Page gốc và Link gốc) — không được phép đăng.' };
    }
    if (draft.auditVerdict === 'pending' || draft.auditVerdict === 'block') {
      return { ok: false, error: draft.auditVerdict === 'block' ? 'Bài viết bị AI cảnh báo vi phạm mức cao — không thể đăng.' : 'Hãy bấm "AI Kiểm tra Bản quyền & Chính sách FB" trước khi đăng.' };
    }
    const fanpage = store.getFanpageSecret(fanpageId || draft.fanpageId);
    if (!fanpage || !fanpage.access_token) {
      return { ok: false, error: 'Hãy chọn Fanpage Facebook đã kết nối hợp lệ.' };
    }
    const creditLine = `📌 Nguồn: ${draft.sourceAuthor} (${draft.sourceUrl})`;
    const baseCap = String(draft.caption || '').trim();
    const fullDesc = baseCap.includes(draft.sourceUrl) ? baseCap : [baseCap, '', creditLine].filter(Boolean).join('\n');

    try {
      const pubRes = await publishFacebookVideo({
        fanpage,
        videoUrl: draft.videoUrl,
        localFilePath: draft.localFile,
        description: fullDesc,
      });
      const updated = store.saveReupDraft({
        id: draft.id,
        status: 'published',
        fanpageId: fanpage.id,
        externalPostId: pubRes.externalPostId,
      });
      store.logActivity({
        fanpageId: fanpage.id,
        actor,
        action: 'post.published',
        detail: `Đã đăng Video Reup có ghi nguồn (${draft.sourceAuthor}) lên ${fanpage.name}.`,
        level: 'success',
      });
      return { ok: true, draft: updated, drafts: store.listReupDrafts(30) };
    } catch (err) {
      return { ok: false, error: err?.message || 'Không đăng được video lên Facebook.' };
    }
  }

  function deleteReupVideoDraft(id) {
    const store = ensureSocialStore();
    store.deleteReupDraft(id);
    return { ok: true, drafts: store.listReupDrafts(30) };
  }

  async function processPublishQueue(now = Date.now()) {
    const store = ensureSocialStore();
    const due = store.listDueForPublish(now);
    const results = [];
    for (const p of due) {
      const r = await publishPostNow(p.id, 'auto_publisher');
      results.push({ id: p.id, ok: r.ok, error: r.error || '' });
    }
    return results;
  }

  function getState() {
    const list = [...campaigns.values()].sort((a, b) => b.createdAt - a.createdAt);
    return {
      divisions: DIVISIONS,
      departments: ALL_DEPTS.map(({ id, division, order, code, name, shortName, agentName, roomName, roleSummary, file, title, color }) => ({
        id, division, order, code, name, shortName, agentName, roomName, roleSummary, file, title, color,
      })),
      campaigns: list,
      llm: llmConfig.pub(),
      skills: listMarketingSkills(rootDir),
      companyData: companyData.list(),
      schedules,
      social: getSocialState(),
    };
  }

  function init({ startScheduler = true } = {}) {
    companyData.ensureDefaults();
    ensureSocialStore();
    loadExisting();
    loadSchedules();
    ensureDepartmentSessions();
    if (startScheduler && !schedTimer) {
      schedulerStarted = true;
      schedTimer = setInterval(() => {
        checkSchedules().catch(() => {});
        processPublishQueue().catch(() => {});
      }, 30_000);
      schedTimer.unref?.();
      scheduleNextCommentTick(2000);
    }
  }

  async function generatePostVariants(input = {}) {
    const companyContext = companyData.buildContextBlock();
    const products = extractProductCatalog(companyContext);
    const { promptBlock: skillsContext } = buildDeptSkillsContext({
      rootDir,
      deptId: 'creative',
      query: 'facebook visual formatting social copy hook bullets cta',
      maxChars: 6500,
    });
    return generateLlmPostVariants({
      config: llmConfig,
      postStyle: ['photo', 'color_comments', 'text'].includes(input?.postStyle) ? input.postStyle : 'photo',
      idea: String(input?.idea || '').trim().slice(0, 1200),
      seoKeywords: String(input?.seoKeywords || '').trim().slice(0, 300),
      fanpageName: String(input?.fanpageName || '').trim().slice(0, 120),
      productName: String(input?.productName || '').trim().slice(0, 120),
      companyContext,
      skillsContext,
      products,
    });
  }

  async function publishDirectFromWizard(rawInput = {}) {
    const store = ensureSocialStore();
    if (rawInput?.sourcePostId) {
      const src = store.getPost(String(rawInput.sourcePostId));
      if (!src) return { ok: false, error: 'Không tìm thấy bài viết gốc để chạy lại.' };
      const fp = store.getFanpage(src.fanpageId);
      if (!fp || !fp.enabled) return { ok: false, error: 'Fanpage của bài viết này hiện không khả dụng.' };
      const now = Date.now();
      const day = new Date(now).toLocaleDateString('sv-SE');
      const id = `${day}-direct-rerun-${Math.random().toString(36).slice(2, 6)}`;
      const cloned = [{
        id: `post-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        campaignId: id,
        fanpageId: src.fanpageId,
        platform: src.platform || fp.platform,
        postCode: src.postCode || 'POST-01',
        title: src.title,
        body: src.body,
        hashtags: src.hashtags || '',
        ctaLink: src.ctaLink || '',
        postStyle: src.postStyle || 'photo',
        bgColor: src.bgColor || '',
        mediaPrompt: src.mediaPrompt || '',
        mediaUrls: Array.isArray(src.mediaUrls) ? src.mediaUrls : [],
        comments: Array.isArray(src.comments) ? src.comments : [],
        scheduledAt: now,
        dedupKey: `${id}:${src.fanpageId}:${now}`,
        status: 'approved',
      }];
      const saved = store.upsertPosts(id, cloned);
      if (saved.length) store.approvePosts(saved.map((p) => p.id), 'director');
      const res = saved.length ? await publishPostNow(saved[0].id, 'director') : { ok: false, error: 'Không tạo được bản chạy lại' };
      broadcastCampaigns();
      return {
        ok: Boolean(res?.ok),
        publishedCount: res?.ok ? 1 : 0,
        error: res?.ok ? '' : (res?.error || 'Không chạy lại được bài viết'),
        social: getSocialState(),
      };
    }
    const sch = rawInput?.scheduleId ? schedules.find((x) => x.id === String(rawInput.scheduleId)) : null;
    if (rawInput?.scheduleId && !sch) return { ok: false, error: 'Không tìm thấy lịch định kỳ.' };
    const input = sch
      ? {
        accountId: sch.accountId || '',
        fanpageIds: sch.fanpageIds || [],
        postStyle: sch.postStyle || 'photo',
        bgColor: sch.bgColor || '',
        seoKeywords: sch.seoKeywords || '',
        product: sch.product || '',
        mediaSpec: sch.mediaSpec || '',
        mediaUrls: sch.mediaUrls || [],
        seedComments: typeof sch.seedComments === 'boolean' ? sch.seedComments : undefined,
        commentLink: sch.commentLink || '',
        commentProducts: sch.commentProducts || [],
        prompt: sch.prompt || '',
        title: sch.title || '',
        ...rawInput,
      }
      : rawInput;

    const validated = validateSocialConnection({
      accountId: input?.accountId,
      fanpageIds: input?.fanpageIds,
      defaultFanpageId: input?.defaultFanpageId,
    });
    if (!validated.ok) return validated;

    const postStyle = ['photo', 'color_comments', 'text'].includes(input?.postStyle) ? input.postStyle : 'photo';
    const bgColor = postStyle === 'color_comments' ? (String(input?.bgColor || '#D80027').trim().slice(0, 32) || '#D80027') : '';
    const seoKeywords = String(input?.seoKeywords || '').trim().slice(0, 300);
    const product = String(input?.product || '').trim().slice(0, 200);
    const mediaSpec = String(input?.mediaSpec || '').trim().slice(0, 500);
    const mediaUrls = Array.isArray(input?.mediaUrls)
      ? input.mediaUrls.map((u) => String(u || '').trim()).filter(Boolean).slice(0, 8)
      : (mediaSpec ? [mediaSpec] : []);
    const seedComments = typeof input?.seedComments === 'boolean' ? input.seedComments : postStyle === 'color_comments';
    const commentLink = String(input?.commentLink || '').trim().slice(0, 400);
    const commentProducts = sanitizeCommentProducts(input?.commentProducts);

    const allFanpages = store.listFanpages();
    const selectedPages = validated.fanpageIds?.length
      ? allFanpages.filter((fp) => validated.fanpageIds.includes(fp.id))
      : allFanpages.filter((fp) => fp.enabled);

    const now = Number(rawInput?.now) || Date.now();
    if (sch) {
      sch.lastRunAt = now;
      sch.lastRunKey = scheduleRunKey(sch, new Date(now));
      await persistSchedules();
    }

    let body = String(input?.body || '').trim();
    let hashtags = String(input?.hashtags || '').trim();
    if (!input?.useExactBody || !body) {
      const generated = await generatePostVariants({
        postStyle,
        idea: String(input?.prompt || input?.idea || '').trim(),
        seoKeywords,
        fanpageName: selectedPages[0]?.name || '',
        productName: product,
      });
      const first = generated?.variants?.[0];
      if (first?.body) {
        body = first.body;
        hashtags = first.hashtags || '';
      } else {
        body = String(input?.prompt || product || 'Bài đăng từ Văn phòng AI').trim();
      }
    }

    const day = new Date(now).toLocaleDateString('sv-SE');
    const title = String(input?.title || '').trim().slice(0, 120) || `Đăng ngay · ${product || selectedPages[0]?.name || 'Bài viết'}`;
    const id = `${day}-direct-${slugify(title)}-${Math.random().toString(36).slice(2, 6)}`;
    const briefFields = {
      accountId: validated.accountId || '',
      fanpageIds: validated.fanpageIds || [],
      postingMode: 'immediate_after_approve',
      postStyle,
      bgColor,
      seedComments,
      commentLink,
      commentProducts,
      seoKeywords,
      mediaSpec,
      mediaUrls,
      approvalMode: 'manual',
    };
    const campaign = {
      id,
      kind: 'direct',
      division: 'social-auto',
      title: `⚡ ${title}`,
      product: product || title,
      ...briefFields,
      createdAt: now,
      dir: `campaigns/${id}`,
      departments: {},
    };
    await fsp.mkdir(path.join(campaignsDir, id), { recursive: true });
    campaigns.set(id, campaign);
    await saveCampaign(campaign);
    store.upsertCampaignMeta(id, { paused: false, approvalMode: 'manual', fanpageIds: briefFields.fanpageIds, briefFields });

    const companyDataMd = companyData.buildContextBlock({ maxChars: 100_000 });
    const contentMd = `## [POST-01] ${title}\n${body}${hashtags ? `\n${hashtags}` : ''}`;
    const built = buildSocialPostsFromDeliverables({
      campaign,
      meta: { approvalMode: 'manual', fanpageIds: briefFields.fanpageIds, briefFields },
      fanpages: selectedPages,
      contentMd,
      qcMd: 'Workflow status: PASS\n| POST-01 | PASS | Chạy & đăng trực tiếp |',
      companyDataMd,
    });
    const saved = store.upsertPosts(id, built);
    if (saved.length) store.approvePosts(saved.map((p) => p.id), 'director');

    const results = [];
    for (const p of saved) {
      results.push(await publishPostNow(p.id, 'director'));
    }
    broadcastCampaigns();
    const okCount = results.filter((r) => r.ok).length;
    const queuedCommentsCount = results.reduce((sum, r) => sum + (Number(r.queuedCommentsCount) || 0), 0);
    const firstErr = results.find((r) => !r.ok)?.error || '';
    return {
      ok: okCount > 0,
      campaign,
      results,
      publishedCount: okCount,
      queuedCommentsCount,
      error: okCount ? '' : (firstErr || 'Không xuất bản được bài'),
      social: getSocialState(),
    };
  }

  return {
    init,
    getState,
    getSocialState,
    generatePostVariants,
    publishDirectFromWizard,
    createCampaign,
    createQuickTask,
    retryCampaign,
    pauseCampaign,
    resumeCampaign,
    createSchedule,
    toggleSchedule,
    runScheduleNow,
    deleteSchedule,
    checkSchedules,
    isScheduleDue,
    approveDeliverable,
    approveAll,
    reviseDeliverable,
    readDeliverable,
    updateDeliverableContent,
    saveMetaApp: (input) => {
      const r = ensureSocialStore().saveMetaAppConfig(input, { rootDir });
      if (r.ok) broadcastCampaigns();
      return { ...r, social: getSocialState() };
    },
    verifyAndSaveMetaApp: async (input = {}) => {
      const appId = String(input?.appId || '').trim();
      const store = ensureSocialStore();
      const existing = store.getMetaAppConfigSecret({ rootDir });
      const appSecret = String(input?.appSecret || existing?.appSecret || '').trim();
      if (!appId || !appSecret) {
        return { ok: false, error: 'Thất bại — vui lòng nhập đầy đủ cả App ID và Khóa bí mật (App Secret).' };
      }
      if (input?.verify !== false && !process.env.OFFICE_FB_GRAPH_BASE) {
        try {
          const checkUrl = `https://graph.facebook.com/oauth/access_token?${new URLSearchParams({
            client_id: appId,
            client_secret: appSecret,
            grant_type: 'client_credentials',
          })}`;
          const res = await fetch(checkUrl, { signal: AbortSignal.timeout(10_000) });
          const data = await res.json().catch(() => null);
          if (!res.ok || !data?.access_token) {
            const detail = data?.error?.message ? ` (${data.error.message})` : '';
            return { ok: false, error: `Thất bại — App ID hoặc Khóa bí mật không đúng${detail}.` };
          }
        } catch {
          return { ok: false, error: 'Thất bại — không kết nối được tới Facebook để kiểm tra App ID & Khóa bí mật.' };
        }
      }
      const r = store.saveMetaAppConfig({ ...input, appId, appSecret }, { rootDir });
      if (r.ok) broadcastCampaigns();
      return {
        ...r,
        verified: true,
        message: 'Bạn đã thêm thành công! Bấm "Đăng nhập Facebook" bên dưới để lấy danh sách Page.',
        social: getSocialState(),
      };
    },
    createFacebookAuthUrl: ({ origin = '', accountId = '' } = {}) => {
      ensureSocialStore();
      return fbOAuth.createAuthSession({ origin, accountId });
    },
    handleFacebookCallback: async (params) => {
      ensureSocialStore();
      const res = await fbOAuth.handleOAuthCallback(params);
      broadcastCampaigns();
      return { ...res, social: getSocialState() };
    },
    syncFacebookPages: async (accountId) => {
      ensureSocialStore();
      const res = await fbOAuth.syncAccountFanpages(accountId);
      broadcastCampaigns();
      return { ...res, social: getSocialState() };
    },
    checkFacebookAccount: async (accountId) => {
      ensureSocialStore();
      const res = await fbOAuth.inspectAccountHealth(accountId);
      broadcastCampaigns();
      return { ...res, social: getSocialState() };
    },
    disconnectFacebookAccount: async (accountId, actor = 'director') => {
      const res = ensureSocialStore().disconnectSocialAccount(accountId, actor);
      if (res.ok) {
        await pauseSchedulesForExpiredAccount(accountId, '');
      }
      return { ...res, social: getSocialState() };
    },
    setDefaultFanpage: (fanpageId) => {
      const r = ensureSocialStore().setDefaultFanpage(fanpageId);
      if (r.ok) broadcastCampaigns();
      return { ...r, social: getSocialState() };
    },
    saveFanpage: (input) => {
      const r = ensureSocialStore().saveFanpage(input);
      if (r.ok) broadcastCampaigns();
      return { ...r, social: getSocialState() };
    },
    deleteFanpage: (id) => {
      const r = ensureSocialStore().deleteFanpage(id);
      if (r.ok) broadcastCampaigns();
      return { ...r, social: getSocialState() };
    },
    approveSocialPosts,
    rejectSocialPost: (id, reason, actor = 'director') => {
      const r = ensureSocialStore().rejectPost(id, reason, actor);
      if (r.ok) broadcastCampaigns();
      return { ...r, social: getSocialState() };
    },
    deleteSocialPost: (id, actor = 'director') => {
      const r = ensureSocialStore().deletePost(id, actor);
      if (r.ok) broadcastCampaigns();
      return { ...r, social: getSocialState() };
    },
    updateSocialPost: (id, patch, actor = 'director') => {
      const r = ensureSocialStore().updatePost(id, patch, actor);
      if (r.ok) broadcastCampaigns();
      return { ...r, social: getSocialState() };
    },
    publishPostNow,
    retrySocialPost,
    syncPostMetrics,
    processPublishQueue,
    processCommentQueue,
    pausePostComments,
    resumePostComments,
    listFanpagePosts,
    seedCommentsOnPagePost,
    analyzeFanpagePost,
    getCompetitorState,
    saveCompetitorConfig,
    scanCompetitorPosts,
    saveReupVideoDraft,
    auditReupVideoDraft,
    publishReupVideoDraft,
    deleteReupVideoDraft,
    close: () => {
      closed = true;
      schedulerStarted = false;
      if (schedTimer) { clearInterval(schedTimer); schedTimer = null; }
      if (commentTimer) { clearTimeout(commentTimer); commentTimer = null; }
      socialStore?.close?.();
      socialStore = null;
    },
    saveConfig: (patch) => llmConfig.save(patch),
    saveCompanyData: async (id, content) => {
      const r = await companyData.saveSection(id, content);
      if (r.ok) broadcastCampaigns();
      return r;
    },
    uploadCompanyData: async (name, content) => {
      const r = await companyData.uploadCustomFile(name, content);
      if (r.ok) broadcastCampaigns();
      return r;
    },
    deleteCompanyData: async (id) => {
      const r = await companyData.deleteCustomFile(id);
      if (r.ok) broadcastCampaigns();
      return r;
    },
    saveProductImage: (input) => companyData.saveProductImage(input),
    resolveProductImageFile: (fileName) => companyData.resolveProductImageFile(fileName),
    getLog: (sessId) => logs.get(sessId) || null,
  };
}
