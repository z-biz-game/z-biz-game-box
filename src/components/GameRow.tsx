import { isStale } from "../catalog";
import { GameIcon } from "./GameIcon";
import type { GameEntry, InstallProgress, InstallRecord } from "../types";

interface Props {
  game: GameEntry;
  baseUrl: string;
  installed?: InstallRecord;
  progress?: InstallProgress;
  webHosted: boolean;
  rank?: number;
  iconSize?: number;
  onPlayHosted: (g: GameEntry) => void;
  onInstall: (g: GameEntry) => void;
  onLaunch: (g: GameEntry) => void;
  onUninstall: (g: GameEntry) => void;
  onOpenOnline: (g: GameEntry) => void;
  onOpenDetail?: (g: GameEntry) => void;
}

/** 列表行卡片：图标 + 名称/分组/简介/体积 + 主次操作，用于搜索、手机端、我的库。 */
export function GameRow({
  game,
  baseUrl,
  installed,
  progress,
  webHosted,
  rank,
  iconSize = 68,
  onPlayHosted,
  onInstall,
  onLaunch,
  onUninstall,
  onOpenOnline,
  onOpenDetail,
}: Props) {
  const downloadable = game.platform === "desktop";
  const busy = Boolean(progress && progress.phase !== "完成");
  const stale = isStale(game, installed);

  let primary: { label: string; run: () => void; disabled: boolean };
  if (!downloadable) {
    primary = { label: "仓库链接", run: () => onOpenOnline(game), disabled: false };
  } else if (installed) {
    primary = { label: "开始游戏", run: () => onLaunch(game), disabled: busy };
  } else if (webHosted) {
    primary = { label: "开始游戏", run: () => onPlayHosted(game), disabled: busy };
  } else {
    primary = { label: "下载到本机", run: () => onInstall(game), disabled: busy };
  }

  return (
    <article className="row-card">
      {rank ? <span className="row-card__rank">{rank}</span> : null}
      <button
        type="button"
        className="row-card__icon-btn"
        onClick={() => onOpenDetail?.(game)}
        aria-label={`查看 ${game.display_name} 详情`}
      >
        <GameIcon game={game} baseUrl={baseUrl} size={iconSize} />
      </button>
      <div className="row-card__body">
        <div className="row-card__head">
          <h3>
            <button type="button" className="row-card__title-btn" onClick={() => onOpenDetail?.(game)}>
              {game.display_name}
            </button>
          </h3>
          <span className="row-card__tag">{game.group_label}</span>
          {stale ? <span className="badge-new">有新版本</span> : null}
        </div>
        {game.summary ? <p>{game.summary}</p> : null}
        <div className="row-card__meta">
          {downloadable ? (
            <span>
              网页游戏 · {(game.size_kb / 1024).toFixed(1)} MB
            </span>
          ) : (
            <span>手机端（iOS / Android）</span>
          )}
        </div>
        {progress ? (
          <div className="row-progress">
            <div className="row-progress__bar">
              <i style={{ width: `${Math.max(0, Math.min(100, progress.pct))}%` }} />
            </div>
            <span>
              {progress.phase} {progress.pct}%
            </span>
          </div>
        ) : null}
        <div className="row-card__actions">
          <button type="button" className="wdj-btn wdj-btn--md" onClick={primary.run} disabled={primary.disabled}>
            {primary.label}
          </button>
          {installed ? (
            <>
              {downloadable ? (
                <button
                  type="button"
                  className="wdj-btn wdj-btn--ghost wdj-btn--md"
                  onClick={() => onInstall(game)}
                  disabled={busy}
                >
                  更新
                </button>
              ) : null}
              <button
                type="button"
                className="wdj-btn wdj-btn--ghost wdj-btn--danger wdj-btn--md"
                onClick={() => onUninstall(game)}
                disabled={busy}
              >
                卸载
              </button>
            </>
          ) : downloadable ? (
            <button
              type="button"
              className="wdj-btn wdj-btn--ghost wdj-btn--md"
              onClick={() => onOpenOnline(game)}
              disabled={busy}
            >
              在线试玩
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
