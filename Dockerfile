# syntax=docker/dockerfile:1
#
# Chạy cuốn thiệp trên máy anh thay vì Cloudflare Pages.
# Functions không sửa một dòng: vẫn là `wrangler pages dev`, tức vẫn runtime workerd thật,
# D1 vẫn là D1 (bản local, một file SQLite trong /data).
#
# Phải là Debian (-slim), KHÔNG dùng alpine: workerd chỉ có bản glibc.

# ---------- tầng build: vite + sinh trang riêng từng khách ----------
FROM node:24-slim AS build
WORKDIR /app

# Playwright chỉ dùng cho test, đừng tải ~400 MB trình duyệt vào ảnh.
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    CI=1

COPY package.json package-lock.json ./
# Không --omit=dev: vite và wrangler đều nằm trong devDependencies.
RUN npm ci

# private/guests.json vào tới đây để build-guests.mjs sinh được /m/<mã>/.
# Thiếu nó cũng build được, chỉ là không có trang riêng (xem tools/build-guests.mjs).
COPY . .
RUN npm run build

# ---------- tầng chạy ----------
FROM node:24-slim AS run
WORKDIR /app

ENV NODE_ENV=production \
    WRANGLER_SEND_METRICS=false \
    CI=1

# workerd đọc kho chứng chỉ của hệ thống, không dùng kho gói kèm của Node. Thiếu nó thì
# runtime chết ngay lúc khởi động ("No CA certificates were loaded from the system"),
# và kể cả có sống thì cũng không gọi được api.telegram.org.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && install -d -o node -g node /data \
 && chown node:node /app

# Phải là --chown ngay trong COPY. Một lệnh `chown -R node:node /app` riêng sẽ viết lại
# toàn bộ node_modules thành một tầng mới và phình ảnh thêm ~440 MB.
COPY --chown=node:node package.json package-lock.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist

# Chỉ chép thứ cần để phục vụ. KHÔNG có private/, không có .dev.vars.
COPY --chown=node:node wrangler.toml ./
COPY --chown=node:node functions ./functions
COPY --chown=node:node migrations ./migrations
COPY --chmod=755 tools/docker-start.sh /usr/local/bin/docker-start

USER node
VOLUME /data
EXPOSE 8788
CMD ["docker-start"]
