import type { Catalog, CatalogGroup, GameEntry, InstallRecord, Platform } from "./types";

/** 平台判定的事实源是目录生成器（按仓库结构判：网页形态 / 手机形态）。
 *  前端只读目录里的结论，不再从仓名猜 —— `-cos` 现在表达「跨端项目」这一族，
 *  手机端的仓也带 -cos，按后缀判会把手机端仓当成可下载的网页游戏。 */
export function platformOf(games: GameEntry[], id: string): Platform {
  return games.find((g) => g.id === id)?.platform ?? "desktop";
}

/**
 * 仓名是否安全（小写字母/数字/短横）。
 * "是否属于本组织"不在这里判 —— 本组织里有不带前缀的仓（pentapack-cos），
 * 组织成员资格由目录本身决定（目录 = lead manifest 的仓库列表），安装时整份传给 Rust 当白名单。
 */
export function isSafeRepoName(name: string): boolean {
  if (name.length < 3 || name.length > 64) return false;
  if (!/^[a-z0-9-]+$/.test(name)) return false;
  if (name.includes("--") || name.startsWith("-") || name.endsWith("-")) return false;
  return true;
}

export function allowlistOf(catalog: Catalog): string[] {
  return catalog.games.map((g) => g.id);
}

export function deriveGroups(games: GameEntry[]): CatalogGroup[] {
  const map = new Map<string, CatalogGroup>();
  for (const g of games) {
    const cur = map.get(g.group);
    if (cur) {
      cur.count += 1;
    } else {
      map.set(g.group, { code: g.group, label: g.group_label, count: 1 });
    }
  }
  return [...map.entries()]
    .sort((a, b) => a[1].code.localeCompare(b[1].code))
    .map(([, v]) => v);
}

/** 目录里的 head 与装机时记下的 head 不一致 ⇒ 有新版可更。 */
export function isStale(game: GameEntry, record?: InstallRecord): boolean {
  if (!record) return false;
  if (!game.head || !record.head) return false;
  return game.head !== record.head;
}

/** 头版头条：优先取标记过 featured 的，其次取第一个桌面游戏。 */
export function pickFeatured(games: GameEntry[]): GameEntry | undefined {
  const desktop = games.filter((g) => g.platform === "desktop");
  return desktop.find((g) => g.featured) ?? desktop[0];
}

/**
 * 网页形态下「开始游戏」的地址。
 * 部署方托管了游戏站点时传相对路径（VITE_GAMES_BASE，例如 /games），指向本机所见的
 * /games/<id>/；否则退回 GitHub Pages。手机端游戏没有网页产物，始终给仓库链接。
 */
export function webPlayUrl(game: GameEntry, gamesBase: string): string {
  if (game.platform !== "desktop") return game.pages_url;
  const base = gamesBase.trim().replace(/\/+$/, "");
  if (!base) return game.pages_url;
  return `${base}/${game.id}/`;
}

export function webIconUrl(game: GameEntry, gamesBase: string): string {
  if (game.platform !== "desktop" || !game.icon_url) return game.icon_url;
  if (!game.icon_url.startsWith(game.pages_url)) return game.icon_url;
  const base = gamesBase.trim().replace(/\/+$/, "");
  if (!base) return game.icon_url;
  return `${base}/${game.id}/${game.icon_url.slice(game.pages_url.length)}`;
}
