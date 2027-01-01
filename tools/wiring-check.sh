#!/usr/bin/env bash
# 本地单入口的第一道门：结构与接线自检。CI（ci.yml）与 `npm run ci` 调的是同一条脚本。
# 每条检查都要能红 —— 判据写在断言里，不靠打印表态。
set -u
cd "$(dirname "$0")/.."
FAIL=0

die() { echo "WIRING FAIL :: $1" >&2; FAIL=1; }

# 1. package.json / tauri.conf.json / Cargo.toml 三处版本一致（发版漂移的唯一来源）
PKG_VERSION=$(python3 -c "import json;print(json.load(open('package.json'))['version'])")
CONF_VERSION=$(python3 -c "import json;print(json.load(open('src-tauri/tauri.conf.json'))['version'])")
CARGO_VERSION=$(python3 -c "
import re
t=open('src-tauri/Cargo.toml').read()
m=re.search(r'^version = \"([^\"]+)\"', t, re.M)
print(m.group(1) if m else '')")
[ "$PKG_VERSION" = "$CONF_VERSION" ] || die "版本漂移 package.json=$PKG_VERSION tauri.conf.json=$CONF_VERSION"
[ "$PKG_VERSION" = "$CARGO_VERSION" ] || die "版本漂移 package.json=$PKG_VERSION Cargo.toml=$CARGO_VERSION"

# 2. catalog.json 存在且是合法 JSON，桌面游戏数与手机端数是正数
python3 - <<'PY' || die "catalog.json 结构不合法"
import json, sys
c = json.load(open("public/catalog.json"))
assert c["counts"]["desktop"] > 0, "桌面游戏数为 0"
assert c["counts"]["desktop"] + c["counts"]["mobile"] == c["counts"]["total"]
ids = [g["id"] for g in c["games"]]
assert len(ids) == len(set(ids)), "目录里有重复 id"
PY

# 2b. node --test 的 glob 必须真展开出测试文件（目录形态在 node 22 runner 上是空跑）
TEST_FILES=$(ls tests/*.test.ts 2>/dev/null | wc -l | tr -d ' ')
[ "$TEST_FILES" -ge 1 ] || die "tests/*.test.ts 展开数为 0 —— node --test 会空跑"

# 3. capabilities 覆盖安装管线要用的权限（缺一条，安装就在运行期静默失败）
for perm in "install_game" "uninstall_game" "list_installed" "serve_dir" "games_root"; do
  grep -q "$perm" src-tauri/src/lib.rs || die "lib.rs 没接 $perm 命令"
done
python3 - <<'PY' || die "capabilities 缺关键权限"
import json, sys
cap = json.load(open("src-tauri/capabilities/default.json"))
perms = json.dumps(cap)
for need in ["core:webview:allow-create-webview-window", "shell:allow-execute", "http:default", "fs:scope"]:
    assert need in perms, f"capabilities 缺 {need}"
assert "game-" in json.dumps(cap["windows"]), "游戏窗口 label 前缀没进 capability"
PY

# 4. install_game 的 Rust 侧必须有白名单判（只装目录里的仓），且下载 URL 锁 codeload + 本组织
grep -q 'allowed.iter().any' src-tauri/src/install.rs || die "install.rs 丢了白名单判断"
grep -q 'codeload.github.com/z-biz-game/' src-tauri/src/install.rs || die "下载源没锁本组织 codeload"

# 5. 前端把整份目录当白名单传下去
grep -q 'allowlistOf(catalog)' src/Box.tsx || die "Box.tsx 没把目录白名单传给安装命令"

# 6. CI 存在，且 ci.yml 调的就是本地这条 npm run ci（CI 独有的门必须镜像到本地）
[ -f .github/workflows/ci.yml ] || die "缺 .github/workflows/ci.yml"
grep -q "npm run ci" .github/workflows/ci.yml || die "ci.yml 没有跑 npm run ci"
grep -q "tools/wiring-check.sh" package.json || die "package.json 的 ci 没接 wiring-check"

# 7. tauri.conf.json 的 frontendDist 与 devUrl 和 vite 配置对得上
python3 - <<'PY' || die "tauri.conf 与 vite 配置不一致"
import json
conf = json.load(open("src-tauri/tauri.conf.json"))
assert conf["build"]["devUrl"] == "http://localhost:5287", conf["build"]["devUrl"]
assert conf["build"]["frontendDist"] == "../dist"
vite = open("vite.config.ts").read()
assert "port: 5287" in vite, "vite 端口与 devUrl 不一致"
assert not conf["bundle"]["createUpdaterArtifacts"], "本仓没有签名私钥，不能开 updater 产物"
PY

# 8. 网页 / 手机形态：PWA 清单、托管前缀接线、构建/部署脚本与 k8s 清单都在
[ -f public/manifest.webmanifest ] || die "缺 public/manifest.webmanifest"
[ -f public/sw.js ] || die "缺 public/sw.js"
grep -q 'rel="manifest"' index.html || die "index.html 没接 manifest"
grep -q 'VITE_GAMES_BASE' src/Box.tsx || die "Box.tsx 没读 VITE_GAMES_BASE"
grep -q 'webPlayUrl' src/Box.tsx || die "Box.tsx 开始游戏没走 webPlayUrl"
grep -q 'VITE_GAMES_BASE' tools/build-web.mjs || die "build-web.mjs 没设 VITE_GAMES_BASE"
[ -f tools/build-sites.mjs ] || die "缺 tools/build-sites.mjs"
[ -f tools/deploy-zifang002.sh ] || die "缺 tools/deploy-zifang002.sh"
[ -f deploy/k8s/game-box.yaml ] || die "缺 deploy/k8s/game-box.yaml"
grep -q 'box.zopc.top' deploy/k8s/game-box.yaml || die "k8s 清单缺 box.zopc.top 域名"
grep -q 'router.priority' deploy/k8s/game-box.yaml || die "Ingress 缺 router.priority（会被 catchall 吃掉）"
grep -q '"build:web"' package.json || die "package.json 缺 build:web 脚本"

# 9. 管理端 / 用户端拆分：后端服务、/api 反代、/admin 路由、状态门面接线都在
[ -f server/admin_server.py ] || die "缺 server/admin_server.py"
[ -f server/store.py ] || die "缺 server/store.py"
[ -f server/test_admin_server.py ] || die "缺 server/test_admin_server.py"
grep -q '/api/storefront' server/admin_server.py || die "admin_server.py 没暴露 /api/storefront"
grep -q '/api/admin/login' server/admin_server.py || die "admin_server.py 没暴露 /api/admin/login"
grep -q '/api/admin/accounts' server/admin_server.py || die "admin_server.py 没暴露 /api/admin/accounts"
grep -q 'location \^~ /api/' deploy/k8s/game-box.yaml || die "nginx 缺 /api/ 反代"
grep -q 'proxy_pass' deploy/k8s/game-box.yaml || die "nginx /api/ 没写 proxy_pass"
[ -f tools/game-box-admin.service ] || die "缺 tools/game-box-admin.service"
grep -q 'systemctl restart game-box-admin' tools/deploy-zifang002.sh || die "部署脚本没安装/重启管理端服务"
[ -f src/admin/AdminApp.tsx ] || die "缺 src/admin/AdminApp.tsx"
[ -f src/adminApi.ts ] || die "缺 src/adminApi.ts"
[ -f src/storefront.ts ] || die "缺 src/storefront.ts"
grep -q 'AdminApp' src/main.tsx || die "main.tsx 没接管理端路由"
grep -q '/admin' src/main.tsx || die "main.tsx 没按 /admin 分流"
grep -q 'fetchStorefront' src/Box.tsx || die "Box.tsx 没读管理端门面"
grep -q 'test:server' package.json || die "package.json 缺 test:server"

if [ "$FAIL" -eq 0 ]; then
  echo "WIRING OK :: 9 组判据全过"
fi
exit "$FAIL"
