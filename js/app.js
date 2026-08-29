import { getElement, getElements, hideElement, showElement, addClass, removeClass } from './utils/dom.js';
import { escapeAttr } from './utils/helpers.js';
import { recommendDirections } from './pipeline/directions.js';
import { gatherContext } from './pipeline/context.js';
import { generateOutline } from './pipeline/outline.js';
import { generateContent, generateAnimation } from './pipeline/slides.js';
import { exportToPptx } from './services/pptx.js';
import { getApiConfig, getSession, updateSession, resetSession, abortCurrentRequest } from './session.js';
import { goStep } from './ui/steps.js';
import { initUpload, clearImage, getUploadedImage } from './ui/upload.js';
import { renderPreview, setLastContent, getLastContent, startVideoExport, revokeLastBlobUrl } from './ui/preview.js';
import { showToast } from './ui/toast.js';
import { createBrowserFrame } from './ui/browser-chrome.js';
import { initAuth, getUser as authGetUser, getRemaining as authGetRemaining, consumeOne } from './auth.js';

function initModeTabs() {
  getElements('.mode-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      getElements('.mode-tab').forEach(b => removeClass(b, 'active'));
      addClass(btn, 'active');
      updateSession({ mode: btn.dataset.mode });
      const btnTexts = { content: '开始', animated: '生成动画PPT', animation: '生成动画短片' };
      const startBtn = getElement('btnStart');
      if (startBtn) {
        startBtn.textContent = btnTexts[btn.dataset.mode] || '开始';
      }
    });
  });
}

function initFormSubmit() {
  const configForm = getElement('configForm');
  if (configForm) {
    configForm.addEventListener('submit', e => {
      e.preventDefault();
      startAdvisor();
    });
  }
}

function initTokenToggle() {
  const toggleToken = getElement('toggleToken');
  if (toggleToken) {
    toggleToken.addEventListener('click', () => {
      const tokenEl = getElement('token');
      if (tokenEl) {
        const isPwd = tokenEl.type === 'password';
        tokenEl.type = isPwd ? 'text' : 'password';
        toggleToken.textContent = isPwd ? 'hide' : 'show';
      }
    });
  }
}

function collectConfig() {
  const tokenEl = getElement('token');
  const providerEl = getElement('provider');
  const modelEl = getElement('model');
  const promptEl = getElement('prompt');

  const token = tokenEl ? tokenEl.value.trim() : '';
  const provider = providerEl ? providerEl.value : 'deepseek';
  const model = modelEl ? modelEl.value.trim() : '';
  const prompt = promptEl ? promptEl.value.trim() : '';

  if (!prompt) {
    showToast('请输入需求描述', 'error');
    return false;
  }

  // ── 自带 Key 模式（原有逻辑不变，登录与否都可用，不占免费额度） ──
  if (token) {
    updateSession({ token, provider, model, prompt, useGateway: false, imageDataUrl: null });
    return true;
  }

  // ── 免费额度模式：登录用户不填 Token，走自家网关 ──
  const user = authGetUser();
  if (user) {
    const remaining = authGetRemaining();
    if (remaining !== null && remaining <= 0) {
      showToast('今日免费次数已用完，明日再来～ 也可以填入自己的 API Key 继续使用', 'error');
      return false;
    }
    updateSession({ token: '', provider, model, prompt, useGateway: true, imageDataUrl: getUploadedImage() });
    return true;
  }

  showToast('请输入 API Token，或登录后使用每日免费额度', 'error');
  return false;
}

// 转换成功后扣减免费额度（仅网关模式）
async function settleGatewayUsage() {
  if (!getSession().useGateway) return;
  const remaining = await consumeOne();
  if (remaining !== null && remaining !== undefined) {
    showToast(remaining > 0
      ? `转换完成！今日剩余 ${remaining} 次免费额度`
      : '转换完成！今日免费额度已用完，明日再来', 'success');
  }
}

async function startAdvisor() {
  if (!collectConfig()) return;
  
  const apiConfig = getApiConfig();
  const fullSession = getSession();
  if (fullSession.mode === 'animation') {
    startAnimation();
    return;
  }

  goStep('directions');
  const directionList = getElement('directionList');
  const btnDirections = getElement('btnDirections');
  
  if (directionList) {
    directionList.innerHTML = '<div class="loading">分析需求中...</div>';
  }
  if (btnDirections) {
    btnDirections.disabled = true;
  }

  try {
    const result = await recommendDirections(apiConfig, fullSession.prompt);
    if (result.parseError) {
      if (directionList) {
        directionList.innerHTML = '<div class="error"><span class="error-icon"></span>解析失败，请<a href="javascript:location.reload()">刷新页面</a>后重试</div>';
      }
      if (btnDirections) btnDirections.disabled = false;
      return;
    }
    renderDirections(result);
  } catch (err) {
    showToast(err.message, 'error');
    if (directionList) {
      directionList.innerHTML = `<div class="error"><span class="error-icon"></span>${err.message}<br><button class="btn btn-secondary" onclick="location.reload()">重新尝试</button></div>`;
    }
    if (btnDirections) {
      btnDirections.disabled = false;
    }
  }
}

function renderDirections(data) {
  updateSession({ directionsCache: data });
  const dirs = data.directions || [];
  const list = getElement('directionList');

  window.__dirDemos = {};

  if (list) {
    list.innerHTML = dirs.map((d, i) => {
      const demoId = 'dir-demo-' + i;
      if (d.demo) {
        window.__dirDemos[demoId] = d.demo;
      }
      return `
        <div class="dir-card" data-idx="${i}">
          ${d.demo ? `<div class="dir-demo" data-demo-id="${demoId}" style="cursor:pointer;border:1px solid #E0E0DA;border-radius:8px;margin-bottom:16px;overflow:hidden;" title="点击预览">
            <iframe sandbox="allow-scripts" style="width:100%;height:200px;border:none;" srcdoc="${escapeAttr(d.demo)}"></iframe>
          </div>` : ''}
          <div class="dir-name">${d.name}</div>
          <div class="dir-detail"><span class="dir-tag">角度</span> ${d.angle || '-'}</div>
          <div class="dir-detail"><span class="dir-tag">语气</span> ${d.tone || '-'}</div>
          <div class="dir-detail"><span class="dir-tag">结构</span> ${d.structure || '-'}</div>
          <div class="dir-detail dir-why">${d.why || ''}</div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('.dir-demo').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const demoId = el.dataset.demoId;
        const html = window.__dirDemos[demoId];
        if (html) {
          const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const win = window.open(url, '_blank');
          if (win) {
            win.addEventListener('load', () => URL.revokeObjectURL(url), { once: true });
          }
        }
      });
    });

    list.querySelectorAll('.dir-card').forEach(card => {
      card.addEventListener('click', () => {
        list.querySelectorAll('.dir-card').forEach(c => removeClass(c, 'selected'));
        addClass(card, 'selected');
        updateSession({ direction: dirs[parseInt(card.dataset.idx)] });
        if (btnDirections) btnDirections.disabled = false;
      });
    });
  }

  const btnDirections = getElement('btnDirections');
  if (btnDirections) {
    btnDirections.onclick = () => startContext();
  }
}

async function startContext() {
  goStep('context');
  const contextForm = getElement('contextForm');
  const session = getSession();
  
  if (contextForm) {
    contextForm.innerHTML = '<div class="loading">收集上下文中...</div>';
  }

  try {
    const result = await gatherContext(getApiConfig(), session.prompt, session.direction);
    if (result.parseError) {
      if (contextForm) {
        contextForm.innerHTML = '<div class="error"><span class="error-icon"></span>解析失败，请<a href="javascript:location.reload()">刷新页面</a>后重试</div>';
      }
      return;
    }
    renderContext(result);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderContext(data) {
  updateSession({ contextCache: data });
  const questions = data.questions || [];
  const form = getElement('contextForm');

  if (form) {
    form.innerHTML = questions.map(q => `
      <div class="field">
        <label>${q.dimension}</label>
        <input class="input" data-qid="${q.id}" placeholder="${q.question}">
      </div>
    `).join('') + '<button type="submit" class="btn-primary">下一步</button>';

    form.addEventListener('submit', e => {
      e.preventDefault();
      const answers = {};
      form.querySelectorAll('[data-qid]').forEach(el => {
        answers[el.dataset.qid] = el.value.trim();
      });
      updateSession({ contextAnswers: answers });
      startOutline(answers);
    });
  }
}

async function startOutline(answers) {
  goStep('outline');
  const outlineContent = getElement('outlineContent');
  const session = getSession();
  
  if (outlineContent) {
    outlineContent.innerHTML = '<div class="loading">生成大纲中...</div>';
  }

  try {
    const result = await generateOutline(getApiConfig(), session.prompt, session.direction, answers);
    if (result.parseError) {
      if (outlineContent) {
        outlineContent.innerHTML = '<div class="error"><span class="error-icon"></span>解析失败，请<a href="javascript:location.reload()">刷新页面</a>后重试</div>';
      }
      return;
    }
    updateSession({ outline: { title: result.title, sections: result.sections } });
    renderOutline(result);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderOutline(data) {
  updateSession({ outlineCache: data });
  const outlineContent = getElement('outlineContent');

  if (outlineContent) {
    outlineContent.innerHTML = `
      <h2 class="outline-title">${data.title || '大纲'}</h2>
      <ol class="outline-list">
        ${(data.sections || []).map(s => `<li><strong>${s.title}</strong> <span class="dim">— ${s.purpose}</span></li>`).join('')}
      </ol>
    `;
  }

  const btnApprove = getElement('btnApprove');
  const btnFeedback = getElement('btnFeedback');

  if (btnApprove) {
    btnApprove.onclick = () => startGenerate();
  }
  if (btnFeedback) {
    btnFeedback.onclick = () => startContext();
  }
}

async function startGenerate() {
  const session = getSession();
  if (session.mode === 'animated') {
    startAnimatedGeneration();
    return;
  }

  goStep('result');
  const progressEl = getElement('resultContent');
  
  if (progressEl) {
    progressEl.innerHTML = '<div class="loading" id="genProgress">准备生成...</div>';
  }

  try {
    const content = await generateContent(
      getApiConfig(), 
      session.prompt, 
      session.direction, 
      session.outline, 
      getUploadedImage(),
      (current, total, label) => {
        const el = getElement('genProgress');
        if (el) {
          const stageNames = {
            '封面页': '封面设计',
            '目录页': '目录构建',
            '内容页': '内容创作',
            '结束页': '收尾润色'
          };
          const stageName = stageNames[label] || label;
          const progress = Math.round((current / total) * 100);
          el.innerHTML = `<div style="display:flex;align-items:center;gap:12px;">
            <div style="flex:1;height:4px;background:var(--border);border-radius:2px;overflow:hidden;">
              <div style="height:100%;width:${progress}%;background:var(--brand);border-radius:2px;transition:width 0.3s ease-out;"></div>
            </div>
            <span style="font-size:0.875rem;color:var(--text-secondary);white-space:nowrap;">${stageName}</span>
          </div>`;
        }
      },
      false
    );

    setLastContent(content);

    if (!content || content.length < 500) {
      showToast('生成内容异常（过短），请重试。长度: ' + (content || '').length + ' 字符', 'error');
      return;
    }

    renderPreview(content, false);
    await settleGatewayUsage();

  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function startAnimatedGeneration() {
  goStep('result');
  const progressEl = getElement('resultContent');
  const session = getSession();
  
  if (progressEl) {
    progressEl.innerHTML = '<div class="loading" id="genProgress">准备生成动画PPT...</div>';
  }

  try {
    const content = await generateContent(
      getApiConfig(), 
      session.prompt, 
      session.direction, 
      session.outline, 
      getUploadedImage(),
      (current, total, label) => {
        const el = getElement('genProgress');
        if (el) {
          const stageNames = {
            '封面页': '封面设计',
            '目录页': '目录构建',
            '内容页': '内容创作',
            '结束页': '收尾润色'
          };
          const stageName = stageNames[label] || label;
          const progress = Math.round((current / total) * 100);
          el.innerHTML = `<div style="display:flex;align-items:center;gap:12px;">
            <div style="flex:1;height:4px;background:var(--border);border-radius:2px;overflow:hidden;">
              <div style="height:100%;width:${progress}%;background:var(--brand);border-radius:2px;transition:width 0.3s ease-out;"></div>
            </div>
            <span style="font-size:0.875rem;color:var(--text-secondary);white-space:nowrap;">${stageName}</span>
          </div>`;
        }
      },
      true
    );

    setLastContent(content);

    if (!content || content.length < 500) {
      showToast('生成内容异常（过短），请重试。长度: ' + (content || '').length + ' 字符', 'error');
      return;
    }

    renderPreview(content, true);
    await settleGatewayUsage();

  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function startAnimation() {
  goStep('result');
  const progressEl = getElement('resultContent');
  const session = getSession();
  
  if (progressEl) {
    progressEl.innerHTML = '<div class="loading">生成动画中...</div>';
  }

  try {
    const content = await generateAnimation(getApiConfig(), session.prompt);
    setLastContent(content);

    if (!content || content.length < 50) {
      showToast('生成内容异常（过短），请重试。原始返回: ' + (content || '').substring(0, 200), 'error');
      return;
    }

    revokeLastBlobUrl();
    const blob = new Blob([content], { type: 'text/html;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    
    const viewBtn = getElement('viewHtmlBtn');
    if (viewBtn) {
      viewBtn.href = blobUrl;
      viewBtn.textContent = '打开动画';
      viewBtn.onclick = (e) => {
        e.preventDefault();
        const win = window.open(blobUrl, '_blank');
        if (win) {
          win.addEventListener('unload', () => URL.revokeObjectURL(blobUrl), { once: true });
        } else {
          URL.revokeObjectURL(blobUrl);
          showToast('弹窗被拦截，请允许弹窗后重试', 'error');
        }
      };
    }

    const browserFrame = createBrowserFrame({ title: '动画短片', url: 'magnesium.design' });

    const previewFrame = document.createElement('iframe');
    previewFrame.sandbox = 'allow-scripts';
    previewFrame.srcdoc = content;
    previewFrame.style.cssText = 'width:100%;height:400px;border:none;';

    browserFrame.contentSlot.appendChild(previewFrame);

    if (progressEl) {
      progressEl.innerHTML = '';
      progressEl.appendChild(browserFrame.wrapper);
    }

    const downloadPptxBtn = getElement('downloadPptxBtn');
    const downloadVideoBtn = getElement('downloadVideoBtn');
    if (downloadPptxBtn) downloadPptxBtn.style.display = 'none';
    if (downloadVideoBtn) downloadVideoBtn.style.display = 'none';

  } catch (err) {
    showToast(err.message, 'error');
  }
}

function initResultActions() {
  const copyBtn = getElement('copyBtn');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(getLastContent()).then(() => {
        copyBtn.textContent = '已复制';
        setTimeout(() => { copyBtn.textContent = '复制'; }, 1500);
      });
    });
  }

  const downloadVideoBtn = getElement('downloadVideoBtn');
  if (downloadVideoBtn) {
    downloadVideoBtn.addEventListener('click', async () => {
      if (!getLastContent()) return showToast('请先生成动画PPT内容', 'error');
      downloadVideoBtn.textContent = '启动中...';
      downloadVideoBtn.disabled = true;
      try {
        await startVideoExport();
        downloadVideoBtn.textContent = '已打开录制窗口';
        setTimeout(() => { 
          downloadVideoBtn.textContent = '<svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg> 录制视频'; 
          downloadVideoBtn.disabled = false; 
        }, 3000);
      } catch (err) {
        showToast('视频导出失败: ' + err.message, 'error');
        downloadVideoBtn.textContent = '<svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg> 录制视频';
        downloadVideoBtn.disabled = false;
      }
    });
  }

  const downloadPptxBtn = getElement('downloadPptxBtn');
  if (downloadPptxBtn) {
    downloadPptxBtn.addEventListener('click', async () => {
      if (!getLastContent()) return showToast('请先生成内容', 'error');
      
      downloadPptxBtn.textContent = '生成中...';
      downloadPptxBtn.disabled = true;
      try {
        await exportToPptx(getLastContent());
      } catch (err) {
        showToast('PPTX 导出失败: ' + err.message, 'error');
      } finally {
        downloadPptxBtn.textContent = '下载 PPTX';
        downloadPptxBtn.disabled = false;
      }
    });
  }

  const clearBtn = getElement('clearBtn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      abortCurrentRequest();
      
      const savedToken = getApiConfig().token;
      const savedProvider = getApiConfig().provider;
      const savedModel = getApiConfig().model;
      
      resetSession();
      updateSession({ token: savedToken, provider: savedProvider, model: savedModel });
      
      setLastContent('');
      revokeLastBlobUrl();
      
      const directionList = getElement('directionList');
      const contextForm = getElement('contextForm');
      const outlineContent = getElement('outlineContent');
      const resultContent = getElement('resultContent');
      const resultImage = getElement('resultImage');
      const btnDirections = getElement('btnDirections');
      const downloadPptxBtn = getElement('downloadPptxBtn');
      const downloadVideoBtn = getElement('downloadVideoBtn');
      const viewHtmlBtn = getElement('viewHtmlBtn');
      const promptEl = getElement('prompt');
      const contentTab = document.querySelector('.mode-tab[data-mode="content"]');
      const btnStart = getElement('btnStart');

      if (directionList) directionList.innerHTML = '';
      if (contextForm) contextForm.innerHTML = '';
      if (outlineContent) outlineContent.innerHTML = '';
      if (resultContent) resultContent.innerHTML = '';
      if (resultImage) hideElement(resultImage);
      if (btnDirections) {
        btnDirections.disabled = true;
        btnDirections.onclick = null;
      }
      if (downloadPptxBtn) downloadPptxBtn.style.display = '';
      if (downloadVideoBtn) downloadVideoBtn.style.display = 'none';
      if (viewHtmlBtn) {
        viewHtmlBtn.textContent = '打开预览';
        viewHtmlBtn.onclick = null;
      }
      if (contentTab) addClass(contentTab, 'active');
      if (btnStart) btnStart.textContent = '开始';
      if (promptEl) promptEl.value = '';
      
      clearImage();
      window.__dirDemos = {};
      goStep('input');
    });
  }
}

function init() {
  initModeTabs();
  initFormSubmit();
  initTokenToggle();
  initUpload();
  initResultActions();
  initAuth();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}