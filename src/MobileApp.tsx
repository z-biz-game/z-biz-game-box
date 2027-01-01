import { useEffect, useRef, useState, type ReactNode } from "react";

import { DEFAULT_STOREFRONT_CONFIG } from "./storefront";
import { storyTheme } from "./storyTheme";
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
  const [heroIdx, setHeroIdx] = useState(0);
  const heroTrackRef = useRef<HTMLDivElement>(null);
  const cfg = config ?? DEFAULT_STOREFRONT_CONFIG;
  const routeQuery = route.name === "search" ? route.query : "";
  const activeGroup = route.name === "desktop" ? route.group : "";
  const activeMobileGroup = route.name === "mobile" ? route.group : "";
  const routeKey = route.name === "category" ? route.code : activeGroup || activeMobileGroup;

  useEffect(() => {
    if (route.name === "search") setSearchText(route.query);
    else if (route.name !== "app") setSearchText("");
  }, [route.name, routeQuery]);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [route.name, routeKey]);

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
  const mobileGroups = groupStats.filter((g) => g.mobileCount > 0);
  const installedCount = Object.keys(installed).length;
  const showLibrary = !webHosted || installedCount > 0;
  const featuredList = desktop.filter((g) => g.featured);
  const heroSlides = featuredList.length ? featuredList : desktop.slice(0, 1);
  const picks = desktop.slice(0, 9);
  const storyPicks = [...heroSlides, ...desktop.filter((g) => !g.featured)].slice(0, 4);
  const groupFiltered = activeGroup ? desktop.filter((g) => g.group === activeGroup) : desktop;
  const mobileFiltered = activeMobileGroup ? mobile.filter((g) => g.group === activeMobileGroup) : mobile;
  const searchQuery = route.name === "search" ? route.query.trim() : "";
  const results = searchQuery ? filterGames(catalog.games, searchQuery) : [];
  const detailGame = route.name === "app" ? catalog.games.find((g) => g.id === route.id) : undefined;
  const category = route.name === "category" ? groupStats.find((g) => g.code === route.code) : undefined;

  const openDetail = (g: GameEntry) => {
    const prev = (window.history.state as Record<string, unknown> | null) ?? {};
    window.history.replaceState({ ...prev, scrollY: window.scrollY }, "");
    navigate(`/app/${encodeURIComponent(g.id)}`, { state: { boxDetail: true } });
  };
  const openCategory = (code: string) => {
    navigate(`/category/${encodeURIComponent(code)}`);
    window.scrollTo({ top: 0 });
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
  const setMobileGroup = (code: string) => {
    navigate(code ? `/browse/mobile?group=${encodeURIComponent(code)}` : "/browse/mobile", { replace: true });
  };
  const goHero = (i: number) => {
    const el = heroTrackRef.current;
    if (el) el.scrollTo({ left: el.clientWidth * i, behavior: "smooth" });
    setHeroIdx(i);
  };
  const onHeroScroll = () => {
    const el = heroTrackRef.current;
    if (!el || el.clientWidth === 0) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i >= 0 && i < heroSlides.length && i !== heroIdx) setHeroIdx(i);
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
        )}
      </div>
    );
  }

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
      {groupStats.map((g) => (
        <button type="button" key={g.code} className="cat-card" onClick={() => openCategory(g.code)}>
          <div className="cat-card__icons">
            {g.games.slice(0, 3).map((game) => (
              <GameIcon key={game.id} game={game} baseUrl={gamesBase} size={32} />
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
      className="story-card story-card--m"
      style={{ background: storyTheme(g.id, index) }}
      onClick={() => openDetail(g)}
    >
      <div className="story-card__top">
        <GameIcon game={g} baseUrl={gamesBase} size={44} />
        <span className="story-card__kicker">{g.featured ? "本周精选" : g.group_label}</span>
      </div>
      <h3>{g.display_name}</h3>
      <p>{g.summary || "暂无简介"}</p>
      <span className="story-card__foot">
        查看详情
        <ChevronRightIcon size={13} />
      </span>
    </button>
  );

  const tabItems: { key: MobileTab; label: string; icon: ReactNode }[] = [
    { key: "home", label: "首页", icon: <HomeIcon size={21} /> },
    { key: "desktop", label: "网页游戏", icon: <GridIcon size={21} /> },
    { key: "mobile", label: "手机端", icon: <PhoneIcon size={21} /> },
  ];
  if (showLibrary) tabItems.push({ key: "library", label: "我的库", icon: <LibraryIcon size={21} /> });

  const restGroup = groupFiltered.slice(visible);
  const restMobile = mobileFiltered.slice(visible);
  const restCategory = category ? category.games.slice(visible) : [];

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
            {heroSlides.length ? (
              <div className="m-hero-carousel">
                <div className="m-hero-track" ref={heroTrackRef} onScroll={onHeroScroll}>
                  {heroSlides.map((g) => {
                    const act = primaryAction({
                      game: g,
                      installed: installed[g.id],
                      webHosted,
                      onPlayHosted,
                      onInstall,
                      onLaunch,
                      onOpenOnline,
                    });
                    const label = act.label === "下载" ? "下载到本机" : act.label;
                    return (
                      <div className="m-hero-slide" key={g.id}>
                        <section className="m-hero">
                          <div className="m-hero__head">
                            <GameIcon game={g} baseUrl={gamesBase} size={72} />
                            <div className="m-hero__text">
                              <span className="m-hero__kicker">本周精选 · {g.group_label}</span>
                              <h1>{g.display_name}</h1>
                              <p>{g.summary || cfg.banner}</p>
                            </div>
                          </div>
                          <div className="m-hero__meta">
                            {g.group_label} · {(g.size_kb / 1024).toFixed(1)} MB
                          </div>
                          <div className="m-hero__actions">
                            <button
                              type="button"
                              className="wdj-btn wdj-btn--md"
                              onClick={act.run}
                              disabled={act.disabled}
                            >
                              <PlayIcon size={13} />
                              {label}
                            </button>
                            <button
                              type="button"
                              className="wdj-btn wdj-btn--ghost wdj-btn--md"
                              onClick={() => openDetail(g)}
                            >
                              查看详情
                            </button>
                          </div>
                          {progress[g.id] ? (
                            <div className="lead__progress">
                              {progress[g.id].phase} {progress[g.id].pct}%
                            </div>
                          ) : null}
                        </section>
                      </div>
                    );
                  })}
                </div>
                {heroSlides.length > 1 ? (
                  <div className="m-hero__dots">
                    {heroSlides.map((g, i) => (
                      <button
                        key={g.id}
                        type="button"
                        className={`m-hero__dot${i === heroIdx ? " is-active" : ""}`}
                        aria-label={`第 ${i + 1} 款精选：${g.display_name}`}
                        onClick={() => goHero(i)}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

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
                <h2>分类浏览</h2>
                <span>{groupStats.length} 个分类</span>
              </div>
              {renderCategoryCards()}
              <button type="button" className="wdj-btn wdj-btn--ghost wdj-btn--md m-all-btn" onClick={() => goSection("desktop")}>
                查看全部网页游戏（{desktop.length} 款）
              </button>
            </section>

            <section className="m-sec">
              <div className="m-sec__head">
                <h2>精选专题</h2>
                <span>4 款</span>
              </div>
              <div className="story-strip">{storyPicks.map((g, i) => renderStoryCard(g, i))}</div>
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
                <h2>手机端应用</h2>
                <button type="button" className="sec__more" onClick={() => goSection("mobile")}>
                  全部 {mobile.length} 款
                </button>
              </div>
              <div className="tile-grid tile-grid--m">
                {mobile.slice(0, 6).map((g) => (
                  <GameTile
                    key={g.id}
                    game={g}
                    baseUrl={gamesBase}
                    iconSize={64}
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
          </>
        ) : route.name === "category" ? (
          <section className="m-sec">
            <div className="m-sec__head">
              <h2>{category ? category.label : "分类浏览"}</h2>
              <span>{category ? `共 ${category.count} 款` : ""}</span>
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
                      : `手机端游戏 ${category.mobileCount} 款（iOS / Android）`}
                </p>
                {renderRows(category.games.slice(0, visible))}
                {restCategory.length > 0 && (
                  <button type="button" className="wdj-btn wdj-btn--ghost wdj-btn--md load-more" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                    加载更多（还有 {restCategory.length} 款）
                  </button>
                )}
              </>
            )}
          </section>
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
              <span>共 {mobileFiltered.length} 款</span>
            </div>
            <p className="notice">
              手机端（iOS / Android）专属游戏没有网页产物，这里只做陈列与取用 —— 点开详情可看简介，再点「仓库链接」到浏览器里查看仓库与安装说明。
            </p>
            <div className="chips chips--m" role="tablist" aria-label="手机端分组">
              <button type="button" className={`chip${activeMobileGroup === "" ? " is-active" : ""}`} onClick={() => setMobileGroup("")}>
                全部
              </button>
              {mobileGroups.map((g) => (
                <button
                  type="button"
                  key={g.code}
                  className={`chip${activeMobileGroup === g.code ? " is-active" : ""}`}
                  onClick={() => setMobileGroup(g.code)}
                >
                  {g.label}
                </button>
              ))}
            </div>
            {mobileFiltered.length ? (
              <>
                {renderRows(mobileFiltered.slice(0, visible))}
                {restMobile.length > 0 && (
                  <button type="button" className="wdj-btn wdj-btn--ghost wdj-btn--md load-more" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                    加载更多（还有 {restMobile.length} 款）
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
