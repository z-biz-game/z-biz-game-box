import type { Catalog, CatalogGroup, GameEntry, InstallRecord, Platform } from "./types";

/** 只有 -cos 结尾的仓是网页/Electron 游戏，能在桌面盒子里下载并开玩。 */
export function platformOf(name: string): Platform {
  return name.endsWith("-cos") ? "desktop" : "ios";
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
