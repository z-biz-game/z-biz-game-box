import type { GameEntry } from "./types";

export interface AppProps {
  /** 网页 / 手机形态（部署在 zifang002）：桌面游戏改为打开本服务托管的站点，不再「下载到本机」。 */
  webHosted: boolean;
  gamesBase: string;
  onPlayHosted: (g: GameEntry) => void;
  onInstall: (g: GameEntry) => void;
  onLaunch: (g: GameEntry) => void;
  onUninstall: (g: GameEntry) => void;
  onOpenOnline: (g: GameEntry) => void;
}
