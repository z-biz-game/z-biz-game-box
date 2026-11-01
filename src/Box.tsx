import { useEffect } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";

import { App } from "./App";
import {
  gamesRoot,
  installGame,
  isTauri,
  launchGame,
  listInstalled,
  onInstallProgress,
  uninstallGame,
} from "./api";
import { useBox } from "./store";
import { allowlistOf } from "./catalog";
import type { Catalog, GameEntry } from "./types";

export function Box() {
  const {
    catalog,
    setCatalog,
    setRoot,
    setInstalled,
    setProgress,
    clearProgress,
    setError,
    setLoading,
    root,
  } = useBox();

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let alive = true;

    (async () => {
      try {
        const res = await fetch("catalog.json");
        if (!res.ok) {
          throw new Error(`目录加载失败 HTTP ${res.status}`);
        }
        const catalog = (await res.json()) as Catalog;
        if (!alive) return;
        setCatalog(catalog);

        if (isTauri()) {
          const r = await gamesRoot();
          if (!alive) return;
          setRoot(r);
          setInstalled(await listInstalled(r));
          unlisten = await onInstallProgress(setProgress);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
      unlisten?.();
    };
  }, [setCatalog, setError, setInstalled, setLoading, setProgress, setRoot]);

  const refreshInstalled = async () => {
    if (!root) return;
    setInstalled(await listInstalled(root));
  };

  const handleInstall = async (g: GameEntry) => {
    if (!root) {
      setError("浏览器预览模式没有本机目录，下载不可用");
      return;
    }
    if (!catalog) return;
    setError(null);
    try {
      await installGame(root, g.id, g.git_ref, g.head, allowlistOf(catalog));
      await refreshInstalled();
    } catch (e) {
      setError(`${g.display_name} 安装失败：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      clearProgress(g.id);
    }
  };

  const handleLaunch = async (g: GameEntry) => {
    if (!root) {
      setError("浏览器预览模式没有本机目录，启动不可用");
      return;
    }
    setError(null);
    try {
      await launchGame(g.id, `${root}/${g.id}/site`, g.display_name);
    } catch (e) {
      setError(`${g.display_name} 启动失败：${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const handleUninstall = async (g: GameEntry) => {
    if (!root || !catalog) return;
    try {
      await uninstallGame(root, g.id, allowlistOf(catalog));
      await refreshInstalled();
    } catch (e) {
      setError(`卸载失败：${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const handleOpenOnline = async (g: GameEntry) => {
    if (!g.pages_url) return;
    try {
      if (isTauri()) {
        await openUrl(g.pages_url);
      } else {
        window.open(g.pages_url, "_blank");
      }
    } catch (e) {
      setError(`打不开在线地址：${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <>
      {!isTauri() && (
        <div className="preview-banner">
          浏览器预览模式：目录可读，下载 / 启动需要桌面应用。
        </div>
      )}
      <App
        onInstall={handleInstall}
        onLaunch={handleLaunch}
        onUninstall={handleUninstall}
        onOpenOnline={handleOpenOnline}
      />
    </>
  );
}
