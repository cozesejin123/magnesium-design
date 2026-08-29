import { generateLLM } from '../services/llm.js';
import { extractJSON } from '../utils/helpers.js';

export async function recommendDirections(apiConfig, userPrompt) {
  const sys = `你是一位内容方向顾问。分析用户需求，推荐 3 个差异化创作方向。

输出 JSON（不要其他文字）：
{
  "analysis": "需求分析（50字内）",
  "directions": [
    {
      "name": "方向名",
      "angle": "切入角度",
      "tone": "语气基调", 
      "structure": "建议结构",
      "why": "为什么合适",
      "demo": "<html><head><style>body{width:1280px;height:720px;background:#FAFAF8;font-family:Inter,sans-serif;display:flex;align-items:center;justify-content:center;}</style></head><body><div style=\"text-align:center;\"><h1 style=\"font-size:48px;font-weight:200;color:#2A2A2A;\">方向名</h1><p style=\"color:#999;margin-top:16px;\">简短描述</p></div></body></html>"
    }
  ]
}

设计风格要求：
1. 1280x720 尺寸（16:9）
2. 背景色 #FAFAF8，文字 #2A2A2A，金色点缀 #D4A574
3. 高端排版，大字号标题，精细间距和留白
4. 使用 Inter 字体，weight 200/300/400/500`;

  const result = await generateLLM({
    ...apiConfig,
    messages: [{ role: 'system', content: sys }, { role: 'user', content: userPrompt }],
    temperature: 0.9,
  });

  let parsed;
  try { parsed = JSON.parse(extractJSON(result)); } catch (e) { return { parseError: true, raw: result }; }
  return parsed;
}