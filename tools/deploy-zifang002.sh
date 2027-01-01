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

echo "== apply k8s 清单 =="
ssh "$NODE_HOST" 'sudo -n kubectl apply -f -' < deploy/k8s/game-box.yaml
# ConfigMap 改了不会自动进容器、nginx 也不会自己 reload —— 每次部署都重启一次保证新配置生效
ssh "$NODE_HOST" 'sudo -n kubectl -n z-game rollout restart deploy/game-box'
ssh "$NODE_HOST" 'sudo -n kubectl -n z-game rollout status deploy/game-box --timeout=120s'

echo "== 自检（节点本机） =="
ssh "$NODE_HOST" "set -e
curl -fsS -o /dev/null -w 'LAN /            -> %{http_code}\n' http://127.0.0.1:$NODE_PORT/
curl -fsS -o /dev/null -w 'LAN /catalog.json -> %{http_code}\n' http://127.0.0.1:$NODE_PORT/catalog.json
curl -fsS -o /dev/null -w 'LAN /healthz      -> %{http_code}\n' http://127.0.0.1:$NODE_PORT/healthz"

echo "部署完成：局域网 http://192.168.31.136:$NODE_PORT/ · 公网 https://box.zopc.top/"
