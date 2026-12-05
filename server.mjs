import {createServer} from 'node:http';
import {createReadStream, mkdirSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {dirname, extname, join, resolve} from 'node:path';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {onRequest} from './worker/games.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const files = join(root, 'public');
const port = Number(process.env.PORT ?? 8788);
const origin = new URL(process.env.PUBLIC_ORIGIN ?? 'http://localhost:' + port).origin;
const databasePath = resolve(process.env.DB_PATH ?? join(root, 'data', 'games.sqlite'));
mkdirSync(dirname(databasePath), {recursive: true});
const db = new DatabaseSync(databasePath);
db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
db.exec(readFileSync(join(root, 'migrations', '0001_game_stats.sql'), 'utf8'));
const env = {
  DB: {prepare(sql) {
    const statement = db.prepare(sql);
    return {bind: (...parameters) => ({run: () => statement.run(...parameters)})};
  }}
};

const types = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.mp4': 'video/mp4'
}));
const assets = new Map();
for (const directory of ['', 'media']) {
  for (const item of readdirSync(join(files, directory), {withFileTypes: true})) {
    if (!item.isFile() || !types.has(extname(item.name))) continue;
    const path = join(directory, item.name);
    const file = join(files, path);
    assets.set('/' + path, {file, size: statSync(file).size, type: types.get(extname(path))});
  }
}

function reply(response, status, headers = {}) {
  response.writeHead(status, headers);
  response.end();
}

function serveAsset(request, response, path) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return reply(response, 405, {Allow: 'GET, HEAD'});
  }
  const asset = assets.get(path);
  if (!asset) return reply(response, 404);
  const {file, size, type} = asset;
  const headers = {'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes',
    'Cache-Control': type.startsWith('video/') || type.startsWith('image/') ? 'public, max-age=3600' : 'no-cache'};
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '');
  let start = 0;
  let end = size - 1;
  let status = 200;
  if (request.method === 'GET' && range && (range[1] || range[2]) && !request.headers['if-range']) {
    start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    end = range[1] && range[2] ? Math.min(end, Number(range[2])) : end;
    if (start >= size || start > end) return reply(response, 416, {'Content-Range': 'bytes */' + size});
    headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size;
    headers['Content-Length'] = end - start + 1;
    status = 206;
  }
  if (request.method === 'HEAD' || !size) return reply(response, status, headers);
  response.writeHead(status, headers);
  const stream = createReadStream(file, {start, end});
  stream.on('error', error => response.destroy(error));
  response.on('close', () => stream.destroy());
  stream.pipe(response);
}

const server = createServer(async (request, response) => {
  const startedAt = Date.now();
  response.on('finish', () => {
    console.log(JSON.stringify({ts: new Date().toISOString(), ip: request.socket.remoteAddress,
      method: request.method, url: request.url, status: response.statusCode,
      ua: request.headers['user-agent'], ms: Date.now() - startedAt}));
  });
  try {
    const normalized = new URL(request.url, origin);
    const path = normalized.pathname;
    if (path === '/api/games') {
      const init = {method: request.method, headers: request.headers};
      if (request.method === 'POST') {
        init.body = Readable.toWeb(request);
        init.duplex = 'half';
      }
      const result = await onRequest({request: new Request(origin + '/api/games', init), env});
      return reply(response, result.status, Object.fromEntries(result.headers));
    }
    const video = /^\/video\/(\d{2})$/.exec(path);
    return serveAsset(request, response, video ? '/media/' + video[1] + '.mp4' : path === '/' ? '/index.html' : path);
  } catch (error) {
    console.error(error.message);
    if (response.headersSent) response.destroy();
    else reply(response, 500);
  }
});

server.listen(port, process.env.HOST ?? '127.0.0.1', () => console.log('Heart Cup listening on port ' + port));
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => server.close(() => db.close()));
}
