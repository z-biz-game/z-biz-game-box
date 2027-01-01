import { useEffect, useState } from "react";

import { DEFAULT_STOREFRONT_CONFIG } from "./storefront";
import { filterGames } from "./search";
import { primaryAction } from "./gameAction";
import { useBox } from "./store";
import { useRoute } from "./useRoute";
import { storyTheme } from "./storyTheme";
import { useViewMode } from "./useViewMode";
import { MobileApp } from "./MobileApp";
import { GameDetail } from "./components/GameDetail";
import { GameRow } from "./components/GameRow";
import { GameTile } from "./components/GameTile";
import { GameIcon } from "./components/GameIcon";
import {
  ChevronLeftIcon,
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
  const [heroIndex, setHeroIndex] = useState(0);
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
  const groupStats = catalog.groups
    .map((g) => {
      const games = catalog.games.filter((x) => x.group === g.code);
      const desktopCount = games.filter((x) => x.platform === "desktop").length;
      const mobileCount = games.length - desktopCount;
      return { ...g, count: games.length, desktopCount, mobileCount, games };
    })
    .filter((g) => g.count > 0);
  const desktopGroups = groupStats.filter((g) => g.desktopCount > 0);
  const installedCount = Object.keys(installed).length;
  const featuredList = desktop.filter((g) => g.featured);
  const heroSlides = featuredList.length ? featuredList : desktop.slice(0, 1);
  const heroGame = heroSlides[heroIndex % Math.max(1, heroSlides.length)];
  const picksPool = heroGame ? [heroGame, ...desktop.filter((g) => g.id !== heroGame.id)] : desktop;
  const picks = Array.from({ length: Math.min(12, picksPool.length) }, (_, i) => picksPool[(i + picksOffset) % picksPool.length]);
  const rankList = (rankTab === "desktop" ? desktop : mobile).slice(0, 8);
  const activeGroup = route.name === "desktop" ? route.group : "";
  const groupFiltered = activeGroup ? desktop.filter((g) => g.group === activeGroup) : desktop;
  const searchQuery = route.name === "search" ? route.query.trim() : "";
  const results = searchQuery ? filterGames(catalog.games, searchQuery) : [];
  const detailGame = route.name === "app" ? catalog.games.find((g) => g.id === route.id) : undefined;
  const category = route.name === "category" ? groupStats.find((g) => g.code === route.code) : undefined;
  const storyGroups = desktopGroups.slice(0, 2);

  const heroAction = heroGame
    ? primaryAction({
        game: heroGame,
        installed: installed[heroGame.id],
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
  const openCategory = (code: string) => {
    navigate(`/category/${encodeURIComponent(code)}`);
    window.scrollTo({ top: 0 });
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

  const renderCategoryCards = () => (
    <div className="cat-grid">
      {groupStats.map((g) => (
        <button type="button" key={g.code} className="cat-card" onClick={() => openCategory(g.code)}>
          <div className="cat-card__icons">
            {g.games.slice(0, 3).map((game) => (
              <GameIcon key={game.id} game={game} baseUrl={gamesBase} size={38} />
            ))}
          </div>
          <strong>{g.label}</strong>
          <span>{g.count} 款游戏</span>
          <em>
            {g.desktopCount > 0 && g.mobileCount > 0
              ? `网页 ${g.desktopCount} · 手机 ${g.mobileCount}`
              : g.desktopCount > 0
                ? "网页游戏"
                : "手机端"}
          </em>
        </button>
      ))}
    </div>
  );

  const renderStoryCard = (g: GameEntry, index: number) => (
    <button
      type="button"
      key={g.id}
      className="story-card"
      style={{ background: storyTheme(g.id, index) }}
      onClick={() => runOnDetail(g)}
    >
      <div className="story-card__top">
        <GameIcon game={g} baseUrl={gamesBase} size={54} />
        <span className="story-card__kicker">{g.featured ? "本周精选" : g.group_label}</span>
      </div>
      <h3>{g.display_name}</h3>
      <p>{g.summary || "暂无简介"}</p>
      <span className="story-card__foot">
        查看详情
        <ChevronRightIcon size={14} />
      </span>
    </button>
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
              onOpenCategory={openCategory}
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
                <div className="search-suggest">
                  <h3>热门搜索</h3>
                  <div className="chips">
                    {groupStats.map((g) => (
                      <button type="button" key={g.code} className="chip" onClick={() => onSearchChange(g.label)}>
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="search-suggest">
                  <h3>分类浏览</h3>
                  {renderCategoryCards()}
                </div>
                <div className="search-suggest">
                  <h3>热门游戏</h3>
                  {renderRows(desktop.slice(0, 5))}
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
            {heroGame && heroAction ? (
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
                        <GameIcon game={heroGame} baseUrl={gamesBase} size={64} />
                        <strong>{heroGame.display_name}</strong>
                        <span>{(heroGame.size_kb / 1024).toFixed(1)} MB</span>
                      </div>
                      <div className="phone__grid">
                        {desktop
                          .filter((g) => g.id !== heroGame.id)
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
                    <GameIcon game={heroGame} baseUrl={gamesBase} size={36} />
                    <div>
                      <strong>今日头条</strong>
                      <span>{heroGame.group_label}</span>
                    </div>
                  </div>
                </div>
                <div className="hero__copy">
                  <div className="hero__kicker">
                    本周精选
                    {heroSlides.length > 1 ? ` · ${(heroIndex % heroSlides.length) + 1}/${heroSlides.length}` : ""}
                  </div>
                  <h1 className="hero__title">{heroGame.display_name}</h1>
                  <p className="hero__sub">{heroGame.summary || cfg.banner}</p>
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
                      onClick={() => runOnDetail(heroGame)}
                    >
                      查看详情
                    </button>
                    {heroSlides.length > 1 ? (
                      <div className="hero__nav">
                        <button
                          type="button"
                          className="hero__arrow"
                          aria-label="上一款精选"
                          onClick={() => setHeroIndex((i) => (i - 1 + heroSlides.length) % heroSlides.length)}
                        >
                          <ChevronLeftIcon size={16} />
                        </button>
                        <div className="hero__dots">
                          {heroSlides.map((g, i) => (
                            <button
                              key={g.id}
                              type="button"
                              className={`hero__dot${i === heroIndex % heroSlides.length ? " is-active" : ""}`}
                              aria-label={`第 ${i + 1} 款精选：${g.display_name}`}
                              onClick={() => setHeroIndex(i)}
                            />
                          ))}
                        </div>
                        <button
                          type="button"
                          className="hero__arrow"
                          aria-label="下一款精选"
                          onClick={() => setHeroIndex((i) => (i + 1) % heroSlides.length)}
                        >
                          <ChevronRightIcon size={16} />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </section>
            ) : null}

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
                <h2 className="sec__title">分类浏览</h2>
                <span className="sec__extra">{groupStats.length} 个分类</span>
              </div>
              {renderCategoryCards()}
            </section>

            {storyGroups.length ? (
              <section className="sec">
                <div className="sec__head">
                  <h2 className="sec__title">分类精选</h2>
                  <span className="sec__extra">按分类挑几款值得玩的</span>
                </div>
                {storyGroups.map((g, gi) => (
                  <div className="story-block" key={g.code}>
                    <div className="story-block__head">
                      <h3>{g.label}</h3>
                      <button type="button" className="sec__more" onClick={() => openCategory(g.code)}>
                        全部 {g.count} 款
                      </button>
                    </div>
                    <div className="story-grid">
                      {g.games.slice(0, 4).map((game, i) => renderStoryCard(game, gi * 4 + i))}
                    </div>
                  </div>
                ))}
              </section>
            ) : null}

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
              <div className="row-list row-list--grid">
                {rankList.map((g, i) => (
                  <GameRow
                    key={g.id}
                    game={g}
                    baseUrl={gamesBase}
                    rank={i + 1}
                    iconSize={58}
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
            </section>

            {mobile.length ? (
              <section className="sec">
                <div className="sec__head">
                  <h2 className="sec__title">手机端应用</h2>
                  <button type="button" className="sec__more" onClick={() => goSection("mobile")}>
                    全部 {mobile.length} 款
                  </button>
                </div>
                <div className="tile-grid">
                  {mobile.slice(0, 6).map((g) => (
                    <GameTile
                      key={g.id}
                      game={g}
                      baseUrl={gamesBase}
                      meta="手机端 · 仓库链接"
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
            ) : null}
          </>
        ) : route.name === "category" ? (
          <section className="sec sec--page">
            <div className="sec__head">
              <h2 className="sec__title">{category ? category.label : "分类浏览"}</h2>
              <span className="sec__extra">{category ? `共 ${category.count} 款` : ""}</span>
            </div>
            {!category ? (
              <div className="empty">
                <p>没有找到这个分类</p>
                <button type="button" className="wdj-btn wdj-btn--md" onClick={() => goSection("home")}>
                  回到首页
                </button>
              </div>
            ) : (
              <>
                <p className="cat-intro">
                  {category.desktopCount > 0 && category.mobileCount > 0
                    ? `网页游戏 ${category.desktopCount} 款 · 手机端 ${category.mobileCount} 款`
                    : category.desktopCount > 0
                      ? `网页游戏 ${category.desktopCount} 款，点开即玩`
                      : `手机端游戏 ${category.mobileCount} 款（iOS / Android），点详情查看仓库与安装说明`}
                </p>
                {category.desktopCount > 0 ? (
                  <>
                    <div className="subhead">
                      <h3>网页游戏</h3>
                      <span>{category.desktopCount} 款</span>
                    </div>
                    <div className="tile-grid">
                      {category.games
                        .filter((g) => g.platform === "desktop")
                        .map((g) => (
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
                  </>
                ) : null}
                {category.mobileCount > 0 ? (
                  <>
                    <div className="subhead">
                      <h3>手机端</h3>
                      <span>{category.mobileCount} 款</span>
                    </div>
                    {renderRows(category.games.filter((g) => g.platform === "mobile"))}
                  </>
                ) : null}
              </>
            )}
          </section>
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
                  {g.label}（{g.desktopCount}）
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
