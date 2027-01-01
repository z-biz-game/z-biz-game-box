import { useState } from "react";
import { Alert, Button, Empty, Spin, Tag } from "antd";
import { AppstoreOutlined, HomeOutlined, MobileOutlined } from "@ant-design/icons";

import { webIconUrl } from "./catalog";
import { DEFAULT_STOREFRONT_CONFIG } from "./storefront";
import { GameEntryCard } from "./components/GameEntryCard";
import { useBox } from "./store";
import type { AppProps } from "./appProps";
import type { GameEntry } from "./types";

type MobileTab = "front" | "mobile" | "library";

/** 手机版：小屏自动切换，单栏卡片 + 底部标签栏 + 大触控按钮。 */
export function MobileApp({
  webHosted,
  gamesBase,
  onPlayHosted,
  onInstall,
  onLaunch,
  onUninstall,
  onOpenOnline,
}: AppProps) {
  const { catalog, config, installed, progress, loading, error } = useBox();
  const [tab, setTab] = useState<MobileTab>("front");
  const cfg = config ?? DEFAULT_STOREFRONT_CONFIG;

  if (loading) {
    return (
      <div className="loading">
        <Spin size="large" />
        <p>正在摆开今天的头版…</p>
      </div>
    );
  }

  if (error || !catalog) {
    return (
      <div className="loading">
        <Alert type="error" message={error ?? "目录加载失败"} showIcon />
      </div>
    );
  }

  const desktop = catalog.games.filter((g) => g.platform === "desktop");
  const mobile = catalog.games.filter((g) => g.platform === "mobile");
  const installedCount = Object.keys(installed).length;
  const showLibrary = !webHosted || installedCount > 0;
  const activeTab: MobileTab = tab === "library" && !showLibrary ? "front" : tab;
  const featured = desktop.find((g) => g.featured) ?? desktop[0];
  const rest = desktop.filter((g) => g.id !== featured?.id);

  const renderEntries = (list: GameEntry[]) =>
    list.map((g, i) => (
      <GameEntryCard
        key={g.id}
        game={g}
        index={i + 1}
        installed={installed[g.id]}
        progress={progress[g.id]}
        webHosted={webHosted}
        onPlayHosted={onPlayHosted}
        onInstall={onInstall}
        onLaunch={onLaunch}
        onUninstall={onUninstall}
        onOpenOnline={onOpenOnline}
        busy={Boolean(progress[g.id] && progress[g.id].phase !== "完成")}
      />
    ));

  return (
    <div className="paper mobile-edition">
      <header className="m-header">
        <div className="m-header__kicker">{cfg.site_kicker}</div>
        <h1 className="m-header__title">{cfg.site_title}</h1>
        <div className="m-header__en">{cfg.site_en}</div>
        <div className="m-header__meta">
          第 {catalog.counts.total} 号 · 网页 {catalog.counts.desktop} 款 · 手机端 {catalog.counts.mobile} 款
        </div>
      </header>

      {activeTab === "front" && (
        <main>
          {featured && (
            <section className="m-lead">
              <Tag variant="filled" color="volcano">
                今日头条
              </Tag>
              <h2 className="m-lead__title">{featured.display_name}</h2>
              <p className="m-lead__summary">{featured.summary}</p>
              <div className="m-lead__meta">
                {featured.group_label} · {(featured.size_kb / 1024).toFixed(1)} MB
              </div>
              <div className="m-lead__actions">
                {installed[featured.id] ? (
                  <Button type="primary" onClick={() => onLaunch(featured)}>
                    开始游戏
                  </Button>
                ) : webHosted ? (
                  <Button type="primary" onClick={() => onPlayHosted(featured)}>
                    开始游戏
                  </Button>
                ) : (
                  <Button type="primary" onClick={() => onInstall(featured)}>
                    下载到本机
                  </Button>
                )}
                <Button onClick={() => onOpenOnline(featured)}>
                  {webHosted ? "GitHub Pages" : "在线试玩"}
                </Button>
              </div>
              {progress[featured.id] && (
                <div className="lead__progress">
                  {progress[featured.id].phase} {progress[featured.id].pct}%
                </div>
              )}
              {featured.icon_url && (
                <img
                  className="m-lead__icon"
                  src={webIconUrl(featured, gamesBase)}
                  alt={featured.display_name}
                />
              )}
            </section>
          )}
          <h2 className="m-section-title">
            全部网页游戏
            <small>{desktop.length} 款</small>
          </h2>
          <section className="m-list">{renderEntries(rest)}</section>
        </main>
      )}

      {activeTab === "mobile" && (
        <main>
          <p className="ios-note">
            手机端（iOS / Android）游戏与套件没有出桌面包，这一区只做陈列与取用，点仓库链接在设备上继续。
          </p>
          <section className="m-list">{renderEntries(mobile)}</section>
        </main>
      )}

      {activeTab === "library" && (
        <main>
          {installedCount === 0 ? (
            <Empty description="本机还没装任何游戏 —— 去头版挑一款下载" />
          ) : (
            <section className="m-list">
              {renderEntries(desktop.filter((g) => installed[g.id]))}
            </section>
          )}
        </main>
      )}

      <nav className="m-tabbar" aria-label="主导航">
        <button
          type="button"
          className={`m-tabbar__item${activeTab === "front" ? " is-active" : ""}`}
          aria-current={activeTab === "front" ? "page" : undefined}
          onClick={() => setTab("front")}
        >
          <HomeOutlined />
          <span>头版</span>
        </button>
        <button
          type="button"
          className={`m-tabbar__item${activeTab === "mobile" ? " is-active" : ""}`}
          aria-current={activeTab === "mobile" ? "page" : undefined}
          onClick={() => setTab("mobile")}
        >
          <MobileOutlined />
          <span>手机端（{mobile.length}）</span>
        </button>
        {showLibrary && (
          <button
            type="button"
            className={`m-tabbar__item${activeTab === "library" ? " is-active" : ""}`}
            aria-current={activeTab === "library" ? "page" : undefined}
            onClick={() => setTab("library")}
          >
            <AppstoreOutlined />
            <span>我的库（{installedCount}）</span>
          </button>
        )}
      </nav>
    </div>
  );
}
