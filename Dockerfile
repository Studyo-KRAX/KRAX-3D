# KRAX 3D Studio — statik site imajı
# 1. aşama: npm run build  ->  dist/
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
# Bağımlılık yok denecek kadar az; varsa kur, yoksa devam et
RUN if [ -f package-lock.json ]; then npm ci --omit=dev || npm install --omit=dev; else npm install --omit=dev; fi
COPY . .
RUN npm run build

# 2. aşama: nginx ile sun
FROM nginx:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
CMD ["nginx", "-g", "daemon off;"]
