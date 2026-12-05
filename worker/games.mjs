import nextMatch from './bracket.cjs';

const save = `INSERT INTO games
  (id, version, started_at, draw, winners, matches, status, champion)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    winners=excluded.winners, matches=excluded.matches, status=excluded.status,
    champion=excluded.champion, last_received_at=CURRENT_TIMESTAMP
  WHERE games.status='playing' AND games.draw=excluded.draw
    AND games.version=excluded.version AND games.started_at=excluded.started_at
    AND substr(excluded.winners,1,length(games.winners))=games.winners
    AND (length(excluded.winners)>length(games.winners) OR excluded.status='reset')`;

function snapshot(data) {
  if (!data || data.version !== 1 || typeof data.id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.id) ||
      !Number.isSafeInteger(data.startedAt) || data.startedAt <= 0 || data.startedAt > Date.now()+86400000 ||
      typeof data.reset !== 'boolean' || !Array.isArray(data.draw) || data.draw.length !== 32 ||
      new Set(data.draw).size !== 32 || !data.draw.every(id => typeof id === 'string' && /^(0[1-9]|[12][0-9]|3[0-2])$/.test(id)) ||
      !Array.isArray(data.winners) || data.winners.length > 35) return null;
  const matches = [];
  for (const winner of data.winners) {
    const {pair, stage} = nextMatch(data.draw, matches);
    if (!pair?.includes(winner)) return null;
    const [left,right] = pair;
    matches.push({stage, left, right, winner, loser: winner === left ? right : left});
  }
  const champion = nextMatch(data.draw, matches).champion ?? null;
  const status = champion ? 'completed' : data.reset ? 'reset' : 'playing';
  return [data.id, 1, data.startedAt, JSON.stringify(data.draw), data.winners.join(''),
    JSON.stringify(matches), status, champion];
}
export async function onRequest({request, env}) {
  if (request.method !== 'POST') return new Response(null, {status:405, headers:{Allow:'POST'}});
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return new Response(null,{status:403});
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return new Response(null,{status:415});
  if (Number(request.headers.get('Content-Length')) > 4096) return new Response(null,{status:413});
  const reader = request.body?.getReader();
  if (!reader) return new Response(null,{status:400});
  const buffer = new Uint8Array(4096);
  let length = 0;
  for (;;) {
    const {value, done} = await reader.read();
    if (done) break;
    if (length + value.length > buffer.length) {
      await reader.cancel();
      return new Response(null,{status:413});
    }
    buffer.set(value,length);
    length += value.length;
  }
  let row;
  try { row = snapshot(JSON.parse(new TextDecoder().decode(buffer.subarray(0,length)))); }
  catch { return new Response(null,{status:400}); }
  if (!row) return new Response(null,{status:400});
  await env.DB.prepare(save).bind(...row).run();
  return new Response(null,{status:204});
}
