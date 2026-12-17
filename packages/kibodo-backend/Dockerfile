# The kibodo backend, for a small ARM64 host such as an AWS t4g.small.
#
# Build from the repository root:
#   docker build --platform linux/arm64 -f packages/kibodo-backend/Dockerfile -t kibodo-backend .
# Run:
#   docker run -d --name kibodo-backend --restart unless-stopped \
#     -p 10.0.0.2:3001:3001 --env-file /etc/kibodo/backend.env \
#     -v kibodo-data:/var/lib/kibodo kibodo-backend
#
# See docs/backend.md.

FROM node:26-slim AS deps
WORKDIR /opt/kibodo
COPY packages/kibodo-backend/package.json /tmp/backend.json
# Install only the third-party runtime dependencies, the workspace packages
# are copied as sources below. No native modules, sqlite is built into Node.
RUN node -e ' \
      const { dependencies } = require("/tmp/backend.json"); \
      const deps = Object.fromEntries(Object.entries(dependencies) \
        .filter(([name]) => !name.startsWith("@keybr/"))); \
      require("fs").writeFileSync("package.json", JSON.stringify({ \
        private: true, type: "module", dependencies: deps }));' \
    && npm install --omit=dev --no-audit --no-fund \
    && npm cache clean --force

FROM node:26-slim
ENV NODE_ENV=production \
    KIBODO_HOST=0.0.0.0 \
    KIBODO_PORT=3001 \
    KIBODO_DATABASE=/var/lib/kibodo/kibodo.sqlite
WORKDIR /opt/kibodo
COPY --from=deps /opt/kibodo/node_modules node_modules
COPY packages/kibodo-link/package.json packages/kibodo-link/package.json
COPY packages/kibodo-link/lib packages/kibodo-link/lib
COPY packages/kibodo-backend/package.json packages/kibodo-backend/package.json
COPY packages/kibodo-backend/lib packages/kibodo-backend/lib
# Node runs the TypeScript sources directly (type stripping). A symlink, so
# that the real path stays outside node_modules where stripping is refused.
RUN mkdir -p node_modules/@keybr \
    && ln -s ../../packages/kibodo-link node_modules/@keybr/kibodo-link \
    && rm -rf packages/kibodo-backend/lib/*.test.ts packages/kibodo-link/lib/*.test.ts \
    && mkdir -p /var/lib/kibodo && chown node:node /var/lib/kibodo
USER node
VOLUME /var/lib/kibodo
EXPOSE 3001
WORKDIR /opt/kibodo/packages/kibodo-backend
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s \
  CMD ["node", "lib/healthcheck.ts"]
CMD ["node", "--max-old-space-size=256", "lib/main.ts"]
