import { useState } from "react";

import { DEFAULT_STOREFRONT_CONFIG } from "./storefront";
import { filterGames } from "./search";
import { primaryAction } from "./gameAction";
import { useBox } from "./store";
import { GameRow } from "./components/GameRow";
import { GameTile } from "./components/GameTile";
import { GameIcon } from "./components/GameIcon";
import { CloseIcon, HomeIcon, LibraryIcon, LogoMark, PhoneIcon, PlayIcon, SearchIcon } from "./components/icons";
import type { AppProps } from "./appProps";

type MobileTab = "home" | "mobile" | "library";

/** 手机版：小屏自动切换，豌豆荚式白色底 + 绿色主色，单栏图标与列表 + 底部标签栏。 */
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
  const [tab, setTab] = useState<MobileTab>("home");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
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
  const showLibrary = !webHosted || installedCount > 0;
  const activeTab: MobileTab = tab === "library" && !showLibrary ? "home" : tab;
  const featured = desktop.find((g) => g.featured) ?? desktop[0];
  const picks = featured
    ? [featured, ...desktop.filter((g) => g.id !== featured.id)].slice(0, 9)
    : desktop.slice(0, 9);
  const q = query.trim();
  const results = q ? filterGames(catalog.games, q) : [];
  const groupFiltered = group ? desktop.filter((g) => g.group === group) : desktop;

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

  const renderRows = (list: typeof catalog.games) => (
    <div className="row-list">
      {list.map((g, i) => (
        <GameRow
          key={g.id}
          game={g}
          baseUrl={gamesBase}
          rank={list.length > 3 ? i + 1 : undefined}
          iconSize={58}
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
    <div className="m-app">
      <header className="m-header">
        <button
          type="button"
          className="brand brand--m"
          onClick={() => {
            setTab("home");
            setQuery("");
            window.scrollTo({ top: 0 });
          }}
          aria-label="回到首页"
        >
          <LogoMark />
          <span className="brand__name">{cfg.site_title}</span>
        </button>
        <div className="search search--m">
          <SearchIcon size={16} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索游戏"
            aria-label="搜索游戏"
          />
          {query ? (
            <button type="button" className="search__clear" onClick={() => setQuery("")} aria-label="清空搜索">
              <CloseIcon size={12} />
            </button>
          ) : null}
        </div>
        {webHosted ? (
          <a className="avatar avatar--sm" href="/admin" title="管理端">
            管
          </a>
        ) : null}
      </header>

      <main className="m-main">
        {q ? (
          <section className="m-sec">
            <div className="m-sec__head">
              <h2>搜索「{q}」</h2>
              <span>共 {results.length} 款</span>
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
        ) : activeTab === "home" ? (
          <>
            {featured && heroAction && (
              <section className="m-hero">
                <div className="m-hero__head">
                  <GameIcon game={featured} baseUrl={gamesBase} size={72} />
                  <div className="m-hero__text">
                    <span className="m-hero__kicker">{cfg.site_kicker}</span>
                    <h1>{featured.display_name}</h1>
                    <p>{featured.summary || cfg.banner}</p>
                  </div>
                </div>
                <div className="m-hero__meta">
                  {featured.group_label} · {(featured.size_kb / 1024).toFixed(1)} MB
                </div>
                <div className="m-hero__actions">
                  <button
                    type="button"
                    className="wdj-btn wdj-btn--md"
                    onClick={heroAction.run}
                    disabled={heroAction.disabled}
                  >
                    <PlayIcon size={13} />
                    {heroLabel}
                  </button>
                  <button
                    type="button"
                    className="wdj-btn wdj-btn--ghost wdj-btn--md"
                    onClick={() => onOpenOnline(featured)}
                  >
                    在线试玩
                  </button>
                </div>
                {progress[featured.id] ? (
                  <div className="lead__progress">
                    {progress[featured.id].phase} {progress[featured.id].pct}%
                  </div>
                ) : null}
              </section>
            )}

            <section className="m-sec">
              <div className="m-sec__head">
                <h2>编辑推荐</h2>
                <span>{picks.length} 款</span>
              </div>
              <div className="tile-grid tile-grid--m">
                {picks.map((g) => (
                  <GameTile
                    key={g.id}
                    game={g}
                    baseUrl={gamesBase}
                    iconSize={68}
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

            <section className="m-sec">
              <div className="m-sec__head">
                <h2>全部网页游戏</h2>
                <span>{desktop.length} 款</span>
              </div>
              <div className="chips chips--m" role="tablist" aria-label="游戏分组">
                <button
                  type="button"
                  className={`chip${group === "" ? " is-active" : ""}`}
                  onClick={() => setGroup("")}
                >
                  全部
                </button>
                {catalog.groups.map((g) => (
                  <button
                    type="button"
                    key={g.code}
                    className={`chip${group === g.code ? " is-active" : ""}`}
                    onClick={() => setGroup(g.code)}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
              {renderRows(groupFiltered)}
            </section>
          </>
        ) : activeTab === "mobile" ? (
          <section className="m-sec">
            <div className="m-sec__head">
              <h2>手机端</h2>
              <span>共 {mobile.length} 款</span>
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
          <section className="m-sec">
            <div className="m-sec__head">
              <h2>我的库</h2>
              <span>已装 {installedCount} 款</span>
            </div>
            {installedCount === 0 ? (
              <div className="empty">
                <p>本机还没装任何游戏 —— 去首页挑一款下载</p>
                <button
                  type="button"
                  className="wdj-btn wdj-btn--md"
                  onClick={() => {
                    setTab("home");
                    window.scrollTo({ top: 0 });
                  }}
                >
                  去首页看看
                </button>
              </div>
            ) : (
              renderRows(desktop.filter((g) => installed[g.id]))
            )}
          </section>
        )}
      </main>

      <footer className="wdj-footer wdj-footer--m">
        {cfg.site_title} · 共 {catalog.counts.total} 款游戏 · 网页 {catalog.counts.desktop} · 手机端{" "}
        {catalog.counts.mobile}
      </footer>

      <nav className="m-tabbar" aria-label="主导航">
        <button
          type="button"
          className={`m-tabbar__item${!q && activeTab === "home" ? " is-active" : ""}`}
          aria-current={!q && activeTab === "home" ? "page" : undefined}
          onClick={() => {
            setTab("home");
            setQuery("");
            window.scrollTo({ top: 0 });
          }}
        >
          <HomeIcon />
          <span>首页</span>
        </button>
        <button
          type="button"
          className={`m-tabbar__item${!q && activeTab === "mobile" ? " is-active" : ""}`}
          aria-current={!q && activeTab === "mobile" ? "page" : undefined}
          onClick={() => {
            setTab("mobile");
            setQuery("");
            window.scrollTo({ top: 0 });
          }}
        >
          <PhoneIcon />
          <span>手机端（{mobile.length}）</span>
        </button>
        {showLibrary && (
          <button
            type="button"
            className={`m-tabbar__item${!q && activeTab === "library" ? " is-active" : ""}`}
            aria-current={!q && activeTab === "library" ? "page" : undefined}
            onClick={() => {
              setTab("library");
              setQuery("");
              window.scrollTo({ top: 0 });
            }}
          >
            <LibraryIcon />
            <span>我的库（{installedCount}）</span>
          </button>
        )}
      </nav>
    </div>
  );
}
