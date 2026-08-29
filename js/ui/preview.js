import { getElement, createElement, setStyle, hideElement, showElement, createBlobURL, revokeBlobURL } from '../utils/dom.js';
import { createBrowserFrame } from './browser-chrome.js';
import { showToast } from './toast.js';

let lastContent = '';
let lastBlobUrl = null;

export function setLastContent(content) {
  lastContent = content;
}

export function getLastContent() {
  return lastContent;
}

export function revokeLastBlobUrl() {
  if (lastBlobUrl) {
    revokeBlobURL(lastBlobUrl);
    lastBlobUrl = null;
  }
}

export function renderPreview(content, isAnimated = false) {
  const resultContent = getElement('resultContent');
  if (!resultContent) return;

  // Count slides and estimate total pixel height
  const slideCount = (content.match(/<section\s[^>]*class="[^"]*slide[^"]*"/gi) || []).length;
  const slideInfo = slideCount > 0 ? ' · ' + slideCount + ' 页' : '';
  const slideH = 720;
  const totalH = Math.max(slideH, slideCount * slideH);

  // ── Override deck CSS: kill navigation, stack ALL slides vertically ──
  const overridden = content.replace(
    '</style>',
    `/* injected by preview — show all slides stacked */
.deck{transform:none!important;overflow:visible!important;flex-direction:column!important}
.deck-wrapper{overflow:visible!important}
.deck-viewport{overflow:visible!important;align-items:flex-start!important;background:#fff!important}
.nav-bar,.click-zone,.notes-toggle,.notes-panel,.anim-controls,.progress-bar,.recording-toast{display:none!important}
html,body{overflow:visible!important;height:auto!important;background:#fff!important}
.slide{display:flex!important;flex-shrink:0!important}
</style>`
  );

  const browserFrame = createBrowserFrame({ title: '幻灯片预览', url: 'magnesium.design' });

  // ── Zoom container + iframe ──
  const zoomWrap = createElement('div');
  setStyle(zoomWrap, {
    overflow: 'auto',
    maxHeight: '600px',
    position: 'relative',
    background: '#E8E5DF',
  });

  const previewFrame = document.createElement('iframe');
  previewFrame.sandbox = 'allow-scripts allow-same-origin';
  previewFrame.srcdoc = overridden;
  previewFrame.style.cssText = `width:1280px;height:${totalH}px;border:none;background:#fff;transform-origin:top left;display:block;`;
  previewFrame.id = 'previewFrame';

  zoomWrap.appendChild(previewFrame);
  browserFrame.contentSlot.appendChild(zoomWrap);

  // ── Toolbar ──
  const toolbar = createElement('div', { className: 'preview-toolbar' });
  toolbar.innerHTML = `
    <span class="preview-hint">${isAnimated ? '动画PPT预览' : '幻灯片预览'}${slideInfo}</span>
    <button class="btn-tiny" id="zoomOutBtn${isAnimated ? '2' : ''}" title="缩小">−</button>
    <span class="preview-zoom-label" id="zoomLabel${isAnimated ? '2' : ''}">100%</span>
    <button class="btn-tiny" id="zoomInBtn${isAnimated ? '2' : ''}" title="放大">+</button>
    <button class="preview-fullscreen-btn" id="fullscreenBtn${isAnimated ? '2' : ''}" title="全屏预览">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
      全屏
    </button>
  `;

  resultContent.innerHTML = '';
  resultContent.appendChild(browserFrame.wrapper);
  resultContent.appendChild(toolbar);

  // ── Zoom logic: CSS transform scale ──
  let zoom = 0.35;
  const zoomLabel = getElement(`zoomLabel${isAnimated ? '2' : ''}`);
  const zoomInBtn = getElement(`zoomInBtn${isAnimated ? '2' : ''}`);
  const zoomOutBtn = getElement(`zoomOutBtn${isAnimated ? '2' : ''}`);
  const fullscreenBtn = getElement(`fullscreenBtn${isAnimated ? '2' : ''}`);

  function applyZoom(z) {
    zoom = Math.max(0.15, Math.min(2.0, z));
    previewFrame.style.transform = `scale(${zoom})`;
    // Keep the wrapper's scroll area proportional to zoomed content
    zoomWrap.style.width = '100%';
    zoomWrap.style.height = Math.min(600, Math.round(totalH * zoom)) + 'px';
    if (zoomLabel) zoomLabel.textContent = Math.round(zoom * 100) + '%';
  }

  if (zoomInBtn) {
    zoomInBtn.addEventListener('click', () => applyZoom(zoom + 0.1));
  }
  if (zoomOutBtn) {
    zoomOutBtn.addEventListener('click', () => applyZoom(zoom - 0.1));
  }
  if (fullscreenBtn) {
    fullscreenBtn.addEventListener('click', () => {
      const abortController = new AbortController();
      const { signal } = abortController;
      const overlay = createElement('div', { className: 'fullscreen-overlay' });
      const fsFrame = document.createElement('iframe');
      fsFrame.sandbox = 'allow-scripts allow-same-origin';
      fsFrame.srcdoc = overridden;
      fsFrame.style.cssText = 'width:100%;height:100%;border:none;';
      const closeBtn = createElement('button', { className: 'fullscreen-close', title: '关闭全屏' });
      closeBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
      const cleanup = () => {
        abortController.abort();
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      };
      closeBtn.addEventListener('click', cleanup, { signal });
      overlay.addEventListener('click', e => { if (e.target === overlay) cleanup(); }, { signal });
      overlay.appendChild(fsFrame);
      overlay.appendChild(closeBtn);
      document.body.appendChild(overlay);
    });
  }

  applyZoom(zoom);

  // ── Set up blob / view-in-new-window button ──
  revokeLastBlobUrl();
  const blobUrl = createBlobURL(content);
  lastBlobUrl = blobUrl;

  const viewBtn = getElement('viewHtmlBtn');
  if (viewBtn) {
    viewBtn.href = blobUrl;
    viewBtn.textContent = isAnimated ? '新窗口预览' : '打开预览';
    viewBtn.onclick = (e) => {
      e.preventDefault();
      const win = window.open(blobUrl, '_blank');
      if (win) {
        win.addEventListener('unload', () => revokeBlobURL(blobUrl), { once: true });
      } else {
        revokeBlobURL(blobUrl);
        showToast('弹窗被拦截，请允许弹窗后重试', 'error');
      }
    };
  }

  const downloadPptxBtn = getElement('downloadPptxBtn');
  const downloadVideoBtn = getElement('downloadVideoBtn');
  const resultImage = getElement('resultImage');

  if (downloadPptxBtn) downloadPptxBtn.style.display = isAnimated ? 'none' : '';
  if (downloadVideoBtn) downloadVideoBtn.style.display = isAnimated ? '' : 'none';
  if (resultImage) hideElement(resultImage);
}

export function startVideoExport() {
  if (!lastContent) {
    showToast('请先生成动画PPT内容', 'error');
    return;
  }

  const blob = new Blob([lastContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const popup = window.open(url, 'magnesium-video-export', 'width=1280,height=800');

  if (!popup) {
    showToast('弹窗被拦截，请允许弹窗后重试。或使用"新窗口预览"打开后手动屏幕录制。', 'error');
    URL.revokeObjectURL(url);
    return;
  }

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}