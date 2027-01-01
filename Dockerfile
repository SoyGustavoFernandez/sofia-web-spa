FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS build
WORKDIR /app

COPY package.json package-lock.json ./
# Scripts are skipped so the husky prepare hook does not run without a git repository
RUN npm ci --ignore-scripts

COPY . .
RUN npm run build -- --configuration production

FROM nginxinc/nginx-unprivileged:1.31-alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e
COPY --from=build --chown=nginx:nginx /app/dist/sofia-web-spa /usr/share/nginx/html
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --chmod=755 nginx/40-runtime-env.sh /docker-entrypoint.d/40-runtime-env.sh

# Set to "noindex, nofollow" in environments that search engines must not show
ENV ROBOTS_TAG="all"

EXPOSE 8080
