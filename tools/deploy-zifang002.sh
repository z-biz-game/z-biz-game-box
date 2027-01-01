#!/usr/bin/env bash
# 把盒子的「网页 / 手机形态」部署到 zifang002（k3s 单节点）：
#   本地构建 build/web（盒子 UI + 98 款游戏站点）→ 上传到节点 hostPath → apply 清单 → 自检。
#
# 用法: bash tools/deploy-zifang002.sh [--skip-build]
# 环境变量: GAME_BOX_NODE（默认 zifang@192.168.31.136） / GAME_BOX_NODE_PORT（默认 30980）
set -euo pipefail
cd "$(dirname "$0")/.."

NODE_HOST="${GAME_BOX_NODE:-zifang@192.168.31.136}"
NODE_PORT="${GAME_BOX_NODE_PORT:-30980}"
WWW_ROOT="/home/zifang/data/game-box/www"
LOCAL_DIST="build/web"
TARBALL="/tmp/game-box-web-$$.tgz"

if [ "${1:-}" != "--skip-build" ]; then
  echo "== 构建网页形态 =="
  node tools/build-web.mjs
fi
[ -f "$LOCAL_DIST/index.html" ] || { echo "缺 $LOCAL_DIST/index.html，先跑 npm run build:web" >&2; exit 1; }
[ -d "$LOCAL_DIST/games" ] || { echo "缺 $LOCAL_DIST/games，先跑 npm run build:web" >&2; exit 1; }

echo "== 打包并上传 =="
COPYFILE_DISABLE=1 tar --no-xattrs -czf "$TARBALL" -C "$LOCAL_DIST" .
scp -q "$TARBALL" "$NODE_HOST:/tmp/game-box-web.tgz"
rm -f "$TARBALL"

echo "== 落盘 $WWW_ROOT =="
ssh "$NODE_HOST" "set -euo pipefail
sudo -n mkdir -p '$WWW_ROOT'
sudo -n bash -c 'rm -rf $WWW_ROOT/* && tar xzf /tmp/game-box-web.tgz -C $WWW_ROOT && chown -R zifang:zifang /home/zifang/data/game-box && chmod -R a+rX $WWW_ROOT'
rm -f /tmp/game-box-web.tgz"

echo "== 上传管理端后端并安装 systemd 服务 =="
ssh "$NODE_HOST" "set -euo pipefail
sudo -n mkdir -p /home/zifang/data/game-box/server /home/zifang/data/game-box/state
sudo -n chown -R zifang:zifang /home/zifang/data/game-box/server /home/zifang/data/game-box/state"
HAS_STATE=$(ssh "$NODE_HOST" 'test -f /home/zifang/data/game-box/state/store.json && echo 1 || echo 0')
scp -q server/admin_server.py server/store.py "$NODE_HOST:/home/zifang/data/game-box/server/"
scp -q tools/game-box-admin.service "$NODE_HOST:/tmp/game-box-admin.service"
ssh "$NODE_HOST" "set -euo pipefail
sudo -n install -m 0644 /tmp/game-box-admin.service /etc/systemd/system/game-box-admin.service
rm -f /tmp/game-box-admin.service
sudo -n systemctl daemon-reload
sudo -n systemctl enable game-box-admin >/dev/null 2>&1 || true
sudo -n systemctl restart game-box-admin
for i in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fsS -m 2 http://127.0.0.1:18080/api/health >/dev/null 2>&1; then break; fi
  sleep 1
done
curl -fsS -m 3 http://127.0.0.1:18080/api/health >/dev/null
echo '后端健康检查通过 (127.0.0.1:18080)'"
if [ "$HAS_STATE" = "0" ]; then
  echo "== 首次部署：管理端初始账号 admin，口令见节点 /home/zifang/data/game-box/state/initial-admin-password.txt =="
  ssh "$NODE_HOST" 'sudo -n cat /home/zifang/data/game-box/state/initial-admin-password.txt'
fi

echo "== apply k8s 清单 =="
ssh "$NODE_HOST" 'sudo -n kubectl apply -f -' < deploy/k8s/game-box.yaml
# ConfigMap 改了不会自动进容器、nginx 也不会自己 reload —— 每次部署都重启一次保证新配置生效
ssh "$NODE_HOST" 'sudo -n kubectl -n z-game rollout restart deploy/game-box'
ssh "$NODE_HOST" 'sudo -n kubectl -n z-game rollout status deploy/game-box --timeout=120s'

echo "== 自检（节点本机） =="
# 新 Pod Ready 到 NodePort 转发生效之间有几秒空窗，带重试而不是一次失败就报 000
ssh "$NODE_HOST" "set -e
for i in \$(seq 1 20); do
  if curl -fsS -m 3 -o /dev/null http://127.0.0.1:$NODE_PORT/healthz 2>/dev/null; then break; fi
  sleep 1
done
for path in / /catalog.json /healthz /admin /api/health /api/storefront; do
  code=\$(curl -sS -m 5 -o /dev/null -w '%{http_code}' http://127.0.0.1:$NODE_PORT\$path)
  echo \"LAN \$path -> \$code\"
  [ \"\$code\" = "200" ] || { echo \"自检失败: \$path = \$code\" >&2; exit 1; }
done"

echo "部署完成：用户端 http://192.168.31.136:$NODE_PORT/ · 管理端 /admin · 公网 https://box.zopc.top/ · https://box.zopc.top/admin"
