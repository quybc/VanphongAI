// Direct LLM API connector for Marketing AI agents (Gemini / OpenAI + Responses fallback / Anthropic + preview).
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

export const PROVIDERS = ['auto', 'gemini', 'openai', 'anthropic'];

const DEFAULTS = {
  provider: 'auto',
  geminiModel: 'gemini-3.5-flash-lite',
  openaiModel: 'gpt-4o-mini',
  openaiBaseUrl: 'https://api.openai.com/v1',
  anthropicModel: 'claude-sonnet-4-5',
};

/** Masks an API key so the UI can show whether a key is set without exposing the secret. */
export function maskKey(key) {
  const s = String(key || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '••••';
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

/** Normalizes an OpenAI-compatible base URL (strips trailing endpoint paths and appends /v1 if missing). */
export function normalizeOpenaiBaseUrl(raw) {
  let u = String(raw || '').trim().replace(/\/+$/, '');
  if (!u) return DEFAULTS.openaiBaseUrl;
  u = u.replace(/\/(chat\/completions|responses)$/i, '');
  try {
    const parsed = new URL(u);
    if (!parsed.pathname || parsed.pathname === '/') u = `${u}/v1`;
  } catch { /* keep raw if non-standard */ }
  return u;
}

/** Parses KEY=VALUE lines from .env / .env.local without mutating process.env globally. */
export function parseEnvFile(file) {
  const out = {};
  try {
    const raw = fs.readFileSync(file, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const s = line.trim();
      if (!s || s.startsWith('#')) continue;
      const eq = s.indexOf('=');
      if (eq <= 0) continue;
      const k = s.slice(0, eq).trim();
      let v = s.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      out[k] = v;
    }
  } catch { /* file does not exist */ }
  return out;
}

/** Manages API configuration from .env, .env.local, and data/marketing-config.json. */
export function createLlmConfig({ rootDir, dataDir }) {
  const cfgFile = path.join(dataDir, 'marketing-config.json');

  function readSaved() {
    try { return JSON.parse(fs.readFileSync(cfgFile, 'utf8')) || {}; }
    catch { return {}; }
  }

  function effective() {
    const envVars = {
      ...parseEnvFile(path.join(rootDir, '.env')),
      ...parseEnvFile(path.join(rootDir, '.env.local')),
      ...process.env,
    };
    const saved = readSaved();
    return {
      provider: PROVIDERS.includes(saved.provider) ? saved.provider
        : PROVIDERS.includes(envVars.MARKETING_PROVIDER) ? envVars.MARKETING_PROVIDER : DEFAULTS.provider,
      geminiKey: String(saved.geminiKey ?? envVars.GEMINI_API_KEY ?? envVars.GOOGLE_API_KEY ?? '').trim(),
      geminiModel: String(saved.geminiModel || envVars.GEMINI_MODEL || DEFAULTS.geminiModel).trim(),
      openaiKey: String(saved.openaiKey ?? envVars.OPENAI_API_KEY ?? envVars.MARKETING_API_KEY ?? '').trim(),
      openaiModel: String(saved.openaiModel || envVars.OPENAI_MODEL || DEFAULTS.openaiModel).trim(),
      openaiBaseUrl: normalizeOpenaiBaseUrl(saved.openaiBaseUrl || envVars.OPENAI_BASE_URL || envVars.MARKETING_API_BASE || DEFAULTS.openaiBaseUrl),
      anthropicKey: String(saved.anthropicKey ?? envVars.ANTHROPIC_API_KEY ?? '').trim(),
      anthropicModel: String(saved.anthropicModel || envVars.ANTHROPIC_MODEL || DEFAULTS.anthropicModel).trim(),
    };
  }

  /** Picks the active provider ('gemini' | 'openai' | 'anthropic' | 'preview') from effective config. */
  function resolveProvider(cfg = effective()) {
    if (cfg.provider !== 'auto') {
      if (cfg.provider === 'gemini' && cfg.geminiKey) return 'gemini';
      if (cfg.provider === 'openai' && cfg.openaiKey) return 'openai';
      if (cfg.provider === 'anthropic' && cfg.anthropicKey) return 'anthropic';
      return 'preview';
    }
    if (cfg.geminiKey) return 'gemini';
    if (cfg.openaiKey) return 'openai';
    if (cfg.anthropicKey) return 'anthropic';
    return 'preview';
  }

  /** Safe summary for the frontend UI (keys are masked). */
  function pub() {
    const cfg = effective();
    return {
      provider: cfg.provider,
      activeProvider: resolveProvider(cfg),
      hasGemini: !!cfg.geminiKey,
      hasOpenai: !!cfg.openaiKey,
      hasAnthropic: !!cfg.anthropicKey,
      geminiMasked: maskKey(cfg.geminiKey),
      openaiMasked: maskKey(cfg.openaiKey),
      anthropicMasked: maskKey(cfg.anthropicKey),
      geminiModel: cfg.geminiModel,
      openaiModel: cfg.openaiModel,
      openaiBaseUrl: cfg.openaiBaseUrl,
      anthropicModel: cfg.anthropicModel,
    };
  }

  async function save(patch = {}) {
    const cur = readSaved();
    const next = { ...cur };
    if (PROVIDERS.includes(patch.provider)) next.provider = patch.provider;
    for (const k of ['geminiKey', 'openaiKey', 'anthropicKey']) {
      if (typeof patch[k] === 'string') {
        const v = patch[k].trim();
        if (v === '') next[k] = '';
        else if (!v.includes('••••')) next[k] = v;
      }
    }
    if (typeof patch.geminiModel === 'string' && patch.geminiModel.trim()) next.geminiModel = patch.geminiModel.trim();
    if (typeof patch.openaiModel === 'string' && patch.openaiModel.trim()) next.openaiModel = patch.openaiModel.trim();
    if (typeof patch.openaiBaseUrl === 'string' && patch.openaiBaseUrl.trim()) next.openaiBaseUrl = normalizeOpenaiBaseUrl(patch.openaiBaseUrl);
    if (typeof patch.anthropicModel === 'string' && patch.anthropicModel.trim()) next.anthropicModel = patch.anthropicModel.trim();

    await fsp.mkdir(dataDir, { recursive: true });
    const tmp = `${cfgFile}.tmp-${process.pid}`;
    await fsp.writeFile(tmp, JSON.stringify(next, null, 2) + '\n', { mode: 0o600 });
    await fsp.rename(tmp, cfgFile);
    return pub();
  }

  return { effective, resolveProvider, pub, save };
}

async function postJson(url, headers, body, timeoutMs = 120_000) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = null; }
  if (!res.ok) {
    const msg = json?.error?.message || json?.message || text.slice(0, 240) || `HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return json;
}

function extractResponsesText(j) {
  if (typeof j?.output_text === 'string' && j.output_text.trim()) return j.output_text.trim();
  const chunks = [];
  for (const item of j?.output || []) {
    if (typeof item?.text === 'string') chunks.push(item.text);
    for (const c of item?.content || []) {
      if (typeof c?.text === 'string') chunks.push(c.text);
    }
  }
  return chunks.join('\n').trim();
}

/** Generates a structured preview deliverable when no API key is configured yet. */
function buildPreview({ dept, brief, feedback }) {
  const rev = feedback ? `\n> **Đã cập nhật theo góp ý:** ${feedback}\n` : '';
  const bodyByDept = {
    ceo: [
      `## 1. Mục tiêu & Chỉ số Chiến dịch`,
      `- **Chiến dịch:** ${brief.title}`,
      `- **Sản phẩm:** ${brief.product}`,
      `- **Ngân sách:** ${brief.budget || '[CẦN ĐIỀN: ngân sách]'}`,
      `- **KPI chính:** ${brief.goal || 'Tối ưu đơn hàng & biên lợi nhuận'}`,
      ``,
      `## 2. Phân công 6 Nhóm chuyên môn`,
      `- **01. Nghiên cứu:** Thị trường, đối thủ, xu hướng & USP.`,
      `- **02. Sản phẩm:** SEO, danh mục, mô tả & checklist hình ảnh.`,
      `- **03. Sáng tạo:** Video ngắn, banner, kịch bản & nội dung.`,
      `- **04. Quảng cáo:** TikTok Ads, Shopee Ads, Facebook Ads.`,
      `- **05. Khách hàng:** Kịch bản tư vấn Pancake, CRM & giữ chân.`,
      `- **06. Phân tích:** Doanh thu, lợi nhuận ròng, tồn kho & hòa vốn.`,
    ].join('\n'),
    research: [
      `## 1. Phân tích Thị trường & Xu hướng`,
      `- Nhu cầu tìm kiếm **${brief.product}** trên TikTok Shop & Shopee cho nhóm **${brief.audience || 'khách mua online'}**.`,
      ``,
      `## 2. Insight & USP đề xuất`,
      `- Giải quyết nhanh nỗi đau chính, minh bạch nguồn gốc & chính sách kiểm/đổi hàng.`,
    ].join('\n'),
    product: [
      `## 1. Tiêu đề SEO chuẩn Sàn`,
      `- [Chuẩn Shopee/TikTok] ${brief.product} — ${brief.title}`,
      ``,
      `## 2. Checklist Hình ảnh & Mô tả`,
      `- Ảnh bìa rõ sản phẩm + 5 ảnh thông số/so sánh + chính sách bảo hành \`[CẦN ĐIỀN: thời gian bảo hành]\`.`,
    ].join('\n'),
    creative: [
      `## 1. Kịch bản Video ngắn (30s)`,
      `| Thời lượng | Hình ảnh | Lời thoại / Text |`,
      `| --- | --- | --- |`,
      `| 0–3s | Cận cảnh vấn đề | "Đừng bỏ qua nếu bạn đang gặp vấn đề này!" |`,
      `| 3–20s | Demo ${brief.product} | Nêu 3 điểm khác biệt |`,
      `| 20–30s | Kết quả & CTA | "Nhấn giỏ hàng / Inbox ngay!" |`,
    ].join('\n'),
    ads: [
      `## 1. Phân bổ Ngân sách (${brief.budget || 'Đề xuất'})`,
      `- **50%** TikTok Ads · **30%** Shopee Ads · **20%** Facebook Retargeting.`,
      `- Test tối thiểu 3 creative trước khi tăng ngân sách.`,
    ].join('\n'),
    customers: [
      `## 1. Kịch bản Tư vấn Pancake & Giữ chân`,
      `- **Chào & Hỏi nhu cầu:** Hỏi rõ tình trạng khách trước khi báo combo/freeship.`,
      `- **Follow-up sau nhận hàng:** Nhắn tin hướng dẫn sử dụng sau 48h để xin review 5 sao.`,
    ].join('\n'),
    analytics: [
      `## 1. Bảng tính Biên lợi nhuận & Tồn kho`,
      `- **Giá bán / Giá vốn:** \`[CẦN ĐIỀN: điền vào Kho Dữ Liệu Chung]\``,
      `- **Ngưỡng ROAS hòa vốn:** Tính theo biên lợi nhuận sau trừ phí sàn & hoàn đơn.`,
    ].join('\n'),
    auto_lead: [
      `## 1. Kế hoạch Tự động Đăng bài — ${brief.title}`,
      `- **Sản phẩm / Chủ đề:** ${brief.product}`,
      `- **Kênh đăng bài:** ${brief.channels || 'TikTok Shop, Facebook, Shopee Feed'}`,
      `- **Phân công 6 AI:** Research AI → Content AI & Design AI → Quality Control AI → Scheduler AI → Analytics AI.`,
    ].join('\n'),
    auto_research: [
      `## 1. Xu hướng, Từ khóa & Chủ đề (${brief.product})`,
      `- Từ khóa tìm kiếm chính & hashtag đang lên xu hướng trên TikTok Shop, Facebook Reels, Shopee.`,
    ].join('\n'),
    auto_content: (() => {
      const count = Math.max(2, Math.min(5, Number(brief.postCount) || 2));
      const shortShop = /ngắn gọn|kiểu shop|đời thường|thu bùi/i.test(`${brief.tone || ''} ${brief.contentType || ''}`);
      const isClearance = /xả kho|cmt|bình luận|nền nổi/i.test(`${brief.contentType || ''}`);
      const items = Array.from({ length: count }, (_, idx) => {
        const code = `POST-${String(idx + 1).padStart(2, '0')}`;
        const tag = `#${String(brief.product || 'sanpham').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'hanghot'}`;
        if (isClearance && idx === 0) {
          const body = `✅ Dù rất tiếc nhưng hôm nay em quyết định XẢ KHO toàn bộ ${brief.product} giá cực mềm cho cả nhà!! Xem từng món & giá ngay dưới bình luận nha!!`;
          const comments = [
            { text: `${brief.product} — chốt đơn nhắn em ngay`, imageUrl: '' },
          ];
          return { postCode: code, postStyle: 'color_comments', bgColor: '#D80027', title: `Xả kho ${brief.product}`, body, hashtags: `${tag} #xakho`, ctaLink: brief.ctaLink || '', comments, md: `## [${code}] Xả kho ${brief.product}\n${body}` };
        }
        if (shortShop) {
          const body = idx === 0
            ? `Hàng vừa về kho cho khách đây ạ — ${brief.product}, nhìn ngoài còn mê hơn trên hình.\nGiá niêm yết theo Kho Dữ Liệu Chung, ai lấy nhắn em chốt đơn gửi luôn trong ngày nha!`
            : `Tối nay rảnh tay lên đơn ${brief.product} liền cả nhà ơi, hàng thật chụp tay tại kho không qua chỉnh sửa.\nInbox em giữ suất giao sớm nha!`;
          return { postCode: code, postStyle: 'photo', title: `${brief.product} — Bài ngắn ${idx + 1}`, body, hashtags: `${tag} #giare`, ctaLink: brief.ctaLink || '', md: `## [${code}] ${brief.product} — Bài ${idx + 1}\n${body}\n${tag} #giare` };
        }
        const body = `- Giải quyết nỗi đau chính & lợi ích thực tế của **${brief.product}**.\n- Giá & ưu đãi: \`[CẦN ĐIỀN: lấy từ Kho Dữ Liệu Chung]\`\n- CTA: ${brief.ctaLink || 'Inbox Fanpage để được tư vấn'}`;
        return { postCode: code, postStyle: 'text', title: `${brief.product} — Bài ${idx + 1}`, body, hashtags: `${tag} #bestseller`, ctaLink: brief.ctaLink || '', md: `## [${code}] ${brief.product} — Bài ${idx + 1}\n${body}\n${tag} #bestseller` };
      });
      const jsonBlock = JSON.stringify(items.map(({ postCode, postStyle, bgColor, title, body, hashtags, ctaLink, comments }) => ({ postCode, postStyle, bgColor, title, body, hashtags, ctaLink, comments })), null, 2);
      return `${items.map((x) => x.md).join('\n\n')}\n\n\`\`\`json\n${jsonBlock}\n\`\`\``;
    })(),
    auto_design: [
      `## 1. Concept Ảnh, Banner & Prompt Tạo ảnh AI`,
      `- Layout 1:1 Shopee/Facebook + Layout 9:16 TikTok Cover + Prompt tạo ảnh chi tiết.`,
    ].join('\n'),
    auto_qc: [
      `## 1. Báo cáo Kiểm tra Nội dung, Hình ảnh & Lỗi (QC)`,
      `- Đạt: Rõ CTA, bố cục dễ đọc. Cần kiểm lại: Thông số giá & chính sách đổi trả trước khi xuất bản.`,
    ].join('\n'),
    auto_scheduler: [
      `## 1. Lịch & Khung giờ vàng Đăng bài`,
      `| Ngày | Giờ | Kênh | Nội dung | Trạng thái |`,
      `| --- | --- | --- | --- | --- |`,
      `| Thứ 2 | 11:30 | TikTok / Facebook | ${brief.title} | Chờ duyệt đăng |`,
    ].join('\n'),
    auto_analytics: [
      `## 1. Chỉ số Đo lường & Tối ưu Đăng bài`,
      `- Theo dõi CTR, bình luận/inbox phát sinh theo từng khung giờ vàng để xoay vòng hook tốt nhất.`,
    ].join('\n'),
  };

  return [
    `# ${dept.title} — ${brief.title}`,
    ``,
    `> ⚠️ **Chế độ Preview (Chưa gắn API key):** Bản khung mẫu cho nhóm **${dept.name}**.`,
    rev,
    bodyByDept[dept.id] || bodyByDept.ceo,
  ].join('\n');
}

/** Calls the active LLM provider (Gemini / OpenAI / Anthropic) with a system & user prompt, or returns null in preview mode. */
async function callConfiguredLlm({ config, systemPrompt, userPrompt, temperature = 0.7 }) {
  const cfg = config.effective();
  const provider = config.resolveProvider(cfg);

  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.geminiModel)}:generateContent?key=${encodeURIComponent(cfg.geminiKey)}`;
    const j = await postJson(url, {}, {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: { temperature },
    });
    const text = (j?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
    if (!text) throw new Error('Gemini không trả về nội dung.');
    return { text, provider: 'gemini', model: cfg.geminiModel };
  }

  if (provider === 'openai') {
    const headers = { Authorization: `Bearer ${cfg.openaiKey}` };
    const base = normalizeOpenaiBaseUrl(cfg.openaiBaseUrl);
    try {
      const j = await postJson(`${base}/chat/completions`, headers, {
        model: cfg.openaiModel,
        temperature,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      });
      const text = String(j?.choices?.[0]?.message?.content || '').trim();
      if (text) return { text, provider: 'openai', model: cfg.openaiModel };
    } catch (err) {
      const msg = String(err?.message || '');
      const shouldTryResponses = err?.status === 404 || err?.status === 405 || /responses|unsupported|not found|endpoint/i.test(msg);
      if (!shouldTryResponses) throw err;
    }

    const rj = await postJson(`${base}/responses`, headers, {
      model: cfg.openaiModel,
      instructions: systemPrompt,
      input: userPrompt,
    });
    const rText = extractResponsesText(rj);
    if (!rText) throw new Error('OpenAI/Proxy không trả về nội dung.');
    return { text: rText, provider: 'openai', model: cfg.openaiModel };
  }

  if (provider === 'anthropic') {
    const url = 'https://api.anthropic.com/v1/messages';
    const j = await postJson(url, {
      'x-api-key': cfg.anthropicKey,
      'anthropic-version': '2023-06-01',
    }, {
      model: cfg.anthropicModel,
      max_tokens: 4096,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });
    const text = (j?.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
    if (!text) throw new Error('Anthropic Claude không trả về nội dung.');
    return { text, provider: 'anthropic', model: cfg.anthropicModel };
  }

  return null;
}

/** Calls the configured LLM provider for a department task. */
export async function generateDeliverable({ config, dept, systemPrompt, userPrompt, brief, feedback }) {
  const out = await callConfiguredLlm({ config, systemPrompt, userPrompt, temperature: 0.7 });
  if (out) return out;

  // Brief natural pause so the 3D office shows the characters working before returning preview content.
  await new Promise((r) => setTimeout(r, 1500));
  return { text: buildPreview({ dept, brief, feedback }), provider: 'preview', model: 'preview-template' };
}

function buildFallbackVariants({ postStyle, idea, seoKeywords, products = [] }) {
  const p0 = products[0] || { name: idea || 'Sản phẩm chủ lực', price: '' };
  const priceTag = p0.price ? ` #${String(p0.price).replace(/\s+/g, '')}` : '';
  const kwTags = String(seoKeywords || '')
    .split(',')
    .map((s) => s.trim().replace(/\s+/g, ''))
    .filter(Boolean)
    .slice(0, 3)
    .map((s) => (s.startsWith('#') ? s : `#${s}`))
    .join(' ');
  const baseTags = kwTags || `#${String(p0.name || 'sanpham').split(/\s+/).slice(0, 2).join('').toLowerCase()}${priceTag}`.trim();

  if (postStyle === 'color_comments') {
    return [
      {
        angle: 'Xả lỗ nghỉ bán (Gây tò mò)',
        body: '✅ Suy nghĩ cả đêm — dù rất tiếc nhưng em quyết định phải xả lỗ hết toàn bộ kho bất kể giá nào để nghỉ 1 thời gian ‼️ Toàn bộ kho chỉ 10-20-30k!! Giảm 50%!! Chi tiết & link săn ngay dưới cmt 👇',
        hashtags: '',
      },
      {
        angle: 'Dọn kho đồng giá sốc',
        body: '🔥 THÔNG BÁO KHẨN: Cuối tuần em dọn sạch kho thu hồi vốn — xả đồng giá từ 10k-20k-30k toàn bộ luôn ạ 😱 Ai chậm tay là hết sạch, link đặt hàng & ảnh từng món em rải hết dưới cmt nhé 👇🛒',
        hashtags: '',
      },
      {
        angle: 'Tri ân bán không lợi nhuận',
        body: '💥 BÁN XẢ KHÔNG LỜI LÃI ĐỂ ĐÓN LÔ MỚI ⚡ Giảm sập sàn tới 50% duy nhất hôm nay!! Bấm ngay xuống phần bình luận xem link & chốt đơn kẻo lỡ ạ 👇✅',
        hashtags: '',
      },
    ];
  }
  const priceTxt = p0.price ? (p0.unit ? `${p0.price}/${p0.unit}` : p0.price) : 'liên hệ shop';
  if (postStyle === 'text') {
    return [
      {
        angle: 'Chia sẻ thật kiểu Shop',
        body: `✨ Bữa nào bận rộn không kịp bày biện, có sẵn ${p0.name} trong nhà là tiện nhất luôn!\n✅ ${p0.note || 'Chuẩn vị nhà làm, dễ dùng mỗi ngày'}\n✅ Gọn lẹ mà cả nhà từ lớn tới nhỏ đều mê\n💰 Giá chỉ: ${priceTxt}\n👉 Ai từng dùng rồi cho em xin ít cảm nhận bên dưới nha 💬`,
        hashtags: baseTags,
      },
      {
        angle: 'Hỏi đáp tương tác',
        body: `🤔 Nhà mình đã có ai thử ${p0.name} lô mới bên shop em chưa ạ?\n✅ Đợt này hàng mới về cực ưng, kiểm hàng thoải mái\n💰 Vẫn giữ giá mềm cho khách quen: ${priceTxt}\n👉 Nhắn tin ngay để em tư vấn kỹ hơn nhé ✅`,
        hashtags: baseTags,
      },
      {
        angle: 'Tâm sự bán hàng',
        body: `❤️ Shop em luôn ưu tiên đồ chất lượng, giá dễ chịu để khách ủng hộ lâu dài.\n✅ ${p0.name} — ${p0.note || 'chuẩn hàng thật, dùng là ưng'}\n💰 Chỉ ${priceTxt}\n👉 Cần mua dùng thử hay biếu tặng cứ chấm nhẹ dưới bài shop rep ngay ạ 👇`,
        hashtags: baseTags,
      },
    ];
  }
  return [
    {
      angle: 'Bán hàng trực tiếp',
      body: `🔥 Có ${p0.name} trong tủ là thêm ngay món ngon cho cả nhà!\n✅ ${p0.note || 'Đúng hàng thật như hình, thơm ngon chuẩn vị'}\n✅ Chế biến nhanh gọn, ăn bữa chính hay ăn vặt đều hợp\n💰 Giá chỉ: ${priceTxt}\n👉 Nhắn tin hoặc bình luận bên dưới để shop gửi liền tay nhé 📦👇`,
      hashtags: baseTags,
    },
    {
      angle: 'Review chân thật',
      body: `✨ Đập hộp lô ${p0.name} mới về sáng nay — nhìn ngoài đời còn ưng hơn ảnh!\n✅ ${p0.note || 'Hàng chọn lọc kỹ, đóng gói sạch sẽ'}\n💰 Giá siêu mềm chỉ: ${priceTxt}\n👉 Ai đang tìm món chuẩn ngon nhắn shop giữ phần ngay nha 🛒`,
      hashtags: baseTags,
    },
    {
      angle: 'Thúc đẩy chốt đơn',
      body: `⚡ Hàng sẵn kho số lượng có hạn — ${p0.name} lên đơn là đi ngay trong ngày!\n✅ Bao kiểm hàng chuẩn ảnh thật 100%\n💰 Giá bán niêm yết: ${priceTxt}\n👉 Bình luận hoặc inbox ngay để shop chốt đơn ạ 👇💬`,
      hashtags: baseTags,
    },
  ];
}

/** Generates 3 concise Facebook post variants tailored to the chosen postStyle and shop catalog. */
export async function generatePostVariants({ config, postStyle = 'photo', idea = '', seoKeywords = '', fanpageName = '', productName = '', companyContext = '', skillsContext = '', products = [] }) {
  const isColorCard = postStyle === 'color_comments';
  const pickedName = String(productName || '').trim().toLowerCase();
  const orderedProducts = pickedName
    ? [
      ...products.filter((p) => p.name.toLowerCase() === pickedName || (p.sku && p.sku.toLowerCase() === pickedName)),
      ...products.filter((p) => p.name.toLowerCase() !== pickedName && (!p.sku || p.sku.toLowerCase() !== pickedName)),
    ]
    : products;
  const focusProd = pickedName ? orderedProducts[0] : null;

  const styleDesc = isColorCard
    ? 'Bài Nền Màu Facebook gây tò mò / xả kho bất ngờ (2–3 câu cực ngắn gọn để hiển thị nổi bật trên tấm nền màu). BẮT BUỘC KHÔNG nhắc tên bất kỳ sản phẩm cụ thể nào trên card nền màu; viết kiểu thông báo giật tít (VD: suy nghĩ cả đêm xả lỗ nghỉ bán một thời gian / dọn kho đồng giá 10-20-30k / giảm sốc 50%), THÊM NHIỀU ICON BẮT MẮT (✅ 🔥 💥 ⚡ ‼️ 👇 🛒 😱) và kết bài kêu gọi kéo xuống xem link & sản phẩm ở phần bình luận ("Chi tiết & link dưới cmt 👇"); KHÔNG kèm hashtag.'
    : postStyle === 'text'
      ? 'Bài Chữ Facebook đời thường (2–4 câu tự nhiên kiểu chủ shop trò chuyện, kèm icon bắt mắt phù hợp, không nhắc "xem ảnh bên dưới").'
      : 'Bài Kèm Ảnh Thật kiểu Shop thật (2–4 câu ngắn gọn, đời thường, kèm icon bắt mắt 🔥 ✅ 📦 👇, nói rõ tên món + giá thật).';

  const systemPrompt = [
    'Bạn là Content AI thực chiến của Phòng Tự Đăng Bài, áp dụng chuẩn bố cục trình bày Facebook dễ đọc trên điện thoại.',
    'Nhiệm vụ: Tạo đúng 3 phiên bản bài viết Facebook KHÁC NHAU VỀ GÓC MỞ BÀI cho chủ shop chọn.',
    'Quy tắc bắt buộc:',
    isColorCard
      ? '- TUYỆT ĐỐI KHÔNG ghi tên sản phẩm cụ thể nào vào nội dung card nền màu (giữ sự tò mò hoàn toàn như bài xả lỗ/thông báo chung để kéo khách bấm xuống bình luận lấy link).'
      : '- TUYỆT ĐỐI giữ đúng tên và giá bán từ dữ liệu sản phẩm cung cấp, KHÔNG bịa giá.',
    isColorCard
      ? '- Viết 2–3 câu cực ngắn gọn, ngắt dòng thoáng mắt kèm nhiều emoji nổi bật (✅ 🔥 💥 ⚡ ‼️ 👇 🛒).'
      : [
        '- BẮT BUỘC trình bày body theo bố cục 3 phần gọn mắt, mỗi ý xuống ĐÚNG 1 dòng (dùng \\n, TUYỆT ĐỐI KHÔNG chèn dòng trống \\n\\n giữa các câu):',
        '  1) Dòng Hook mở đầu ngắn gọn, bắt mắt với emoji (🔥 / ✨ / ⚡ / 😍).',
        '  2) 2–3 gạch đầu dòng ngắn tách riêng bằng emoji (✅ điểm ngon/lợi ích, 💰 Giá chỉ: ...).',
        '  3) 1 dòng CTA kêu gọi chốt đơn/inbox rõ ràng (👉 ...).',
      ].join('\n'),
    '- Văn phong tự nhiên kiểu người bán hàng thật, KHÔNG sáo rỗng hay hoa mỹ quá đà.',
    '- Chỉ trả về JSON hợp lệ dạng mảng gồm đúng 3 phần tử: [{"angle":"...","body":"...","hashtags":"..."}]. Không giải thích thêm.',
  ].join('\n');

  const priceWithUnit = (p) => [p?.price, p?.unit].filter(Boolean).join('/');
  const prodLines = isColorCard
    ? ''
    : orderedProducts.slice(0, 6).map((p) => `- ${p.name}: giá ${priceWithUnit(p) || 'liên hệ'}${p.note ? ` (${p.note})` : ''}`).join('\n');
  const userPrompt = [
    `Fanpage: ${fanpageName || 'Shop bán hàng'}`,
    `Định dạng bài viết: ${styleDesc}`,
    focusProd && !isColorCard ? `SẢN PHẨM CHÍNH ĐÃ CHỌN (Bắt buộc viết tập trung vào sản phẩm này): ${focusProd.name}${priceWithUnit(focusProd) ? ` — giá ${priceWithUnit(focusProd)}` : ''}` : '',
    idea ? `Ý tưởng / yêu cầu từ chủ shop: ${idea}` : (isColorCard ? 'Ý tưởng: Viết thông báo xả kho / đồng giá / ưu đãi bất ngờ giống mẫu viral để kéo khách xuống xem link dưới bình luận.' : 'Ý tưởng: Tự chọn sản phẩm chủ lực trong danh sách bên dưới.'),
    seoKeywords && !isColorCard ? `Từ khóa SEO cần lồng ghép tự nhiên: ${seoKeywords}` : '',
    prodLines ? `Sản phẩm thật của Shop:\n${prodLines}` : '',
    !isColorCard && companyContext ? `Ngữ cảnh Kho Dữ Liệu Chung:\n${companyContext.slice(0, 1200)}` : '',
    skillsContext ? `Kỹ năng trình bày & viết bài áp dụng:\n${skillsContext.slice(0, 3500)}` : '',
  ].filter(Boolean).join('\n\n');

  const out = await callConfiguredLlm({ config, systemPrompt, userPrompt, temperature: 0.85 });
  if (!out) {
    return {
      ok: true,
      provider: 'preview',
      model: 'preview-template',
      variants: buildFallbackVariants({ postStyle, idea, seoKeywords, products: orderedProducts }),
    };
  }

  let parsed = null;
  try {
    const cleaned = out.text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (match) parsed = JSON.parse(match[0]);
  } catch { parsed = null; }

  const variants = Array.isArray(parsed)
    ? parsed.slice(0, 3).map((v, i) => ({
      angle: String(v?.angle || `Phiên bản ${i + 1}`).trim().slice(0, 60),
      body: String(v?.body || '').replace(/\r\n/g, '\n').replace(/\n{2,}/g, '\n').trim().slice(0, 1200),
      hashtags: postStyle === 'color_comments' ? '' : String(v?.hashtags || '').trim().slice(0, 240),
    })).filter((v) => v.body)
    : [];

  return {
    ok: true,
    provider: out.provider,
    model: out.model,
    variants: variants.length ? variants : buildFallbackVariants({ postStyle, idea, seoKeywords, products: orderedProducts }),
  };
}
