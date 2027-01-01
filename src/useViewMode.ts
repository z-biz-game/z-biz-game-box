import { useEffect, useState } from "react";

import { detectViewMode, MOBILE_MAX_WIDTH, type ViewMode } from "./viewMode";

/** 感知屏幕宽度：小屏手机版 / 大屏桌面版；转屏、缩放窗口、拖动窗口时实时切换。 */
export function useViewMode(): ViewMode {
  const [mode, setMode] = useState<ViewMode>(detectViewMode);

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${MOBILE_MAX_WIDTH}px)`);
    const apply = () => setMode(mq.matches ? "mobile" : "desktop");
    apply();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
    mq.addListener(apply);
    return () => mq.removeListener(apply);
  }, []);

  return mode;
}
