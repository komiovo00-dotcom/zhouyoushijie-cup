FROM node:24-bookworm-slim
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY server.mjs ./
COPY worker ./worker
COPY public ./public
COPY migrations ./migrations
USER node
ENV HOST=0.0.0.0 PORT=8788 DB_PATH=/data/games.sqlite
EXPOSE 8788
CMD ["node","server.mjs"]
