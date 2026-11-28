# API image (HU-BE-E2). Build context is the repository root, because the npm
# workspaces share the root package-lock.json:
#   docker build -f api/Dockerfile .
# Migrations and the initial load stay manual (make migrate, make load).

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY api/package.json api/
COPY web/package.json web/
# --ignore-scripts: the root "prepare" script installs git hooks (husky).
RUN npm ci -w api --ignore-scripts
COPY api/ api/
RUN npm run build -w api

FROM node:22-alpine AS run
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY api/package.json api/
COPY web/package.json web/
RUN npm ci -w api --omit=dev --ignore-scripts && npm cache clean --force
COPY --from=build /app/api/dist api/dist
USER node
WORKDIR /app/api
EXPOSE 3000
CMD ["node", "dist/main.js"]
