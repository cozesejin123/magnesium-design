// ═══════════════════════════════════════════════════════════
// 用户系统：Supabase 注册/登录 + 每日免费额度（usage 表）
// ═══════════════════════════════════════════════════════════
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, FREE_DAILY_LIMIT } from './config/gateway.js';
import { showToast } from './ui/toast.js';
import { getElement } from './utils/dom.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentUser = null;
let remainingToday = null;          // null = 未登录
const authListeners = [];

// ── 工具 ────────────────────────────────────────────────
function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function getUser() { return currentUser; }
export function getRemaining() { return remainingToday; }
export function isLoggedIn() { return !!currentUser; }

export function onAuthChanged(fn) { if (typeof fn === 'function') authListeners.push(fn); }
function emitChange() {
  authListeners.forEach(fn => { try { fn({ user: currentUser, remaining: remainingToday }); } catch (e) { console.warn(e); } });
}

// ── 额度查询/扣减（内测期前端执行，不做服务端强校验） ───────
async function refreshUsage() {
  if (!currentUser) { remainingToday = null; return; }
  try {
    const { data, error } = await supabase
      .from('usage')
      .select('count')
      .eq('user_id', currentUser.id)
      .eq('date', todayStr())
      .maybeSingle();
    if (error) throw error;
    const used = data ? (data.count || 0) : 0;
    remainingToday = Math.max(0, FREE_DAILY_LIMIT - used);
  } catch (e) {
    console.warn('额度查询失败，按满额处理:', e);
    remainingToday = FREE_DAILY_LIMIT;
  }
}

// 完成一次网关转换后扣减，返回剩余次数（失败返回 null）
export async function consumeOne() {
  if (!currentUser) return null;
  const day = todayStr();
  try {
    const { data: existing, error: selErr } = await supabase
      .from('usage')
      .select('count')
      .eq('user_id', currentUser.id)
      .eq('date', day)
      .maybeSingle();
    if (selErr) throw selErr;

    if (existing) {
      const next = (existing.count || 0) + 1;
      const { error: updErr } = await supabase
        .from('usage')
        .update({ count: next })
        .eq('user_id', currentUser.id)
        .eq('date', day);
      if (updErr) throw updErr;
      remainingToday = Math.max(0, FREE_DAILY_LIMIT - next);
    } else {
      const { error: insErr } = await supabase
        .from('usage')
        .insert({ user_id: currentUser.id, date: day, count: 1 });
      if (insErr) throw insErr;
      remainingToday = Math.max(0, FREE_DAILY_LIMIT - 1);
    }
    renderAuthUI();
    emitChange();
    return remainingToday;
  } catch (e) {
    console.warn('扣减额度失败:', e);
    return null;
  }
}

// ── 认证动作 ────────────────────────────────────────────
export async function signUpWithEmail(email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  if (data.user && !data.session) {
    throw new Error('注册成功，但需要邮箱验证后才能登录（请联系管理员）');
  }
  return data;
}

export async function signInWithEmail(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  await supabase.auth.signOut();
}

// ── UI 渲染 ─────────────────────────────────────────────
function renderAuthUI() {
  const area = getElement('authArea');
  if (!area) return;

  if (currentUser) {
    const email = currentUser.email || '';
    const short = email.length > 18 ? email.slice(0, 15) + '…' : email;
    const remaining = remainingToday === null ? FREE_DAILY_LIMIT : remainingToday;
    area.innerHTML = `
      <div class="auth-user">
        <span class="auth-quota-badge" title="每日 ${FREE_DAILY_LIMIT} 次免费转换">今日剩余 <b>${remaining}</b> 次</span>
        <span class="auth-email" title="${email}">${escapeHtml(short)}</span>
        <button class="auth-logout-btn" id="authLogoutBtn" type="button">退出</button>
      </div>`;
    const logoutBtn = getElement('authLogoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        await signOut();
        showToast('已退出登录', 'info');
      });
    }
  } else {
    area.innerHTML = `<button class="auth-login-btn" id="authLoginBtn" type="button">登录 / 注册</button>`;
    const loginBtn = getElement('authLoginBtn');
    if (loginBtn) loginBtn.addEventListener('click', openAuthModal);
  }
  updateQuotaHint();
}

function updateQuotaHint() {
  const hint = getElement('quotaHint');
  const tag = getElement('tokenOptionalTag');
  if (tag) tag.style.display = currentUser ? 'inline' : 'none';
  if (!hint) return;
  if (currentUser) {
    const remaining = remainingToday === null ? FREE_DAILY_LIMIT : remainingToday;
    hint.style.display = 'block';
    hint.innerHTML = remaining > 0
      ? `已登录：本次转换将使用<b>免费额度</b>（今日剩余 ${remaining} 次），无需填写 API Token`
      : `今日免费次数已用完，明日再来～ 也可在上方填入自己的 API Key 继续使用`;
  } else {
    hint.style.display = 'none';
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ── 登录/注册弹窗 ────────────────────────────────────────
function openAuthModal() {
  const modal = getElement('authModal');
  if (!modal) return;
  modal.classList.add('active');
  switchAuthTab('login');
  const emailInput = getElement('authLoginEmail');
  if (emailInput) setTimeout(() => emailInput.focus(), 100);
}

function closeAuthModal() {
  const modal = getElement('authModal');
  if (modal) modal.classList.remove('active');
}

function switchAuthTab(tab) {
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  const loginForm = getElement('authLoginForm');
  const registerForm = getElement('authRegisterForm');
  if (loginForm) loginForm.style.display = tab === 'login' ? 'block' : 'none';
  if (registerForm) registerForm.style.display = tab === 'register' ? 'block' : 'none';
  const err = getElement('authError');
  if (err) err.textContent = '';
}

function showAuthError(msg) {
  const err = getElement('authError');
  if (err) { err.textContent = msg; err.style.display = 'block'; }
}

function friendlyAuthError(e) {
  const m = (e && e.message) || '';
  if (/invalid login credentials/i.test(m)) return '邮箱或密码不正确';
  if (/already registered|already been registered/i.test(m)) return '该邮箱已注册，请直接登录';
  if (/Password should be at least/i.test(m)) return '密码至少 6 位';
  if (/email_address_invalid|invalid format/i.test(m)) return '邮箱格式不正确';
  if (/rate limit/i.test(m)) return '操作太频繁，请稍后再试';
  return m || '操作失败，请重试';
}

function initAuthModal() {
  const modal = getElement('authModal');
  if (!modal) return;

  const mask = getElement('authModalMask');
  if (mask) mask.addEventListener('click', closeAuthModal);
  const closeBtn = getElement('authModalClose');
  if (closeBtn) closeBtn.addEventListener('click', closeAuthModal);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAuthModal(); });

  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.addEventListener('click', () => switchAuthTab(tab.dataset.tab));
  });

  const loginForm = getElement('authLoginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', async e => {
      e.preventDefault();
      const email = (getElement('authLoginEmail') || {}).value?.trim() || '';
      const password = (getElement('authLoginPassword') || {}).value || '';
      if (!email || !password) return showAuthError('请输入邮箱和密码');
      const btn = getElement('authLoginSubmit');
      if (btn) { btn.disabled = true; btn.textContent = '登录中...'; }
      try {
        await signInWithEmail(email, password);
        closeAuthModal();
        showToast('登录成功，今日免费额度已就绪', 'success');
      } catch (err) {
        showAuthError(friendlyAuthError(err));
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = '登录'; }
      }
    });
  }

  const registerForm = getElement('authRegisterForm');
  if (registerForm) {
    registerForm.addEventListener('submit', async e => {
      e.preventDefault();
      const email = (getElement('authRegEmail') || {}).value?.trim() || '';
      const password = (getElement('authRegPassword') || {}).value || '';
      const confirm = (getElement('authRegConfirm') || {}).value || '';
      if (!email || !password) return showAuthError('请输入邮箱和密码');
      if (password.length < 6) return showAuthError('密码至少 6 位');
      if (password !== confirm) return showAuthError('两次输入的密码不一致');
      const btn = getElement('authRegSubmit');
      if (btn) { btn.disabled = true; btn.textContent = '注册中...'; }
      try {
        await signUpWithEmail(email, password);
        closeAuthModal();
        showToast(`注册成功！每天 ${FREE_DAILY_LIMIT} 次免费转换已到账`, 'success');
      } catch (err) {
        showAuthError(friendlyAuthError(err));
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = '注册'; }
      }
    });
  }
}

// ── 初始化入口 ──────────────────────────────────────────
export async function initAuth() {
  initAuthModal();

  supabase.auth.onAuthStateChange(async (event, session) => {
    currentUser = session?.user || null;
    if (currentUser) {
      await refreshUsage();
      closeAuthModal();
    } else {
      remainingToday = null;
    }
    renderAuthUI();
    emitChange();
  });

  // 恢复已有会话
  const { data: { session } } = await supabase.auth.getSession();
  currentUser = session?.user || null;
  if (currentUser) await refreshUsage();
  renderAuthUI();
  emitChange();
}
