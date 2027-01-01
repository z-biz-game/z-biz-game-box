import { useEffect, useState } from "react";

import { webIconUrl } from "../catalog";
import type { GameEntry } from "../types";

const FALLBACK_COLORS: [string, string][] = [
  ["#34c759", "#0f8a3c"],
  ["#43c6ac", "#2a8f7c"],
  ["#5aa9fa", "#2f6fd0"],
  ["#8f7df2", "#5a4bc4"],
  ["#f39a5a", "#d2682f"],
  ["#ef7f9f", "#c0476c"],
  ["#6cc04a", "#3d8a27"],
  ["#45b8d8", "#2584a4"],
];

function hashOf(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

interface Props {
  game: GameEntry;
  baseUrl: string;
  size?: number;
}

/** 游戏图标：优先加载真实图标，加载失败或缺失时用首字 + 稳定底色兜底。 */
export function GameIcon({ game, baseUrl, size = 88 }: Props) {
  const url = webIconUrl(game, baseUrl);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [url]);
  const pair = FALLBACK_COLORS[hashOf(game.id) % FALLBACK_COLORS.length];
  const gradient = `linear-gradient(135deg, ${pair[0]}, ${pair[1]})`;
  if (url && !failed) {
    return (
      <img
        className="g-icon"
        style={{ width: size, height: size, background: gradient }}
        src={url}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }
  const ch = (game.display_name || game.id || "?").trim().slice(0, 1).toUpperCase();
  return (
    <span
      className="g-icon g-icon--ph"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.42),
        background: gradient,
      }}
      aria-hidden="true"
    >
      {ch}
    </span>
  );
}
