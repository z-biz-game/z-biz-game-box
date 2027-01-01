import { primaryAction } from "../gameAction";
import { GameIcon } from "./GameIcon";
import type { GameEntry, InstallProgress, InstallRecord } from "../types";

interface Props {
  game: GameEntry;
  baseUrl: string;
  rank?: number;
  meta?: string;
  iconSize?: number;
  installed?: InstallRecord;
  progress?: InstallProgress;
  webHosted: boolean;
  onOpenDetail: (g: GameEntry) => void;
  onPlayHosted: (g: GameEntry) => void;
  onInstall: (g: GameEntry) => void;
  onLaunch: (g: GameEntry) => void;
  onOpenOnline: (g: GameEntry) => void;
}

/** 豌豆荚式图标格子：点图标 / 名称进详情，绿色按钮直接执行主操作。 */
export function GameTile({
  game,
  baseUrl,
  rank,
  meta,
  iconSize = 88,
  installed,
  progress,
  webHosted,
  onOpenDetail,
  onPlayHosted,
  onInstall,
  onLaunch,
  onOpenOnline,
}: Props) {
  const busy = Boolean(progress && progress.phase !== "完成");
  const action = primaryAction({
    game,
    installed,
    busy,
    webHosted,
    onPlayHosted,
    onInstall,
    onLaunch,
    onOpenOnline,
  });
  return (
    <article className={`tile${rank ? " tile--rank" : ""}`}>
      <div className="tile__top">
        {rank ? <span className="tile__rank">{rank}.</span> : null}
        <button
          type="button"
          className="tile__icon-btn"
          onClick={() => onOpenDetail(game)}
          title={`查看 ${game.display_name} 详情`}
          aria-label={`查看 ${game.display_name} 详情`}
        >
          <GameIcon game={game} baseUrl={baseUrl} size={rank ? Math.min(iconSize, 64) : iconSize} />
        </button>
      </div>
      <h3 className="tile__name">
        <button type="button" className="tile__name-btn" onClick={() => onOpenDetail(game)} title={game.display_name}>
          {game.display_name}
        </button>
      </h3>
      {meta ? <p className="tile__meta">{meta}</p> : null}
      <button type="button" className="wdj-btn" onClick={action.run} disabled={action.disabled}>
        {busy ? `${progress?.pct ?? 0}%` : action.label}
      </button>
    </article>
  );
}
