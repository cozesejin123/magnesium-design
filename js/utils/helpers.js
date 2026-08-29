export function extractJSON(text) {
  if (!text) return '{}';
  let t = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const start = t.indexOf('{'), end = t.lastIndexOf('}');
  return (start >= 0 && end > start) ? t.substring(start, end + 1) : t;
}

export function cleanHtmlContent(raw) {
  if (!raw) return '';
  let content = raw.trim();

  const fenceMatch = content.match(/```(?:html|HTML)?\s*\n?([\s\S]*?)```/);
  if (fenceMatch) {
    content = fenceMatch[1].trim();
  }

  if (!content.startsWith('<')) {
    const doctypeIdx = content.indexOf('<!DOCTYPE');
    const htmlIdx = content.indexOf('<html');
    const sectionIdx = content.indexOf('<section');
    const startIdx = Math.max(doctypeIdx, htmlIdx, sectionIdx);
    if (startIdx >= 0) {
      content = content.substring(startIdx);
    }
  }

  return content;
}

export function escapeAttr(str) {
  return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

export function formatSlideNumber(num, total) {
  return String(num).padStart(2, '0') + ' / ' + String(total).padStart(2, '0');
}

// ── 颜色转换 ────────────────────────────────────────────────

/**
 * 将 CSS 颜色字符串转为 hex（含 alpha 混合）
 * getComputedStyle 返回 rgb/rgba 格式，此函数统一转 hex
 * 半透明色会与白色混合，因为 PPTX 默认为白底
 */
export function rgbToHex(color, allowAlpha = false) {
  if (!color || color === 'transparent') return null;
  const m = color.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s\/]+([\d.]+))?\)/i);
  if (!m) return color;
  const r = parseInt(m[1]);
  const g = parseInt(m[2]);
  const b = parseInt(m[3]);
  const a = m[4] !== undefined ? parseFloat(m[4]) : 1;

  if (a >= 1 || allowAlpha) {
    return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  return null;
}