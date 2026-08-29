// ╔══════════════════════════════════════════════════════════════════╗
// ║              ★★★ 管理员配置区 — 改这里就够了 ★★★                    ║
// ║                                                                    ║
// ║  GATEWAY_URL 是自家 API 网关的外网入口（隧道地址）。                 ║
// ║  隧道断线重连后地址会变化，最新地址看服务器上的：                     ║
// ║      /app/data/api-gateway/tunnel_url.txt                          ║
// ║  改完本文件 → 重新打包上传 Netlify 即可生效。                        ║
// ╚══════════════════════════════════════════════════════════════════╝

export const GATEWAY_URL = 'https://39a6b82c1a46a7.lhr.life';

// 网关用户级 token（浏览器端可见，内测期接受此风险，勿用于生产）
export const GATEWAY_TOKEN = 'sk-0a9b8107acde46e999ba8550c0a14f98';

// 走网关时使用的模型（OpenRouter 免费池，按顺序故障转移）
// minimax-m3 免费且支持视觉（图片转PPT必需）；备用：nemotron omni 免费视觉
export const GATEWAY_MODELS = [
  'minimax/minimax-m3:free',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
];

// 登录用户每日免费转换次数
export const FREE_DAILY_LIMIT = 5;

// ── Supabase（账号系统后端，免费版） ──────────────────────────────
export const SUPABASE_URL = 'https://ogmrdaptcnprdlkmhpxy.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9nbXJkYXB0Y25wcmRsa21ocHh5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAwMzg0NzIsImV4cCI6MjA5NTYxNDQ3Mn0.IPAapCE_go5-DQz3m_ApUEPfGs6KI-eY4phOSK0PLT0';
