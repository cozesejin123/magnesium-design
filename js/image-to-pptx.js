import { rgbToHex } from './utils/helpers.js';
import { exportToPptx, exportEditablePptx, exportWithDomToPptx } from './services/pptx.js?v=3';
import { normalizeHTML } from './services/normalize-html.js';
import { showToast } from './ui/toast.js';

// ── 共用选择器 + 导航覆盖 ──────────────────────────────────
const SLIDE_SELECTORS = '.slide, .slide-container, .page-container, .presentation-slide, [role=slide], .section-container, .slide-wrapper, [data-page]';

const NAV_KILL = 'if(typeof showPage==="function")showPage=function(){};' +
  'if(typeof slideTo==="function")slideTo=function(){};' +
  'if(typeof goToSlide==="function")goToSlide=function(){};' +
  'if(typeof initSlides==="function")initSlides=function(){};' +
  'if(typeof startPresentation==="function")startPresentation=function(){};' +
  'if(typeof nextSlide==="function")nextSlide=function(){};' +
  'if(typeof prevSlide==="function")prevSlide=function(){};';

// ── Stack mode (preview) ────────────────────────────────────
function injectStackMode(html) {
  html = html.replace(/<style id="mg-(stack|overlap|force-stack|stack-preview|overlap-mode)">[^<]*<\/style>/g, '');
  html = html.replace('</head>',
    '<style id="mg-stack">' +
    '.slide,.slide-container,.page-container,.presentation-slide,[role="slide"],.section-container,.slide-wrapper,[data-page]{display:block!important;position:static!important;width:100%!important;}' +
    '#slides-container{height:auto!important;overflow:visible!important;}' +
    'body,html{height:auto!important;overflow:visible!important;margin:0!important;}' +
    '</style>\n</head>');
  html = html.replace(/<body([^>]*)>/, function(m) {
    return m + '<script>(function(){' +
      'document.body.addEventListener("click",function(e){e.stopPropagation()},true);' +
      'document.body.addEventListener("keydown",function(e){e.stopPropagation()},true);' +
      '})();<\/script>';
  });
  html = html.replace('</body>',
    '<script>(function(){' + NAV_KILL +
    'var sel=[".slide",".slide-container",".page-container",".presentation-slide","[role=\\"slide\\\"]",".section-container",".slide-wrapper","[data-page]"];' +
    'for(var i=0;i<sel.length;i++){' +
    'var ss=document.querySelectorAll(sel[i]);' +
    'for(var j=0;j<ss.length;j++){' +
    'ss[j].style.setProperty("display","block","important");' +
    'ss[j].style.setProperty("position","static","important");' +
    'ss[j].style.setProperty("width","100%","important");' +
    '}' +
    '}' +
    '})();<\/script>\n</body>');
  return html;
}

// ── Overlap mode (parsing / export) ──────────────────────────
function injectOverlapMode(html) {
  html = html.replace(/<style id="mg-(stack|overlap|force-stack|stack-preview|overlap-mode)">[^<]*<\/style>/g, '');
  html = html.replace('</head>',
    '<style id="mg-overlap">' +
    '.slide,.slide-container,.page-container,.presentation-slide,[role="slide"],.section-container,.slide-wrapper,[data-page]{display:block!important;position:absolute!important;top:0!important;left:0!important;width:1280px!important;height:720px!important;}' +
    '#slides-container{position:relative!important;width:1280px!important;height:720px!important;overflow:hidden!important;}' +
    'body,html{height:100%!important;overflow:hidden!important;margin:0!important;padding:0!important;}' +
    '</style>\n</head>');
  html = html.replace(/<body([^>]*)>/, function(m) {
    return m + '<script>(function(){' +
      'document.body.addEventListener("click",function(e){e.stopPropagation()},true);' +
      'document.body.addEventListener("keydown",function(e){e.stopPropagation()},true);' +
      '})();<\/script>';
  });
  html = html.replace('</body>',
    '<script>(function(){' + NAV_KILL +
    'var sel=[".slide",".slide-container",".page-container",".presentation-slide","[role=\\"slide\\\"]",".section-container",".slide-wrapper","[data-page]"];' +
    'for(var i=0;i<sel.length;i++){' +
    'var ss=document.querySelectorAll(sel[i]);' +
    'for(var j=0;j<ss.length;j++){' +
    'ss[j].style.setProperty("display","block","important");' +
    'ss[j].style.setProperty("position","absolute","important");' +
    'ss[j].style.setProperty("top","0","important");' +
    'ss[j].style.setProperty("left","0","important");' +
    'ss[j].style.setProperty("width","1280px","important");' +
    'ss[j].style.setProperty("height","720px","important");' +
    '}' +
    '}' +
    '})();<\/script>\n</body>');
  return html;
}

// ── Wheel-to-scroll for card strips ──────────────────────
function enableWheelScroll(stripEl) {
  stripEl.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      stripEl.scrollLeft += e.deltaY;
    }
  }, { passive: false });
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve({ file, dataUrl: e.target.result });
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ── DOM refs ────────────────────────────────────────────
const modeTabs = document.querySelectorAll('.mode-tab');
const imageMode = document.getElementById('imageMode');
const htmlMode = document.getElementById('htmlMode');
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const imageCardSection = document.getElementById('imageCardSection');
const imageCardStrip = document.getElementById('imageCardStrip');
const imageCount = document.getElementById('imageCount');
const generateImageBtn = document.getElementById('generateImageBtn');
const clearBtn = document.getElementById('clearBtn');
const htmlFileArea = document.getElementById('htmlFileArea');
const htmlFileInput = document.getElementById('htmlFileInput');
const htmlEditorArea = document.getElementById('htmlEditorArea');
const htmlPreviewFrame = document.getElementById('htmlPreviewFrame');
const sourceInfo = document.getElementById('sourceInfo');
const generateHtmlBtn = document.getElementById('generateHtmlBtn');
const generateHtmlEditBtn = document.getElementById('generateHtmlEditBtn');
const elementCardStrip = document.getElementById('elementCardStrip');
const elementCount = document.getElementById('elementCount');
const progress = document.getElementById('progress');
const progressText = document.getElementById('progressText');
const progressBar = document.getElementById('progressBar');

let images = [];
let currentHtmlContent = '';
let htmlElements = [];
let isProcessingHtml = false;

// Enable wheel scroll on card strips
enableWheelScroll(imageCardStrip);
enableWheelScroll(elementCardStrip);

// ── Mode tabs ───────────────────────────────────────────
modeTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    modeTabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const mode = tab.dataset.mode;
    imageMode.style.display = mode === 'image' ? 'block' : 'none';
    htmlMode.style.display = mode === 'html' ? 'block' : 'none';
  });
});

// ═══════════════════════════════════════════════════════════
// IMAGE MODE — Card strip
// ═══════════════════════════════════════════════════════════

uploadArea.addEventListener('click', () => fileInput.click());
uploadArea.addEventListener('dragover', e => { e.preventDefault(); uploadArea.classList.add('dragover'); });
uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('dragover'));
uploadArea.addEventListener('drop', async e => {
  e.preventDefault();
  uploadArea.classList.remove('dragover');
  const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
  await handleFiles(files);
});
fileInput.addEventListener('change', async e => {
  const files = Array.from(e.target.files);
  await handleFiles(files);
  e.target.value = '';
});

async function handleFiles(files) {
  if (files.length === 0) return;
  for (const file of files) {
    const result = await readFileAsDataURL(file);
    images.push(result);
  }
  renderImageCards();
}

function renderImageCards() {
  imageCount.textContent = images.length;
  if (images.length > 0) {
    imageCardSection.style.display = 'block';
    generateImageBtn.disabled = false;
  }
  imageCardStrip.innerHTML = images.map((img, i) => `
    <div class="img-card" data-index="${i}">
      <span class="img-card-num">${i + 1}</span>
      <div class="img-card-visual">
        <img src="${img.dataUrl}" alt="Slide ${i + 1}">
      </div>
      <button class="img-card-remove" data-index="${i}" title="移除">×</button>
    </div>
  `).join('');
  imageCardStrip.scrollLeft = imageCardStrip.scrollWidth;
}

imageCardStrip.addEventListener('click', e => {
  const rm = e.target.closest('.img-card-remove');
  if (!rm) return;
  e.stopPropagation();
  const idx = parseInt(rm.dataset.index);
  images.splice(idx, 1);
  renderImageCards();
  if (images.length === 0) {
    imageCardSection.style.display = 'none';
    generateImageBtn.disabled = true;
  }
});

clearBtn.addEventListener('click', () => {
  images = [];
  renderImageCards();
  imageCardSection.style.display = 'none';
  generateImageBtn.disabled = true;
});

generateImageBtn.addEventListener('click', async () => {
  if (images.length === 0) return;
  generateImageBtn.disabled = true;
  progress.classList.add('show');
  progressBar.style.width = '0%';
  try {
    const pres = new PptxGenJS();
    pres.layout = 'LAYOUT_WIDE';
    for (let i = 0; i < images.length; i++) {
      progressText.textContent = `正在处理第 ${i + 1}/${images.length} 张图片...`;
      progressBar.style.width = `${((i + 1) / images.length) * 100}%`;
      const slide = pres.addSlide();
      slide.addImage({ data: images[i].dataUrl, x: 0, y: 0, w: 13.33, h: 7.5, sizing: { type: 'cover' } });
      if (i > 0) slide.transition = { type: 'push', duration: 0.4, direction: 'bottom' };
    }
    progressText.textContent = '正在生成PPT文件...';
    await pres.writeFile({ fileName: '图片转PPT_' + new Date().toISOString().slice(0, 10) + '.pptx' });
    showToast('PPT生成成功！已自动下载', 'success');
  } catch (error) {
    showToast('生成失败：' + error.message, 'error');
  } finally {
    progress.classList.remove('show');
    generateImageBtn.disabled = false;
    progressBar.style.width = '0%';
  }
});

// ═══════════════════════════════════════════════════════════
// HTML MODE — file upload + workspace
// ═══════════════════════════════════════════════════════════

htmlFileArea.addEventListener('click', () => htmlFileInput.click());
htmlFileArea.addEventListener('dragover', e => { e.preventDefault(); htmlFileArea.classList.add('dragover'); });
htmlFileArea.addEventListener('dragleave', () => htmlFileArea.classList.remove('dragover'));
htmlFileArea.addEventListener('drop', e => {
  e.preventDefault();
  htmlFileArea.classList.remove('dragover');
  const file = e.dataTransfer.files[0];
  if (file && (file.name.endsWith('.html') || file.name.endsWith('.htm'))) loadHtmlFile(file);
  else showToast('请上传HTML文件', 'error');
});
htmlFileInput.addEventListener('change', e => {
  const file = e.target.files[0];
  if (file && !isProcessingHtml) loadHtmlFile(file);
});

const htmlUrlInput = document.getElementById('htmlUrlInput');
const loadUrlBtn = document.getElementById('loadUrlBtn');

// ── injectUnstackSlides wrapper (compat) ──────────────────
function injectUnstackSlides(html, forParsing) {
  return forParsing ? injectOverlapMode(html) : injectStackMode(html);
}

// ── Load HTML from URL ────────────────────────────────────
async function loadHtmlFromUrl(url, displayName) {
  if (isProcessingHtml) return;
  isProcessingHtml = true;
  sourceInfo.textContent = '加载中...';
  try {
    showToast(`正在加载: ${displayName}`, 'info');
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rawHtml = await response.text();
    const { html: extracted, stages } = await normalizeHTML(rawHtml, {
      onProgress: (stage) => showToast(stage, 'info'),
    });
    console.log('Pipeline stages:', stages.join(' → '));

    try { await parseElementsFromLiveDOM(extracted); }
    catch (err) { console.warn('解析失败，回退:', err); parseElementsFallback(extracted); }

    htmlPreviewFrame.srcdoc = injectStackMode(currentHtmlContent);
    sourceInfo.textContent = `来源: ${displayName} (${stages.join(' → ')})`;
    htmlEditorArea.style.display = 'block';

    await waitForPreview(htmlPreviewFrame);
    const doc = htmlPreviewFrame.contentDocument;
    if (doc) {
      const sc = doc.querySelectorAll('.slide-container, .slide');
      htmlPreviewFrame.style.height = Math.max(720, sc.length * 760 + 100) + 'px';
    }

    generateHtmlBtn.disabled = false;
    generateHtmlEditBtn.disabled = false;
    showToast(`解析完成！发现 ${htmlElements.length} 个可编辑元素`, 'info');
  } catch (err) {
    console.error('URL 加载失败:', err);
    showToast('加载失败：' + err.message, 'error');
    sourceInfo.textContent = '加载失败';
  } finally { isProcessingHtml = false; }
}

if (loadUrlBtn && htmlUrlInput) {
  loadUrlBtn.addEventListener('click', () => {
    const url = htmlUrlInput.value.trim();
    if (!url) { showToast('请输入URL', 'error'); return; }
    loadHtmlFromUrl(url, url.split('/').pop());
  });
  htmlUrlInput.addEventListener('keydown', e => { if (e.key === 'Enter') loadUrlBtn.click(); });
}

// ── Load HTML from file ───────────────────────────────────
function loadHtmlFile(file) {
  isProcessingHtml = true;
  const reader = new FileReader();
  reader.onload = async e => {
    const rawHtml = e.target.result;
    let extracted, stages;
    try {
      const result = await normalizeHTML(rawHtml, { onProgress: (s) => showToast(s, 'info') });
      extracted = result.html; stages = result.stages;
    } catch (err) { extracted = rawHtml; stages = ['fallback']; }

    try { await parseElementsFromLiveDOM(extracted); }
    catch (err) { console.warn('解析失败，回退:', err); parseElementsFallback(extracted); }

    htmlPreviewFrame.srcdoc = injectStackMode(currentHtmlContent);
    sourceInfo.textContent = `文件: ${file.name} (${stages.join(' → ')})`;
    htmlEditorArea.style.display = 'block';

    await waitForPreview(htmlPreviewFrame);
    const doc = htmlPreviewFrame.contentDocument;
    if (doc) {
      const sc = doc.querySelectorAll('.slide-container, .slide');
      htmlPreviewFrame.style.height = Math.max(720, sc.length * 760 + 100) + 'px';
    }

    generateHtmlBtn.disabled = false;
    generateHtmlEditBtn.disabled = false;
    showToast(`解析完成！发现 ${htmlElements.length} 个可编辑元素`, 'info');
    isProcessingHtml = false;
  };
  reader.readAsText(file);
}

// ── Wait for preview iframe ───────────────────────────────
function waitForPreview(iframe, timeout) {
  timeout = timeout || 15000;
  return new Promise((resolve, reject) => {
    const tid = setTimeout(() => reject(new Error('预览超时')), timeout);
    const check = () => {
      const doc = iframe.contentDocument;
      if (doc && doc.readyState === 'complete') { clearTimeout(tid); requestAnimationFrame(() => requestAnimationFrame(resolve)); return; }
      requestAnimationFrame(check);
    };
    check();
  });
}

// ═══════════════════════════════════════════════════════════
// Tree walker constants
// ═══════════════════════════════════════════════════════════

const CARD_TEXT_LEAVES = new Set(['h1','h2','h3','h4','h5','h6','p','blockquote','figcaption','pre','dt','dd']);
const CARD_SHAPE_TEXTS = new Set(['td','th','li']);
const CARD_MEDIA = new Set(['img','audio','video','svg']);
const CARD_INLINE = new Set(['a','strong','em','b','i','u','span','mark','code','small','sub','sup','label']);
const CARD_SKIP = new Set(['script','style','noscript','link','meta','title','br','hr','wbr','head']);

let mgIdCounter = 0;
function assignMgId(el) { const id = 'mg-' + (++mgIdCounter); el.setAttribute('data-mg-id', id); return id; }

function getTextWithoutPageNum(el) {
  const clone = el.cloneNode(true);
  clone.querySelectorAll('.page-num').forEach(pn => pn.remove());
  return clone.textContent.trim();
}

// ═══════════════════════════════════════════════════════════
// parseElements — independent parsing iframe (zero pollution)
// ═══════════════════════════════════════════════════════════

async function parseElementsFromLiveDOM(htmlContent) {
  htmlElements = [];
  mgIdCounter = 0;

  const parseHtml = injectOverlapMode(htmlContent);
  const parseFrame = document.createElement('iframe');
  parseFrame.sandbox = 'allow-scripts allow-same-origin';
  parseFrame.srcdoc = parseHtml;
  parseFrame.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1280px;height:720px;border:none;';
  document.body.appendChild(parseFrame);

  await waitForPreview(parseFrame, 20000);
  const doc = parseFrame.contentDocument;
  if (!doc) { document.body.removeChild(parseFrame); throw new Error('无法访问解析容器'); }

  const slideEls = doc.querySelectorAll(
    'section[data-slide], .slide[data-slide], section.slide, ' +
    'div.slide-container, .slide-container, [id^="slide"], ' +
    '.slide, [data-page], .page-container, .presentation-slide, [role="slide"]'
  );
  const targets = slideEls.length > 0 ? Array.from(slideEls) : [doc.body];
  console.log('Static: parsing', targets.length, 'slides');

  for (const slideEl of targets) { walkCardTree(slideEl, slideEl, doc); }

  if (htmlElements.length === 0) {
    console.log('Static: no elements from walk, falling back');
    parseElementsFallback(parseHtml);
    document.body.removeChild(parseFrame);
    return;
  }

  currentHtmlContent = '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
  document.body.removeChild(parseFrame);
  renderElementCards();
}

function parseElementsFallback(html) {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    htmlElements = [];
    mgIdCounter = 0;

    const textTags = ['H1','H2','H3','H4','H5','H6','P','LI','TD','TH','FIGCAPTION','BLOCKQUOTE','A'];
    textTags.forEach(tag => {
      doc.querySelectorAll(tag).forEach(el => {
        const text = el.textContent.trim();
        if (!text || text.length < 2 || el.closest('script, style, noscript')) return;
        const mgId = assignMgId(el);
        htmlElements.push({ tag: el.tagName, type: 'text', mgId, text, shortText: text.length > 60 ? text.substring(0, 60) + '…' : text, el: el.cloneNode(true) });
      });
    });

    ['IMG','AUDIO','VIDEO'].forEach(tag => {
      doc.querySelectorAll(tag).forEach(el => {
        const src = el.src || el.getAttribute('src') || el.querySelector('source')?.src;
        if (!src || el.closest('script, style, noscript')) return;
        const mgId = assignMgId(el);
        const icon = { IMG: '🖼', AUDIO: '🔊', VIDEO: '🎬' }[tag];
        htmlElements.push({ tag, type: 'media', mgId, src, shortText: `${icon}: ${src.substring(0, 50)}`, text: el.outerHTML });
      });
    });

    if (htmlElements.length === 0) {
      console.log('[parseElementsFallback] No standard elements found, trying div/span extraction');
      doc.querySelectorAll('div, span').forEach(el => {
        const text = el.textContent.trim();
        if (!text || text.length < 5 || el.closest('script, style, noscript')) return;
        const mgId = assignMgId(el);
        htmlElements.push({ tag: el.tagName, type: 'text', mgId, text, shortText: text.length > 60 ? text.substring(0, 60) + '…' : text, el: el.cloneNode(true) });
      });
    }

    currentHtmlContent = '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
    renderElementCards();
    console.log('[parseElementsFallback] Done, found', htmlElements.length, 'elements');
  } catch (err) {
    console.error('[parseElementsFallback] Error:', err);
    htmlElements = [];
    currentHtmlContent = html;
    renderElementCards();
  }
}
// ═══════════════════════════════════════════════════════════
// walkCardTree — recursive DOM walker
// ═══════════════════════════════════════════════════════════

function walkCardTree(el, slideEl, doc) {
  if (!el || !el.tagName) return;
  const tag = el.tagName.toLowerCase();
  if (CARD_SKIP.has(tag)) return;

  if (!doc.defaultView) { console.warn('no defaultView:', tag); return; }
  const cs = doc.defaultView.getComputedStyle(el);
  const isHidden = cs.display === 'none' || cs.visibility === 'hidden';
  if (parseFloat(cs.opacity) <= 0.01) return;

  const er = el.getBoundingClientRect();
  const sr = slideEl.getBoundingClientRect();
  let rect = { left: er.left - sr.left, top: er.top - sr.top, width: er.width, height: er.height, right: er.right - sr.left, bottom: er.bottom - sr.top };
  let slideW = sr.width || 1280;
  let slideH = sr.height || 720;

  if (isHidden) {
    rect = {
      left: parseFloat(cs.left) || 0, top: parseFloat(cs.top) || 0,
      width: el.scrollWidth || parseFloat(cs.width) || 1280,
      height: el.scrollHeight || parseFloat(cs.height) || 720,
      right: (parseFloat(cs.left) || 0) + (el.scrollWidth || parseFloat(cs.width) || 1280),
      bottom: (parseFloat(cs.top) || 0) + (el.scrollHeight || parseFloat(cs.height) || 720),
    };
    slideW = slideEl.scrollWidth || 1280;
    slideH = slideEl.scrollHeight || 720;
  }

  function pushCard(elem) {
    elem.rect = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    elem.slideW = slideW;
    elem.slideH = slideH;
    htmlElements.push(elem);
  }

  if (rect.right < -20 || rect.bottom < -20 || rect.left > slideW + 20 || rect.top > slideH + 20) return;

  // ── Media ──
  if (CARD_MEDIA.has(tag)) {
    if (tag === 'img') { const src = el.src || el.getAttribute('src'); if (src && rect.width >= 4 && rect.height >= 4) pushCard({ tag: 'IMG', type: 'media', mgId: assignMgId(el), src, shortText: '\u{1F5BC} 图片', text: el.outerHTML, el: el.cloneNode(true) }); }
    else if (tag === 'audio') { const src = el.src || el.querySelector('source')?.src; if (src && rect.width >= 4 && rect.height >= 4) pushCard({ tag: 'AUDIO', type: 'media', mgId: assignMgId(el), src, shortText: '\u{1F50A} 音频', text: el.outerHTML, el: el.cloneNode(true) }); }
    else if (tag === 'video') { const src = el.src || el.querySelector('source')?.src; if (src && rect.width >= 4 && rect.height >= 4) pushCard({ tag: 'VIDEO', type: 'media', mgId: assignMgId(el), src, shortText: '\u{1F3AC} 视频', text: el.outerHTML, el: el.cloneNode(true) }); }
    return;
  }

  // ── CSS background-image detection ──
  const bgImage = cs.backgroundImage;
  if (bgImage && bgImage !== 'none' && rect.width >= 12 && rect.height >= 12) {
    const urlMatch = bgImage.match(/url\(["']?([^"')]+)["']?\)/);
    if (urlMatch && urlMatch[1]) {
      const shortName = urlMatch[1].split('/').pop().split('?')[0];
      pushCard({ tag: 'BGIMG', type: 'media', mgId: assignMgId(el), src: urlMatch[1], shortText: '\u{1F5BC} 背景图: ' + (shortName.length > 30 ? shortName.substring(0,30)+'…' : shortName), text: el.getAttribute('style') || el.outerHTML, el: el.cloneNode(true) });
    }
  }

  // ── Shape detection ──
  const isSlideRoot = (el === slideEl);
  const bg = cs.backgroundColor;
  const hasBg = bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent' && rgbToHex(bg);
  const fbw = parseFloat(cs.borderWidth) || 0;
  const hasFullBorder = fbw > 0 && cs.borderStyle !== 'none' && cs.borderStyle !== 'hidden';
  const isFullSize = hasBg && rect.width >= slideW * 0.92 && rect.height >= slideH * 0.92;
  const br = parseFloat(cs.borderRadius) || 0;

  if ((hasBg || hasFullBorder) && !isSlideRoot && !isFullSize && rect.width >= 6 && rect.height >= 6) {
    const bgHex = hasBg ? rgbToHex(bg) : null;
    pushCard({ tag: 'BG', type: 'bg', mgId: assignMgId(el), text: el.getAttribute('style') || '', shortText: '\u{1F3A8} ' + (bgHex || '边框'), bgColor: bgHex || '#FAFAF8', borderRadius: br, el: el.cloneNode(true) });
  }

  // ── Partial borders → line cards ──
  const bbW = parseFloat(cs.borderBottomWidth) || 0;
  const btW = parseFloat(cs.borderTopWidth) || 0;
  if (bbW > 0 && cs.borderBottomStyle !== 'none' && cs.borderBottomStyle !== 'hidden' && rect.width >= 6) { pushCard({ tag: 'LINE', type: 'line', mgId: assignMgId(el), shortText: '━ 下划线 (' + bbW + 'px ' + (rgbToHex(cs.borderBottomColor) || '#999') + ')', text: el.getAttribute('style') || '', lineColor: rgbToHex(cs.borderBottomColor) || '#999999', lineWidth: bbW, el: el.cloneNode(true) }); }
  if (btW > 0 && cs.borderTopStyle !== 'none' && cs.borderTopStyle !== 'hidden' && rect.width >= 6) { pushCard({ tag: 'LINE', type: 'line', mgId: assignMgId(el), shortText: '━ 上划线 (' + btW + 'px ' + (rgbToHex(cs.borderTopColor) || '#999') + ')', text: el.getAttribute('style') || '', lineColor: rgbToHex(cs.borderTopColor) || '#999999', lineWidth: btW, el: el.cloneNode(true) }); }

  // ── Text leaves ──
  if (CARD_TEXT_LEAVES.has(tag)) {
    let hasSeparatedChild = false;
    const inlineKids = el.querySelectorAll('span, a, strong, em, b, i, u, small, sub, sup, mark, code, label');
    if (inlineKids.length > 0) {
      let firstTextLeft = null;
      for (const ch of el.childNodes) { if (ch.nodeType === Node.TEXT_NODE && ch.textContent.trim()) { const rng = doc.createRange(); rng.selectNodeContents(ch); firstTextLeft = rng.getBoundingClientRect().left; rng.detach(); break; } }
      if (firstTextLeft !== null) { for (const ik of inlineKids) { if (Math.abs(ik.getBoundingClientRect().left - firstTextLeft) > rect.width * 0.3) { hasSeparatedChild = true; break; } } }
    }
    if (!hasSeparatedChild) {
      const text = getTextWithoutPageNum(el);
      if (text && rect.width >= 3 && rect.height >= 3) { pushCard({ tag: el.tagName, type: 'text', mgId: assignMgId(el), text, shortText: text.length > 60 ? text.substring(0, 60) + '…' : text, el: el.cloneNode(true) }); }
      return;
    }
    const sepText = getTextWithoutPageNum(el);
    pushCard({ tag: el.tagName, type: 'text', mgId: assignMgId(el), text: sepText, shortText: sepText.length > 60 ? sepText.substring(0, 60) + '…' : sepText, el: el.cloneNode(true) });
    return;
  }

  // ── Shape+text (td, th, li) ──
  if (CARD_SHAPE_TEXTS.has(tag)) { const text = getTextWithoutPageNum(el); if (text && rect.width >= 3 && rect.height >= 3) { pushCard({ tag: el.tagName, type: 'text', mgId: assignMgId(el), text, shortText: text.length > 60 ? text.substring(0, 60) + '…' : text, el: el.cloneNode(true) }); } }

  // ── Orphan inline ──
  if (CARD_INLINE.has(tag)) {
    let p = el.parentElement, insideBlock = false;
    while (p && p !== slideEl) {
      const pt = p.tagName.toLowerCase();
      if (CARD_TEXT_LEAVES.has(pt) || CARD_SHAPE_TEXTS.has(pt)) {
        if (!doc.defaultView) { insideBlock = true; break; }
        const pcs = doc.defaultView.getComputedStyle(p);
        if (pcs.display !== 'flex' && pcs.display !== 'inline-flex' && pcs.display !== 'grid' && pcs.display !== 'inline-grid') { insideBlock = true; }
        break;
      }
      p = p.parentElement;
    }
    if (!insideBlock) {
      const text = el.textContent.trim();
      if (text && rect.width >= 3 && rect.height >= 3) {
        const isLink = (tag === 'a' && el.href && !el.href.startsWith('javascript:'));
        pushCard({ tag: el.tagName, type: 'text', mgId: assignMgId(el), text: isLink ? el.outerHTML : text, shortText: (isLink ? '\u{1F517} ' : '') + (text.length > 60 ? text.substring(0, 60) + '…' : text), el: el.cloneNode(true) });
      }
      return;
    }
  }

  // ── Naked text nodes ──
  if (!CARD_TEXT_LEAVES.has(tag) && !CARD_SHAPE_TEXTS.has(tag) && !CARD_MEDIA.has(tag) && !CARD_INLINE.has(tag)) {
    let naked = '';
    for (const child of el.childNodes) { if (child.nodeType === Node.TEXT_NODE) naked += child.textContent; }
    naked = naked.trim();
    if (naked && rect.width >= 6 && rect.height >= 6) { pushCard({ tag: 'TEXT', type: 'text', mgId: assignMgId(el), text: naked, shortText: naked.length > 60 ? naked.substring(0, 60) + '…' : naked, el: el.cloneNode(true) }); }
  }

  // ── Recurse ──
  for (const child of el.children) { walkCardTree(child, slideEl, doc); }
}

// ── Render editable element cards ─────────────────────────
function renderElementCards() {
  elementCount.textContent = htmlElements.length;
  elementCardStrip.innerHTML = htmlElements.map((elem, i) => {
    if (elem.type === 'bg') {
      return '<div class="elem-card bg-card" data-index="' + i + '"><div class="elem-card-header"><span class="elem-tag elem-tag-bg">BG</span><span class="elem-path" title="' + elem.mgId + '">' + elem.mgId + '</span></div><div class="elem-card-body" data-index="' + i + '" title="Click to edit bg"><span class="bg-swatch" style="background:' + (elem.bgColor || '#fff') + ';display:inline-block;width:16px;height:16px;border-radius:4px;border:1px solid #ccc;vertical-align:middle;margin-right:6px;"></span>' + escapeHTML(elem.shortText) + '</div></div>';
    }
    if (elem.type === 'media') {
      return '<div class="elem-card media-card" data-index="' + i + '"><div class="elem-card-header"><span class="elem-tag elem-tag-media">' + elem.tag + '</span><span class="elem-path" title="' + elem.mgId + '">' + elem.mgId + '</span></div><div class="elem-card-body media-card-body" data-index="' + i + '" title="Click to edit"><span class="media-url">' + escapeHTML(elem.shortText) + '</span></div></div>';
    }
    if (elem.type === 'line') {
      return '<div class="elem-card line-card" data-index="' + i + '"><div class="elem-card-header"><span class="elem-tag elem-tag-line">━ LINE</span><span class="elem-path" title="' + elem.mgId + '">' + elem.mgId + '</span></div><div class="elem-card-body" data-index="' + i + '" title="Click to edit">' + escapeHTML(elem.shortText) + '</div></div>';
    }
    return '<div class="elem-card" data-index="' + i + '"><div class="elem-card-header"><span class="elem-tag ' + ('elem-tag-' + elem.tag.toLowerCase()) + '">' + elem.tag + '</span><span class="elem-path" title="' + elem.mgId + '">' + elem.mgId + '</span></div><div class="elem-card-body" data-index="' + i + '" title="Click to edit">' + escapeHTML(elem.shortText) + '</div></div>';
  }).join('');

  elementCardStrip.querySelectorAll('.elem-card').forEach((card, i) => {
    const elem = htmlElements[i];
    if (!elem || !elem.rect) return;
    const sw = elem.slideW || 1280, sh = elem.slideH || 720;
    const xIn = (elem.rect.left / sw * 13.33).toFixed(1), yIn = (elem.rect.top / sh * 7.5).toFixed(1), wIn = (elem.rect.width / sw * 13.33).toFixed(1), hIn = (elem.rect.height / sh * 7.5).toFixed(1);
    const posEl = document.createElement('div'); posEl.className = 'elem-card-pos'; posEl.textContent = '\u{1F4D0} ' + xIn + '″ ' + yIn + '″  ' + wIn + '″×' + hIn + '″'; card.appendChild(posEl);
  });

  elementCardStrip.querySelectorAll('.elem-card-body').forEach(body => {
    body.addEventListener('click', () => { const idx = parseInt(body.dataset.index); openElementEditor(idx, body); });
  });
}

function escapeHTML(str) { const div = document.createElement('div'); div.textContent = str; return div.innerHTML; }

// ── Inline editor popover ─────────────────────────────────
function openElementEditor(index, cardBody) {
  const elem = htmlElements[index];
  if (!elem) return;
  const existing = document.querySelector('.elem-editor-popup');
  if (existing) existing.remove();

  const isBg = elem.type === 'bg', isMedia = elem.type === 'media';
  const r = elem.rect || { left:0, top:0, width:1280, height:720 };
  const sw = elem.slideW || 1280, sh = elem.slideH || 720;
  const xIn = (r.left / sw * 13.33).toFixed(2), yIn = (r.top / sh * 7.5).toFixed(2), wIn = (r.width / sw * 13.33).toFixed(2), hIn = (r.height / sh * 7.5).toFixed(2);
  const posHTML = '<div style="padding:6px 8px;border-top:1px solid var(--border);margin-top:8px;"><label style="font-size:0.75rem;color:var(--text-secondary);margin-bottom:4px;display:block;">\u{1F4D0} Position & Size (inches)</label><div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:4px;"><div><label style="font-size:0.6rem;color:#888;">X</label><input type="number" step="0.05" class="elem-editor-pos" id="posX" value="' + xIn + '" style="width:100%;font-size:0.75rem;"></div><div><label style="font-size:0.6rem;color:#888;">Y</label><input type="number" step="0.05" class="elem-editor-pos" id="posY" value="' + yIn + '" style="width:100%;font-size:0.75rem;"></div><div><label style="font-size:0.6rem;color:#888;">W</label><input type="number" step="0.05" class="elem-editor-pos" id="posW" value="' + wIn + '" style="width:100%;font-size:0.75rem;"></div><div><label style="font-size:0.6rem;color:#888;">H</label><input type="number" step="0.05" class="elem-editor-pos" id="posH" value="' + hIn + '" style="width:100%;font-size:0.75rem;"></div></div></div>';

  const popup = document.createElement('div'); popup.className = 'elem-editor-popup';
  let editorContent = '';

  if (isBg) {
    editorContent = '<div class="elem-editor-header"><span class="elem-tag elem-tag-bg">BG</span><span class="elem-editor-path">' + elem.mgId + '</span><button class="elem-editor-close" title="Close">×</button></div><div class="elem-editor-bg-body"><label style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:8px;display:block;">Background Color</label><div style="display:flex;gap:8px;align-items:center;"><input type="color" class="elem-editor-color" id="elemColorInput" value="' + (elem.bgColor || '#FFFFFF') + '" style="width:48px;height:36px;border:none;cursor:pointer;"><input type="text" class="elem-editor-textinput" id="elemColorText" value="' + (elem.bgColor || '#FFFFFF') + '" placeholder="#FFFFFF" style="flex:1;"></div><div style="margin-top:12px;"><label style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:8px;display:block;">CSS Style (advanced)</label><textarea class="elem-editor-textarea" rows="3" id="elemStyleTextarea">' + escapeHTML(elem.text) + '</textarea></div></div>' + posHTML + '<div class="elem-editor-actions"><span style="flex:1;"></span><button class="btn-tiny elem-editor-apply">Apply</button></div>';
  } else if (isMedia) {
    editorContent = '<div class="elem-editor-header"><span class="elem-tag elem-tag-media">\u{1F5BC} ' + elem.tag + '</span><span class="elem-editor-path">' + elem.mgId + '</span><button class="elem-editor-close" title="Close">×</button></div><div style="padding:8px;"><label style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:8px;display:block;">Media URL</label><input type="text" class="elem-editor-textinput media-src-input" id="mediaSrcInput" value="' + escapeHTML(elem.src || elem.text) + '" style="width:100%;" placeholder="Image/audio/video URL"><div style="margin-top:12px;"><label style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:8px;display:block;">Full HTML (advanced)</label><textarea class="elem-editor-textarea media-html-textarea" rows="3" id="mediaHtmlTextarea">' + escapeHTML(elem.text || '<' + elem.tag.toLowerCase() + ' src="' + (elem.src || '') + '">') + '</textarea></div></div>' + posHTML + '<div class="elem-editor-actions"><span style="flex:1;"></span><button class="btn-tiny elem-editor-apply">Apply</button></div>';
  } else if (elem.type === 'line') {
    editorContent = '<div class="elem-editor-header"><span class="elem-tag elem-tag-line">━ LINE</span><span class="elem-editor-path">' + elem.mgId + '</span><button class="elem-editor-close" title="Close">×</button></div><div style="padding:8px;"><label style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:8px;display:block;">Line Color</label><div style="display:flex;gap:8px;align-items:center;"><input type="color" class="elem-editor-color" id="elemColorInput" value="' + (elem.lineColor || '#999999') + '" style="width:48px;height:36px;border:none;cursor:pointer;"><input type="text" class="elem-editor-textinput" id="elemColorText" value="' + (elem.lineColor || '#999999') + '" style="flex:1;"></div><div style="margin-top:12px;"><label style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:8px;display:block;">CSS Style (advanced)</label><textarea class="elem-editor-textarea" rows="3" id="elemStyleTextarea">' + escapeHTML(elem.text) + '</textarea></div></div>' + posHTML + '<div class="elem-editor-actions"><span style="flex:1;"></span><button class="btn-tiny elem-editor-apply">Apply</button></div>';
  } else {
    editorContent = '<div class="elem-editor-header"><span class="elem-tag elem-tag-' + elem.tag.toLowerCase() + '">' + elem.tag + '</span><span class="elem-editor-path">' + elem.mgId + '</span><button class="elem-editor-close" title="Close">×</button></div><textarea class="elem-editor-textarea" rows="4">' + escapeHTML(elem.text) + '</textarea>' + posHTML + '<div class="elem-editor-actions"><button class="btn-tiny elem-editor-link-btn" id="elemLinkBtn" title="Insert hyperlink">\u{1F517} Link</button><span style="flex:1;"></span><button class="btn-tiny elem-editor-apply">Apply</button></div>';
  }

  popup.innerHTML = editorContent;
  document.body.appendChild(popup);

  const cardRect = cardBody.getBoundingClientRect();
  popup.style.position = 'fixed';
  popup.style.top = Math.min(cardRect.bottom + 8, window.innerHeight - 250) + 'px';
  popup.style.left = Math.max(12, cardRect.left) + 'px';
  popup.style.width = Math.min(420, window.innerWidth - 24) + 'px';

  const textarea = popup.querySelector('.elem-editor-textarea');
  if (textarea) { textarea.focus(); textarea.select(); }

  const closePopup = () => { popup.remove(); cardBody.classList.remove('editing'); };
  popup.querySelector('.elem-editor-close').addEventListener('click', closePopup);
  popup.addEventListener('click', (e) => { if (e.target === popup) closePopup(); });
  document.addEventListener('keydown', function onEsc(e) { if (e.key === 'Escape') { closePopup(); document.removeEventListener('keydown', onEsc); } });

  const colorInput = popup.querySelector('#elemColorInput');
  const colorText = popup.querySelector('#elemColorText');
  if (colorInput && colorText) { colorInput.addEventListener('input', () => { colorText.value = colorInput.value; }); colorText.addEventListener('input', () => { colorInput.value = colorText.value; }); }

  const mediaSrcInput = popup.querySelector('#mediaSrcInput');
  const mediaHtmlTextarea = popup.querySelector('#mediaHtmlTextarea');
  if (mediaSrcInput && mediaHtmlTextarea) { mediaSrcInput.addEventListener('input', () => { mediaHtmlTextarea.value = '<' + elem.tag.toLowerCase() + ' src="' + mediaSrcInput.value + '">'; }); }

  const linkBtn = popup.querySelector('#elemLinkBtn');
  if (linkBtn && textarea) {
    linkBtn.addEventListener('click', () => {
      const url = prompt('Enter URL:', 'https://');
      if (!url) return;
      const selStart = textarea.selectionStart, selEnd = textarea.selectionEnd;
      const selectedText = textarea.value.substring(selStart, selEnd);
      const displayText = selectedText || prompt('Display text:', url);
      if (!displayText) return;
      textarea.setRangeText('<a href="' + url + '" target="_blank">' + displayText + '</a>', selStart, selEnd, 'end');
      textarea.focus();
    });
  }

  popup.querySelector('.elem-editor-apply').addEventListener('click', () => {
    const posInputs = popup.querySelectorAll('.elem-editor-pos');
    if (posInputs.length === 4) { const nx = parseFloat(posInputs[0].value), ny = parseFloat(posInputs[1].value), nw = parseFloat(posInputs[2].value), nh = parseFloat(posInputs[3].value); if (!isNaN(nx) && !isNaN(ny) && !isNaN(nw) && !isNaN(nh)) applyPositionEdit(index, nx, ny, nw, nh); }
    if (elem.type === 'bg' || elem.type === 'line') { const nc = colorText ? colorText.value.trim() : ''; const ns = (popup.querySelector('#elemStyleTextarea')?.value || '').trim(); applyBgEdit(index, nc, ns); }
    else if (elem.type === 'media') { const ns = mediaSrcInput ? mediaSrcInput.value.trim() : ''; const nh = mediaHtmlTextarea ? mediaHtmlTextarea.value.trim() : ''; applyMediaEdit(index, ns, nh); }
    else { const nt = textarea ? textarea.value.trim() : ''; if (nt && nt !== elem.text) applyEdit(index, nt); }
    closePopup();
  });

  if (textarea) textarea.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) popup.querySelector('.elem-editor-apply').click(); });
  cardBody.classList.add('editing');
}

// ── applyPositionEdit ─────────────────────────────────────
function applyPositionEdit(index, xIn, yIn, wIn, hIn) {
  const elem = htmlElements[index];
  if (!elem) return;
  const sw = elem.slideW || 1280, sh = elem.slideH || 720;
  if (!elem.rect) elem.rect = { left:0, top:0, width:1280, height:720 };
  elem.rect.left = xIn / 13.33 * sw; elem.rect.top = yIn / 7.5 * sh; elem.rect.width = wIn / 13.33 * sw; elem.rect.height = hIn / 7.5 * sh;
  const parser = new DOMParser();
  const doc = parser.parseFromString(currentHtmlContent, 'text/html');
  try { const t = doc.querySelector('[data-mg-id="' + elem.mgId + '"]'); if (t) { t.setAttribute('data-mg-x', xIn); t.setAttribute('data-mg-y', yIn); t.setAttribute('data-mg-w', wIn); t.setAttribute('data-mg-h', hIn); currentHtmlContent = '<!DOCTYPE html>\n' + doc.documentElement.outerHTML; } } catch (_) {}
  const card = elementCardStrip.querySelector('.elem-card[data-index="' + index + '"] .elem-card-pos');
  if (card) card.textContent = '\u{1F4D0} ' + xIn + '″ ' + yIn + '″  ' + wIn + '″×' + hIn + '″';
  htmlPreviewFrame.srcdoc = injectStackMode(currentHtmlContent);
}

// ── applyBgEdit ───────────────────────────────────────────
function applyBgEdit(index, newColor, newStyle) {
  const elem = htmlElements[index];
  if (!elem) return;
  const parser = new DOMParser();
  const doc = parser.parseFromString(currentHtmlContent, 'text/html');
  try {
    const t = doc.querySelector('[data-mg-id="' + elem.mgId + '"]');
    if (t) { let style = t.getAttribute('style') || ''; if (newColor) { style = style.replace(/background(?:-color)?\s*:\s*[^;]+;?/gi, ''); style += ';background-color:' + newColor; } if (newStyle && newStyle !== elem.text) style = newStyle; style = style.replace(/^;+/, '').replace(/;{2,}/g, ';'); t.setAttribute('style', style); currentHtmlContent = '<!DOCTYPE html>\n' + doc.documentElement.outerHTML; elem.text = style; elem.bgColor = newColor; elem.shortText = '\u{1F3A8} ' + (newColor || '透明'); }
  } catch (_) {}
  htmlPreviewFrame.srcdoc = injectStackMode(currentHtmlContent);
  const cardBody = elementCardStrip.querySelector('.elem-card-body[data-index="' + index + '"]');
  if (cardBody) cardBody.innerHTML = '<span class="bg-swatch" style="background:' + (newColor || '#fff') + ';display:inline-block;width:16px;height:16px;border-radius:4px;border:1px solid #ccc;vertical-align:middle;margin-right:6px;"></span>' + elem.shortText;
}

// ── applyEdit ─────────────────────────────────────────────
function applyEdit(index, newText) {
  const elem = htmlElements[index];
  if (!elem) return;
  const parser = new DOMParser();
  const doc = parser.parseFromString(currentHtmlContent, 'text/html');
  try {
    const t = doc.querySelector('[data-mg-id="' + elem.mgId + '"]');
    if (t) { if (elem.tag === 'A' && /^\s*<a\s/i.test(newText)) t.outerHTML = newText; else if (/<[a-z][\s\S]*>/i.test(newText)) t.innerHTML = newText; else t.textContent = newText; currentHtmlContent = '<!DOCTYPE html>\n' + doc.documentElement.outerHTML; }
  } catch (_) {}
  elem.text = newText;
  const plain = newText.replace(/<[^>]*>/g, '');
  elem.shortText = (elem.tag === 'A' ? '\u{1F517} ' : '') + (plain.length > 60 ? plain.substring(0, 60) + '…' : plain);
  htmlPreviewFrame.srcdoc = injectStackMode(currentHtmlContent);
  const cardBody = elementCardStrip.querySelector('.elem-card-body[data-index="' + index + '"]');
  if (cardBody) cardBody.textContent = elem.shortText;
}

// ── applyMediaEdit ────────────────────────────────────────
function applyMediaEdit(index, newSrc, newHtml) {
  const elem = htmlElements[index];
  if (!elem) return;
  const parser = new DOMParser();
  const doc = parser.parseFromString(currentHtmlContent, 'text/html');
  try {
    const t = doc.querySelector('[data-mg-id="' + elem.mgId + '"]');
    if (t) { if (newHtml && /^<[a-z]/.test(newHtml)) t.outerHTML = newHtml; else if (newSrc) t.setAttribute('src', newSrc); currentHtmlContent = '<!DOCTYPE html>\n' + doc.documentElement.outerHTML; }
  } catch (_) {}
  elem.src = newSrc || elem.src; elem.text = newHtml || elem.text;
  const tagIcon = { IMG: '\u{1F5BC} 图片', AUDIO: '\u{1F50A} 音频', VIDEO: '\u{1F3AC} 视频' }[elem.tag] || '\u{1F4CE}';
  elem.shortText = tagIcon + ': ' + (newSrc ? (newSrc.length > 50 ? newSrc.substring(0, 50) + '…' : newSrc) : '无URL');
  htmlPreviewFrame.srcdoc = injectStackMode(currentHtmlContent);
  const cardBody = elementCardStrip.querySelector('.elem-card-body[data-index="' + index + '"]');
  if (cardBody) cardBody.innerHTML = '<span class="media-url">' + elem.shortText + '</span>';
}

// ═══════════════════════════════════════════════════════════
// HTML Export buttons
// ═══════════════════════════════════════════════════════════

generateHtmlEditBtn.addEventListener('click', async () => {
  if (!currentHtmlContent) { showToast('请先加载HTML文件', 'error'); return; }
  generateHtmlEditBtn.disabled = true;
  progress.classList.add('show');
  try {
    progressText.textContent = 'dom-to-pptx 正在导出...';
    await exportWithDomToPptx(currentHtmlContent);
    showToast('可编辑PPT生成成功！(dom-to-pptx)', 'success');
  } catch (error) {
    console.warn('dom-to-pptx 失败，回退到原逻辑:', error);
    try {
      progressText.textContent = '回退到原导出逻辑...';
      const processedHtml = injectOverlapMode(currentHtmlContent);
      await exportEditablePptx(processedHtml);
      showToast('可编辑PPT生成成功！(原逻辑)', 'success');
    } catch (err2) {
      showToast('生成失败：' + err2.message, 'error');
    }
  } finally {
    progress.classList.remove('show');
    generateHtmlEditBtn.disabled = false;
    progressBar.style.width = '0%';
  }
});

generateHtmlBtn.addEventListener('click', async () => {
  if (!currentHtmlContent) { showToast('请先加载HTML文件', 'error'); return; }
  generateHtmlBtn.disabled = true;
  progress.classList.add('show');
  try {
    progressText.textContent = '正在渲染HTML...';
    const processedHtml = injectOverlapMode(currentHtmlContent);
    await exportToPptx(processedHtml);
    showToast('PPT生成成功！已自动下载', 'success');
  } catch (error) {
    showToast('生成失败：' + error.message, 'error');
  } finally {
    progress.classList.remove('show');
    generateHtmlBtn.disabled = false;
    generateHtmlEditBtn.disabled = false;
    progressBar.style.width = '0%';
  }
});
