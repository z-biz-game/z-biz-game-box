# z-biz-game-box

> 游戏盒子 —— 桌面游戏库。像 Steam 一样：挑游戏、下载到本机、直接开玩。
> 盒子管的是 `z-biz-game` 组织里 98 款桌面可玩的网页游戏；25 款 iOS 专属游戏单列一区陈列。

盒子有四种形态：**桌面应用**（Tauri，装到本机离线玩）、**网页 / 手机形态**（浏览器直接玩，可「添加到主屏幕」当应用）、**移动 App**（Flutter，Android / iOS，内置 WebView 玩，见 `mobile/`）、**目录页**（`npm run dev` 浏览器预览）。

![tech](https://img.shields.io/badge/Tauri-2-FFC131?logo=tauri)
![tech](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![tech](https://img.shields.io/badge/AntD-6-0170FE?logo=antdesign)
![tech](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)
![tech](https://img.shields.io/badge/Rust-stable-DEA584?logo=rust)

## 它做什么

1. **商店交互**（豌豆荚式白色底 + 绿色主色，参考 App Store / 应用宝 / 豌豆荚的浏览方式）：
   - 首页只做精选、但内容做厚 ——「本周精选」3 款编辑推荐轮播（箭头 / 圆点切换）、编辑推荐 12 款（「换一换」翻页）、5 个分类宫格卡片、分类精选专题卡片（按分组各 4 张大卡）、双列榜单（网页/手机端切换，各 8 条带排名与简介）、手机端应用专区，不再把 98 款全铺在一页；
   - 地址栏路由：`/` 首页、`/search?q=` 独立搜索页、`/browse/desktop?group=` 网页游戏、`/browse/mobile?group=` 手机端、`/category/<code>` 分类页（混合展示该分组下网页游戏与手机端）、`/library` 我的库、`/app/<id>` 游戏详情页；前进/后退可用，返回列表时恢复滚动位置，深链可直接打开或刷新；
   - 浏览器式详情页：大头像与简介、平台/体积/分类数据条、绿色主操作按钮（试玩/下载到本机/开始游戏/仓库链接）、桌面端内嵌试玩预览（带地址栏窗口、点击懒加载 `/games/<id>/`）、「关于这款游戏」+ 标签、应用信息（分类/平台/体积/仓库/本机状态）、同类推荐与「查看全部同类」入口；
   - 搜索页空态给「热门搜索」「分类浏览」「热门游戏」；卡片点图标或标题进详情，绿色按钮直接执行主操作；手机版头图可左右滑动并带圆点、浏览列表分页加载（每次 24 款「加载更多」），详情页隐藏底部标签栏并固定底部操作栏。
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
- 手机端 UI 自动适配：屏幕宽度 ≤768px 自动切**手机版**（顶部搜索、可滑动头图轮播、3 列推荐图标格子、分类宫格、横向精选专题、底部四标签栏、列表分页加载、详情页固定底部操作栏），宽屏走**桌面版**（顶栏搜索 + 导航、头图 + 分类卡片 + 榜单、6 列图标格子 + 行列表、详情页左右分栏含试玩预览与同类推荐）；转屏、缩放或拖动窗口时用 `matchMedia` 实时切换，无需刷新。
- nginx 对 `/` 使用 `try_files $uri $uri/ /index.html`，`/app/<id>`、`/search`、`/browse/*`、`/category/*`、`/library` 等深链都回落到商店壳由前端路由接管。
- 部署清单见 `deploy/k8s/game-box.yaml`：复用节点已有的 `z-web-nginx` 镜像（ConfigMap 覆盖 conf.d），静态文件走 hostPath `/home/zifang/data/game-box/www`，NodePort 30980 供局域网，Ingress `box.zopc.top` 走现有泛解析 + frp 隧道（带 `router.priority: "2000"` 防 catchall 抢占）。

## 移动端 App（Flutter，`mobile/`）

`mobile/` 是游戏盒子的原生移动用户端（Android + iOS），能力与产品形态的完整说明见 [`mobile/README.md`](mobile/README.md)。

- 连接任意盒子服务（默认 `https://box.zopc.top`，设置里可改局域网地址），启动 / 下拉刷新 / 切回前台时重拉 `GET /api/storefront`，管理端改动即时同步；拉取失败回退本机缓存门面。
- 四个 Tab：头版（横幅 + 今日头条 + 游戏列表）、全部（搜索 + 分组/平台筛选）、手机端（仓库链接）、设置（服务器地址 / 测试连接 / 管理端入口 / 清缓存）。
- 网页游戏点「开始游戏」进全屏 WebView 播放器加载 `${base}/games/<id>/`，支持加载进度、失败重试、返回键历史后退与外部浏览器兜底；主题色 / 站名 / 横幅全部由服务端 `config` 驱动。
- 包名 `top.zopc.game_box`，Android 已加 `INTERNET` 权限与明文 HTTP 放行，iOS 已放开 ATS。本地已通过 `flutter analyze`（0 问题）与 `flutter test`（8 项）；APK / IPA 需在有 Android SDK / Xcode+CocoaPods 的机器上执行 `flutter build apk --release` / `flutter build ios --release`。

```bash
cd mobile
flutter pub get && flutter analyze && flutter test
```

## 管理端（/admin）与用户端（/）

线上部署分两端，同一个服务、同一份静态壳，按路径分流：

- **用户端** `/`：豌豆荚式白色底 + 绿色主色（默认主色 `#24aa42`）的应用商店页面，首页/搜索/分类/手机端/我的库/详情各页有独立地址与浏览器历史。目录与站点配置从 `GET /api/storefront` 实时读取（上架 / 排序 / 头条 / 主题色 / 文案改完，刷新或切回浏览器即生效）；接口不可用时回退静态 `catalog.json`。
- **管理端** `/admin`：口令登录后进入，四块功能：
  1. **游戏管理**：上架 / 下架、头条（单选）、上下移动排序、编辑展示名 / 简介 / 分组；支持搜索与只看已下架。
  2. **站点配置**：站名、眉题、英文副题、顶部横幅文案、六个主题色（`#rrggbb`）。
  3. **部署与状态**：盒子版本 / commit / 构建时间 / 部署时间、目录条数、各网页游戏站点就绪情况（缺站点会列出）、后端主机与运行时长。
  4. **账号管理**：管理员 / 只读两种角色；新建账号、重置密码、改角色、删除（至少保留一个管理员）、修改自己的密码。只读账号只能查看，写接口返回 403。

**后端**：`server/admin_server.py` + `server/store.py`（纯 Python 标准库，无第三方依赖），在 zifang002 上由 systemd 单元 `game-box-admin` 托管，监听 `0.0.0.0:18080`；k3s 里的 nginx 把 `/api/` 反代到它。数据持久化在 `/home/zifang/data/game-box/state/store.json`（原子写），首次启动自动建 `admin` 账号，初始口令见 `/home/zifang/data/game-box/state/initial-admin-password.txt`，登录后请在「账号管理 → 修改我的密码」里改掉。

```bash
npm run test:server            # 后端自测（起真实 HTTP 服务走登录与全部写接口）
npm run deploy:zifang002       # 静态产物 + 后端 + systemd 单元 + k8s 清单一并部署，并做 /api/health 自检
```

注意：管理端的「部署与状态」只读展示，触发重新部署仍在开发机执行 `npm run deploy:zifang002`（节点上没有 Node 构建工具链）。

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
