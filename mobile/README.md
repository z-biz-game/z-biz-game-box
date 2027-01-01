# 游戏盒子 · 移动端（Flutter / Android + iOS）

> 本文件夹 = 游戏盒子的 **移动 App 用户端**。先用文字定义能力与产品形态，再给 Flutter 跨平台实现。
> 盒子服务端（zifang002 上的静态站 + `/api/storefront` + 管理端 `/admin`）不变，App 是它的原生外壳。

## 一、能力（做什么）

App 是盒子商店的用户端，只做「逛 + 玩」，不包含管理功能（管理仍走浏览器 `https://box.zopc.top/admin`）。

1. **连接盒子服务**
   - 默认连接 `https://box.zopc.top`；可在「设置」改成局域网地址（如 `http://192.168.31.136:30980`）或任意自部署地址，地址持久化在本机。
   - 「测试连接」调 `GET /api/health` + `GET /api/storefront`，显示服务是否可达、目录条数、更新时间。
2. **实时门面**
   - 启动、下拉刷新、App 切回前台时重拉 `GET /api/storefront`（用户端门面接口）。
   - 管理端改的上架/下架、排序、头条、站名文案、主题色、横幅，App 下拉刷新即同步。
   - 拉取失败时退回本机最近一次缓存的门面（离线可逛目录），并提示「离线缓存」；缓存随每次成功拉取覆盖。
3. **头版**：横幅文案 + 今日头条大卡片（封面、标题、简介、分组、体积）+ 其余网页游戏列表；点「开始游戏」在内置 WebView 打开托管站点 `${base}/games/<id>/`。
4. **全部游戏**：搜索（名称 / 仓库 / 摘要）+ 按分组筛选 + 网页/手机平台筛选，适合目录较长时快速找游戏。
5. **手机端区**：iOS / Android 专属游戏只做陈列（无网页产物），点按钮用系统浏览器打开仓库链接。
6. **内置游戏播放器**：全屏 WebView 加载盒子托管的游戏站点（开启 JS 与 DOM Storage，支持返回键在 WebView 历史里后退、刷新、用外部浏览器打开），加载进度条与失败重试。
7. **设置**：服务器地址、测试连接、刷新门面、打开管理端网页、清除离线缓存、版本信息。

## 二、产品形态

- **形态**：独立安装的移动 App（Android APK / iOS IPA），不是网页套壳浏览器 —— 游戏以全屏 WebView 形式运行，顶部只有标题与返回，退出游戏即回到商店。
- **视觉**：沿用网页盒子的报纸头版语言 —— 纸色底、墨色字、宋体大标题；颜色与站名/横幅全部由服务端 `config` 驱动（`paper / paper2 / ink / inkSoft / rule / accent`），管理端换主题 App 跟着变。
- **信息架构**（底部四个 Tab）：
  - **头版**：横幅 → 今日头条 → 其余游戏卡片列表（支持下拉刷新）
  - **全部**：搜索框 + 分组/平台筛选 → 全量列表
  - **手机端**：说明文字 → 手机端游戏列表（跳仓库）
  - **设置**：服务地址、连接状态、管理端入口、缓存与版本
- **与桌面端 / 网页端的关系**：
  - 桌面端（Tauri）：下载到本机离线玩；
  - 网页/手机形态（浏览器）：免安装、可加到主屏幕；
  - **本 App（Flutter）**：原生安装、全屏 WebView 玩、可配置连接任意盒子服务。

## 三、实现（Flutter 跨平台）

- 一套 Dart 代码，`android/` + `ios/` 两个平台目录；Android `applicationId`：`top.zopc.game_box`；iOS Bundle ID：`top.zopc.gameBox`。
- 依赖：`http`（访门面 API）、`webview_flutter`（内置播放器）、`url_launcher`（外部链接）、`shared_preferences`（服务地址 + 离线缓存）。
- 主要文件：
  - `lib/models/storefront.dart` —— 门面数据模型与解析（容错缺字段）
  - `lib/services/box_api.dart` —— 地址归一化、`/api/storefront`、`/api/health`、托管游戏地址/图标地址
  - `lib/services/storage.dart` —— 服务地址与门面缓存持久化
  - `lib/theme/box_theme.dart` —— 主题色解析与 Material 主题
  - `lib/screens/home_shell.dart` / `front_tab.dart` / `all_tab.dart` / `mobile_tab.dart` / `settings_tab.dart` / `player_screen.dart`
  - `test/` —— 模型解析、URL 拼接、地址归一化与 Widget 测试

### 开发与打包

```bash
cd mobile
flutter pub get
flutter analyze
flutter test
flutter run                 # 接上 Android 设备/模拟器，或 iOS 模拟器
flutter build apk --release # Android 安装包（需要 Android SDK）
flutter build ios --release # iOS 包（需要 Xcode + CocoaPods + 签名）
```

Android 已允许明文 HTTP（`usesCleartextTraffic` + `INTERNET` 权限），iOS 已放开 ATS 以访问局域网盒子地址。
