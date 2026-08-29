import { rgbToHex } from '../utils/helpers.js';

// ── Constants ────────────────────────────────────────────────────
const SLIDE_W = 13.33; // PPTX widescreen inches
const SLIDE_H = 7.5;
const SLIDE_PX_W = 1280;
const SLIDE_PX_H = 720;
const INLINE_TAGS = ['span', 'strong', 'em', 'b', 'i', 'a', 'mark', 'code', 'small', 'sub', 'sup'];

// ═══════════════════════════════════════════════════════════════════
// iframe helper
// ═══════════════════════════════════════════════════════════════════

async function waitForIframeReady(iframe, timeout = 20000) {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => reject(new Error('iframe 加载超时')), timeout);
    const checkReady = () => {
      const doc = iframe.contentDocument;
      if (!doc) return;
      if (doc.readyState === 'complete') {
        clearTimeout(timeoutId);
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }
    };
    if (iframe.contentDocument?.readyState === 'complete') {
      clearTimeout(timeoutId);
      requestAnimationFrame(() => requestAnimationFrame(resolve));
      return;
    }
    iframe.addEventListener('load', checkReady, { once: true });
    iframe.contentDocument?.addEventListener('DOMContentLoaded', checkReady, { once: true });
    setTimeout(checkReady, 100);
  });
}

// ═══════════════════════════════════════════════════════════════════
// Font metrics — compensate browser font → PPTX Arial fallback
// ═══════════════════════════════════════════════════════════════════

let _fmCanvas = null;
let _fmCtx = null;

function getFmCtx() {
  if (!_fmCanvas) {
    _fmCanvas = document.createElement('canvas');
    _fmCtx = _fmCanvas.getContext('2d');
  }
  return _fmCtx;
}

/** Build a canvas-ready font string from computed style */
function getFontCSS(cs) {
  const style = cs.fontStyle === 'italic' || cs.fontStyle === 'oblique' ? 'italic' : 'normal';
  const weight = cs.fontWeight || '400';
  const size = cs.fontSize || '16px';
  const family = cs.fontFamily || 'sans-serif';
  return `${style} ${weight} ${size} ${family}`;
}

/**
 * If Arial renders wider than the original font, scale the PPTX text-box
 * width so text doesn't overflow / wrap unexpectedly.
 */
function compensateTextBoxWidth(text, originalFontCSS, pptxW) {
  if (!text || text.length < 3) return pptxW;
  const ctx = getFmCtx();

  ctx.font = originalFontCSS;
  const origW = ctx.measureText(text).width;
  if (origW <= 0) return pptxW;

  // Same font props, but swap family to Arial
  const parts = originalFontCSS.split(' ');
  const sizeIdx = parts.findIndex(p => /^\d/.test(p));
  const size = sizeIdx >= 0 ? parts[sizeIdx] : '16px';
  const pre = sizeIdx > 0 ? parts.slice(0, sizeIdx).join(' ') : 'normal 400';
  ctx.font = `${pre} ${size} Arial, sans-serif`;
  const arialW = ctx.measureText(text).width;

  if (arialW > origW * 1.03) {
    const ratio = Math.min(arialW / origW, 1.35);
    return pptxW * ratio;
  }
  return pptxW;
}

// ═══════════════════════════════════════════════════════════════════
// buildTextRuns — inline formatting → multi-color PPTX text runs
// ═══════════════════════════════════════════════════════════════════

function buildTextRuns(el, baseOpts, doc) {
  const runs = [];

  function collect(node, inheritOpts) {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = node.textContent;
      if (t) runs.push({ text: t, options: { ...inheritOpts } });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const tag = node.tagName.toLowerCase();
    const cs = doc.defaultView.getComputedStyle(node);
    const localOpts = { ...inheritOpts };

    const nodeColor = rgbToHex(cs.color);
    if (nodeColor && nodeColor !== inheritOpts.color) {
      localOpts.color = nodeColor;
    }
    if (parseInt(cs.fontWeight) >= 600) localOpts.bold = true;
    if (cs.fontStyle === 'italic') localOpts.italic = true;
    // Detect inline font-size changes (e.g., <span class="page-num"> with 8px inside h2 with 28px)
    const nodeFsPx = parseFloat(cs.fontSize);
    if (nodeFsPx) {
      const nodeFsPt = Math.max(5, Math.round(nodeFsPx * 0.75));
      if (nodeFsPt !== inheritOpts.fontSize) localOpts.fontSize = nodeFsPt;
    }

    if (['span', 'strong', 'em', 'b', 'i', 'u', 'a', 'sub', 'sup', 'mark', 'code'].includes(tag)) {
      // Capture hyperlink from <a> tags onto nested text runs
      if (tag === 'a' && node.href && !node.href.startsWith('javascript:')) {
        localOpts.hyperlink = { url: node.href };
      }
      for (const child of node.childNodes) collect(child, localOpts);
    } else {
      const t = node.textContent;
      if (t) runs.push({ text: t, options: { ...localOpts } });
    }
  }

  for (const child of el.childNodes) collect(child, baseOpts);

  if (runs.length === 0 && el.textContent.trim()) {
    runs.push({ text: el.textContent, options: { ...baseOpts } });
  }

  return runs;
}

// ═══════════════════════════════════════════════════════════════════
// findSlideBackground
// ═══════════════════════════════════════════════════════════════════

function findSlideBackground(slideEl, doc) {
  const selfBg = rgbToHex(doc.defaultView.getComputedStyle(slideEl).backgroundColor);
  if (selfBg) return selfBg;
  const inner = slideEl.querySelector('.slide-inner');
  if (inner) {
    const innerBg = rgbToHex(doc.defaultView.getComputedStyle(inner).backgroundColor);
    if (innerBg) return innerBg;
  }
  return null;
}

// ═══════════════════════════════════════════════════════════════════
// injectCleanCSS — NON-DESTRUCTIVE (no layout changes, only hide UI)
// ═══════════════════════════════════════════════════════════════════

export function injectCleanCSS(doc) {
  const css = doc.createElement('style');
  css.textContent = `
    .nav-bar,.click-zone,.notes-toggle,.notes-panel,
    .anim-controls,.progress-bar,.recording-toast,.notes,
    [data-no-export]{display:none!important}
    .deck-viewport,.deck-wrapper,.deck{overflow:visible!important;height:auto!important}
    .slide,.slide.active,.slide:not(.active){opacity:1!important;visibility:visible!important}
    body{display:block!important;place-items:initial!important;height:auto!important;padding:0!important}
    .slide-container{position:relative!important;transform:none!important;margin-bottom:0!important}
    .fa,.fab,.fas,.far{font-family:"Font Awesome 6 Free","Font Awesome 6 Brands",sans-serif!important}
  `;
  doc.head.appendChild(css);

  const faLink = doc.createElement('link');
  faLink.rel = 'stylesheet';
  faLink.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css';
  doc.head.appendChild(faLink);
}

// ═══════════════════════════════════════════════════════════════════
// Coordinate helpers
// ═══════════════════════════════════════════════════════════════════

function getElementRelRect(el, slideEl) {
  const er = el.getBoundingClientRect();
  const sr = slideEl.getBoundingClientRect();
  return {
    left:   er.left   - sr.left,
    top:    er.top    - sr.top,
    width:  er.width,
    height: er.height,
    right:  er.right  - sr.left,
    bottom: er.bottom - sr.top,
  };
}

function pxToInches(px, containerPx, slideInches) {
  return (px / containerPx) * slideInches;
}

function pxToPt(px) {
  return px * 0.75;
}

function rectToPpt(rect, slideW, slideH) {
  return {
    x: pxToInches(Math.max(0, rect.left), slideW, SLIDE_W),
    y: pxToInches(Math.max(0, rect.top),  slideH, SLIDE_H),
    w: pxToInches(rect.width,  slideW, SLIDE_W),
    h: pxToInches(rect.height, slideH, SLIDE_H),
  };
}

// ═══════════════════════════════════════════════════════════════════
// fetchAsDataUrl — shared by image / audio / video
// ═══════════════════════════════════════════════════════════════════

async function fetchAsDataUrl(src) {
  const resp = await fetch(src, { mode: 'cors' });
  if (!resp.ok) return null;
  const blob = await resp.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = e => resolve(e.target.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// ═══════════════════════════════════════════════════════════════════
// DOM Tree Walker — depth-first, extract visual elements in z-order
// ═══════════════════════════════════════════════════════════════════

const MEDIA_TAGS = new Set(['img','audio','video','svg']);
const SKIP_TAGS = new Set([
  'script','style','noscript','link','meta','title','br','hr','wbr','head'
]);

function hasVisualBg(cs) {
  const bg = cs.backgroundColor;
  return bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent' && rgbToHex(bg);
}

/**
 * Walk the live DOM tree inside a slide.
 * Emits { type, el, rect, cs, … } objects in document order (≈ paint order).
 */
// Tags whose children should NOT be recursed into (handled by buildTextRuns in genText)
const TEXT_LEAF_TAGS = new Set([
  'h1','h2','h3','h4','h5','h6','p','blockquote','figcaption','pre','dt','dd'
]);
// Tags that can be BOTH shape (border/bg) AND text — don't return after text extraction
const SHAPE_TEXT_TAGS = new Set(['td','th','li']);

const INLINE_ORPHAN_TAGS = new Set([
  'a','strong','em','b','i','u','span','mark','code','small','sub','sup','label'
]);

function walkTree(el, slideEl, doc, results) {
  const tag = el.tagName.toLowerCase();
  if (SKIP_TAGS.has(tag)) return;

  const cs = doc.defaultView.getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden') return;
  if (parseFloat(cs.opacity) <= 0.01) return;

  const rect = getElementRelRect(el, slideEl);
  const slideW = slideEl.getBoundingClientRect().width  || SLIDE_PX_W;
  const slideH = slideEl.getBoundingClientRect().height || SLIDE_PX_H;

  // Track whether this element's inline children have separated positions
  let hasSeparatedChild = false;

  // Out of slide bounds (skip check if user-set position overrides exist)
  const overrideX = el.getAttribute('data-mg-x');
  if (overrideX !== null) {
    const overrideY = el.getAttribute('data-mg-y');
    const overrideW = el.getAttribute('data-mg-w');
    const overrideH = el.getAttribute('data-mg-h');
    if (overrideY !== null && overrideW !== null && overrideH !== null) {
      rect.left   = parseFloat(overrideX) / SLIDE_W * slideW;
      rect.top    = parseFloat(overrideY) / SLIDE_H * slideH;
      rect.width  = parseFloat(overrideW) / SLIDE_W * slideW;
      rect.height = parseFloat(overrideH) / SLIDE_H * slideH;
      rect.right  = rect.left + rect.width;
      rect.bottom = rect.top  + rect.height;
    }
  } else if (rect.right < -20 || rect.bottom < -20 || rect.left > slideW + 20 || rect.top > slideH + 20) {
    return;
  }

  // ── Media ──
  if (MEDIA_TAGS.has(tag)) {
    if (tag === 'img') {
      const src = el.src || el.getAttribute('src');
      if (src && rect.width >= 4 && rect.height >= 4)
        results.push({ type: 'image', el, rect, cs, src });
    } else if (tag === 'svg') {
      if (rect.width >= 4 && rect.height >= 4) {
        const svgData = new XMLSerializer().serializeToString(el);
        const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
        const src = URL.createObjectURL(svgBlob);
        results.push({ type: 'image', el, rect, cs, src, isSvg: true });
      }
    } else if (tag === 'audio') {
      const src = el.src || el.querySelector('source')?.src;
      if (src && rect.width >= 4 && rect.height >= 4)
        results.push({ type: 'audio', el, rect, cs, src, title: el.title || '' });
    } else if (tag === 'video') {
      const src = el.src || el.querySelector('source')?.src;
      if (src && rect.width >= 4 && rect.height >= 4)
        results.push({ type: 'video', el, rect, cs, src });
    }
    return;
  }

  // ── CSS background-image → image element ──────────────────
  const bgImage = cs.backgroundImage;
  if (bgImage && bgImage !== 'none' && rect.width >= 12 && rect.height >= 12) {
    const urlMatch = bgImage.match(/url\(["']?([^"')]+)["']?\)/);
    if (urlMatch && urlMatch[1]) {
      results.push({ type: 'image', el, rect, cs, src: urlMatch[1] });
      // Don't return — shape/text children may exist below
    }
  }

  // ── Shape detection (background / full border) ──
  const isSlideRoot = (el === slideEl);
  const hasBg = hasVisualBg(cs);
  const fbw = parseFloat(cs.borderWidth) || 0;
  const borderColorHex = rgbToHex(cs.borderColor);
  const hasFullBorder = fbw > 0 && cs.borderStyle !== 'none' && cs.borderStyle !== 'hidden' && borderColorHex;
  const isFullSizeBg = hasBg && rect.width >= slideW * 0.92 && rect.height >= slideH * 0.92;
  const br = parseFloat(cs.borderRadius) || 0;

  if ((hasBg || hasFullBorder) && !isSlideRoot && !isFullSizeBg && rect.width >= 6 && rect.height >= 6) {
    results.push({
      type: 'shape', el, rect, cs,
      bg: hasBg ? rgbToHex(cs.backgroundColor) : null,
      border: hasFullBorder
        ? { color: borderColorHex, width: fbw }
        : null,
      borderRadius: br,
    });
  }

  // ── Partial borders (border-top / border-bottom) as lines ──
  const btW = parseFloat(cs.borderTopWidth) || 0;
  const bbW = parseFloat(cs.borderBottomWidth) || 0;
  const btColor = rgbToHex(cs.borderTopColor, true);
  const bbColor = rgbToHex(cs.borderBottomColor, true);
  if (bbW > 0 && cs.borderBottomStyle !== 'none' && cs.borderBottomStyle !== 'hidden' && rect.width >= 6 && bbColor) {
    results.push({
      type: 'line', rect: { ...rect },
      position: 'bottom',
      color: bbColor,
      width: bbW,
    });
  }
  if (btW > 0 && cs.borderTopStyle !== 'none' && cs.borderTopStyle !== 'hidden' && rect.width >= 6 && btColor) {
    results.push({
      type: 'line', rect: { ...rect },
      position: 'top',
      color: btColor,
      width: btW,
    });
  }

  // ── Text extraction ──
  // 1. Block text leaves — extract text, DON'T recurse into children.
  //    UNLESS an inline child has a significantly different position
  //    (e.g., <span class="page-num"> pushed to right by justify-content).
  if (TEXT_LEAF_TAGS.has(tag)) {
    // Only check if the element has inline children that could be offset
    const inlineKids = el.querySelectorAll('span, a, strong, em, b, i, u, small, sub, sup, mark, code, label');
    if (inlineKids.length > 0) {
      // Get the horizontal start of the first text content
      let firstTextLeft = null;
      for (const ch of el.childNodes) {
        if (ch.nodeType === Node.TEXT_NODE && ch.textContent.trim()) {
          const rng = doc.createRange();
          rng.selectNodeContents(ch);
          firstTextLeft = rng.getBoundingClientRect().left;
          rng.detach();
          break;
        }
      }
      if (firstTextLeft !== null) {
        for (const ik of inlineKids) {
          const ikr = ik.getBoundingClientRect();
          // If the child is more than 30% of the parent width away from the main text
          if (Math.abs(ikr.left - firstTextLeft) > rect.width * 0.3) {
            hasSeparatedChild = true;
            break;
          }
        }
      }
    }

    if (!hasSeparatedChild) {
      const text = el.textContent.trim();
      if (text && rect.width >= 3 && rect.height >= 3)
        results.push({ type: 'text', el, rect, cs, text });
      return; // children handled by buildTextRuns
    }
    // hasSeparatedChild → fall through: extract children individually
  }

  // 2. Shape+text tags (td, th, li) — extract BOTH shape (done above) AND text, then recurse
  if (SHAPE_TEXT_TAGS.has(tag)) {
    const text = el.textContent.trim();
    if (text && rect.width >= 3 && rect.height >= 3)
      results.push({ type: 'text', el, rect, cs, text });
    // fall through to recurse into children
  }

  // 3. Orphan inline text (span/a/strong/etc. NOT inside a block-text parent)
  if (INLINE_ORPHAN_TAGS.has(tag)) {
    let p = el.parentElement;
    let insideBlock = false;
    while (p && p !== slideEl) {
      const pt = p.tagName.toLowerCase();
      if (TEXT_LEAF_TAGS.has(pt) || SHAPE_TEXT_TAGS.has(pt)) {
        // If parent uses flex/grid, children may have independent positions
        // (space-between, space-around, etc.). Let them be extracted.
        const pcs = doc.defaultView.getComputedStyle(p);
        if (pcs.display !== 'flex' && pcs.display !== 'inline-flex' &&
            pcs.display !== 'grid' && pcs.display !== 'inline-grid') {
          insideBlock = true;
        }
        break;
      }
      p = p.parentElement;
    }
    if (!insideBlock) {
      const text = el.textContent.trim();
      // Font Awesome icons have empty textContent (rendered via CSS ::before)
      const isFaIcon = tag === 'i' && el.classList && Array.from(el.classList).some(c =>
        c.startsWith('fa-') && c !== 'fa-solid' && c !== 'fa-regular' && c !== 'fa-brands'
      );
      if ((text || isFaIcon) && rect.width >= 3 && rect.height >= 3)
        results.push({ type: 'text', el, rect, cs, text });
      return; // inline element, children already covered by textContent
    }
  }

  // 4. Naked text nodes — text directly inside a container (div, section, etc.)
  //    that's not wrapped in any tag. Extract using container's rect.
  if (!TEXT_LEAF_TAGS.has(tag) && !SHAPE_TEXT_TAGS.has(tag) &&
      !MEDIA_TAGS.has(tag) && !INLINE_ORPHAN_TAGS.has(tag)) {
    let nakedText = '';
    for (const child of el.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        nakedText += child.textContent;
      }
    }
    nakedText = nakedText.trim();
    if (nakedText && rect.width >= 6 && rect.height >= 6) {
      results.push({ type: 'text', el, rect, cs, text: nakedText });
    }
  }

  // ── Extract own text (direct text nodes only, NOT child-element text)
  //    when the parent fell through TEXT_LEAF due to separated children.
  if (hasSeparatedChild) {
    let ownText = '';
    for (const ch of el.childNodes) {
      if (ch.nodeType === Node.TEXT_NODE) ownText += ch.textContent;
    }
    ownText = ownText.trim();
    if (ownText && rect.width >= 3 && rect.height >= 3) {
      // Use parent's full rect — text left-aligns naturally; the separated
      // child (span) gets its own narrow rect via orphan extraction below.
      results.push({ type: 'text', el, rect: { ...rect }, cs, text: ownText });
    }
  }

  // ── Recurse into element children ──
  for (const child of el.children) {
    walkTree(child, slideEl, doc, results);
  }
}

// ═══════════════════════════════════════════════════════════════════
// Per-element PPTX generators
// ═══════════════════════════════════════════════════════════════════

function genShape(pptxSlide, elem, slideW, slideH, pres) {
  const c = rectToPpt(elem.rect, slideW, slideH);
  const opts = {
    x: c.x, y: c.y, w: c.w, h: c.h,
    fill: elem.bg ? { color: elem.bg } : { type: 'none' },
  };
  if (elem.border) {
    opts.line = {
      color: elem.border.color,
      width: Math.max(0.5, pxToPt(elem.border.width) * 0.4),
    };
  }
  if (elem.borderRadius > 0) {
    opts.rectRadius = Math.min(0.5, pxToInches(elem.borderRadius, slideW, SLIDE_W) * 0.5);
  }
  try { pptxSlide.addShape(pres.shapes.RECTANGLE, opts); } catch (_) {}
}

function genLine(pptxSlide, elem, slideW, slideH, pres) {
  if (!elem.color || elem.color === 'null') return;
  const c = rectToPpt(elem.rect, slideW, slideH);
  const y = elem.position === 'bottom' ? c.y + c.h : c.y;
  try {
    pptxSlide.addShape(pres.shapes.RECTANGLE, {
      x: c.x, y: y, w: c.w, h: Math.max(0.02, pxToPt(2) / 72),
      fill: { color: elem.color },
      line: { type: 'none' },
    });
  } catch (_) {}
}

// ── Font Awesome 6.x icon unicode 映射表 ──
const FA_ICON_MAP = {
  'fa-building-columns': '\uf649',
  'fa-university': '\uf649',
  'fa-user-tie': '\uf508',
  'fa-briefcase': '\uf0b1',
  'fa-envelope': '\uf0e0',
  'fa-phone': '\uf095',
  'fa-calendar': '\uf133',
  'fa-clock': '\uf017',
  'fa-map-marker-alt': '\uf3c5',
  'fa-globe': '\uf0ac',
  'fa-file-alt': '\uf15c',
  'fa-file-pdf': '\uf1c1',
  'fa-image': '\uf03e',
  'fa-chart-bar': '\uf080',
  'fa-chart-pie': '\uf200',
  'fa-arrow-right': '\uf061',
  'fa-arrow-left': '\uf060',
  'fa-check': '\uf00c',
  'fa-times': '\uf00d',
  'fa-search': '\uf002',
};

function getFaIconUnicode(el) {
  if (!el.classList) return null;
  for (const cls of el.classList) {
    const iconName = cls.startsWith('fa-') && cls !== 'fa-solid' && cls !== 'fa-regular' && cls !== 'fa-brands'
      ? cls : null;
    if (iconName && FA_ICON_MAP[iconName]) return FA_ICON_MAP[iconName];
  }
  return null;
}

function genText(pptxSlide, elem, slideW, slideH, doc) {
  const c = rectToPpt(elem.rect, slideW, slideH);
  const cs = elem.cs;

  const fontSizePx = parseFloat(cs.fontSize) || 14;
  // If the slide renders at a non-1280 width, scale font proportionally
  // so it occupies the same % of canvas height in PPTX as in the HTML
  const fontScale = slideW > 0 ? (SLIDE_PX_W / slideW) : 1;
  const fontSizePt = Math.max(5, Math.round(pxToPt(fontSizePx * fontScale)));
  const fontWeight = parseInt(cs.fontWeight) || 400;
  const color = rgbToHex(cs.color) || '000000';
  const align = cs.textAlign === 'center' ? 'center'
    : cs.textAlign === 'right' ? 'right' : 'left';

  // line-height → PPTX lineSpacing (points)
  let lineSpacing;
  const lh = cs.lineHeight;
  if (lh && lh !== 'normal') {
    const lhPx = parseFloat(lh);
    if (!isNaN(lhPx)) lineSpacing = Math.max(fontSizePt, Math.round(pxToPt(lhPx)));
  }

  let text = elem.text || elem.el.textContent.trim();

  // ── Font Awesome icon → unicode ──
  const elTag = elem.el.tagName.toLowerCase();
  if (elTag === 'i' && elem.el.classList) {
    const faUnicode = getFaIconUnicode(elem.el);
    if (faUnicode) {
      text = faUnicode;
    } else if (!text) {
      // Fallback: try CSS ::before content
      if (doc?.defaultView) {
        try {
          const beforeContent = doc.defaultView.getComputedStyle(elem.el, '::before').content;
          if (beforeContent && beforeContent !== 'none' && beforeContent !== '""') {
            const cleaned = beforeContent.replace(/^["']|["']$/g, '');
            if (cleaned.length >= 1 && cleaned.length <= 4) text = cleaned;
          }
        } catch (_) {}
      }
      if (!text || text === '■') text = '\u25a0'; // ■ fallback
    }
  }

  const fontCSS = getFontCSS(cs);
  const textBoxW = text ? compensateTextBoxWidth(text, fontCSS, c.w) : c.w;

  const baseOpts = {
    x: c.x, y: c.y,
    w: textBoxW,
    h: Math.max(0.25, c.h),
    fontSize: fontSizePt,
    bold: fontWeight >= 600,
    italic: cs.fontStyle === 'italic',
    color,
    align,
    valign: 'top',
    wrap: true,
  };
  if (lineSpacing) baseOpts.lineSpacing = lineSpacing;

  // Hyperlink
  const linkEl = elem.el.closest('a');
  if (linkEl?.href && !linkEl.href.startsWith('javascript:')) {
    baseOpts.hyperlink = { url: linkEl.href };
  }

  const hasInline = INLINE_TAGS.some(t => elem.el.querySelector(t));
  if (hasInline && elem.el.childNodes.length > 1 && !elem.text) {
    const runs = buildTextRuns(elem.el, baseOpts, doc);
    if (runs.length > 0) { try { pptxSlide.addText(runs, baseOpts); } catch (_) {} return; }
  }

  if (text) {
    try { pptxSlide.addText(text, baseOpts); } catch (_) {}
  }
}

async function genImage(pptxSlide, elem, slideW, slideH) {
  const c = rectToPpt(elem.rect, slideW, slideH);
  try {
    let dataUrl = elem.src;
    if (elem.isSvg) {
      dataUrl = await svgToPng(elem.src, elem.rect.width, elem.rect.height);
    } else if (elem.src.startsWith('http')) {
      dataUrl = await fetchAsDataUrl(elem.src);
    }
    if (dataUrl && dataUrl.startsWith('data:')) {
      pptxSlide.addImage({ x: c.x, y: c.y, w: c.w, h: c.h, data: dataUrl });
    }
  } catch (_) {}
}

async function svgToPng(svgUrl, width, height) {
  const resp = await fetch(svgUrl);
  if (!resp.ok) return null;
  const svgText = await resp.text();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const scale = 2;
  canvas.width = width * scale;
  canvas.height = height * scale;
  ctx.scale(scale, scale);
  
  const img = new Image();
  return new Promise((resolve, reject) => {
    img.onload = () => {
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = reject;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText);
  });
}

async function genAudio(pptxSlide, elem, slideW, slideH) {
  const c = rectToPpt(elem.rect, slideW, slideH);
  try {
    let du = elem.src;
    if (elem.src.startsWith('http')) { const f = await fetchAsDataUrl(elem.src); if (f) du = f; }
    if (du.startsWith('data:')) {
      pptxSlide.addAudio({
        x: c.x, y: c.y, w: c.w, h: Math.max(0.25, c.h),
        data: du, label: elem.title || 'Audio',
      });
    }
  } catch (_) {}
}

async function genVideo(pptxSlide, elem, slideW, slideH) {
  const c = rectToPpt(elem.rect, slideW, slideH);
  try {
    let du = elem.src;
    if (elem.src.startsWith('http')) { const f = await fetchAsDataUrl(elem.src); if (f) du = f; }
    if (du.startsWith('data:')) {
      pptxSlide.addVideo({
        x: c.x, y: c.y, w: c.w, h: c.h,
        data: du, type: 'mp4', autoplay: false, mute: true,
      });
    }
  } catch (_) {}
}

// ═══════════════════════════════════════════════════════════════════
// exportToPptx — screenshot mode (layout-perfect, non-editable)
// ═══════════════════════════════════════════════════════════════════

export async function exportToPptx(htmlContent) {
  if (typeof PptxGenJS === 'undefined') throw new Error('PPTX 库未加载');
  if (typeof html2canvas === 'undefined') throw new Error('html2canvas 库未加载');

  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_WIDE';

  // ── Use visible iframe so Tailwind/Fonts can load ────────
  const iframe = document.createElement('iframe');
  iframe.sandbox = 'allow-scripts allow-same-origin';
  iframe.srcdoc = htmlContent;
  iframe.style.cssText = 'position:fixed;top:0;left:0;width:1280px;height:100vh;border:none;z-index:99999;opacity:0.01;pointer-events:none;';
  document.body.appendChild(iframe);

  await waitForIframeReady(iframe);
  // Give Tailwind + external resources time to process
  await new Promise(r => setTimeout(r, 2000));
  const doc = iframe.contentDocument;
  if (!doc) { document.body.removeChild(iframe); throw new Error('无法访问导出容器'); }

  injectCleanCSS(doc);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  try { await doc.fonts?.ready?.(); } catch (_) {}

  // Deduplicated slide selectors
  const slideEls = doc.querySelectorAll(
    '.slide-container, .slide, [data-page], section.slide, [id^="slide"]'
  );
  const targets = slideEls.length > 0 ? Array.from(slideEls) : [doc.body];

  // ── Force overlap at 1280×720 for clean screenshots ──────
  const save = targets.map(el => ({
    el,
    display: el.style.display,
    position: el.style.position,
    top: el.style.top,
    left: el.style.left,
    width: el.style.width,
    height: el.style.height,
    zIndex: el.style.zIndex,
  }));
  targets.forEach(el => {
    el.style.display = 'block';
    el.style.position = 'absolute';
    el.style.top = '0';
    el.style.left = '0';
    el.style.width = '1280px';
    el.style.height = '720px';
    el.style.zIndex = '1';
  });

  for (let i = 0; i < targets.length; i++) {
    const el = targets[i];
    await new Promise(r => requestAnimationFrame(r));

    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#ffffff',
      width: 1280,
      height: 720,
      logging: false,
    });

    pres.addSlide().addImage({
      data: canvas.toDataURL('image/png'),
      x: 0, y: 0, w: SLIDE_W, h: SLIDE_H,
      sizing: { type: 'contain' },
    });
  }

  // ── Restore styles ──────────────────────────────────────
  save.forEach(({ el, display, position, top, left, width, height, zIndex }) => {
    el.style.display = display;
    el.style.position = position;
    el.style.top = top;
    el.style.left = left;
    el.style.width = width;
    el.style.height = height;
    el.style.zIndex = zIndex;
  });

  document.body.removeChild(iframe);
  await pres.writeFile({ fileName: 'magnesium-output.pptx' });
}

// ═══════════════════════════════════════════════════════════════════
// exportWithDomToPptx — dom-to-pptx powered (editable, vector output)
// ═══════════════════════════════════════════════════════════════════

export async function exportWithDomToPptx(htmlContent) {
  if (typeof domToPptx === 'undefined') throw new Error('dom-to-pptx 库未加载');

  // Render in visible iframe so Tailwind/fonts can load
  const iframe = document.createElement('iframe');
  iframe.sandbox = 'allow-scripts allow-same-origin';
  iframe.srcdoc = htmlContent;
  iframe.style.cssText = 'position:fixed;top:0;left:0;width:1280px;height:100vh;border:none;z-index:99999;opacity:0;pointer-events:none;';
  document.body.appendChild(iframe);

  await new Promise((resolve, reject) => {
    const tid = setTimeout(() => reject(new Error('iframe 加载超时')), 20000);
    iframe.addEventListener('load', () => { clearTimeout(tid); resolve(); }, { once: true });
  });
  // Wait for Tailwind + fonts
  await new Promise(r => setTimeout(r, 3000));

  const doc = iframe.contentDocument;
  if (!doc) { document.body.removeChild(iframe); throw new Error('无法访问导出容器'); }

  const slides = Array.from(doc.querySelectorAll('.slide-container'));
  if (slides.length === 0) {
    document.body.removeChild(iframe);
    throw new Error('未找到 .slide-container 元素');
  }

  try {
    await domToPptx.exportToPptx(slides, {
      fileName: 'magnesium-editable.pptx',
      layout: 'LAYOUT_WIDE',
      width: 13.33,
      height: 7.5,
    });
  } finally {
    document.body.removeChild(iframe);
  }
}

// ═══════════════════════════════════════════════════════════════════
// exportEditablePptx — tree-walker + font compensation (保留)
// ═══════════════════════════════════════════════════════════════════

export async function exportEditablePptx(htmlContent, liveDoc = null) {
  if (typeof PptxGenJS === 'undefined') throw new Error('PPTX 库未加载');

  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_WIDE';

  let iframe = null;
  let doc = liveDoc;

  if (!doc) {
    iframe = document.createElement('iframe');
    iframe.sandbox = 'allow-scripts allow-same-origin';
    iframe.srcdoc = htmlContent;
    iframe.style.cssText = 'position:fixed;top:0;left:0;width:1280px;height:100vh;border:none;z-index:99999;opacity:0;pointer-events:none;';
    document.body.appendChild(iframe);

    await waitForIframeReady(iframe);
    await new Promise(r => setTimeout(r, 2000));
    doc = iframe.contentDocument;
    if (!doc) {
      if (iframe) document.body.removeChild(iframe);
      throw new Error('无法访问 iframe 内容');
    }
    injectCleanCSS(doc);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    try { await doc.fonts?.ready?.(); } catch (_) {}
  }

  const slideSelectors = [
    'section[data-slide]', '.slide[data-slide]', 'section.slide',
    '.slide-container', '[id^="slide"]', '.slide', '[data-page]',
    '.page-container', '.presentation-slide', '[role="slide"]',
    '.section-container', '.slide-wrapper', '.deck-slide', '.reveal-slide',
    '.impress-slide', '.remark-slide', '.spectacle-slide',
    'div[data-type="page"]', 'article[data-slide]', 'div.page',
  ].join(', ');
  const slideEls = doc.querySelectorAll(slideSelectors);
  const slideCount = slideEls.length || 1;

  if (iframe) {
    iframe.style.height = (slideCount * 760 + 100) + 'px';
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  }

  const targets = slideEls.length > 0 ? Array.from(slideEls) : [doc.body];
  console.log('exportEditablePptx: slide containers found:', slideEls.length, 'using targets:', targets.length);

  try {
  // ── Show all slides temporarily for getBoundingClientRect ──
  const originalInlineStyles = [];
  for (const slide of targets) {
    originalInlineStyles.push({ 
      el: slide, 
      display: slide.style.display, 
      visibility: slide.style.visibility,
      position: slide.style.position,
      top: slide.style.top,
      left: slide.style.left
    });
    slide.style.display = 'block';
    slide.style.visibility = 'visible';
    slide.style.position = 'absolute';
    slide.style.top = '0';
    slide.style.left = '0';
  }
  
  // ── Phase 3: extract + generate per slide ──
  for (let i = 0; i < targets.length; i++) {
      const slideEl = targets[i];
      const pptxSlide = pres.addSlide();

      const slideRect = slideEl.getBoundingClientRect();
      const slideW = slideRect.width || SLIDE_PX_W;
      const slideH = slideRect.height || SLIDE_PX_H;
      if (slideW < 60 || slideH < 60) continue;

      // 3a. Slide background
      const slideBg = findSlideBackground(slideEl, doc);
      if (slideBg) pptxSlide.background = { color: slideBg };

      // 3b. Walk DOM tree → flat list of visual elements in z-order
      const elements = [];
      walkTree(slideEl, slideEl, doc, elements);
      console.log('exportEditablePptx: slide', i, 'extracted elements:', elements.length);

      // 3c. Generate PPTX shapes / text / media
      for (const elem of elements) {
        switch (elem.type) {
          case 'shape': genShape(pptxSlide, elem, slideW, slideH, pres); break;
          case 'line':  genLine(pptxSlide, elem, slideW, slideH, pres);  break;
          case 'text':  genText(pptxSlide, elem, slideW, slideH, doc);   break;
          case 'image': await genImage(pptxSlide, elem, slideW, slideH); break;
          case 'audio': await genAudio(pptxSlide, elem, slideW, slideH); break;
          case 'video': await genVideo(pptxSlide, elem, slideW, slideH); break;
        }
      }

      // 3d. Slide transition
      if (i === targets.length - 1) {
        pptxSlide.transition = { type: 'fade', duration: 0.5, advClick: true };
      } else if (i > 0) {
        pptxSlide.transition = { type: 'push', duration: 0.4, advClick: true, direction: 'bottom' };
      }
    }
    
    // ── Restore original styles ──
    for (const { el, display, visibility, position, top, left } of originalInlineStyles) {
      el.style.display = display;
      el.style.visibility = visibility;
      el.style.position = position;
      el.style.top = top;
      el.style.left = left;
    }

    await pres.writeFile({ fileName: 'magnesium-editable.pptx' });
  } finally {
    if (iframe) document.body.removeChild(iframe);
  }
}
