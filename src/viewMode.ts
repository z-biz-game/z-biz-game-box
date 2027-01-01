export type ViewMode = "mobile" | "desktop";

/** 小于等于该宽度按手机版渲染；更大按桌面版（三栏报纸头版）渲染。 */
export const MOBILE_MAX_WIDTH = 768;

export function viewModeForWidth(width: number): ViewMode {
  return width <= MOBILE_MAX_WIDTH ? "mobile" : "desktop";
}

export function detectViewMode(): ViewMode {
  if (typeof window === "undefined") return "desktop";
  if (typeof window.matchMedia === "function") {
    return window.matchMedia(`(max-width: ${MOBILE_MAX_WIDTH}px)`).matches ? "mobile" : "desktop";
  }
  return viewModeForWidth(window.innerWidth || 0);
}
