import type { GameEntry, InstallRecord } from "./types";

export interface PrimaryActionInput {
  game: GameEntry;
  installed?: InstallRecord;
  busy?: boolean;
  webHosted: boolean;
  onPlayHosted: (g: GameEntry) => void;
  onInstall: (g: GameEntry) => void;
  onLaunch: (g: GameEntry) => void;
  onOpenOnline: (g: GameEntry) => void;
}

export interface PrimaryAction {
  label: string;
  run: () => void;
  disabled: boolean;
}

/** 卡片上的主操作：手机端→仓库链接；已装→启动；网页托管→开始游戏；桌面端→下载。 */
export function primaryAction({
  game,
  installed,
  busy,
  webHosted,
  onPlayHosted,
  onInstall,
  onLaunch,
  onOpenOnline,
}: PrimaryActionInput): PrimaryAction {
  if (game.platform !== "desktop") {
    return { label: "仓库链接", run: () => onOpenOnline(game), disabled: false };
  }
  if (installed) {
    return { label: "开始游戏", run: () => onLaunch(game), disabled: Boolean(busy) };
  }
  if (webHosted) {
    return { label: "开始游戏", run: () => onPlayHosted(game), disabled: Boolean(busy) };
  }
  return { label: "下载", run: () => onInstall(game), disabled: Boolean(busy) };
}
