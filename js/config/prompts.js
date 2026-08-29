export const SLIDE_CSS_REF = `可用的 CSS 类（deck 样式表中已定义，你可以直接用 class="..." 引用）：
布局: .slide(1280×720) .slide-inner(flex列, padding:48px 72px 36px, space-between)
顶栏: .top-row(flex,space-between) .eyebrow(8px,letter-spacing:5,uppercase,#B0ACA4) .page-num(8px,#C8C4BC)
标题: .title-block(border-bottom, padding-bottom:18px) .main-title(28px,weight:200) .subtitle(11px,weight:300,#A0A09A)
指标: .metrics-row(flex,居中,border-bottom) .metric(flex:1,居中) .metric-val(80px,weight:200) .metric-label(10px,uppercase,#888) .metric-sub(9px,#B8B4AE)
内容: .section-title(22px,weight:200) .section-body(flex,居中,gap:48px) .body-text(flex:1,11px,line-height:2,#666) .body-visual(flex:1,居中)
高亮: .highlight-box(border,radius:8px,padding:28px,bg:white) .highlight-num(56px,weight:200,gold) .highlight-label(10px,#999)
底部: .bottom-row(flex,space-between,border-top,padding-top:14px) .insight(10px,weight:300,#999,max-width:420px) .brand-mark(8px,#C8C4BC) .brand-line(24px宽,1px高,gold)
配色: 背景#FAFAF8 文字#2A2A2A 金色#D4A574 次级文字#A0A09A/#888/#999/#B8B4AE
字体: Inter(Google Fonts), weight 200(细)/300(轻)/400(常规)/500(中)`;

export const PPTX_RULES = `🛑 PPTX 导出约束（必须遵守）：
1. 所有文字必须放在 <p> 或 <h1>-<h6> 标签内 — 禁止 <div> 或 <span> 直接承载主文字
2. 禁止 CSS 渐变 — 只用纯色 background-color
3. 背景色/边框/阴影只放外层 <div>，不放 <p>/<h*> 上
4. 不用 background-image，用 <img> 标签代替`;

export const ANIM_JSON_REF = `每页必须包含一个 <script type="application/json" class="slide-anim"> 标签，定义入场动画：

动画 JSON 格式：
{
  "holdTime": 5000,
  "animations": [
    {
      "target": ".main-title",
      "props": { "translateY": [60, 0], "opacity": [0, 1], "duration": 1000, "easing": "easeOutExpo" },
      "delay": 200
    },
    {
      "target": ".metric",
      "props": { "scale": [0.5, 1], "opacity": [0, 1], "duration": 600, "easing": "easeOutBack" },
      "delay": 800,
      "stagger": 150
    }
  ]
}

参数说明：
- holdTime: 动画播完后停留多少毫秒再切下一页（默认 4000，建议 3000-8000）
- target: CSS 选择器（在 slide 内查找）
- props: anime.js 可动画属性（translateY, translateX, scale, rotate, opacity, color, backgroundColor）
- delay: 相对于 slide 显示的延迟（毫秒）
- stagger: 可选，多个目标元素时的交错延迟
- 常用 easing: easeOutExpo, easeOutCubic, easeOutBack, easeInOutSine`;
