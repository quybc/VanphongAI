// Renders a crisp 2x landscape colored background card PNG for Facebook color_comments posts.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';

const execFileAsync = promisify(execFile);

function findHeadlessBrowser() {
  const candidates = process.platform === 'win32'
    ? [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    ]
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
      : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return candidates.find((p) => fs.existsSync(p)) || '';
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Renders a sharp 2400x1560 (1200x780 @ 2x) colored card PNG into company-data/media/. */
export async function renderColorCardPng({ rootDir, postId, text, bgColor = '' }) {
  const browser = findHeadlessBrowser();
  const bodyText = String(text || '').trim();
  if (!browser || !bodyText || !rootDir) return '';

  const safeId = String(postId || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || String(Date.now());
  const fileName = `card-${safeId}.png`;
  const mediaDir = path.join(rootDir, 'company-data', 'media');
  await fsp.mkdir(mediaDir, { recursive: true });
  const outPng = path.join(mediaDir, fileName);

  const bg = /^#[0-9a-f]{3,8}$|^(?:linear-gradient|radial-gradient|rgb)/i.test(String(bgColor || '').trim())
    ? String(bgColor).trim()
    : '#E11D48';

  const len = bodyText.length;
  const fontSize = len <= 65 ? 70 : len <= 110 ? 58 : len <= 170 ? 50 : 42;

  const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1200px; height: 780px; overflow: hidden; }
  body {
    background: ${bg};
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 52px 68px;
    font-family: "Segoe UI", "Segoe UI Emoji", "Apple Color Emoji", Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .card {
    width: 100%;
    text-align: center;
    color: #FFFFFF;
    font-size: ${fontSize}px;
    font-weight: 800;
    line-height: 1.32;
    letter-spacing: -0.01em;
    white-space: pre-wrap;
    word-break: break-word;
  }
</style>
</head>
<body><div class="card">${escapeHtml(bodyText)}</div></body>
</html>`;

  const tmpHtml = path.join(os.tmpdir(), `my-office-card-${safeId}-${Date.now()}.html`);
  try {
    await fsp.writeFile(tmpHtml, html, 'utf8');
    await execFileAsync(browser, [
      '--headless',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--window-size=1200,780',
      `--screenshot=${outPng}`,
      pathToFileURL(tmpHtml).href,
    ], { timeout: 10_000 });
    const st = await fsp.stat(outPng);
    if (!st.isFile() || st.size < 1000) return '';
    return `/api/marketing/data/image?file=${encodeURIComponent(fileName)}`;
  } catch {
    return '';
  } finally {
    fsp.unlink(tmpHtml).catch(() => {});
  }
}
