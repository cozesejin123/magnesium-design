import { generateLLM } from '../services/llm.js';
import { SLIDE_CSS_REF, PPTX_RULES, ANIM_JSON_REF } from '../config/prompts.js';
import { DECK_SHELL, ANIMATED_DECK_SHELL } from '../config/templates.js';
import { cleanHtmlContent } from '../utils/helpers.js';
import { validateSlide, validateAnimatedSlide } from '../utils/validators.js';
import { setAbortController } from '../session.js';

function extractSlideSection(html) {
  let content = cleanHtmlContent(html);
  const m = content.match(/<section[\s\S]*?<\/section>/i);
  if (m) return m[0];
  const bodyM = content.match(/<body[\s\S]*?>([\s\S]*)<\/body>/i);
  if (bodyM) return bodyM[1].trim();
  return content;
}

function extractAnimJSON(html) {
  const m = html.match(/<script[^>]*class="slide-anim"[^>]*>([\s\S]*?)<\/script>/i);
  if (!m) return null;
  try {
    return JSON.parse(m[1].trim());
  } catch (e) {
    return null;
  }
}

function getRolePrompts(role, slideNum, totalSlides, title, purpose, animated) {
  const pageLabel = String(slideNum).padStart(2, '0');
  
  const basePrompts = {
    cover: `你是幻灯片封面设计师。设计第 ${slideNum}/${totalSlides} 页——封面。

角色: cover
内容: 标题 + 副标题 + 2-3 个大数字指标 + 一条 insight 总结句
结构: .top-row(eyebrow="主题标签" + page-num="${pageLabel} / ${String(totalSlides).padStart(2,'0')}") → .title-block(h1.main-title + p.subtitle) → .metrics-row(2-3个.metric, 每个包含p.metric-val + p.metric-label + p.metric-sub) → .bottom-row(p.insight + .brand-mark)
不要用 .section-title 或 .section-body（那是内容页用的）`,

    content: `你是幻灯片内容设计师。设计第 ${slideNum}/${totalSlides} 页——内容页。

角色: content
小节: "${title}" — ${purpose || '展开论述'}
结构: .top-row(eyebrow="小节标签" + page-num) → h2.section-title → .section-body(p.body-text 左栏 + .body-visual 右栏，放.highlight-box 或数据可视化) → .bottom-row(p.insight + .brand-mark)
左文右数据布局。正文不超过 3 句话。`,

    data: `你是数据可视化设计师。设计第 ${slideNum}/${totalSlides} 页——数据页。

角色: data
小节: "${title}" — ${purpose || '数据展示'}
风格: 大数字是主角！至少 2 个大号指标数字，配合简短标签。文字极简，让数字说话。
结构: .top-row(eyebrow + page-num) → .metrics-row(3-4个.metric, 每个大数字) → 可选 .section-body(简述) → .bottom-row(insight + brand-mark)`,

    conclusion: `你是幻灯片结尾设计师。设计第 ${slideNum}/${totalSlides} 页——结尾页。

角色: conclusion
内容: 总结全篇核心洞见 + 行动号召 / 联系方式 / 下一步
风格: 简洁有力。可引用正文中最重要的 1 个数据点 + 1 句总结。可放 logo 或品牌标记。
结构: .top-row(eyebrow="总结" + page-num) → .title-block(h1.main-title + p.subtitle) → 可选 .metrics-row(1个最关键数字) → .bottom-row(p.insight + .brand-mark)`,

    quote: `你是幻灯片引用设计师。设计第 ${slideNum}/${totalSlides} 页——引用页。

角色: quote
内容: 大引用文字 + 来源/作者
风格: 简洁有力，突出引用内容，让文字成为视觉焦点
结构: .top-row(eyebrow="金句" + page-num) → .quote-block(居中大引用) → .author-block(来源/作者)
排版: 引用文字用大字号(36-48px)，细体字，颜色突出。来源用小字。${animated ? '动画: 引用淡入 + 来源渐显' : ''}`
  };

  return basePrompts[role] || basePrompts.content;
}

function buildSystemPrompt(roleInstruction, slideNum, role, imageHint, animated) {
  const animSection = animated ? `━━━ 动画要求 ━━━
${ANIM_JSON_REF}

动画设计建议：
- 封面：大标题从下浮入 + 数字逐个弹出 + insight 淡入
- 内容页：标题从左滑入 + 正文淡入 + 右侧数据弹性缩放入
- 数据页：大数字依次弹入（stagger）+ 标签淡入
- 引用页：引用文字逐字显现 + 来源渐显
- 结尾：标题缩放进入 + 数字跳动 + 行动号召淡入
- 每个元素都要有入场动画，分层递进

` : '';

  const outputFormat = animated ? `输出 2 个东西（按顺序）：
  ① <section class="slide" data-slide="${slideNum}" data-role="${role}">...</section>
  ② <script type="application/json" class="slide-anim">{...}</script>` : 
  `输出格式: 只输出一个 <section class="slide" data-slide="${slideNum}" data-role="${role}"> ... </section> 元素`;

  const outputWarning = animated ? 
  '⚠️ 只输出 section + script 两个元素，不要 doctype/head/body 标签，不要 \`\`\`html 包裹。不要任何解释文字。' :
  '⚠️ 只输出 <section> 元素，不要 doctype/head/body 标签，不要 \`\`\`html 包裹。不要任何解释文字。';

  return `你是资深幻灯片${animated ? ' + 动效' : ''}设计师。只输出一页${animated ? '带动画的' : ''}幻灯片。

━━━ 任务 ━━━
${roleInstruction}

${animSection}━━━ 技术规范 ━━━
- 画布: 1280×720px
- ${outputFormat}
- slide 内第一层必须是 <div class="slide-inner" style="background:var(--bg)">
- 所有文字放在 <p> 或 <h1>-<h6> 内
- 使用 Inter 字体，weight: 200(细) / 300(轻) / 400(常规) / 500(中)

${SLIDE_CSS_REF}

${PPTX_RULES}

${imageHint || ''}

${outputWarning}`;
}

export async function generateOneSlide(apiConfig, opts) {
  const { role, slideNum, totalSlides, title, purpose, userPrompt, direction, prevSlideNote, imageHint, animated = false } = opts;

  const roleInstruction = getRolePrompts(role, slideNum, totalSlides, title, purpose, animated);
  const sys = buildSystemPrompt(roleInstruction, slideNum, role, imageHint, animated);

  const user = `主题: ${userPrompt}
方向: ${direction.angle || direction.name} | 语气: ${direction.tone || '专业'}
${title ? `当前章节: ${title} — ${purpose || ''}` : ''}
${prevSlideNote ? `前一页内容摘要（保持风格一致）: ${prevSlideNote}` : ''}

请输出第 ${slideNum}/${totalSlides} 页（${role}）${animated ? '，包含 slide HTML + 动画 JSON' : ''}。`;

  const result = await generateLLM({
    ...apiConfig,
    messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
    maxTokens: 4096,
  });

  const slide = {
    html: extractSlideSection(result),
    role,
    slideNum,
    summary: (title || role) + (result ? ' ✓' : ' ✗')
  };

  if (animated) {
    slide.animData = extractAnimJSON(result);
    slide.raw = result;
  }

  return slide;
}

function assembleDeckHTML(slides, speakerNotes, animated) {
  const shell = animated ? ANIMATED_DECK_SHELL : DECK_SHELL;
  const notesJSON = JSON.stringify(speakerNotes || []);
  const before = shell.before.replace('__NOTES__', notesJSON);

  const slidesHTML = slides.map(s => {
    if (animated) {
      const animJSON = JSON.stringify(s.animData || {});
      return s.html + '\n<script type="application/json" class="slide-anim">' + animJSON + '</script>';
    }
    return s.html;
  }).join('\n');

  return before + slidesHTML + shell.after(slides.length);
}

export function getSlideRole(section, index) {
  if (section.purpose) {
    if (section.purpose.includes('数据') || section.purpose.includes('指标') || section.purpose.includes('统计')) {
      return 'data';
    }
    if (section.purpose.includes('引用') || section.purpose.includes('金句') || section.purpose.includes('名言')) {
      return 'quote';
    }
    if (section.purpose.includes('总结') || section.purpose.includes('结论')) {
      return 'conclusion';
    }
  }
  return (index % 3 === 0) ? 'content' : (index % 3 === 1) ? 'data' : 'content';
}

export async function generateContent(apiConfig, userPrompt, direction, outline, uploadedImage, onProgress, animated = false) {
  const sections = outline.sections || [];
  const totalSlides = sections.length + 2;
  const slides = [];
  const speakerNotes = [];
  const imageHint = uploadedImage ? '用户上传了一张参考图片（图片已随消息附上），请在合适的位置体现图片中的信息' : '';

  const currentAbortController = new AbortController();
  setAbortController(currentAbortController);
  const signal = currentAbortController.signal;
  const validateFunc = animated ? validateAnimatedSlide : validateSlide;

  async function genSlideWithRetry(opts) {
    const maxRetries = 2;
    let lastErr = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (signal.aborted) throw new Error('已取消');
      try {
        const slide = await generateOneSlide({ ...apiConfig, signal }, { ...opts, animated });
        const err = animated ? validateFunc(slide) : validateFunc(slide.html);
        if (err) {
          lastErr = new Error('第' + opts.slideNum + '页验证失败: ' + err);
          if (attempt < maxRetries) {
            if (onProgress) onProgress(opts.slideNum, opts.totalSlides, opts.title + ' (重试 ' + (attempt+1) + '/' + maxRetries + ')');
            await new Promise(r => setTimeout(r, 1000));
            continue;
          }
          throw lastErr;
        }
        return slide;
      } catch (e) {
        lastErr = e;
        if (attempt < maxRetries && !signal.aborted) {
          if (onProgress) onProgress(opts.slideNum, opts.totalSlides, opts.title + ' (重试 ' + (attempt+1) + '/' + maxRetries + ')');
          await new Promise(r => setTimeout(r, 1000));
        }
      }
    }
    throw lastErr;
  }

  try {
    if (onProgress) onProgress(1, totalSlides, '封面');
    const cover = await genSlideWithRetry({
      role: 'cover', slideNum: 1, totalSlides,
      title: outline.title || userPrompt, purpose: '封面',
      userPrompt, direction, imageHint
    });
    slides.push(cover);
    speakerNotes.push(cover.summary);

    for (let i = 0; i < sections.length; i++) {
      const sec = sections[i];
      const slideNum = i + 2;
      if (onProgress) onProgress(slideNum, totalSlides, sec.title);

      const role = getSlideRole(sec, i);

      const slide = await genSlideWithRetry({
        role, slideNum, totalSlides,
        title: sec.title, purpose: sec.purpose,
        userPrompt, direction, imageHint,
        prevSlideNote: slides.length > 0 ? slides[slides.length - 1].summary : ''
      });
      slides.push(slide);
      speakerNotes.push(slide.summary);
    }

    if (onProgress) onProgress(totalSlides, totalSlides, '结尾');
    const conclusion = await genSlideWithRetry({
      role: 'conclusion', slideNum: totalSlides, totalSlides,
      title: '总结', purpose: '收尾与行动号召',
      userPrompt, direction, imageHint,
      prevSlideNote: slides[slides.length - 1].summary
    });
    slides.push(conclusion);
    speakerNotes.push(conclusion.summary);

  } finally {
    setAbortController(null);
  }

  return assembleDeckHTML(slides, speakerNotes, animated);
}

export async function generateAnimation(apiConfig, userPrompt) {
  const sys = `你是一位动画/动态图形设计师。根据需求生成带动画的完整 HTML 页面。

技术栈：
- anime.js v4 (CDN: https://cdn.jsdelivr.net/npm/animejs@4.4.1/dist/bundles/anime.umd.min.js)
- 全局对象 anime，使用 createTimeline() / animate() API
- 内联 CSS + anime.js timeline 实现所有动画
- 不依赖任何其他外部资源

anime.js v4 核心 API 速查：
  const tl = anime.createTimeline({ loop: true, autoplay: true });
  tl.add(targets, { /* 可动画属性 */ }, position);
  tl.sync(anim, position);

常用属性：
  translateX/translateY, scale, rotate, opacity, color, backgroundColor
  duration, delay, easing (easeOutExpo, easeInOutSine, etc.)
  stagger(val), begin, complete 回调

要求：
1. 输出完整的 HTML 页面（含 doctype、html、head、body）
2. anime.js 驱动的 timeline + add() 编排多阶段动画序列
3. 标题 → 副标题 → 主体动画 → 收尾，有叙事节奏
4. 动画时长约 15-20 秒，自动循环
5. 1280×720 画布，居中显示
6. 配色克制：中性暗色背景 + 亮色前景 + 一个强调色

风格禁忌：
- 不要做 PowerPoint 式翻页切换
- 动画要有叙事感，不是随机弹跳
- 使用 stagger 增加层次感，使用 easing 增加质感

输出格式：只输出 HTML 代码，不要其他文字。`;

  const content = await generateLLM({
    ...apiConfig,
    messages: [{ role: 'system', content: sys }, { role: 'user', content: userPrompt }],
  });

  return content;
}