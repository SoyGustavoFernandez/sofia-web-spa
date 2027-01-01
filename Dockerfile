FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS build
WORKDIR /app

COPY package.json package-lock.json ./
# Scripts are skipped so the husky prepare hook does not run without a git repository
RUN npm ci --ignore-scripts

COPY . .
RUN npm run build -- --configuration production

FROM nginxinc/nginx-unprivileged:1.27-alpine@sha256:65e3e85dbaed8ba248841d9d58a899b6197106c23cb0ff1a132b7bfe0547e4c0
COPY --from=build --chown=nginx:nginx /app/dist/sofia-web-spa /usr/share/nginx/html
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --chmod=755 nginx/40-runtime-env.sh /docker-entrypoint.d/40-runtime-env.sh

# Set to "noindex, nofollow" in environments that search engines must not show
ENV ROBOTS_TAG="all"

EXPOSE 8080
