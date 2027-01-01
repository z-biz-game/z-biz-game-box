import type { Catalog, StorefrontConfig } from "./types";

export const DEFAULT_STOREFRONT_CONFIG: StorefrontConfig = {
  site_title: "游戏盒子",
  site_kicker: "发现好玩的游戏",
  site_en: "GAME BOX",
  banner: "精选网页与手机游戏，点开即玩；手机浏览器可「添加到主屏幕」当应用用。",
  theme: {
    paper: "#ffffff",
    paper2: "#f5f5f5",
    ink: "#333333",
    inkSoft: "#666666",
    rule: "#e6e6e6",
    accent: "#24aa42",
  },
};

export function mergeConfig(raw: unknown): StorefrontConfig {
  const cfg = (raw ?? {}) as Partial<StorefrontConfig>;
  const theme = (cfg.theme ?? {}) as Partial<StorefrontConfig["theme"]>;
  const out: StorefrontConfig = { ...DEFAULT_STOREFRONT_CONFIG, theme: { ...DEFAULT_STOREFRONT_CONFIG.theme } };
  for (const key of ["site_title", "site_kicker", "site_en", "banner"] as const) {
    if (typeof cfg[key] === "string" && cfg[key]!.trim()) out[key] = cfg[key]!.trim();
  }
  for (const key of ["paper", "paper2", "ink", "inkSoft", "rule", "accent"] as const) {
    if (typeof theme[key] === "string" && /^#[0-9a-fA-F]{6}$/.test(theme[key]!.trim())) {
      out.theme[key] = theme[key]!.trim();
    }
  }
  return out;
}

/** 管理端持久化在 /api/storefront 的门面；拿不到（纯静态 / 桌面端）返回 null 由调用方回退 catalog.json。 */
export async function fetchStorefront(): Promise<{ config: StorefrontConfig; catalog: Catalog } | null> {
  try {
    const res = await fetch("/api/storefront", { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { config?: unknown; catalog?: Catalog };
    if (!data || !data.catalog || !Array.isArray(data.catalog.games)) return null;
    return { config: mergeConfig(data.config), catalog: data.catalog };
  } catch {
    return null;
  }
}

export function applyTheme(config: StorefrontConfig): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement.style;
  root.setProperty("--paper", config.theme.paper);
  root.setProperty("--paper-2", config.theme.paper2);
  root.setProperty("--ink", config.theme.ink);
  root.setProperty("--ink-soft", config.theme.inkSoft);
  root.setProperty("--rule", config.theme.rule);
  root.setProperty("--accent", config.theme.accent);
  document.title = `${config.site_title} · ${config.site_en}`;
}
