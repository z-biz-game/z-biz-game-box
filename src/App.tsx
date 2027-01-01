import { Alert, Button, Empty, Spin, Tabs, Tag } from "antd";

import { webIconUrl } from "./catalog";
import { DEFAULT_STOREFRONT_CONFIG } from "./storefront";
import { GameEntryCard } from "./components/GameEntryCard";
import { useBox } from "./store";
import { useViewMode } from "./useViewMode";
import { MobileApp } from "./MobileApp";
import type { AppProps } from "./appProps";
import type { GameEntry } from "./types";

/** 按屏幕宽度自动分流：小屏走手机版（底部标签栏、单栏卡片），大屏走桌面版（三栏报纸头版）。 */
export function App(props: AppProps) {
  const mode = useViewMode();
  if (mode === "mobile") return <MobileApp {...props} />;
  return <DesktopApp {...props} />;
}

function DesktopApp({
  webHosted,
  gamesBase,
  onPlayHosted,
  onInstall,
  onLaunch,
  onUninstall,
  onOpenOnline,
}: AppProps) {
  const { catalog, config, installed, progress, loading, error } = useBox();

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
    <div className="paper">
      <header className="masthead">
        <div className="masthead__kicker">{(config ?? DEFAULT_STOREFRONT_CONFIG).site_kicker}</div>
        <h1 className="masthead__title">{(config ?? DEFAULT_STOREFRONT_CONFIG).site_title}</h1>
        <div className="masthead__en">{(config ?? DEFAULT_STOREFRONT_CONFIG).site_en}</div>
        <div className="masthead__rule" />
        <div className="masthead__meta">
          <span>第 {catalog.counts.total} 号 · 目录生成于 {catalog.generated_at.slice(0, 10)}</span>
          <span>
            {webHosted
              ? `网页形态 · 可直接玩 ${catalog.counts.desktop} 款 · 手机端 ${catalog.counts.mobile} 款`
              : `本机已装 ${installedCount} 款 · 可下载 ${catalog.counts.desktop} 款 · 手机端 ${catalog.counts.mobile} 款`}
          </span>
        </div>
      </header>

      <Tabs
        defaultActiveKey="front"
        className="tabs"
        items={[
          {
            key: "front",
            label: "头版",
            children: (
              <>
                {featured && (
                  <section className="lead">
                    <div className="lead__body">
                      <Tag variant="filled" color="volcano">
                        今日头条
                      </Tag>
                      <h2 className="lead__title">{featured.display_name}</h2>
                      <p className="lead__summary">{featured.summary}</p>
                      <div className="lead__meta">
                        {featured.group_label} · {(featured.size_kb / 1024).toFixed(1)} MB
                      </div>
                      <div className="lead__actions">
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
                    </div>
                    {featured.icon_url && (
                      <img className="lead__icon" src={webIconUrl(featured, gamesBase)} alt={featured.display_name} />
                    )}
                  </section>
                )}
                <section className="columns">{renderEntries(rest)}</section>
              </>
            ),
          },
          {
            key: "library",
            label: `我的库（${installedCount}）`,
            children:
              installedCount === 0 ? (
                <Empty description="本机还没装任何游戏 —— 去头版挑一款下载" />
              ) : (
                <section className="columns">
                  {renderEntries(desktop.filter((g) => installed[g.id]))}
                </section>
              ),
          },
          {
            key: "mobile",
            label: `手机端区（${mobile.length}）`,
            children: (
              <>
                <p className="ios-note">
                  手机端（iOS / Android）游戏与套件没有出桌面包，桌面上跑不起来 ——
                  这一区只做陈列与取用，点仓库链接在设备上继续。
                </p>
                <section className="columns">{renderEntries(mobile)}</section>
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
