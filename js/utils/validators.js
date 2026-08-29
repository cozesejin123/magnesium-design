function getSlideHtml(slideOrHtml) {
  return typeof slideOrHtml === 'string' ? slideOrHtml : (slideOrHtml?.html || '');
}

export function validateSlide(slideOrHtml) {
  const html = getSlideHtml(slideOrHtml);
  if (!html || html.length < 100) return '内容过短（< 100 字符）';
  if (!html.includes('<section')) return '缺少 <section> 根元素';
  if (!html.includes('slide-inner')) return '缺少 .slide-inner 容器';
  if (!html.includes('<p') && !html.includes('<h1') && !html.includes('<h2')) return '缺少 <p> 或 <h*> 文本标签';
  return null;
}

export function validateAnimatedSlide(slide) {
  // 先复用基础检查
  const baseErr = validateSlide(slide?.html || '');
  if (baseErr) return baseErr;
  // 再检查动画独有的
  if (!slide || !slide.animData) return '缺少有效的 slide-anim JSON';
  if (!slide.animData.animations || !Array.isArray(slide.animData.animations)) return 'slide-anim 缺少 animations 数组';
  if (slide.animData.animations.length === 0) return 'animations 数组为空（至少需要 1 个动画）';
  return null;
}

export function validateToken(token) {
  if (!token || token.trim().length === 0) return '请输入 API Token';
  return null;
}

export function validatePrompt(prompt) {
  if (!prompt || prompt.trim().length === 0) return '请输入需求描述';
  if (prompt.trim().length < 10) return '需求描述至少需要10个字符';
  return null;
}

export function validateApiConfig(config) {
  if (!config.token) return '缺少 API Token';
  if (!config.provider) return '缺少供应商配置';
  return null;
}
