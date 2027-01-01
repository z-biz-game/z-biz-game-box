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
  onPlayHosted: (g: GameEntry) => void;
  onInstall: (g: GameEntry) => void;
  onLaunch: (g: GameEntry) => void;
  onOpenOnline: (g: GameEntry) => void;
}

/** 豌豆荚式图标格子：圆角图标 + 名称 + 绿色小按钮。 */
export function GameTile({
  game,
  baseUrl,
  rank,
  meta,
  iconSize = 88,
  installed,
  progress,
  webHosted,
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
          onClick={action.run}
          disabled={action.disabled}
          title={game.display_name}
          aria-label={game.display_name}
        >
          <GameIcon game={game} baseUrl={baseUrl} size={rank ? Math.min(iconSize, 64) : iconSize} />
        </button>
      </div>
      <h3 className="tile__name" title={game.display_name}>
        {game.display_name}
      </h3>
      {meta ? <p className="tile__meta">{meta}</p> : null}
      <button type="button" className="wdj-btn" onClick={action.run} disabled={action.disabled}>
        {busy ? `${progress?.pct ?? 0}%` : action.label}
      </button>
    </article>
  );
}
