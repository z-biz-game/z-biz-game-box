# z-biz-game-box

> 游戏盒子 —— 桌面游戏库。像 Steam 一样：挑游戏、下载到本机、直接开玩。
> 盒子管的是 `z-biz-game` 组织里 98 款桌面可玩的网页游戏；25 款 iOS 专属游戏单列一区陈列。

盒子有三种形态：**桌面应用**（Tauri，装到本机离线玩）、**网页 / 手机形态**（浏览器直接玩，可「添加到主屏幕」当应用）、**目录页**（`npm run dev` 浏览器预览）。

![tech](https://img.shields.io/badge/Tauri-2-FFC131?logo=tauri)
![tech](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![tech](https://img.shields.io/badge/AntD-6-0170FE?logo=antdesign)
![tech](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)
![tech](https://img.shields.io/badge/Rust-stable-DEA584?logo=rust)

## 它做什么

1. **头版**（报纸式版面）：今日头条 + 三栏排版的全量目录，每款游戏一句话简介、体积、版本号。
2. **下载到本机**：从 GitHub codeload 拉该仓 main 分支的 zip，解压后用**该仓自带的
   `tools/assemble-site.sh`** 组装站点 —— 与 GitHub Pages 上的字节同源（同一份发布清单），
   不在盒子里另抄一份文件清单。
3. **直接开玩**：内置静态服务器把站点喂在 `http://127.0.0.1:<port>`，
   新开一个游戏窗口加载 —— ES module / service worker / 相对路径全部与线上一致
   （`file://` 下 module 会被 CORS 拦掉，所以必须走本地 http）。
4. **我的库**：已装游戏 + 「有新版本」判定（目录里的 head ≠ 装机时记下的 head）。
5. **iOS 区**：iOS 专属游戏没有出模拟器包，桌面跑不起来 —— 只陈列与取用，不假装能下载。

## 安全边界

- **只装目录里的仓**：目录（`public/catalog.json`）由 lead 仓的 manifest 生成，
  安装时整份目录作为白名单传给 Rust 侧校验，目录之外的仓名直接拒绝。
  不按名字前缀判断 —— 本组织里就有不带 `z-biz-game` 前缀的仓（`pentapack-cos`）。
- 仓名只允许小写字母 / 数字 / 短横，杜绝路径穿越。
- 组装脚本只跑目录白名单仓自带的 `assemble-site.sh`，与本组织 CI 跑的是同一份字节。

## 开发

```bash
npm install
npm run catalog        # 重新生成 public/catalog.json（需要 lead 仓与本机各游戏仓在同级目录）
npm run dev            # 浏览器预览（目录可读，下载/启动需要桌面应用）
npm run tauri dev      # 桌面应用
npm run ci             # 全部门禁：wiring-check + typecheck + test + build
```

## 网页 / 手机形态

同一份前端源码还能构建成纯静态站点，部署到 zifang002 的 k3s（命名空间 `z-game`）：

```bash
npm run build:web              # build/web/ = 盒子 UI + /games/<id>/ 全部 98 款游戏站点
npm run deploy:zifang002       # 构建 → 上传到 zifang002 → apply k8s 清单 → 自检
```

- 访问地址：局域网 `http://192.168.31.136:30980/`（手机同 Wi-Fi 直接开）；公网 `https://box.zopc.top/`。
- 盒子 UI 与各游戏站点同源托管：游戏在 `/games/<id>/`，盒子「开始游戏」在新标签页打开；各游戏站点全部用相对路径，挂在子路径下互不干扰。
- 盒子自带 PWA 清单（`manifest.webmanifest`）与最小 service worker（`sw.js`，只缓存盒子壳，不拦 `/games/`）—— 手机浏览器菜单「添加到主屏幕」后就是独立应用图标，基线界面离线可开。
- 手机端 UI 做了窄屏适配（单栏、缩大头版、按钮触控尺寸）。
- 部署清单见 `deploy/k8s/game-box.yaml`：复用节点已有的 `z-web-nginx` 镜像（ConfigMap 覆盖 conf.d），静态文件走 hostPath `/home/zifang/data/game-box/www`，NodePort 30980 供局域网，Ingress `box.zopc.top` 走现有泛解析 + frp 隧道（带 `router.priority: "2000"` 防 catchall 抢占）。

## 发布

```bash
git tag v0.1.0 && git push origin v0.1.0
```

release.yml 会：单线程 job 幂等地创建 Release（避免 tauri-action 四腿并发建出多个）→
macOS ARM/Intel + Linux + Windows 四腿构建并把产物挂到同一个 Release。
本仓没有配置 updater 签名私钥，`createUpdaterArtifacts: false` —— 自动更新通道留待接入家族签名体系。

## 门禁

`npm run ci` = `tools/wiring-check.sh` + `tsc --noEmit` + `node --test` + `vite build`。
CI（ci.yml）跑的就是同一条；Rust 侧另有 push 时的 `cargo check`（rust-check.yml），
避免编译错拖到打 tag 的四平台发布才第一次红。

测试判据（tests/catalog.test.ts）对着**已提交的 catalog.json**：计数自洽、id 唯一且安全、
桌面游戏必带 Pages 地址与简介、图标只指向自己的站点、分组表与 games 一致、平台判定与仓名后缀矛盾即红。
