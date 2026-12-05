// The offline file preview and games started before analytics remain local.
const pendingPrefix = 'zhouyou-pending-v1:';
const sendingSessions = new Set();
function uuidV4() {
  const bytes = globalThis.crypto?.getRandomValues?.(new Uint8Array(16));
  if (!bytes) return undefined;
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
}
function analyticsSessionId() {
  if (!/^https?:$/.test(location.protocol)) return undefined;
  return globalThis.crypto?.randomUUID?.() ?? uuidV4();
}
function recordProgress(state, reset = false) {
  if (!state.sessionId) return;
  const key = pendingPrefix + state.sessionId;
  const body = JSON.stringify({
    version: 1, id: state.sessionId, startedAt: state.startedAt, draw: state.draw,
    winners: state.results.map(match => match.winner), reset
  });
  try { localStorage.setItem(key, body); } catch { return; }
  sendPending(key);
}
async function sendPending(key) {
  if (sendingSessions.has(key)) return;
  sendingSessions.add(key);
  try {
    let body;
    while ((body = localStorage.getItem(key))) {
      const response = await fetch('/api/games', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body, keepalive: true, credentials: 'omit'
      });
      if (response.status !== 204) break;
      if (localStorage.getItem(key) === body) localStorage.removeItem(key);
    }
  } catch { /* A later move, reconnect, or visit can flush the pending snapshot. */ }
  finally { sendingSessions.delete(key); }
}
function retryStats() {
  if (!/^https?:$/.test(location.protocol)) return;
  try {
    Object.keys(localStorage).filter(key => key.startsWith(pendingPrefix)).forEach(sendPending);
  } catch {}
}
window.addEventListener('online', retryStats);
window.addEventListener('pageshow', retryStats);
