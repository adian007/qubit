FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node package*.json ./
RUN --mount=type=bind,target=/source if [ -d /source/.build-cache ]; then cp -r /source/.build-cache /tmp/npm; fi && npm ci --cache /tmp/npm --prefer-offline --omit=dev --no-audit --no-fund && rm -rf /tmp/npm && mkdir /data && chown node:node /data
COPY --chown=node:node backup.js app.js database.js engine.js server.js worker.js compute.js store.js security.js migrate.js ./
COPY --chown=node:node public ./public
ENV NODE_ENV=production PORT=3000 DB_PATH=/data/lab.sqlite
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD ["node","-e","fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1))"]
CMD ["node","server.js"]
