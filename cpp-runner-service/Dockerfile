FROM node:18-bookworm-slim

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends g++ dumb-init \
  && rm -rf /var/lib/apt/lists/*

COPY cpp-runner-service/package*.json ./
COPY cpp-runner-service/src ./src
COPY shared /shared

RUN groupadd --system runner \
  && useradd --system --gid runner --home-dir /app runner \
  && chown -R runner:runner /app

USER runner

ENV NODE_ENV=production
ENV PORT=4010

EXPOSE 4010

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:4010/health/live', (r) => { if (r.statusCode !== 200) process.exit(1); }).on('error', () => process.exit(1))"

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "src/server.js"]
