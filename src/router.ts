export type Route =
  | { name: "home" }
  | { name: "desktop"; group: string }
  | { name: "mobile"; group: string }
  | { name: "category"; code: string }
  | { name: "library" }
  | { name: "search"; query: string }
  | { name: "app"; id: string };

/** 把浏览器地址解析成商店页面路由；未知地址回首页。 */
export function parseRoute(pathname: string, search: string): Route {
  const path = (pathname || "/").replace(/\/+$/, "") || "/";
  const params = new URLSearchParams(search || "");
  if (path === "/") return { name: "home" };
  if (path === "/browse/desktop") return { name: "desktop", group: (params.get("group") ?? "").trim() };
  if (path === "/browse/mobile") return { name: "mobile", group: (params.get("group") ?? "").trim() };
  if (path.startsWith("/category/")) {
    let code = path.slice("/category/".length);
    try {
      code = decodeURIComponent(code);
    } catch {
      return { name: "home" };
    }
    if (code) return { name: "category", code };
  }
  if (path === "/library") return { name: "library" };
  if (path === "/search") return { name: "search", query: (params.get("q") ?? "").trim() };
  if (path.startsWith("/app/")) {
    let id = path.slice("/app/".length);
    try {
      id = decodeURIComponent(id);
    } catch {
      return { name: "home" };
    }
    if (id) return { name: "app", id };
  }
  return { name: "home" };
}

export function pathOf(route: Route): string {
  switch (route.name) {
    case "home":
      return "/";
    case "desktop":
      return route.group ? `/browse/desktop?group=${encodeURIComponent(route.group)}` : "/browse/desktop";
    case "mobile":
      return route.group ? `/browse/mobile?group=${encodeURIComponent(route.group)}` : "/browse/mobile";
    case "category":
      return `/category/${encodeURIComponent(route.code)}`;
    case "library":
      return "/library";
    case "search":
      return route.query ? `/search?q=${encodeURIComponent(route.query)}` : "/search";
    case "app":
      return `/app/${encodeURIComponent(route.id)}`;
  }
}

export interface RouteNav {
  route: Route;
  navigate: (to: string, opts?: { replace?: boolean; state?: unknown }) => void;
}
