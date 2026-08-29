export const PROVIDERS = {
  deepseek: { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1' },
  qwen: { name: 'Qwen', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
  minimax: { name: 'Minimax', baseUrl: 'https://api.minimax.chat/v1' },
  glm: { name: 'GLM', baseUrl: 'https://open.bigmodel.cn/api/paas/v4' },
  kimi: { name: 'Kimi', baseUrl: 'https://api.moonshot.cn/v1' },
  openai: { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
};

export const DEFAULT_MODELS = {
  deepseek: 'deepseek-chat',
  qwen: 'qwen-plus',
  minimax: 'MiniMax-Text-01',
  glm: 'glm-5-flash',
  kimi: 'moonshot-v1-8k',
  openai: 'gpt-4o-mini',
};
