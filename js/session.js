let session = {
  token: '',
  provider: 'deepseek',
  model: '',
  mode: 'content',
  prompt: '',
  useGateway: false,      // 登录用户走自家网关（免费额度）
  imageDataUrl: null,     // 走网关时随请求附上的上传图片
  direction: null,
  outline: null,
  directionsCache: null,
  contextCache: null,
  outlineCache: null,
  contextAnswers: null,
};

let currentAbortController = null;

export function getSession() {
  return { ...session };
}

export function updateSession(updates) {
  session = { ...session, ...updates };
}

export function resetSession(keepConfig = true) {
  const savedToken = session.token;
  const savedProvider = session.provider;
  const savedModel = session.model;

  session = {
    token: keepConfig ? savedToken : '',
    provider: keepConfig ? savedProvider : 'deepseek',
    model: keepConfig ? savedModel : '',
    mode: 'content',
    prompt: '',
    useGateway: false,
    imageDataUrl: null,
    direction: null,
    outline: null,
    directionsCache: null,
    contextCache: null,
    outlineCache: null,
    contextAnswers: null,
  };
}

export function getApiConfig() {
  return {
    provider: session.provider,
    token: session.token,
    model: session.model,
    mode: session.mode,
    useGateway: session.useGateway,
    imageDataUrl: session.imageDataUrl
  };
}

export function setAbortController(controller) {
  currentAbortController = controller;
}

export function getAbortController() {
  return currentAbortController;
}

export function abortCurrentRequest() {
  if (currentAbortController) {
    currentAbortController.abort();
    currentAbortController = null;
  }
}
