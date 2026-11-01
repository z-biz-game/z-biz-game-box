import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";

import type { InstallProgress, InstallRecord } from "./types";

export const isTauri = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export const gamesRoot = (): Promise<string> => invoke<string>("games_root");

export const listInstalled = (root: string): Promise<InstallRecord[]> =>
  invoke<InstallRecord[]>("list_installed", { root });

export const installGame = (
  root: string,
  repo: string,
  gitRef: string,
  head: string,
  allowed: string[],
): Promise<InstallRecord> =>
  invoke<InstallRecord>("install_game", { root, repo, gitRef, head, allowed });

export const uninstallGame = (
  root: string,
  repo: string,
  allowed: string[],
): Promise<void> => invoke<void>("uninstall_game", { root, repo, allowed });

export const onInstallProgress = (
  handler: (p: InstallProgress) => void,
): Promise<() => void> =>
  listen<InstallProgress>("install://progress", (e) => handler(e.payload));

/** 起本地静态服务器并开一个游戏窗口。 */
export const launchGame = async (repo: string, siteDir: string, title: string) => {
  const port = await invoke<number>("serve_dir", { key: repo, dir: siteDir });
  const label = `game-${repo}`;
  const existing = await WebviewWindow.getByLabel(label);
  if (existing) {
    await existing.setFocus();
    return;
  }
  const win = new WebviewWindow(label, {
    url: `http://127.0.0.1:${port}/`,
    title,
    width: 1000,
    height: 760,
    center: true,
  });
  await win.once("tauri://error", (e) => {
    console.error("游戏窗口打开失败", e);
  });
};
