import { useEffect, useState } from "react";

import { DEFAULT_STOREFRONT_CONFIG } from "./storefront";
import { filterGames } from "./search";
import { primaryAction } from "./gameAction";
import { useBox } from "./store";
import { useRoute } from "./useRoute";
import { useViewMode } from "./useViewMode";
import { MobileApp } from "./MobileApp";
import { GameDetail } from "./components/GameDetail";
import { GameRow } from "./components/GameRow";
import { GameTile } from "./components/GameTile";
import { GameIcon } from "./components/GameIcon";
import {
  ChevronRightIcon,
  CloseIcon,
  LogoMark,
  PlayIcon,
  RefreshIcon,
  SearchIcon,
} from "./components/icons";
import type { AppProps } from "./appProps";
import type { RouteNav } from "./router";
import type { GameEntry } from "./types";

type RankTab = "desktop" | "mobile";

/** 按屏幕宽度自动分流：小屏走手机版，大屏走桌面版；地址栏路由（/app/<id> 等）两端共用。 */
export function App(props: AppProps) {
  const mode = useViewMode();
  const nav = useRoute();
  if (mode === "mobile") return <MobileApp {...props} {...nav} />;
  return <DesktopApp {...props} {...nav} />;
}

type DesktopProps = AppProps & RouteNav;

function DesktopApp({
  webHosted,
  gamesBase,
  onPlayHosted,
  onInstall,
  onLaunch,
  onUninstall,
  onOpenOnline,
  route,
  navigate,
}: DesktopProps) {
  const { catalog, config, installed, progress, loading, error } = useBox();
  const [searchText, setSearchText] = useState(route.name === "search" ? route.query : "");
  const [rankTab, setRankTab] = useState<RankTab>("desktop");
  const [picksOffset, setPicksOffset] = useState(0);
  const cfg = config ?? DEFAULT_STOREFRONT_CONFIG;
  const routeQuery = route.name === "search" ? route.query : "";

  useEffect(() => {
    if (route.name === "search") setSearchText(route.query);
    else if (route.name !== "app") setSearchText("");
  }, [route.name, routeQuery]);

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
  const desktopGroups = catalog.groups
    .map((g) => ({ ...g, count: desktop.filter((x) => x.group === g.code).length }))
    .filter((g) => g.count > 0);
  const installedCount = Object.keys(installed).length;
  const featured = desktop.find((g) => g.featured) ?? desktop[0];
  const picksPool = featured ? [featured, ...desktop.filter((g) => g.id !== featured.id)] : desktop;
  const picks = Array.from({ length: Math.min(12, picksPool.length) }, (_, i) => picksPool[(i + picksOffset) % picksPool.length]);
  const rankList = (rankTab === "desktop" ? desktop : mobile).slice(0, 12);
  const activeGroup = route.name === "desktop" ? route.group : "";
  const groupFiltered = activeGroup ? desktop.filter((g) => g.group === activeGroup) : desktop;
  const searchQuery = route.name === "search" ? route.query.trim() : "";
  const results = searchQuery ? filterGames(catalog.games, searchQuery) : [];
  const detailGame = route.name === "app" ? catalog.games.find((g) => g.id === route.id) : undefined;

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

  const navItems: { key: "home" | "desktop" | "mobile" | "library"; label: string }[] = [
    { key: "home", label: "首页" },
    { key: "desktop", label: "网页游戏" },
    { key: "mobile", label: "手机端" },
    { key: "library", label: installedCount ? `我的库（${installedCount}）` : "我的库" },
  ];

  const runOnDetail = (g: GameEntry) => {
    const prev = (window.history.state as Record<string, unknown> | null) ?? {};
    window.history.replaceState({ ...prev, scrollY: window.scrollY }, "");
    navigate(`/app/${encodeURIComponent(g.id)}`, { state: { boxDetail: true } });
  };
  const goSection = (name: "home" | "desktop" | "mobile" | "library") => {
    navigate(name === "home" ? "/" : name === "desktop" ? "/browse/desktop" : name === "mobile" ? "/browse/mobile" : "/library");
    window.scrollTo({ top: 0 });
  };
  const goBack = () => {
    const st = window.history.state as { boxDetail?: boolean } | null;
    if (st?.boxDetail) window.history.back();
    else navigate("/");
  };
  const setGroup = (code: string) => {
    navigate(code ? `/browse/desktop?group=${encodeURIComponent(code)}` : "/browse/desktop", { replace: true });
  };
  const onSearchChange = (value: string) => {
    setSearchText(value);
    const q = value.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : "/search", { replace: route.name === "search" });
  };
  const isActive = (key: "home" | "desktop" | "mobile" | "library") => route.name === key;

  const renderRows = (list: GameEntry[]) => (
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
          onOpenDetail={runOnDetail}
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
              value={searchText}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") onSearchChange("");
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              placeholder="搜索游戏名称、简介或分类…"
              aria-label="搜索游戏"
            />
            {searchText ? (
              <button type="button" className="search__clear" onClick={() => onSearchChange("")} aria-label="清空搜索">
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
                className={`wdj-nav__item${route.name !== "search" && route.name !== "app" && isActive(item.key) ? " is-active" : ""}`}
                onClick={() => goSection(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </nav>
      </header>

      <main className={`wdj-main${route.name === "app" ? " wdj-main--detail" : ""}`}>
        {route.name === "app" ? (
          detailGame ? (
            <GameDetail
              game={detailGame}
              catalog={catalog}
              webHosted={webHosted}
              gamesBase={gamesBase}
              onBack={goBack}
              onOpenDetail={runOnDetail}
              onPlayHosted={onPlayHosted}
              onInstall={onInstall}
              onLaunch={onLaunch}
              onUninstall={onUninstall}
              onOpenOnline={onOpenOnline}
            />
          ) : (
            <div className="empty">
              <p>没有找到这款游戏，可能已下架或链接不对</p>
              <button type="button" className="wdj-btn wdj-btn--md" onClick={() => goSection("home")}>
                回到首页
              </button>
            </div>
          )
        ) : route.name === "search" ? (
          <section className="sec sec--page">
            <div className="sec__head">
              <h2 className="sec__title">{searchQuery ? `搜索「${searchQuery}」` : "搜索游戏"}</h2>
              <span className="sec__extra">共 {results.length} 款</span>
            </div>
            {!searchQuery ? (
              <div className="search-blank">
                <p>输入游戏名称、简介或分类关键词开始搜索，也可以按分组逛逛：</p>
                <div className="chips">
                  {desktopGroups.map((g) => (
                    <button
                      type="button"
                      key={g.code}
                      className="chip"
                      onClick={() => navigate(`/browse/desktop?group=${encodeURIComponent(g.code)}`)}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : results.length === 0 ? (
              <div className="empty">
                <p>没有找到相关游戏，换个关键词试试</p>
                <button type="button" className="wdj-btn wdj-btn--md" onClick={() => onSearchChange("")}>
                  清空搜索
                </button>
              </div>
            ) : (
              renderRows(results)
            )}
          </section>
        ) : route.name === "home" ? (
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
                      onClick={() => runOnDetail(featured)}
                    >
                      查看详情
                    </button>
                  </div>
                </div>
              </section>
            )}

            <section className="sec">
              <div className="sec__head">
                <h2 className="sec__title">编辑推荐</h2>
                <div className="sec__tools">
                  <button type="button" className="sec__more sec__more--icon" onClick={() => setPicksOffset((o) => o + 12)}>
                    <RefreshIcon size={14} />
                    换一换
                  </button>
                  <button type="button" className="sec__more" onClick={() => goSection("desktop")}>
                    更多
                  </button>
                </div>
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
                    onOpenDetail={runOnDetail}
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
                    onOpenDetail={runOnDetail}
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
                <h2 className="sec__title">分类浏览</h2>
                <button type="button" className="sec__more" onClick={() => goSection("desktop")}>
                  全部 {desktop.length} 款
                </button>
              </div>
              <div className="cat-grid">
                {desktopGroups.map((g) => {
                  const sample = desktop.filter((x) => x.group === g.code).slice(0, 3);
                  return (
                    <button
                      type="button"
                      key={g.code}
                      className="cat-card"
                      onClick={() => navigate(`/browse/desktop?group=${encodeURIComponent(g.code)}`)}
                    >
                      <div className="cat-card__icons">
                        {sample.map((game) => (
                          <GameIcon key={game.id} game={game} baseUrl={gamesBase} size={44} />
                        ))}
                      </div>
                      <div className="cat-card__body">
                        <strong>{g.label}</strong>
                        <span>{g.count} 款游戏</span>
                      </div>
                      <ChevronRightIcon size={18} />
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        ) : route.name === "desktop" ? (
          <section className="sec sec--page">
            <div className="sec__head">
              <h2 className="sec__title">{activeGroup ? desktopGroups.find((g) => g.code === activeGroup)?.label ?? "网页游戏" : "网页游戏"}</h2>
              <span className="sec__extra">共 {groupFiltered.length} 款</span>
            </div>
            <div className="chips" role="tablist" aria-label="游戏分组">
              <button type="button" className={`chip${activeGroup === "" ? " is-active" : ""}`} onClick={() => setGroup("")}>
                全部（{desktop.length}）
              </button>
              {desktopGroups.map((g) => (
                <button
                  type="button"
                  key={g.code}
                  className={`chip${activeGroup === g.code ? " is-active" : ""}`}
                  onClick={() => setGroup(g.code)}
                >
                  {g.label}（{g.count}）
                </button>
              ))}
            </div>
            {groupFiltered.length ? (
              <div className="tile-grid">
                {groupFiltered.map((g) => (
                  <GameTile
                    key={g.id}
                    game={g}
                    baseUrl={gamesBase}
                    installed={installed[g.id]}
                    progress={progress[g.id]}
                    webHosted={webHosted}
                    onOpenDetail={runOnDetail}
                    onPlayHosted={onPlayHosted}
                    onInstall={onInstall}
                    onLaunch={onLaunch}
                    onOpenOnline={onOpenOnline}
                  />
                ))}
              </div>
            ) : (
              <div className="empty">这个分组暂时没有游戏</div>
            )}
          </section>
        ) : route.name === "mobile" ? (
          <section className="sec sec--page">
            <div className="sec__head">
              <h2 className="sec__title">手机端</h2>
              <span className="sec__extra">共 {mobile.length} 款</span>
            </div>
            <p className="notice">
              手机端（iOS / Android）专属游戏没有网页产物，这里只做陈列与取用 —— 点开详情可看简介，再点「仓库链接」到浏览器里查看仓库与安装说明。
            </p>
            {mobile.length ? renderRows(mobile) : <div className="empty">暂时没有手机端游戏</div>}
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
