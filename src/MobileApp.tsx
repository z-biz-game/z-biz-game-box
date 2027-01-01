import { useEffect, useState, type ReactNode } from "react";

import { DEFAULT_STOREFRONT_CONFIG } from "./storefront";
import { filterGames } from "./search";
import { primaryAction } from "./gameAction";
import { useBox } from "./store";
import { GameDetail } from "./components/GameDetail";
import { GameRow } from "./components/GameRow";
import { GameTile } from "./components/GameTile";
import { GameIcon } from "./components/GameIcon";
import {
  ChevronRightIcon,
  CloseIcon,
  GridIcon,
  HomeIcon,
  LibraryIcon,
  LogoMark,
  PhoneIcon,
  PlayIcon,
  SearchIcon,
} from "./components/icons";
import type { AppProps } from "./appProps";
import type { RouteNav } from "./router";
import type { GameEntry } from "./types";

type MobileTab = "home" | "desktop" | "mobile" | "library";
const PAGE_SIZE = 24;

/** 手机版：小屏自动切换；首页只放精选与入口，浏览页分页加载，点卡片进详情页。 */
export function MobileApp({
  webHosted,
  gamesBase,
  onPlayHosted,
  onInstall,
  onLaunch,
  onUninstall,
  onOpenOnline,
  route,
  navigate,
}: AppProps & RouteNav) {
  const { catalog, config, installed, progress, loading, error } = useBox();
  const [searchText, setSearchText] = useState(route.name === "search" ? route.query : "");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const cfg = config ?? DEFAULT_STOREFRONT_CONFIG;
  const routeQuery = route.name === "search" ? route.query : "";
  const activeGroup = route.name === "desktop" ? route.group : "";

  useEffect(() => {
    if (route.name === "search") setSearchText(route.query);
    else if (route.name !== "app") setSearchText("");
  }, [route.name, routeQuery]);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [route.name, activeGroup]);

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
  const showLibrary = !webHosted || installedCount > 0;
  const featured = desktop.find((g) => g.featured) ?? desktop[0];
  const picks = featured ? [featured, ...desktop.filter((g) => g.id !== featured.id)].slice(0, 9) : desktop.slice(0, 9);
  const groupFiltered = activeGroup ? desktop.filter((g) => g.group === activeGroup) : desktop;
  const searchQuery = route.name === "search" ? route.query.trim() : "";
  const results = searchQuery ? filterGames(catalog.games, searchQuery) : [];
  const detailGame = route.name === "app" ? catalog.games.find((g) => g.id === route.id) : undefined;

  const openDetail = (g: GameEntry) => {
    const prev = (window.history.state as Record<string, unknown> | null) ?? {};
    window.history.replaceState({ ...prev, scrollY: window.scrollY }, "");
    navigate(`/app/${encodeURIComponent(g.id)}`, { state: { boxDetail: true } });
  };
  const goSection = (name: MobileTab) => {
    navigate(name === "home" ? "/" : name === "desktop" ? "/browse/desktop" : name === "mobile" ? "/browse/mobile" : "/library");
    window.scrollTo({ top: 0 });
  };
  const goBack = () => {
    const st = window.history.state as { boxDetail?: boolean } | null;
    if (st?.boxDetail) window.history.back();
    else navigate("/");
  };
  const onSearchChange = (value: string) => {
    setSearchText(value);
    const q = value.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : "/search", { replace: route.name === "search" });
  };
  const setGroup = (code: string) => {
    navigate(code ? `/browse/desktop?group=${encodeURIComponent(code)}` : "/browse/desktop", { replace: true });
  };

  if (route.name === "app") {
    return (
      <div className="m-app m-app--detail">
        {detailGame ? (
          <GameDetail
            game={detailGame}
            catalog={catalog}
            compact
            webHosted={webHosted}
            gamesBase={gamesBase}
            onBack={goBack}
            onOpenDetail={openDetail}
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
        )}
      </div>
    );
  }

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
  const activeTab: MobileTab | null =
    route.name === "home" || route.name === "desktop" || route.name === "mobile" || route.name === "library"
      ? route.name
      : null;

  const renderRows = (list: GameEntry[], showRank = true) => (
    <div className="row-list">
      {list.map((g, i) => (
        <GameRow
          key={g.id}
          game={g}
          baseUrl={gamesBase}
          rank={showRank && list.length > 3 ? i + 1 : undefined}
          iconSize={58}
          installed={installed[g.id]}
          progress={progress[g.id]}
          webHosted={webHosted}
          onOpenDetail={openDetail}
          onPlayHosted={onPlayHosted}
          onInstall={onInstall}
          onLaunch={onLaunch}
          onUninstall={onUninstall}
          onOpenOnline={onOpenOnline}
        />
      ))}
    </div>
  );

  const renderCategoryCards = () => (
    <div className="cat-grid cat-grid--m">
      {desktopGroups.map((g) => {
        const sample = desktop.filter((x) => x.group === g.code).slice(0, 2);
        return (
          <button
            type="button"
            key={g.code}
            className="cat-card cat-card--m"
            onClick={() => navigate(`/browse/desktop?group=${encodeURIComponent(g.code)}`)}
          >
            <div className="cat-card__icons">
              {sample.map((game) => (
                <GameIcon key={game.id} game={game} baseUrl={gamesBase} size={36} />
              ))}
            </div>
            <div className="cat-card__body">
              <strong>{g.label}</strong>
              <span>{g.count} 款游戏</span>
            </div>
            <ChevronRightIcon size={16} />
          </button>
        );
      })}
    </div>
  );

  const tabItems: { key: MobileTab; label: string; icon: ReactNode }[] = [
    { key: "home", label: "首页", icon: <HomeIcon size={21} /> },
    { key: "desktop", label: "网页游戏", icon: <GridIcon size={21} /> },
    { key: "mobile", label: "手机端", icon: <PhoneIcon size={21} /> },
  ];
  if (showLibrary) tabItems.push({ key: "library", label: "我的库", icon: <LibraryIcon size={21} /> });

  const restGroup = groupFiltered.slice(visible);

  return (
    <div className="m-app">
      <header className="m-header">
        <button type="button" className="brand brand--m" onClick={() => goSection("home")} aria-label="回到首页">
          <LogoMark />
          <span className="brand__name">{cfg.site_title}</span>
        </button>
        <div className="search search--m">
          <SearchIcon size={16} />
          <input
            type="search"
            value={searchText}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onSearchChange("");
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            placeholder="搜索游戏"
            aria-label="搜索游戏"
          />
          {searchText ? (
            <button type="button" className="search__clear" onClick={() => onSearchChange("")} aria-label="清空搜索">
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
        {route.name === "search" ? (
          <section className="m-sec">
            <div className="m-sec__head">
              <h2>{searchQuery ? `搜索「${searchQuery}」` : "搜索游戏"}</h2>
              <span>共 {results.length} 款</span>
            </div>
            {!searchQuery ? (
              <div className="search-blank">
                <p>输入游戏名称、简介或分类关键词，或按分组逛逛：</p>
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
                    onClick={() => openDetail(featured)}
                  >
                    查看详情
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
                    onOpenDetail={openDetail}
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
                <h2>热门榜</h2>
                <button type="button" className="sec__more" onClick={() => goSection("desktop")}>
                  更多
                </button>
              </div>
              {renderRows(desktop.slice(0, 6))}
            </section>

            <section className="m-sec">
              <div className="m-sec__head">
                <h2>分类浏览</h2>
                <span>{desktopGroups.length} 个分组</span>
              </div>
              {renderCategoryCards()}
              <button type="button" className="wdj-btn wdj-btn--ghost wdj-btn--md m-all-btn" onClick={() => goSection("desktop")}>
                查看全部网页游戏（{desktop.length} 款）
              </button>
            </section>
          </>
        ) : route.name === "desktop" ? (
          <section className="m-sec">
            <div className="m-sec__head">
              <h2>{activeGroup ? desktopGroups.find((g) => g.code === activeGroup)?.label ?? "网页游戏" : "网页游戏"}</h2>
              <span>共 {groupFiltered.length} 款</span>
            </div>
            <div className="chips chips--m" role="tablist" aria-label="游戏分组">
              <button type="button" className={`chip${activeGroup === "" ? " is-active" : ""}`} onClick={() => setGroup("")}>
                全部
              </button>
              {desktopGroups.map((g) => (
                <button
                  type="button"
                  key={g.code}
                  className={`chip${activeGroup === g.code ? " is-active" : ""}`}
                  onClick={() => setGroup(g.code)}
                >
                  {g.label}
                </button>
              ))}
            </div>
            {groupFiltered.length ? (
              <>
                {renderRows(groupFiltered.slice(0, visible))}
                {restGroup.length > 0 && (
                  <button type="button" className="wdj-btn wdj-btn--ghost wdj-btn--md load-more" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                    加载更多（还有 {restGroup.length} 款）
                  </button>
                )}
              </>
            ) : (
              <div className="empty">这个分组暂时没有游戏</div>
            )}
          </section>
        ) : route.name === "mobile" ? (
          <section className="m-sec">
            <div className="m-sec__head">
              <h2>手机端</h2>
              <span>共 {mobile.length} 款</span>
            </div>
            <p className="notice">
              手机端（iOS / Android）专属游戏没有网页产物，这里只做陈列与取用 —— 点开详情可看简介，再点「仓库链接」到浏览器里查看仓库与安装说明。
            </p>
            {mobile.length ? (
              <>
                {renderRows(mobile.slice(0, visible))}
                {mobile.length > visible && (
                  <button type="button" className="wdj-btn wdj-btn--ghost wdj-btn--md load-more" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                    加载更多（还有 {mobile.length - visible} 款）
                  </button>
                )}
              </>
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

      <footer className="wdj-footer wdj-footer--m">
        {cfg.site_title} · 共 {catalog.counts.total} 款游戏 · 网页 {catalog.counts.desktop} · 手机端
        {catalog.counts.mobile}
      </footer>

      <nav className="m-tabbar" aria-label="主导航">
        {tabItems.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`m-tabbar__item${activeTab === item.key ? " is-active" : ""}`}
            aria-current={activeTab === item.key ? "page" : undefined}
            onClick={() => goSection(item.key)}
          >
            {item.icon}
            <span>{item.key === "library" && installedCount ? `${item.label}（${installedCount}）` : item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
