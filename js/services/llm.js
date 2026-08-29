import { PROVIDERS, DEFAULT_MODELS } from '../config/providers.js';
import { GATEWAY_URL, GATEWAY_TOKEN, GATEWAY_MODELS } from '../config/gateway.js';

function shouldRetry(error, attempt) {
  if (attempt >= 2) return false;
  if (error.message.includes('Failed to fetch')) return true;
  if (error.message.includes('ERR_CONNECTION')) return true;
  return false;
}

export async function generateLLM(apiConfig) {
  // 登录用户的免费额度模式：请求走自家 API 网关
  if (apiConfig.useGateway) {
    return generateViaGateway(apiConfig);
  }
  return generateDirect(apiConfig);
}

// ═══════════════════════════════════════════════════════════
// 网关模式：GATEWAY_URL + GATEWAY_TOKEN + OpenRouter 免费视觉模型
// （图片以 image_url 内容块随最后一条 user 消息附上）
// ═══════════════════════════════════════════════════════════
async function generateViaGateway(apiConfig) {
  const { messages, maxTokens = 8192, temperature = 0.8, signal: externalSignal, imageDataUrl } = apiConfig;

  // 把上传图片附加到最后一条 user 消息（OpenAI 视觉格式）
  let finalMessages = messages;
  if (imageDataUrl && messages.length > 0) {
    finalMessages = messages.map((m, i) => {
      const isLastUser = i === messages.length - 1 && m.role === 'user' && typeof m.content === 'string';
      if (!isLastUser) return m;
      return {
        role: 'user',
        content: [
          { type: 'text', text: m.content + (m.content.includes('参考图片') ? '' : '\n（用户上传了一张参考图片，已附在本消息中）') },
          { type: 'image_url', image_url: { url: imageDataUrl } }
        ]
      };
    });
  }

  let lastErr = null;

  for (const modelName of GATEWAY_MODELS) {
    for (let attempt = 0; attempt <= 1; attempt++) {
      if (externalSignal?.aborted) throw new Error('已取消');

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 120000);
      if (externalSignal) {
        externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
      }

      try {
        const res = await fetch(GATEWAY_URL.replace(/\/+$/, '') + '/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Authorization': 'Bearer ' + GATEWAY_TOKEN
          },
          body: JSON.stringify({
            model: modelName,
            messages: finalMessages,
            max_tokens: maxTokens,
            temperature: temperature,
            stream: false
          }),
          signal: controller.signal
        });

        const text = await res.text();
        let json;
        try { json = JSON.parse(text); } catch (_) {
          throw new Error('网关返回异常 (HTTP ' + res.status + '): ' + text.substring(0, 200));
        }

        if (!res.ok) {
          const apiMsg = json.error?.message || json.detail || ('HTTP ' + res.status);
          // 限流/上游抖动 → 稍候重试；仍失败 → 换下一个模型
          if ((res.status === 429 || res.status >= 500) && attempt < 1) {
            clearTimeout(timeout);
            await new Promise(r => setTimeout(r, 2500));
            continue;
          }
          throw new Error('网关错误: ' + apiMsg);
        }
        if (!json.choices?.[0]?.message) throw new Error('网关返回格式异常');

        clearTimeout(timeout);
        return json.choices[0].message.content;
      } catch (e) {
        clearTimeout(timeout);
        if (externalSignal?.aborted) throw e;
        lastErr = e;
        // 网络类错误快速重试一次
        if (/Failed to fetch|NetworkError|ERR_CONNECTION/i.test(e.message) && attempt < 1) {
          await new Promise(r => setTimeout(r, 2000));
          continue;
        }
        break; // 该模型失败，换下一个
      } finally {
        clearTimeout(timeout);
      }
    }
  }
  throw new Error('网关请求失败：' + (lastErr ? lastErr.message : '未知错误') + '。可稍后重试，或填入自己的 API Key');
}

// ═══════════════════════════════════════════════════════════
// 直连模式（原有逻辑，完全不变）：用户自带 token 直连各供应商
// ═══════════════════════════════════════════════════════════
async function generateDirect(apiConfig) {
  const { provider, token, model, messages, maxTokens = 8192, temperature = 0.8, signal: externalSignal } = apiConfig;
  const prov = PROVIDERS[provider] || PROVIDERS.deepseek;
  const apiUrl = prov.baseUrl + '/chat/completions';
  const modelName = model || DEFAULT_MODELS[provider] || 'deepseek-chat';

  const reqBody = {
    model: modelName,
    messages: messages,
    max_tokens: maxTokens,
    temperature: temperature,
    stream: false,
  };
  const reqHeaders = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
  if (token) reqHeaders['Authorization'] = 'Bearer ' + token;

  const fetchOpts = { method: 'POST', headers: reqHeaders, body: JSON.stringify(reqBody) };

  for (let attempt = 0; attempt <= 2; attempt++) {
    // 每次重试创建全新的 AbortController + timeout
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000);

    if (externalSignal) {
      externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
    }

    try {
      const res = await fetch(apiUrl, { ...fetchOpts, signal: controller.signal });
      const text = await res.text();

      let json;
      try { json = JSON.parse(text); } catch (_) {
        if (res.status >= 500 && attempt < 2) { clearTimeout(timeout); await new Promise(r => setTimeout(r, 1500)); continue; }
        throw new Error('API 返回异常 (HTTP ' + res.status + '): ' + text.substring(0, 300));
      }

      if (!res.ok) {
        if (res.status >= 500 && attempt < 2) { clearTimeout(timeout); await new Promise(r => setTimeout(r, 1500)); continue; }
        throw new Error((json.error && json.error.message) || ('API 错误 ' + res.status));
      }
      if (!json.choices?.[0]?.message) throw new Error('API 返回格式异常');

      clearTimeout(timeout);
      return json.choices[0].message.content;
    } catch (e) {
      clearTimeout(timeout);
      if (externalSignal?.aborted) throw e;
      if (shouldRetry(e, attempt)) {
        await new Promise(r => setTimeout(r, 1500));
        continue;
      }
      throw e;
    }
  }
  throw new Error('多次重试后仍失败');
}
