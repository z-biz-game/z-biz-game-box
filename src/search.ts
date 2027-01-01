import type { GameEntry } from "./types";

/** 搜索游戏：按名称 / 仓库 id / 简介 / 分组匹配，空格分隔的多个词要求全部命中。 */
export function filterGames(games: GameEntry[], query: string): GameEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return games;
  const terms = q.split(/\s+/).filter(Boolean);
  return games.filter((g) => {
    const hay = `${g.display_name} ${g.id} ${g.summary} ${g.group} ${g.group_label}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}
