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
import { applyTheme, DEFAULT_STOREFRONT_CONFIG, fetchStorefront } from "./storefront";
import { allowlistOf, webPlayUrl } from "./catalog";
import type { Catalog, GameEntry } from "./types";

export function Box() {
  const {
    catalog,
    config,
    setConfig,
    setCatalog,
    setRoot,
    setInstalled,
    setProgress,
    clearProgress,
    setError,
    setLoading,
    root,
  } = useBox();

  const tauri = isTauri();
  const gamesBase = tauri ? "" : (import.meta.env.VITE_GAMES_BASE ?? "").trim();

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let alive = true;

    (async () => {
      try {
        // 网页形态：优先读管理端的实时门面（上架/排序/配置改完即生效）；拿不到再退回静态 catalog.json。
        const hosted = isTauri() ? null : await fetchStorefront();
        let catalog: Catalog;
        if (hosted) {
          catalog = hosted.catalog;
          if (!alive) return;
          setConfig(hosted.config);
        } else {
          const res = await fetch("catalog.json");
          if (!res.ok) {
            throw new Error(`目录加载失败 HTTP ${res.status}`);
          }
          catalog = (await res.json()) as Catalog;
          if (!alive) return;
          if (!isTauri()) setConfig(DEFAULT_STOREFRONT_CONFIG);
        }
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
  }, [setCatalog, setConfig, setError, setInstalled, setLoading, setProgress, setRoot]);

  // 配置（主题色 / 标题 / 横幅）变化即套到页面上
  useEffect(() => {
    if (config && !tauri) applyTheme(config);
  }, [config, tauri]);

  // 手机切回浏览器时重新拉一次门面，管理端刚改的上架/配置即时可见
  useEffect(() => {
    if (tauri) return;
    const onVisible = async () => {
      if (document.visibilityState !== "visible") return;
      const sf = await fetchStorefront();
      if (!sf) return;
      setCatalog(sf.catalog);
      setConfig(sf.config);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [tauri, setCatalog, setConfig]);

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

  // 网页 / 手机形态：优先打开本服务托管的游戏站点（/games/<id>/），没托管就退回 Pages。
  const handlePlayHosted = (g: GameEntry) => {
    const url = webPlayUrl(g, gamesBase);
    if (!url) return;
    window.open(url, "_blank");
  };

  return (
    <>
      {!tauri && (
        <div className="preview-banner">
          {gamesBase ? (config?.banner ?? DEFAULT_STOREFRONT_CONFIG.banner) : "浏览器预览模式：目录可读，下载 / 启动需要桌面应用。"}
        </div>
      )}
      <App
        webHosted={Boolean(gamesBase)}
        gamesBase={gamesBase}
        onPlayHosted={handlePlayHosted}
        onInstall={handleInstall}
        onLaunch={handleLaunch}
        onUninstall={handleUninstall}
        onOpenOnline={handleOpenOnline}
      />
    </>
  );
}
