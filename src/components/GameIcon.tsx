import { useEffect, useState } from "react";

import { webIconUrl } from "../catalog";
import type { GameEntry } from "../types";

const FALLBACK_COLORS = ["#24aa42", "#2f8f4e", "#3b9c8f", "#4a7fc1", "#7a6bb8", "#c06a3e", "#b8567a", "#5a8f3a"];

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
  if (url && !failed) {
    return (
      <img
        className="g-icon"
        style={{ width: size, height: size }}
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
        background: FALLBACK_COLORS[hashOf(game.id) % FALLBACK_COLORS.length],
      }}
      aria-hidden="true"
    >
      {ch}
    </span>
  );
}
