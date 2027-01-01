# SkoolHaus web app: built with Node, served by nginx, which also passes /api to the API so
# the app and the API share one address.
#
#   docker build -t skoolhaus-web .
#   docker run -p 8080:80 -e API_UPSTREAM=api.internal:8000 skoolhaus-web
#
# Leave VITE_API_BASE_URL empty to use the /api pass-through; set it at build time only when
# the API lives on another address.

FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_API_BASE_URL=""
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npx vite build

FROM nginx:1.27-alpine
# REAL_IP_FROM: a load balancer in front whose X-Forwarded-For is believed (none by
# default). CSP_EXTRA_CONNECT: another API address, if VITE_API_BASE_URL points elsewhere.
ENV API_UPSTREAM=api:8000 REAL_IP_FROM=127.0.0.1/32 CSP_EXTRA_CONNECT=""
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1
