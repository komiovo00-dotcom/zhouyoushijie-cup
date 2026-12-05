const byId = id => document.getElementById(id);
const saveKey = 'zhouyou-cup-preview-v1';
let game;
let locked = false;
let advanceTimer;
function firstDraw() {
  const draw = Object.keys(clips);
  for (let i = draw.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [draw[i], draw[j]] = [draw[j], draw[i]];
  }
  return draw;
}
function persist() {
  try { localStorage.setItem(saveKey, JSON.stringify(game)); } catch {}
  recordProgress(game);
}
function restore() {
  try {
    const state = JSON.parse(localStorage.getItem(saveKey));
    if (state.draw.length !== 32 || new Set(state.draw).size !== 32 || !state.draw.every(id => clips[id])) return;
    const history = [];
    for (const decision of state.results) {
      const {pair} = nextMatch(state.draw, history);
      if (!pair.includes(decision.winner) || !pair.includes(decision.loser) || decision.loser === decision.winner) return;
      history.push(decision);
    }
    return state;
  } catch { return; }
}
function clearPlayers() {
  document.querySelectorAll('video').forEach(video => {
    video.pause();
    try { video.currentTime = 0; } catch {}
    video.muted = true;
  });
  byId('pair').replaceChildren();
}
function screen(name) {
  for (const id of ['home', 'battle', 'result']) byId(id).hidden = id !== name;
  byId('reset').hidden = !game;
  window.scrollTo(0, 0);
}
function home() {
  clearPlayers();
  const count = game?.results.length ?? 0;
  byId('start').textContent = game ? '继续选择 · 已选 ' + count + ' 次' : '开始二选一';
  screen('home');
}
function element(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}
function makeCard(id, match) {
  const item = clips[id];
  const card = element('article', 'card');
  const video = element('video', 'media');
  video.controls = true;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.poster = 'media/' + id + '.png';
  video.src = '/video/' + id;
  video.setAttribute('aria-label', item.title);
  video.onplay = () => document.querySelectorAll('video').forEach(other => { if (other !== video) other.pause(); });
  card.append(video);
  const info = element('div', 'info');
  const button = element('button', 'pick', '选这一幕');
  button.setAttribute('aria-label', '选 ' + item.title);
  button.onclick = () => {
    if (locked) return;
    locked = true;
    document.querySelectorAll('.pick').forEach(b => b.disabled = true);
    game.results.push({winner:id, loser:match.pair.find(other => other !== id), stage:match.stage});
    persist();
    button.textContent = '已选 🩵';
    advanceTimer = setTimeout(() => { locked = false; if (!byId('battle').hidden) render(); }, 320);
  };
  info.append(element('small', '', item.date), element('h3', '', item.title), element('p', '', item.caption), button);
  card.append(info);
  return card;
}
function render() {
  clearPlayers();
  const match = nextMatch(game.draw, game.results);
  if (match.champion) {
    const title = clips[match.champion].title;
    byId('championTitle').textContent = title;
    byId('routeDetails').open = true;
    showRoutePoster(match.champion, game.draw, game.results);
    screen('result');
    return;
  }
  screen('battle');
  byId('stage').textContent = match.stage;
  byId('progress').value = game.results.length;
  byId('count').textContent = '已选择 ' + game.results.length + ' 次 · 全局 34–35 次';
  byId('pair').append(...match.pair.map(id => makeCard(id, match)));
}
function newGame() {
  clearTimeout(advanceTimer);
  locked = false;
  const draw = firstDraw();
  const previousPair = game?.draw.slice(0, 2);
  if (previousPair && draw.slice(0, 2).every(id => previousPair.includes(id))) {
    // A fresh shuffle can still produce the same opening pair in either order.
    const replacement = 2 + Math.floor(Math.random() * (draw.length - 2));
    [draw[1], draw[replacement]] = [draw[replacement], draw[1]];
  }
  if (game && !nextMatch(game.draw, game.results).champion) recordProgress(game, true);
  game = {draw, results: [], sessionId: analyticsSessionId(), startedAt: Date.now()};
  persist();
  render();
}
byId('reset').onclick = () => byId('resetDialog').showModal();
byId('cancelReset').onclick = () => byId('resetDialog').close();
byId('confirmReset').onclick = () => {
  byId('resetDialog').close();
  newGame();
  byId('prompt').focus();
};
byId('start').onclick = () => game ? render() : newGame();
byId('again').onclick = newGame;
byId('pause').onclick = home;
byId('rules').onclick = () => byId('dialog').showModal();
byId('close').onclick = () => byId('dialog').close();
game = restore();
if (game && nextMatch(game.draw, game.results).champion) render(); else home();
