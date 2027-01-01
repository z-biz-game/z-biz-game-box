import { useState } from "react";

import { DEFAULT_STOREFRONT_CONFIG } from "./storefront";
import { filterGames } from "./search";
import { primaryAction } from "./gameAction";
import { useBox } from "./store";
import { useViewMode } from "./useViewMode";
import { MobileApp } from "./MobileApp";
import { GameRow } from "./components/GameRow";
import { GameTile } from "./components/GameTile";
import { GameIcon } from "./components/GameIcon";
import { CloseIcon, LogoMark, PlayIcon, SearchIcon } from "./components/icons";
import type { AppProps } from "./appProps";

type Section = "home" | "desktop" | "mobile" | "library";
type RankTab = "desktop" | "mobile";

/** 按屏幕宽度自动分流：小屏走手机版，大屏走桌面版（豌豆荚式应用商店布局）。 */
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
  const [section, setSection] = useState<Section>("home");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [rankTab, setRankTab] = useState<RankTab>("desktop");
  const cfg = config ?? DEFAULT_STOREFRONT_CONFIG;

  if (loading) {
    return (
      <div className="loading">
        <span className="spinner" />
        <p>正在加载游戏…</p>
      </div>
    );
  }

  if (error || !catalog) {
    return (
      <div className="loading">
        <div className="alert-error">{error ?? "目录加载失败"}</div>
      </div>
    );
  }

  const desktop = catalog.games.filter((g) => g.platform === "desktop");
  const mobile = catalog.games.filter((g) => g.platform === "mobile");
  const installedCount = Object.keys(installed).length;
  const featured = desktop.find((g) => g.featured) ?? desktop[0];
  const picks = featured
    ? [featured, ...desktop.filter((g) => g.id !== featured.id)].slice(0, 12)
    : desktop.slice(0, 12);
  const q = query.trim();
  const results = q ? filterGames(catalog.games, q) : [];
  const groupFiltered = group ? desktop.filter((g) => g.group === group) : desktop;
  const rankList = (rankTab === "desktop" ? desktop : mobile).slice(0, 12);

  const heroAction = featured
    ? primaryAction({
        game: featured,
        installed: installed[featured.id],
        webHosted,
        onPlayHosted,
        onInstall,
        onLaunch,
        onOpenOnline,
      })
    : null;
  const heroLabel = heroAction ? (heroAction.label === "下载" ? "下载到本机" : heroAction.label) : "";

  const navItems: { key: Section; label: string }[] = [
    { key: "home", label: "首页" },
    { key: "desktop", label: "网页游戏" },
    { key: "mobile", label: "手机端" },
    { key: "library", label: installedCount ? `我的库（${installedCount}）` : "我的库" },
  ];

  const goSection = (key: Section) => {
    setSection(key);
    setQuery("");
    window.scrollTo({ top: 0 });
  };

  const renderAllDesktop = () => (
    <>
      <div className="chips" role="tablist" aria-label="游戏分组">
        <button
          type="button"
          className={`chip${group === "" ? " is-active" : ""}`}
          onClick={() => setGroup("")}
        >
          全部（{desktop.length}）
        </button>
        {catalog.groups.map((g) => (
          <button
            type="button"
            key={g.code}
            className={`chip${group === g.code ? " is-active" : ""}`}
            onClick={() => setGroup(g.code)}
          >
            {g.label}（{g.count}）
          </button>
        ))}
      </div>
      <div className="tile-grid">
        {groupFiltered.map((g) => (
          <GameTile
            key={g.id}
            game={g}
            baseUrl={gamesBase}
            installed={installed[g.id]}
            progress={progress[g.id]}
            webHosted={webHosted}
            onPlayHosted={onPlayHosted}
            onInstall={onInstall}
            onLaunch={onLaunch}
            onOpenOnline={onOpenOnline}
          />
        ))}
      </div>
    </>
  );

  const renderRows = (list: typeof catalog.games) => (
    <div className="row-list">
      {list.map((g, i) => (
        <GameRow
          key={g.id}
          game={g}
          baseUrl={gamesBase}
          rank={list.length > 3 ? i + 1 : undefined}
          installed={installed[g.id]}
          progress={progress[g.id]}
          webHosted={webHosted}
          onPlayHosted={onPlayHosted}
          onInstall={onInstall}
          onLaunch={onLaunch}
          onUninstall={onUninstall}
          onOpenOnline={onOpenOnline}
        />
      ))}
    </div>
  );

  return (
    <div className="wdj-app">
      <header className="wdj-header">
        <div className="wdj-header__inner">
          <button type="button" className="brand" onClick={() => goSection("home")} aria-label="回到首页">
            <LogoMark />
            <span className="brand__name">{cfg.site_title}</span>
          </button>
          <div className="search">
            <SearchIcon size={17} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索游戏名称、简介或分类…"
              aria-label="搜索游戏"
            />
            {query ? (
              <button type="button" className="search__clear" onClick={() => setQuery("")} aria-label="清空搜索">
                <CloseIcon size={13} />
              </button>
            ) : null}
          </div>
          {webHosted ? (
            <a className="avatar" href="/admin" title="管理端">
              管
            </a>
          ) : (
            <span className="avatar avatar--ghost" title={cfg.site_en}>
              盒
            </span>
          )}
        </div>
        <nav className="wdj-nav" aria-label="主导航">
          <div className="wdj-nav__inner">
            {navItems.map((item) => (
              <button
                type="button"
                key={item.key}
                className={`wdj-nav__item${!q && section === item.key ? " is-active" : ""}`}
                onClick={() => goSection(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </nav>
      </header>

      <main className="wdj-main">
        {q ? (
          <section className="sec">
            <div className="sec__head">
              <h2 className="sec__title">搜索「{q}」</h2>
              <span className="sec__extra">共 {results.length} 款</span>
            </div>
            {results.length === 0 ? (
              <div className="empty">
                <p>没有找到相关游戏，换个关键词试试</p>
                <button type="button" className="wdj-btn wdj-btn--md" onClick={() => setQuery("")}>
                  清空搜索
                </button>
              </div>
            ) : (
              renderRows(results)
            )}
          </section>
        ) : section === "home" ? (
          <>
            {featured && heroAction && (
              <section className="hero">
                <div className="hero__art" aria-hidden="true">
                  <div className="hero__glow" />
                  <div className="phone">
                    <div className="phone__screen">
                      <div className="phone__bar">
                        <i />
                        <i />
                        <i />
                      </div>
                      <div className="phone__featured">
                        <GameIcon game={featured} baseUrl={gamesBase} size={64} />
                        <strong>{featured.display_name}</strong>
                        <span>{(featured.size_kb / 1024).toFixed(1)} MB</span>
                      </div>
                      <div className="phone__grid">
                        {desktop
                          .filter((g) => g.id !== featured.id)
                          .slice(0, 4)
                          .map((g) => (
                            <div className="phone__app" key={g.id}>
                              <GameIcon game={g} baseUrl={gamesBase} size={42} />
                              <span>{g.display_name}</span>
                            </div>
                          ))}
                      </div>
                    </div>
                  </div>
                  <div className="hero__float">
                    <GameIcon game={featured} baseUrl={gamesBase} size={36} />
                    <div>
                      <strong>今日头条</strong>
                      <span>{featured.group_label}</span>
                    </div>
                  </div>
                </div>
                <div className="hero__copy">
                  <div className="hero__kicker">{cfg.site_kicker}</div>
                  <h1 className="hero__title">
                    在这里找到
                    <br />
                    好玩的游戏
                  </h1>
                  <p className="hero__sub">{cfg.banner}</p>
                  <div className="hero__stats">
                    <div>
                      <strong>{catalog.counts.total}</strong>
                      <span>款游戏</span>
                    </div>
                    <div>
                      <strong>{catalog.counts.desktop}</strong>
                      <span>网页游戏</span>
                    </div>
                    <div>
                      <strong>{catalog.counts.mobile}</strong>
                      <span>手机端</span>
                    </div>
                  </div>
                  <div className="hero__actions">
                    <button
                      type="button"
                      className="wdj-btn wdj-btn--lg"
                      onClick={heroAction.run}
                      disabled={heroAction.disabled}
                    >
                      <PlayIcon size={15} />
                      {heroLabel}
                    </button>
                    <button
                      type="button"
                      className="wdj-btn wdj-btn--ghost wdj-btn--lg"
                      onClick={() => goSection("desktop")}
                    >
                      浏览全部游戏
                    </button>
                  </div>
                </div>
              </section>
            )}

            <section className="sec">
              <div className="sec__head">
                <h2 className="sec__title">编辑推荐</h2>
                <button type="button" className="sec__more" onClick={() => goSection("desktop")}>
                  更多
                </button>
              </div>
              <div className="tile-grid">
                {picks.map((g) => (
                  <GameTile
                    key={g.id}
                    game={g}
                    baseUrl={gamesBase}
                    installed={installed[g.id]}
                    progress={progress[g.id]}
                    webHosted={webHosted}
                    onPlayHosted={onPlayHosted}
                    onInstall={onInstall}
                    onLaunch={onLaunch}
                    onOpenOnline={onOpenOnline}
                  />
                ))}
              </div>
            </section>

            <section className="sec">
              <div className="sec__head">
                <div className="sec__tabs">
                  <button
                    type="button"
                    className={`sec__tab${rankTab === "desktop" ? " is-active" : ""}`}
                    onClick={() => setRankTab("desktop")}
                  >
                    网页游戏榜
                  </button>
                  <button
                    type="button"
                    className={`sec__tab${rankTab === "mobile" ? " is-active" : ""}`}
                    onClick={() => setRankTab("mobile")}
                  >
                    手机端榜
                  </button>
                </div>
                <button
                  type="button"
                  className="sec__more"
                  onClick={() => goSection(rankTab === "desktop" ? "desktop" : "mobile")}
                >
                  更多
                </button>
              </div>
              <div className="tile-grid tile-grid--rank">
                {rankList.map((g, i) => (
                  <GameTile
                    key={g.id}
                    game={g}
                    baseUrl={gamesBase}
                    rank={i + 1}
                    meta={
                      g.platform === "desktop"
                        ? `${(g.size_kb / 1024).toFixed(1)} MB`
                        : "手机端 · 仓库链接"
                    }
                    installed={installed[g.id]}
                    progress={progress[g.id]}
                    webHosted={webHosted}
                    onPlayHosted={onPlayHosted}
                    onInstall={onInstall}
                    onLaunch={onLaunch}
                    onOpenOnline={onOpenOnline}
                  />
                ))}
              </div>
            </section>

            <section className="sec">
              <div className="sec__head">
                <h2 className="sec__title">全部网页游戏</h2>
                <span className="sec__extra">{desktop.length} 款</span>
              </div>
              {renderAllDesktop()}
            </section>
          </>
        ) : section === "desktop" ? (
          <section className="sec sec--page">
            <div className="sec__head">
              <h2 className="sec__title">网页游戏</h2>
              <span className="sec__extra">共 {desktop.length} 款</span>
            </div>
            {renderAllDesktop()}
          </section>
        ) : section === "mobile" ? (
          <section className="sec sec--page">
            <div className="sec__head">
              <h2 className="sec__title">手机端</h2>
              <span className="sec__extra">共 {mobile.length} 款</span>
            </div>
            <p className="notice">
              手机端（iOS / Android）专属游戏没有网页产物，这里只做陈列与取用 —— 点「仓库链接」到浏览器里查看仓库与安装说明。
            </p>
            {mobile.length ? (
              renderRows(mobile)
            ) : (
              <div className="empty">暂时没有手机端游戏</div>
            )}
          </section>
        ) : (
          <section className="sec sec--page">
            <div className="sec__head">
              <h2 className="sec__title">我的库</h2>
              <span className="sec__extra">已装 {installedCount} 款</span>
            </div>
            {installedCount === 0 ? (
              <div className="empty">
                <p>本机还没装任何游戏 —— 去首页挑一款下载</p>
                <button type="button" className="wdj-btn wdj-btn--md" onClick={() => goSection("home")}>
                  去首页看看
                </button>
              </div>
            ) : (
              renderRows(desktop.filter((g) => installed[g.id]))
            )}
          </section>
        )}
      </main>

      <footer className="wdj-footer">
        {cfg.site_title} · {cfg.site_en}
        <br />
        共 {catalog.counts.total} 款游戏 · 网页 {catalog.counts.desktop} 款 · 手机端 {catalog.counts.mobile} 款
      </footer>
    </div>
  );
}
