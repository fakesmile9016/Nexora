FROM node:24-bookworm-slim
WORKDIR /app
COPY trend-agent/guide.mjs ./trend-agent/guide.mjs
COPY database.mjs backup.mjs supabase.crt ./
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY --chown=node:node server.mjs auth.mjs index.html login.html app.css admin.html app.webmanifest sw.js icon-192.png icon-512.png ./
COPY --chown=node:node home.html brand.svg nexora-logo.png apps.js workspace.css workspace.js documents.js demo.js portal.html portal.js ledger.js dashboard.js ./
COPY --chown=node:node resources.mjs chat-gateway.mjs chat.js chat.css Nexora-Sample-Invoice.pdf ./
COPY --chown=node:node pos.js pos.css college.js access.mjs staff.js security.mjs admin-tools.mjs toolkit.js ./
RUN mkdir -p /app/data && chown node:node /app/data
ENV KHATA_DB=/app/data/khata.sqlite
USER node
CMD ["node", "server.mjs"]


