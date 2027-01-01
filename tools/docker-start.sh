#!/bin/sh
# Điểm vào của container. Áp migration vào D1 local rồi mở cổng.
set -eu

WRANGLER="node node_modules/wrangler/bin/wrangler.js"
DATA="${DATA_DIR:-/data}"
PORT="${PORT:-8788}"

if [ ! -f .dev.vars ]; then
  echo "docker-start: CẢNH BÁO: không thấy /app/.dev.vars."
  echo "docker-start: Thiếu IP_SALT thì /api/feedback và /api/visits trả 503;"
  echo "docker-start: thiếu INVITATION_ADMIN_TOKEN thì /quan-ly-thiep.html không mở được."
  echo "docker-start: compose mount file này read-only — kiểm tra lại docker-compose.yml."
fi

# Không có TTY nên wrangler bỏ qua bước hỏi xác nhận; lỗi migration sẽ tự lùi lại.
echo "docker-start: áp migration vào D1 local ở $DATA"
$WRANGLER d1 migrations apply duanbimat --local --persist-to "$DATA"

echo "docker-start: mở cổng $PORT"
exec $WRANGLER pages dev dist \
  --ip 0.0.0.0 \
  --port "$PORT" \
  --persist-to "$DATA" \
  --show-interactive-dev-session false
