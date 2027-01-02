FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build
# Keep only what the server needs. Installing once keeps the compiled better-sqlite3 binary.
RUN npm prune --omit=dev

FROM node:26-slim
LABEL org.opencontainers.image.source="https://github.com/balzss/konyha" \
      org.opencontainers.image.description="A self-hosted recipe site"
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 DB_PATH=/data/konyha.db AUTH_MODE=builtin
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
COPY --from=build /app/server ./server
COPY --from=build /app/worker ./worker
COPY --from=build /app/shared ./shared
COPY --from=build /app/messages ./messages
COPY --from=build /app/migrations ./migrations
COPY --from=build /app/dist/client ./dist/client
RUN mkdir /data && chown node:node /data
VOLUME /data
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/session').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "--import", "tsx", "server/index.ts"]
