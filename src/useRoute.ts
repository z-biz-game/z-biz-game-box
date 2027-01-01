import { useCallback, useEffect, useState } from "react";

import { parseRoute, type Route } from "./router";

interface LocationState {
  pathname: string;
  search: string;
}

function currentLocation(): LocationState {
  if (typeof window === "undefined") return { pathname: "/", search: "" };
  return { pathname: window.location.pathname, search: window.location.search };
}

/** 商店路由：地址栏即状态，支持深链接（/app/<id>）与浏览器前进 / 后退，返回时恢复列表滚动位置。 */
export function useRoute(): { route: Route; navigate: (to: string, opts?: { replace?: boolean; state?: unknown }) => void } {
  const [loc, setLoc] = useState<LocationState>(currentLocation);

  useEffect(() => {
    const onPop = () => {
      setLoc(currentLocation());
      const state = window.history.state as { scrollY?: unknown } | null;
      if (state && typeof state.scrollY === "number") {
        const y = state.scrollY;
        requestAnimationFrame(() => window.scrollTo(0, y));
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((to: string, opts?: { replace?: boolean; state?: unknown }) => {
    if (typeof window === "undefined") return;
    const state = opts?.state ?? null;
    if (opts?.replace) window.history.replaceState(state, "", to);
    else window.history.pushState(state, "", to);
    setLoc(currentLocation());
  }, []);

  return { route: parseRoute(loc.pathname, loc.search), navigate };
}
