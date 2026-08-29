import { generateLLM } from '../services/llm.js';
import { extractJSON } from '../utils/helpers.js';

export async function gatherContext(apiConfig, userPrompt, chosenDirection) {
  const sys = `你是一位内容策划师。用户已选定方向，请生成问题清单帮助明确上下文。
输出 JSON：
{
  "directionSummary": "方向简述",
  "questions": [
    { "id": "q1", "dimension": "维度名", "question": "具体问题" }
  ]
}
最多 5 个问题。`;

  const result = await generateLLM({
    ...apiConfig,
    messages: [
      { role: 'system', content: sys },
      { role: 'user', content: `需求：${userPrompt}\n方向：${JSON.stringify(chosenDirection)}` },
    ],
  });

  try { return JSON.parse(extractJSON(result)); } catch (e) { return { parseError: true, raw: result }; }
}