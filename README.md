# 周由世界 · 心动世界杯

32 个名场面二选一，选出最心动的瞬间。静态页面 + Node 原生 HTTP 服务 + SQLite 匿名统计，运行时不依赖任何外部 CDN。

## 运行

需要 Node.js 22.13 或更新（用到内置 `node:sqlite`）。

```sh
node server.mjs
# 打开 http://localhost:8788
```

环境变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `8788` | 监听端口 |
| `HOST` | `127.0.0.1` | 对外提供服务时设为 `0.0.0.0` |
| `DB_PATH` | `./data/games.sqlite` | SQLite 文件路径，首次启动自动建表 |
| `PUBLIC_ORIGIN` | `http://localhost:$PORT` | 用于校验 `Origin` 头 |

也可以 `docker compose up -d --build`，它会带上 Caddy 自动签发 HTTPS，需要在 `.env` 里设置 `SITE_DOMAIN`。

## 部署到内地服务器（当前线上方式）

```sh
unzip zhouyoushijie-cup-*.zip -d /opt/cup && cd /opt/cup
useradd --system --home-dir /opt/cup --shell /usr/sbin/nologin cup
mkdir -p data && chown -R cup:cup /opt/cup
```

`/etc/systemd/system/cup.service`：

```ini
[Unit]
Description=Zhouyoushijie Cup game
After=network.target

[Service]
Type=simple
User=cup
WorkingDirectory=/opt/cup
Environment=HOST=0.0.0.0
Environment=PORT=8788
Environment=DB_PATH=/opt/cup/data/games.sqlite
Environment=PUBLIC_ORIGIN=http://<公网IP>:8788
ExecStart=/usr/bin/node server.mjs
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
```

```sh
systemctl daemon-reload && systemctl enable --now cup
```

改完 `public/` 下的静态文件后必须 `systemctl restart cup`：资源大小在启动时缓存，只替换文件会按旧长度截断响应。

## 统计

```sh
sqlite3 /opt/cup/data/games.sqlite \
  "select * from game_summary; select clip_id, appearances, wins, win_pct from clip_stats order by win_pct desc;"
```

视图：`game_summary`（开局/完成率）、`clip_stats`（出场/胜率/夺冠）、`match_history`（逐场）。

## 已知修复

- `public/stats.js`：`crypto.randomUUID()` 只在 HTTPS / localhost 的 secure context 可用，裸 IP + HTTP 部署时返回 `undefined`，导致整局统计从不入库。已改为 `getRandomValues` 生成 UUID v4 的降级实现。
- `server.mjs`：新增访问日志（JSON 行，走 journald），便于确认请求是否到达服务器。
