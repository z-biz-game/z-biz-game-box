import { Button, Progress, Tag } from "antd";
import {
  CloudDownloadOutlined,
  DeleteOutlined,
  LinkOutlined,
  PlayCircleOutlined,
} from "@ant-design/icons";

import type { GameEntry, InstallProgress, InstallRecord } from "../types";

interface Props {
  game: GameEntry;
  installed?: InstallRecord;
  progress?: InstallProgress;
  index: number;
  webHosted: boolean;
  onPlayHosted: (g: GameEntry) => void;
  onInstall: (g: GameEntry) => void;
  onLaunch: (g: GameEntry) => void;
  onUninstall: (g: GameEntry) => void;
  onOpenOnline: (g: GameEntry) => void;
  busy: boolean;
}

export function GameEntryCard({
  game,
  installed,
  progress,
  index,
  webHosted,
  onPlayHosted,
  onInstall,
  onLaunch,
  onUninstall,
  onOpenOnline,
  busy,
}: Props) {
  const stale = installed && game.head && installed.head !== game.head;
  const downloading = progress && progress.phase !== "完成";
  // 手机端仓没有网页产物（没有 index.html），"下载到本机"装不出可玩的东西：
  // 装管线会把空目录当站点装好，点开是白屏。这一区只给仓库链接。
  const downloadable = game.platform === "desktop";

  return (
    <article className="entry">
      <div className="entry__head">
        <span className="entry__no">{String(index).padStart(3, "0")}</span>
        <h3 className="entry__title">{game.display_name}</h3>
      </div>
      <p className="entry__summary">{game.summary}</p>
      <div className="entry__meta">
        <Tag variant="filled" className="entry__tag">
          {game.group} · {game.group_label}
        </Tag>
        <span className="entry__size">{(game.size_kb / 1024).toFixed(1)} MB</span>
        {game.head && <span className="entry__sha">{game.head.slice(0, 7)}</span>}
        {stale && <Tag color="gold" variant="filled">有新版本</Tag>}
      </div>
      <div className="entry__actions">
        {installed ? (
          <>
            <Button
              size="small"
              type="primary"
              icon={<PlayCircleOutlined />}
              onClick={() => onLaunch(game)}
              disabled={busy}
            >
              开始游戏
            </Button>
            {downloadable && (
              <Button
                size="small"
                icon={<CloudDownloadOutlined />}
                onClick={() => onInstall(game)}
                disabled={busy}
              >
                更新
              </Button>
            )}
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={() => onUninstall(game)}
              disabled={busy}
            >
              卸载
            </Button>
          </>
        ) : (
          <>
            {downloadable &&
              (webHosted ? (
                <Button
                  size="small"
                  type="primary"
                  icon={<PlayCircleOutlined />}
                  onClick={() => onPlayHosted(game)}
                  disabled={busy}
                >
                  开始游戏
                </Button>
              ) : (
                <Button
                  size="small"
                  type="primary"
                  icon={<CloudDownloadOutlined />}
                  onClick={() => onInstall(game)}
                  disabled={busy}
                >
                  下载到本机
                </Button>
              ))}
            <Button
              size="small"
              icon={<LinkOutlined />}
              onClick={() => onOpenOnline(game)}
              disabled={busy}
            >
              {downloadable ? (webHosted ? "GitHub Pages" : "在线试玩") : "仓库链接"}
            </Button>
          </>
        )}
      </div>
      {downloading && (
        <Progress
          percent={progress.pct}
          size="small"
          status="active"
          format={() => progress.phase}
        />
      )}
    </article>
  );
}
