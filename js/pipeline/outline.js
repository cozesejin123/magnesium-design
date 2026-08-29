import { generateLLM } from '../services/llm.js';
import { extractJSON } from '../utils/helpers.js';

export async function generateOutline(apiConfig, userPrompt, direction, answers) {
  const ctx = answers ? Object.entries(answers).map(([k, v]) => `${k}: ${v}`).join('\n') : '';

  const sys = `你是一位内容架构师。根据以下信息生成大纲。

方向：${JSON.stringify(direction)}
上下文：${ctx}

输出 JSON：
{
  "title": "总标题",
  "sections": [ { "title": "章节标题", "purpose": "目的" } ]
}
5-8 章。`;

  const result = await generateLLM({
    ...apiConfig,
    messages: [{ role: 'system', content: sys }, { role: 'user', content: `需求：${userPrompt}` }],
  });

  try { return JSON.parse(extractJSON(result)); } catch (e) { return { parseError: true, raw: result }; }
}