// Loads department-specific and shared Markdown skills from marketing-skills/ to train each AI agent.
import fs from 'node:fs';
import path from 'node:path';
import { getBrainStats, retrieveBrainContext } from './brain-retriever.mjs';

const DEFAULT_MAX_CHARS = 32_000;

function extractTitle(raw, fallback) {
  const fmName = /^---\r?\n[\s\S]*?\bname:\s*([^\r\n]+)/m.exec(raw);
  if (fmName) return fmName[1].trim().replace(/^["']|["']$/g, '');
  const h1 = /^#\s+(.+)$/m.exec(raw);
  return h1 ? h1[1].trim() : fallback;
}

/** Strips YAML frontmatter and local-only Python CLI retrieval snippets that a remote LLM API cannot execute. */
export function cleanSkillText(raw) {
  let s = String(raw || '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
  s = s.replace(/```(?:text|bash|sh)?\r?\npython scripts\/[^\n]*[\s\S]*?```/g, '');
  s = s.replace(/\n{3,}/g, '\n\n').trim();
  return s;
}

function readMdDir(dir, scope) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const name of fs.readdirSync(dir).sort()) {
    if (!name.endsWith('.md') || name.toLowerCase() === 'readme.md') continue;
    const full = path.join(dir, name);
    try {
      const st = fs.statSync(full);
      if (!st.isFile()) continue;
      const raw = fs.readFileSync(full, 'utf8');
      const cleaned = cleanSkillText(raw);
      if (!cleaned) continue;
      out.push({
        id: name.slice(0, -3),
        file: name,
        scope,
        title: extractTitle(raw, name.slice(0, -3)),
        bytes: st.size,
        text: cleaned,
      });
    } catch { /* ignore unreadable skill file */ }
  }
  return out;
}

const DEFAULT_DEPT_IDS = ['ceo', 'research', 'product', 'creative', 'ads', 'customers', 'analytics'];
const SKILL_FOLDER_MAP = {
  auto_lead: 'ceo',
  auto_research: 'research',
  auto_content: 'product',
  auto_design: 'creative',
  auto_qc: 'customers',
  auto_scheduler: 'customers',
  auto_analytics: 'analytics',
};

/** Lists all loaded marketing skills grouped by scope ('shared' and each department id). */
export function listMarketingSkills(rootDir, deptIds = DEFAULT_DEPT_IDS) {
  const skillsDir = path.join(rootDir, 'marketing-skills');
  const shared = readMdDir(path.join(skillsDir, 'shared'), 'shared');
  const byDept = {};
  for (const id of deptIds) {
    byDept[id] = readMdDir(path.join(skillsDir, id), id);
  }
  return {
    dir: 'marketing-skills',
    shared: shared.map(({ id, file, title, bytes }) => ({ id, file, title, bytes })),
    byDept: Object.fromEntries(
      Object.entries(byDept).map(([k, arr]) => [k, arr.map(({ id, file, title, bytes }) => ({ id, file, title, bytes }))])
    ),
    totalCount: shared.length + Object.values(byDept).reduce((n, a) => n + a.length, 0),
    brain: getBrainStats(rootDir),
  };
}

/** Builds a combined skill + evidence instruction block for a specific department. */
export function buildDeptSkillsContext({ rootDir, deptId, query = '', maxChars = DEFAULT_MAX_CHARS }) {
  const skillsDir = path.join(rootDir, 'marketing-skills');
  const folderId = fs.existsSync(path.join(skillsDir, deptId)) ? deptId : (SKILL_FOLDER_MAP[deptId] || deptId);
  const deptSkills = readMdDir(path.join(skillsDir, folderId), folderId);
  const sharedSkills = readMdDir(path.join(skillsDir, 'shared'), 'shared');
  const all = [...deptSkills, ...sharedSkills];
  const brain = retrieveBrainContext({ rootDir, deptId, query });
  if (!all.length && !brain.promptBlock) return { promptBlock: '', loaded: [], brainCards: [] };

  const chunks = [];
  const loaded = [];
  let remaining = maxChars;

  for (let i = 0; i < all.length; i++) {
    const sk = all[i];
    const leftCount = all.length - i;
    const header = `### Skill [${sk.scope}/${sk.file}]: ${sk.title}\n`;
    const slotBudget = Math.floor(remaining / leftCount);
    const maxBody = Math.max(400, slotBudget - header.length - 4);
    const body = sk.text.length > maxBody
      ? sk.text.slice(0, Math.max(0, maxBody - 4)) + '\n…'
      : sk.text;
    chunks.push(header + body);
    loaded.push(`${sk.scope}/${sk.file}`);
    remaining = Math.max(0, remaining - (header.length + body.length + 2));
  }

  const promptBlock = [
    chunks.length ? '## BỘ KỸ NĂNG MARKETING ĐƯỢC NẠP CHO BAN NÀY (HÃY ÁP DỤNG NGHIÊM TÚC)' : '',
    chunks.length ? '- Tuân thủ quy trình, tiêu chuẩn chất lượng, văn phong tự nhiên (không sáo rỗng) và tuyệt đối không bịa số liệu/bằng chứng giả.' : '',
    chunks.length ? '- QUY TẮC TRÌNH BÀY CHO GIÁM ĐỐC DỄ ĐỌC:' : '',
    chunks.length ? '  1. KHÔNG in các dòng mã kỹ thuật như `Workflow status: NEEDS_DATA` hay `PASS/BLOCKED`.' : '',
    chunks.length ? '  2. Ngay đầu tài liệu (dưới tiêu đề chính), đặt đúng 1 khung trích dẫn `> ⚠️ **CHỖ CẦN GIÁM ĐỐC CHÚ Ý & ĐIỀN THÊM:**` liệt kê ngắn gọn thông tin còn thiếu hoặc cảnh báo tuân thủ.' : '',
    chunks.length ? '  3. Chỗ nào cần Giám đốc tự điền số/link/ưu đãi thật thì đánh dấu rõ dạng `[CẦN ĐIỀN: tên thông tin]` để giao diện tự tô sáng.' : '',
    chunks.length ? '  4. Trình bày bằng tiếng Việt thực chiến, chia mục `##` / `###` rõ ràng, gạch đầu dòng ngắn gọn, dùng bảng Markdown cho lịch trình/KPI.' : '',
    '',
    chunks.join('\n\n'),
    brain.promptBlock ? `\n${brain.promptBlock}` : '',
  ].filter(Boolean).join('\n');

  return { promptBlock, loaded, brainCards: brain.cardIds };
}
