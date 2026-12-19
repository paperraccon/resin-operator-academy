let profile = null;

export function initAuthGate({ onAuthenticated = () => {}, onBeforeLogout = () => {} } = {}) {
  const style = document.createElement('style');
  style.textContent = [
    '#app{visibility:hidden}',
    '#auth-gate{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:20px;background:radial-gradient(ellipse at 50% 20%,#263c43 0%,#101a20 58%,#080e12 100%);font-family:Arial,sans-serif;color:#eef3f4}',
    '#auth-card{width:min(440px,100%);box-sizing:border-box;padding:30px;background:linear-gradient(145deg,#1b2b32,#10191e);border:1px solid #bd9054;box-shadow:0 24px 80px #0009}',
    '#auth-card .auth-eyebrow{font-size:10px;letter-spacing:2px;color:#d9ae70}',
    '#auth-card h1{font-size:29px;line-height:1.1;margin:13px 0 7px}',
    '#auth-card p{font-size:13px;line-height:1.55;color:#aab8bc;margin:0 0 20px}',
    '#auth-card label{display:block;font-size:10px;letter-spacing:1px;color:#bdc9ca;margin:12px 0 5px}',
    '#auth-card input{width:100%;box-sizing:border-box;padding:13px;background:#0b1419;border:1px solid #52636a;color:#fff;font-size:15px;outline:none}',
    '#auth-card input:focus{border-color:#d6a35f}',
    '#auth-card button{padding:12px 15px;border:1px solid #c99a55;background:#d6a35f;color:#172128;font-weight:700;cursor:pointer}',
    '#auth-card button:disabled{opacity:.55;cursor:wait}#auth-submit{width:100%;margin-top:19px}',
    '#auth-switch{display:block;width:100%;margin-top:10px;background:transparent!important;color:#e8c28c!important;border-color:#637177!important}',
    '#auth-message{min-height:18px;margin-top:12px;color:#f0bd83;font-size:12px;line-height:1.4}',
    '#profile-chip{display:flex;align-items:center;gap:10px;color:#e6d0ad;font-size:12px;padding:10px 13px;margin-top:18px;width:max-content;max-width:100%;background:#101b22c9;border:1px solid #d5a45e55}',
    '#profile-chip button{background:#1b2b32;color:#e8c28c;border:1px solid #637177;padding:7px 10px;cursor:pointer}',
    '@media(max-width:560px){#auth-card{padding:22px}#auth-card h1{font-size:25px}}'
  ].join('');
  document.head.appendChild(style);

  const gate = document.createElement('div');
  gate.id = 'auth-gate';
  gate.innerHTML = '<section id="auth-card"><small class="auth-eyebrow">RESIN OPERATOR ACADEMY · ЛИЧНЫЙ КАБИНЕТ</small><h1 id="auth-title">Вход в академию</h1><p id="auth-description">Войди в свой профиль, чтобы открыть учебные разделы и онлайн-цех.</p><form id="auth-form"><div id="auth-name-fields" style="display:none"><label for="auth-first">ИМЯ</label><input id="auth-first" maxlength="40" autocomplete="given-name" placeholder="Имя"><label for="auth-last">ФАМИЛИЯ</label><input id="auth-last" maxlength="40" autocomplete="family-name" placeholder="Фамилия"></div><div id="auth-login-fields"><label for="auth-login-first">ИМЯ</label><input id="auth-login-first" maxlength="40" autocomplete="username" placeholder="Имя" required><label for="auth-login-last">ФАМИЛИЯ</label><input id="auth-login-last" maxlength="40" placeholder="Фамилия" required></div><label for="auth-password">ПАРОЛЬ</label><input id="auth-password" type="password" minlength="8" maxlength="128" autocomplete="current-password" placeholder="Пароль" required><button id="auth-submit" type="submit">ВОЙТИ</button><button id="auth-switch" type="button">НЕТ ПРОФИЛЯ? ЗАРЕГИСТРИРОВАТЬСЯ</button><div id="auth-message" role="status" aria-live="polite"></div></form></section>';
  document.body.appendChild(gate);

  const chip = document.createElement('div');
  chip.id = 'profile-chip';
  chip.innerHTML = '<span id="profile-full-name"></span><button id="profile-logout" type="button">ВЫЙТИ</button>';
  const menuProfile = document.querySelector('#menu-profile');
  if (menuProfile) menuProfile.append(chip);
  chip.style.display = 'none';

  const $ = id => document.getElementById(id);
  let mode = 'login', busy = false;
  function message(value) { $('auth-message').textContent = value; }
  function setMode(next) {
    mode = next;
    $('auth-title').textContent = mode === 'register' ? 'Создание профиля' : 'Вход в академию';
    $('auth-description').textContent = mode === 'register' ? 'Укажи имя и фамилию. Этот профиль будет использоваться в игре и онлайн-комнатах.' : 'Войди в свой профиль, чтобы открыть учебные разделы и онлайн-цех.';
    $('auth-name-fields').style.display = mode === 'register' ? 'block' : 'none';
    $('auth-login-fields').style.display = mode === 'login' ? 'block' : 'none';
    $('auth-first').required = mode === 'register'; $('auth-last').required = mode === 'register';
    $('auth-login-first').required = mode === 'login'; $('auth-login-last').required = mode === 'login';
    $('auth-password').autocomplete = mode === 'register' ? 'new-password' : 'current-password';
    $('auth-password').value = '';
    $('auth-submit').textContent = mode === 'register' ? 'ЗАРЕГИСТРИРОВАТЬСЯ' : 'ВОЙТИ';
    $('auth-switch').textContent = mode === 'register' ? 'УЖЕ ЕСТЬ ПРОФИЛЬ? ВОЙТИ' : 'НЕТ ПРОФИЛЯ? ЗАРЕГИСТРИРОВАТЬСЯ';
    message('');
  }
  async function authenticated(data) {
    try { await onAuthenticated(data); }
    catch (error) { profile = null; throw new Error('Профиль найден, но не удалось восстановить сохранение. ' + (error?.message || 'Повтори вход.')); }
    profile = data;
    $('profile-full-name').textContent = data.fullName;
    chip.style.display = 'flex'; gate.style.display = 'none';
    document.querySelector('#app').style.visibility = 'visible';
  }
  async function request(path, body) {
    const response = await fetch('/api' + path, { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Не удалось выполнить запрос.');
    return data;
  }
  $('auth-switch').addEventListener('click', () => setMode(mode === 'login' ? 'register' : 'login'));
  $('auth-form').addEventListener('submit', async event => {
    event.preventDefault(); if (busy) return;
    busy = true; $('auth-submit').disabled = true; message('Проверяем данные…');
    try {
      const firstName = (mode === 'register' ? $('auth-first').value : $('auth-login-first').value).trim();
      const lastName = (mode === 'register' ? $('auth-last').value : $('auth-login-last').value).trim();
      const data = await request(mode === 'register' ? '/register' : '/login', { firstName, lastName, password: $('auth-password').value });
      await authenticated(data.profile);
    } catch (error) { message(error.message); }
    finally { busy = false; $('auth-submit').disabled = false; }
  });
  $('profile-logout').addEventListener('click', async () => {
    const button = $('profile-logout');
    button.disabled = true;
    try {
      const saved = await onBeforeLogout();
      if (saved === false) throw new Error('Не удалось сохранить прогресс. Выход отменён — проверь подключение и повтори.');
      await request('/logout', {});
      profile = null; chip.style.display = 'none'; gate.style.display = 'grid';
      document.querySelector('#app').style.visibility = 'hidden';
      $('auth-login-first').value = ''; $('auth-login-last').value = ''; setMode('login');
    } catch (error) {
      const name = $('profile-full-name');
      name.textContent = error.message || 'Не удалось выйти. Попробуй ещё раз.';
    } finally {
      button.disabled = false;
    }
  });
  request('/me').then(async data => {
    if (data.profile) await authenticated(data.profile);
    else { document.querySelector('#app').style.visibility = 'hidden'; gate.style.display = 'grid'; }
  }).catch(error => {
    document.querySelector('#app').style.visibility = 'hidden'; gate.style.display = 'grid';
    message(error?.message || 'Нет связи с сервером профилей. Проверь интернет и обнови страницу.');
  });
  return { getProfile: () => profile };
}
