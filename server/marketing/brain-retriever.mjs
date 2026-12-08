// Pure Node.js retriever for .agents/skills/marketing-brain (domains, evidence cards, research catalog).
import fs from 'node:fs';
import path from 'node:path';

const DEPT_DOMAINS = {
  ceo: ['strategy-research', 'consumer-behavior', 'pricing-promotions'],
  research: ['strategy-research', 'consumer-behavior', 'seo-geo-ai-search'],
  product: ['offer-messaging-copy', 'cro-funnels', 'seo-geo-ai-search'],
  creative: ['offer-messaging-copy', 'content-editorial', 'creator-community'],
  ads: ['paid-acquisition', 'cro-funnels', 'measurement-analytics', 'pricing-promotions'],
  customers: ['organic-smm', 'creator-community', 'consumer-behavior', 'law-policy-ethics'],
  analytics: ['measurement-analytics', 'pricing-promotions', 'cro-funnels', 'paid-acquisition'],
  auto_lead: ['organic-smm', 'content-editorial', 'law-policy-ethics'],
  auto_research: ['strategy-research', 'consumer-behavior', 'seo-geo-ai-search'],
  auto_content: ['offer-messaging-copy', 'content-editorial', 'organic-smm', 'seo-geo-ai-search'],
  auto_design: ['creator-community', 'offer-messaging-copy', 'cro-funnels'],
  auto_qc: ['law-policy-ethics', 'offer-messaging-copy', 'organic-smm'],
  auto_scheduler: ['organic-smm', 'content-editorial', 'creator-community'],
  auto_analytics: ['measurement-analytics', 'organic-smm', 'cro-funnels'],
};

const ECOM_KEYWORDS = ['online', 'shop', 'ban hang', 'don hang', 'inbox', 'freeship', 'combo', 'tiktok', 'facebook', 'shopee', 'landing', 'gia', 'khuyen mai', 'chuyen doi', 'cro', 'ads', 'seeding', 'livestream'];

function normalize(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}

function readJsonl(file) {
  if (!fs.existsSync(file)) return [];
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const out = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch { /* skip malformed line */ }
  }
  return out;
}

function stripFrontmatter(md) {
  return String(md || '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').trim();
}

function brainDir(rootDir) {
  return path.join(rootDir, '.agents', 'skills', 'marketing-brain');
}

/** Returns summary counts of the installed marketing-brain corpus for UI & diagnostics. */
export function getBrainStats(rootDir) {
  const dir = brainDir(rootDir);
  if (!fs.existsSync(dir)) return { installed: false, domains: 0, cards: 0, catalog: 0, workflows: 0 };
  const assets = path.join(dir, 'assets');
  const domainsDir = path.join(assets, 'wiki', 'domains');
  const refsDir = path.join(dir, 'references');
  const domains = fs.existsSync(domainsDir) ? fs.readdirSync(domainsDir).filter((f) => f.endsWith('.md')).length : 0;
  const workflows = fs.existsSync(refsDir) ? fs.readdirSync(refsDir).filter((f) => f.startsWith('workflow-') && f.endsWith('.md')).length : 0;
  const cards = readJsonl(path.join(assets, 'cards.jsonl')).length;
  const catalog = readJsonl(path.join(assets, 'research-catalog.jsonl')).length;
  const mbpackParts = fs.existsSync(path.join(assets, 'legacy-library.mbpack.parts'))
    ? fs.readdirSync(path.join(assets, 'legacy-library.mbpack.parts')).filter((f) => f.endsWith('.bin')).length
    : 0;
  return { installed: true, dir: '.agents/skills/marketing-brain', domains, cards, catalog, workflows, mbpackParts };
}

/** Retrieves the most relevant domain takeaways & evidence cards for a department + campaign query. */
export function retrieveBrainContext({ rootDir, deptId, query = '', maxChars = 6500 }) {
  const dir = brainDir(rootDir);
  if (!fs.existsSync(dir)) return { promptBlock: '', cardIds: [], domains: [] };

  const assets = path.join(dir, 'assets');
  const targetDomains = DEPT_DOMAINS[deptId] || DEPT_DOMAINS.cmo;
  const qTokens = new Set([
    ...normalize(query).split(/[^a-z0-9]+/).filter((t) => t.length >= 3),
    ...ECOM_KEYWORDS,
  ]);

  const cards = readJsonl(path.join(assets, 'cards.jsonl'));
  const scoredCards = cards
    .map((c) => {
      const cardDomains = Array.isArray(c.domains) ? c.domains : [];
      const domainHits = cardDomains.filter((d) => targetDomains.includes(d)).length;
      const hay = normalize(`${c.claim || ''} ${c.application || ''} ${cardDomains.join(' ')}`);
      let tokenHits = 0;
      for (const tok of qTokens) if (hay.includes(tok)) tokenHits++;
      const score = domainHits * 5 + tokenHits + (Number(c.confidence) || 0);
      return { card: c, score, domainHits };
    })
    .filter((x) => x.domainHits > 0 || x.score > 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  const lines = ['## TRI THỨC THỰC NGHIỆM TỪ MARKETING BRAIN (ÁP DỤNG CHO BÁN HÀNG ONLINE)'];
  const cardIds = [];
  for (const { card } of scoredCards) {
    cardIds.push(card.card_id);
    lines.push(`- **[${card.card_id} | độ tin cậy ${card.confidence ?? 'N/A'}]** ${card.claim}`);
    if (card.application) lines.push(`  - *Ứng dụng:* ${card.application}`);
  }

  const domainsDir = path.join(assets, 'wiki', 'domains');
  const loadedDomains = [];
  let used = lines.join('\n').length;

  for (const dom of targetDomains) {
    if (used >= maxChars) break;
    const f = path.join(domainsDir, `${dom}.md`);
    if (!fs.existsSync(f)) continue;
    const text = stripFrontmatter(fs.readFileSync(f, 'utf8'));
    const headings = text
      .split(/\r?\n/)
      .filter((l) => l.startsWith('## ') || (!l.startsWith('#') && !l.startsWith('- [') && !l.startsWith('Card:') && !l.startsWith('Evidence:') && l.trim()))
      .slice(0, 14)
      .join('\n');
    const budget = maxChars - used;
    if (budget < 250) break;
    const snippet = headings.length > budget ? headings.slice(0, budget - 10) + '\n…' : headings;
    lines.push(`\n### Domain [${dom}]\n${snippet}`);
    loadedDomains.push(dom);
    used += snippet.length + dom.length + 20;
  }

  return { promptBlock: lines.join('\n'), cardIds, domains: loadedDomains };
}
