import { useEffect, useState } from "react";

import { webPlayUrl } from "../catalog";
import { primaryAction } from "../gameAction";
import { useBox } from "../store";
import { GameIcon } from "./GameIcon";
import { GameTile } from "./GameTile";
import { ArrowLeftIcon, ExternalIcon, PlayIcon } from "./icons";
import type { AppProps } from "../appProps";
import type { Catalog, GameEntry } from "../types";

interface Props extends AppProps {
  game: GameEntry;
  catalog: Catalog;
  compact?: boolean;
  onBack: () => void;
  onOpenDetail: (g: GameEntry) => void;
}

/** 游戏详情页：类似 App Store / Google Play 的商品页，含大图标、主操作、试玩预览、应用信息与同类推荐。 */
export function GameDetail({
  game,
  catalog,
  compact = false,
  webHosted,
  gamesBase,
  onBack,
  onOpenDetail,
  onPlayHosted,
  onInstall,
  onLaunch,
  onUninstall,
  onOpenOnline,
}: Props) {
  const { installed, progress } = useBox();
  const [previewLoaded, setPreviewLoaded] = useState(false);

  useEffect(() => {
    setPreviewLoaded(false);
    window.scrollTo({ top: 0 });
  }, [game.id]);

  const record = installed[game.id];
  const prog = progress[game.id];
  const busy = Boolean(prog && prog.phase !== "完成");
  const action = primaryAction({
    game,
    installed: record,
    busy,
    webHosted,
    onPlayHosted,
    onInstall,
    onLaunch,
    onOpenOnline,
  });
  const actionLabel = action.label === "下载" ? "下载到本机" : action.label;
  const downloadable = game.platform === "desktop";
  const previewUrl = downloadable ? webPlayUrl(game, gamesBase) || game.pages_url : "";
  const secondaryLabel = webHosted ? "GitHub Pages" : "在线试玩";

  const sameGroup = catalog.games.filter((g) => g.id !== game.id && g.group === game.group);
  const related = (sameGroup.length ? sameGroup : catalog.games.filter((g) => g.id !== game.id)).slice(0, 6);

  return (
    <article className="detail">
      <div className="detail__back-row">
        <button type="button" className="detail__back" onClick={onBack}>
          <ArrowLeftIcon size={17} />
          返回
        </button>
        <span className="detail__crumb">{game.group_label}</span>
      </div>

      <section className="detail__hero">
        <GameIcon game={game} baseUrl={gamesBase} size={compact ? 96 : 128} />
        <div className="detail__intro">
          <div className="detail__kicker">
            {game.group_label}
            {game.featured ? " · 编辑推荐" : ""}
          </div>
          <h1>{game.display_name}</h1>
          <p className="detail__summary">{game.summary || "暂无简介"}</p>
          <div className="detail__meta">
            <span>{downloadable ? "网页游戏" : "手机端（iOS / Android）"}</span>
            {downloadable ? <span>{(game.size_kb / 1024).toFixed(1)} MB</span> : null}
            {record ? <span className="detail__installed">已安装</span> : null}
          </div>
          <div className="detail__actions">
            <button
              type="button"
              className="wdj-btn wdj-btn--lg"
              onClick={action.run}
              disabled={action.disabled}
            >
              <PlayIcon size={15} />
              {busy ? `${prog?.pct ?? 0}%` : actionLabel}
            </button>
            {downloadable ? (
              <button type="button" className="wdj-btn wdj-btn--ghost wdj-btn--lg" onClick={() => onOpenOnline(game)}>
                <ExternalIcon size={14} />
                {secondaryLabel}
              </button>
            ) : null}
            {record && downloadable ? (
              <button
                type="button"
                className="wdj-btn wdj-btn--ghost wdj-btn--lg"
                onClick={() => onInstall(game)}
                disabled={busy}
              >
                更新
              </button>
            ) : null}
            {record ? (
              <button
                type="button"
                className="wdj-btn wdj-btn--ghost wdj-btn--danger wdj-btn--lg"
                onClick={() => onUninstall(game)}
                disabled={busy}
              >
                卸载
              </button>
            ) : null}
          </div>
          {prog ? (
            <div className="detail__progress">
              <div className="row-progress__bar">
                <i style={{ width: `${Math.max(0, Math.min(100, prog.pct))}%` }} />
              </div>
              <span>
                {prog.phase} {prog.pct}%
              </span>
            </div>
          ) : null}
        </div>
      </section>

      <div className="detail__grid">
        <div className="detail__main">
          {!compact && downloadable && previewUrl ? (
            <section className="detail__panel">
              <div className="detail__panel-head">
                <h2>试玩画面</h2>
                <button type="button" className="sec__more" onClick={() => (webHosted ? onPlayHosted(game) : onOpenOnline(game))}>
                  全屏打开
                </button>
              </div>
              {previewLoaded ? (
                <div className="detail__frame">
                  <iframe src={previewUrl} title={`${game.display_name} 试玩`} loading="lazy" allow="fullscreen; autoplay" />
                </div>
              ) : (
                <div className="detail__preview-placeholder">
                  <GameIcon game={game} baseUrl={gamesBase} size={64} />
                  <div>
                    <strong>免安装，先看实际画面</strong>
                    <p>在内嵌窗口里加载游戏，满意再全屏开玩。</p>
                  </div>
                  <button type="button" className="wdj-btn wdj-btn--md" onClick={() => setPreviewLoaded(true)}>
                    加载试玩画面
                  </button>
                </div>
              )}
            </section>
          ) : null}

          <section className="detail__panel">
            <h2>关于这款游戏</h2>
            <p className="detail__desc">
              {game.display_name} 属于「{game.group_label}」分组，是一款
              {downloadable ? "网页游戏" : "手机端（iOS / Android）专属游戏"}。
              {game.summary ? ` ${game.summary}` : ""}
              {downloadable
                ? webHosted
                  ? " 点「开始游戏」即可在浏览器里直接开玩，也可以加载上方试玩画面先在详情页体验。"
                  : " 点「下载到本机」安装后离线可玩，安装完成后按钮会变成「开始游戏」。"
                : " 手机端游戏没有网页产物，点「仓库链接」到设备上查看仓库与安装说明。"}
            </p>
          </section>

          <section className="detail__panel">
            <h2>应用信息</h2>
            <dl className="detail__info">
              <div>
                <dt>分类</dt>
                <dd>{game.group_label}</dd>
              </div>
              <div>
                <dt>平台</dt>
                <dd>{downloadable ? "网页游戏" : "手机端（iOS / Android）"}</dd>
              </div>
              {downloadable ? (
                <div>
                  <dt>体积</dt>
                  <dd>{(game.size_kb / 1024).toFixed(1)} MB</dd>
                </div>
              ) : null}
              <div>
                <dt>仓库</dt>
                <dd>
                  <code>{game.id}</code>
                </dd>
              </div>
              <div>
                <dt>分支 / 版本</dt>
                <dd>
                  {game.git_ref}
                  {game.head ? ` · ${game.head.slice(0, 7)}` : ""}
                </dd>
              </div>
              {record ? (
                <div>
                  <dt>本机状态</dt>
                  <dd>已安装 · {record.installed_at.slice(0, 10)}</dd>
                </div>
              ) : null}
            </dl>
          </section>
        </div>

        <aside className="detail__side">
          <section className="detail__panel">
            <div className="detail__panel-head">
              <h2>同类推荐</h2>
              <span>{game.group_label}</span>
            </div>
            {related.length ? (
              <div className="tile-grid tile-grid--side">
                {related.map((g) => (
                  <GameTile
                    key={g.id}
                    game={g}
                    baseUrl={gamesBase}
                    iconSize={64}
                    installed={installed[g.id]}
                    progress={progress[g.id]}
                    webHosted={webHosted}
                    onOpenDetail={onOpenDetail}
                    onPlayHosted={onPlayHosted}
                    onInstall={onInstall}
                    onLaunch={onLaunch}
                    onOpenOnline={onOpenOnline}
                  />
                ))}
              </div>
            ) : (
              <p className="detail__muted">暂无同类推荐</p>
            )}
          </section>
        </aside>
      </div>

      <div className="detail-bar">
        <div className="detail-bar__app">
          <GameIcon game={game} baseUrl={gamesBase} size={40} />
          <div>
            <strong>{game.display_name}</strong>
            <span>{game.group_label}</span>
          </div>
        </div>
        <button type="button" className="wdj-btn wdj-btn--md" onClick={action.run} disabled={action.disabled}>
          {busy ? `${prog?.pct ?? 0}%` : actionLabel}
        </button>
      </div>
    </article>
  );
}
