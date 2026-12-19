export function initFriendSystem({ getProfile, multiplayer }) {
  const style = document.createElement('style');
  style.textContent = `
    #menu-online-count{display:flex;align-items:center;gap:8px;width:max-content;max-width:100%;margin-top:12px;padding:9px 12px;border:1px solid #83c69a44;background:#101b22c9;color:#b9c9c4;font:600 10px 'IBM Plex Mono',monospace;letter-spacing:1px}\n    #menu-online-count .online-count-dot{width:7px;height:7px;flex:0 0 7px;border-radius:50%;background:#83c69a;box-shadow:0 0 9px #83c69a88}\n    #menu-online-count #menu-online-number{color:#e8c28c;font-size:13px;font-weight:700}\n    #friends-open{display:none;position:fixed;z-index:75;left:18px;top:76px;padding:11px 15px;border:1px solid #c99a55;background:#101a20eF;color:#f0eee7;font:700 12px Arial;letter-spacing:.6px;cursor:pointer;box-shadow:0 8px 28px #0008}
    #friends-open span{display:inline-grid;place-items:center;min-width:18px;height:18px;margin-left:7px;border-radius:20px;background:#d6a35f;color:#172128}
    #friends-overlay{display:none;position:fixed;z-index:9900;inset:0;place-items:center;padding:18px;background:#050b10c9;font-family:Arial,sans-serif;color:#eef3f4}
    #friends-card{width:min(520px,100%);max-height:86vh;overflow:auto;box-sizing:border-box;padding:22px;background:linear-gradient(145deg,#17272f,#101a20);border:1px solid #c99a55;box-shadow:0 20px 70px #000b}
    #friends-card h2{margin:0 0 6px;font-size:23px}#friends-card p{color:#aab8bc;font-size:12px;line-height:1.5}
    #friends-card button,#friends-toast button{padding:9px 12px;border:1px solid #c99a55;background:#d6a35f;color:#172128;font-weight:700;cursor:pointer}
    #friends-card button.secondary,#friends-toast button.secondary{background:#1b2b32;color:#e8c28c;border-color:#637177}
    #friends-close{float:right}#friends-list{display:grid;gap:8px;margin-top:14px}
    .friend-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px;background:#0b1419;border:1px solid #34474e}
    .friend-name{font-weight:700;font-size:13px}.friend-state{font-size:10px;margin-top:4px;color:#91a5a8}.friend-state.online{color:#83c69a}
    .friend-row button:disabled{opacity:.42;cursor:not-allowed}
    #friends-invites{display:grid;gap:7px;margin-top:14px}.friend-invite-line{padding:9px;background:#142229;color:#c8d3d4;font-size:12px;line-height:1.5}
    #friends-status{min-height:17px;margin-top:12px;color:#d9ae70;font-size:12px}
    #friends-toast{position:fixed;z-index:10001;right:18px;top:18px;width:min(380px,calc(100vw - 36px));display:grid;gap:10px}
    .friend-toast-card{padding:14px;background:#13232a;border:1px solid #c99a55;box-shadow:0 12px 40px #000b;color:#f0eee7;font:13px/1.45 Arial}
    .friend-toast-actions{display:flex;gap:8px;margin-top:10px}
    @media(max-width:600px){#friends-open{top:auto;bottom:18px;left:12px}#friends-toast{top:12px;right:12px;width:calc(100vw - 24px)}}
  `;
  document.head.appendChild(style);

  const openButton = document.createElement('button');
  openButton.id = 'friends-open';
  openButton.innerHTML = 'ДРУЗЬЯ <span id="friends-badge" style="display:none">0</span>';
  document.body.appendChild(openButton);

  const overlay = document.createElement('div');
  overlay.id = 'friends-overlay';
  overlay.innerHTML = '<section id="friends-card"><button id="friends-close" class="secondary" type="button">ЗАКРЫТЬ</button><small style="color:#d9ae70;letter-spacing:2px">RESIN OPERATOR ACADEMY · СОЦИАЛЬНАЯ СИСТЕМА</small><h2>Игроки и приглашения</h2><p>Выбери игрока, который сейчас в сети. Он получит приглашение прямо в игре.</p><div id="friends-list"></div><h3 style="font-size:14px;margin:20px 0 8px">МОИ ПРИГЛАШЕНИЯ</h3><div id="friends-invites"></div><div id="friends-status" role="status"></div></section>';
  document.body.appendChild(overlay);
  const toastRoot = document.createElement('div');
  toastRoot.id = 'friends-toast';
  document.body.appendChild(toastRoot);

  const $ = id => document.getElementById(id);
  let active = false, presenceTimer = null, pollTimer = null, countTimer = null, refreshing = false;
  const seenIncoming = new Set();
  const outgoing = new Map();

  async function api(path, options = {}) {
    const response = await fetch('/api' + path, { credentials: 'same-origin', cache: 'no-store', ...options,
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Ошибка соединения с сервером.');
    return data;
  }
  function showStatus(message) { $('friends-status').textContent = message || ''; }
  function setVisible(value) { openButton.style.display = value ? 'block' : 'none'; }
  function close() { overlay.style.display = 'none'; }
  function toast(invite) {
    if (document.getElementById('friend-toast-' + invite.id)) return;
    const card = document.createElement('div');
    card.className = 'friend-toast-card';
    card.id = 'friend-toast-' + invite.id;
    const title = document.createElement('strong');
    title.textContent = invite.hostName + ' приглашает тебя в свой цех';
    const detail = document.createElement('div');
    detail.style.cssText = 'color:#aab8bc;margin-top:5px';
    detail.textContent = 'Присоединиться к совместной тренировке?';
    const actions = document.createElement('div');
    actions.className = 'friend-toast-actions';
    const accept = document.createElement('button');
    let invitationAccepted = false;
    accept.textContent = 'ПРИСОЕДИНИТЬСЯ';
    const decline = document.createElement('button');
    decline.className = 'secondary'; decline.textContent = 'ОТКЛОНИТЬ';
    accept.addEventListener('click', async () => {
      accept.disabled = decline.disabled = true;
      try {
        if (!invitationAccepted) { await api('/invitations/' + invite.id + '/accept', { method: 'POST', body: '{}' }); invitationAccepted = true; }
        detail.textContent = 'Подключаемся к цеху…';
        await multiplayer.joinInvite(invite.id);
        card.remove();
      } catch (error) {
        detail.textContent = error.message;
        accept.disabled = decline.disabled = false;
      }
    });
    decline.addEventListener('click', async () => {
      accept.disabled = decline.disabled = true;
      try { await api('/invitations/' + invite.id + '/decline', { method: 'POST', body: '{}' }); card.remove(); }
      catch (error) { detail.textContent = error.message; accept.disabled = decline.disabled = false; }
    });
    actions.append(accept, decline); card.append(title, detail, actions); toastRoot.appendChild(card);
  }
  function renderPlayers(players, invitations) {
    const list = $('friends-list'); list.replaceChildren();
    if (!players.length) {
      const empty = document.createElement('p'); empty.textContent = 'Пока нет других зарегистрированных игроков.'; list.appendChild(empty);
    }
    for (const player of players) {
      const row = document.createElement('div'); row.className = 'friend-row';
      const info = document.createElement('div');
      const name = document.createElement('div'); name.className = 'friend-name'; name.textContent = player.fullName;
      const state = document.createElement('div'); state.className = 'friend-state' + (player.online ? ' online' : '');
      state.textContent = player.online ? '● В СЕТИ' : '○ НЕ В СЕТИ';
      info.append(name, state);
      const button = document.createElement('button'); button.textContent = 'ПРИГЛАСИТЬ';
      const pending = invitations.some(i => !i.incoming && i.guestId === player.id && i.status === 'pending');
      if (pending) button.textContent = 'ОТПРАВЛЕНО';
      button.disabled = !player.online || pending;
      button.addEventListener('click', async () => {
        button.disabled = true; button.textContent = 'ОТПРАВКА…'; showStatus('Создаём приглашение…');
        try {
          await multiplayer.inviteFriend(player.id);
          button.textContent = 'ОТПРАВЛЕНО'; showStatus('Приглашение отправлено игроку ' + player.fullName + '.');
          await refresh();
        } catch (error) { button.disabled = false; button.textContent = 'ПРИГЛАСИТЬ'; showStatus(error.message); }
      });
      row.append(info, button); list.appendChild(row);
    }
    const inviteList = $('friends-invites'); inviteList.replaceChildren();
    const relevant = invitations.filter(i => !i.incoming || i.status === 'pending');
    if (!relevant.length) { const empty=document.createElement('div');empty.className='friend-invite-line';empty.textContent='Активных приглашений пока нет.';inviteList.appendChild(empty); }
    for (const invite of relevant) {
      const line=document.createElement('div');line.className='friend-invite-line';
      line.textContent=invite.incoming ? ('Входящее от '+invite.hostName+': '+invite.status) : ('Ты пригласил '+invite.guestName+': '+invite.status);
      inviteList.appendChild(line);
    }
    const pendingCount = invitations.filter(i => i.incoming && i.status === 'pending').length;
    $('friends-badge').textContent = String(pendingCount);
    $('friends-badge').style.display = pendingCount ? 'inline-grid' : 'none';
  }
  async function refresh() {
    if (refreshing || !getProfile()) return;
    refreshing = true;
    try {
      const [playersData, inviteData] = await Promise.all([api('/players'), api('/invitations')]);
      const invitations = inviteData.invitations || [];
      renderPlayers(playersData.players || [], invitations);
      for (const invite of invitations) if (invite.incoming && invite.status === 'pending') {
        seenIncoming.add(invite.id); toast(invite);
      }
    } catch (error) { if (overlay.style.display === 'grid') showStatus(error.message); }
    finally { refreshing = false; }
  }
  async function heartbeat() {
    if (!getProfile()) return;
    try { await api('/presence', { method: 'POST', body: '{}' }); } catch {}
  }
  async function refreshOnlineCount() {
    const node = $('menu-online-number'); if (!node || !getProfile()) return;
    try { const data = await api('/online-count'); node.textContent = String(Math.max(0, Number(data.count) || 0)); }
    catch { node.textContent = '—'; }
  }
  function start() {
    if (!getProfile() || active) return;
    active = true; heartbeat(); refresh(); refreshOnlineCount();
    presenceTimer = setInterval(heartbeat, 15000);
    pollTimer = setInterval(refresh, 4000);
    countTimer = setInterval(refreshOnlineCount, 10000);
  }
  function stop() {
    active = false;
    if (presenceTimer) clearInterval(presenceTimer);
    if (pollTimer) clearInterval(pollTimer);
    if (countTimer) clearInterval(countTimer);
    presenceTimer = pollTimer = countTimer = null;
    close(); setVisible(false); toastRoot.replaceChildren();
  }
  openButton.addEventListener('click', () => { overlay.style.display = 'grid'; refresh(); });
  $('friends-close').addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  return { start, stop, setVisible, refresh };
}
