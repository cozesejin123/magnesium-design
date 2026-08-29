// ═══════════════════════════════════════════════════════════════════
// normalize-html.js — 统一管线
//
// 三种输入 → 统一的长页 HTML (.slide-container × N)
//   iframe-container → srcdoc 解码 → cms-template → 提取 page-data → 长页
//   click-to-flip     → 直通 (injectOverlapMode 处理 CSS/JS)
//   long-page         → 直通
// ═══════════════════════════════════════════════════════════════════

function htmlDecode(str) {
  const txt = document.createElement('textarea');
  txt.innerHTML = str;
  return txt.value;
}

// ── Type detection ──────────────────────────────────────────
export function detectType(html) {
  if (/watermarkUrl\s*:\s*["']/.test(html) ||
      /<iframe[^>]+srcdoc\s*=\s*["'][^"']*&lt;/.test(html)) {
    return 'iframe-container';
  }
  if (/<template[^>]*class="[^"]*page-data[^"]*"[^>]*data-id=/.test(html)) {
    return 'cms-template';
  }
  if (/\.slide\s*\{\s*display\s*:\s*none/.test(html) ||
      /function\s+showPage/.test(html)) {
    return 'click-to-flip';
  }
  return 'long-page';
}

// ── Extract inner content from iframe container ─────────────
async function extractFromIframeContainer(html) {
  const m = html.match(/srcdoc\s*=\s*"([^"]*)"/);
  if (m && m[1]) {
    const decoded = htmlDecode(m[1]);
    if (decoded.length > 100) return decoded;
  }
  const wmMatch = html.match(/watermarkUrl\s*:\s*["']([^"']+)["']/);
  if (wmMatch && wmMatch[1]) {
    const wmUrl = wmMatch[1];
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 3000);
      const resp = await fetch(wmUrl, { signal: ctrl.signal });
      clearTimeout(tid);
      if (resp.ok) return await resp.text();
    } catch (_) {}
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 3000);
      const resp = await fetch('/api/proxy?url=' + encodeURIComponent(wmUrl), { signal: ctrl.signal });
      clearTimeout(tid);
      if (resp.ok) return await resp.text();
    } catch (_) {}
  }
  throw new Error('无法从 iframe 容器提取内容');
}

// ── CMS template → long-page HTML (已验证可用) ──────────────
function buildLongPageFromCms(html) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  // Collect head resources
  let headExtras = '<script src="https://cdn.tailwindcss.com"><\/script>\n';
  headExtras += '<link href="https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;700&display=swap" rel="stylesheet">\n';

  // Extract inline styles (skip CMS build markers)
  doc.querySelectorAll('style').forEach(s => {
    const t = s.textContent || '';
    if (!/\._bm_|\._ck_|data-build|@media.*max-width:\s*0px/.test(t) && t.trim().length > 10) {
      headExtras += '<style>' + t + '</style>\n';
    }
  });

  // Extract page-shared template styles
  const shared = doc.querySelector('template.page-shared, template[class*="page-shared"]');
  if (shared) {
    const sharedHtml = shared.innerHTML;
    const sharedDoc = parser.parseFromString(sharedHtml, 'text/html');
    sharedDoc.querySelectorAll('style').forEach(s => {
      const t = s.textContent || '';
      if (t.trim().length > 10) headExtras += '<style>' + t + '</style>\n';
    });
  }

  // Extract page-data templates → slides
  const pageTemplates = doc.querySelectorAll('template.page-data, template[class*="page-data"]');
  let slidesHTML = '';
  pageTemplates.forEach(tpl => {
    const dataId = tpl.getAttribute('data-id') || '';
    const dataName = (tpl.getAttribute('data-name') || '').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”').replace(/&amp;/g, '&');
    const inner = tpl.innerHTML;
    if (inner && inner.trim().length > 20) {
      slidesHTML += '<div class="slide-container" data-page="' + dataId + '" data-name="' + dataName + '" style="width:1280px;height:720px;overflow:hidden;position:relative;background:#fff;flex-shrink:0;box-shadow:0 4px 12px rgba(0,0,0,0.1);">\n';
      slidesHTML += inner.trim() + '\n';
      slidesHTML += '</div>\n';
    }
  });

  // Build output
  return '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' + headExtras +
    '<style>\nbody{margin:0;padding:20px;background:#e8e5df;display:flex;flex-direction:column;align-items:center;gap:24px;}\n</style>\n' +
    '</head>\n<body>\n' + slidesHTML + '</body>\n</html>';
}

// ═══════════════════════════════════════════════════════════════════
// PUBLIC API
// ═══════════════════════════════════════════════════════════════════
export async function normalizeHTML(html, opts = {}) {
  const stages = [];
  const progress = opts.onProgress || (() => {});

  progress('检测 HTML 类型...');
  let type = detectType(html);
  stages.push(type);

  let result = html;

  if (type === 'iframe-container') {
    progress('iframe 容器 — 提取内层...');
    result = await extractFromIframeContainer(html);
    type = detectType(result);
    stages.push('→ ' + type);
  }

  if (type === 'cms-template') {
    progress('CMS 模板 — 提取幻灯片...');
    result = buildLongPageFromCms(result);
    type = 'long-page';
    stages.push('→ long-page (' + (result.match(/slide-container/g) || []).length + ' slides)');
  }

  return { html: result, type, stages };
}
