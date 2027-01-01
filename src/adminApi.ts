import type { StorefrontConfig } from "./types";
import type { AdminGame } from "./types";

const TOKEN_KEY = "game-box-admin-token";

export interface AdminUser {
  username: string;
  role: "admin" | "viewer";
}

export interface AdminAccount {
  username: string;
  role: "admin" | "viewer";
  created_at: string;
  last_login: string | null;
}

export interface AdminStatus {
  build: { version?: string; commit?: string; built_at?: string; games?: number };
  deployed_at: string;
  state_updated_at: string;
  counts: { total: number; published: number; desktop: number; mobile: number };
  sites: { desktop_total: number; ready: number; missing: string[] };
  server: {
    hostname: string;
    python: string;
    uptime_sec: number;
    www_dir: string;
    state_path: string;
  };
}

export class AdminApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const adminToken = {
  get: () => localStorage.getItem(TOKEN_KEY) ?? "",
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

async function call<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const token = adminToken.get();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new AdminApiError(0, "连不上服务，请检查网络");
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    let msg = `请求失败 HTTP ${res.status}`;
    if (data && typeof data === "object" && "error" in data) {
      const raw = (data as { error: unknown }).error;
      if (typeof raw === "string" && raw) msg = raw;
    }
    if (res.status === 401 && auth) adminToken.clear();
    throw new AdminApiError(res.status, msg);
  }
  return data as T;
}

export const adminApi = {
  login: (username: string, password: string) =>
    call<{ token: string; user: AdminUser; expires_in: number }>(
      "POST",
      "/api/admin/login",
      { username, password },
      false,
    ),
  logout: () => call<{ ok: boolean }>("POST", "/api/admin/logout", {}),
  me: () => call<{ user: AdminUser }>("GET", "/api/admin/me"),

  games: () => call<{ games: AdminGame[]; groups: { code: string; label: string }[] }>("GET", "/api/admin/games"),
  updateGame: (id: string, patch: Partial<Pick<AdminGame, "published" | "featured" | "order" | "display_name" | "summary" | "group">>) =>
    call<AdminGame>("PUT", `/api/admin/games/${encodeURIComponent(id)}`, patch),
  reorder: (ids: string[]) =>
    call<{ games: AdminGame[]; groups: { code: string; label: string }[] }>("POST", "/api/admin/games/order", { ids }),

  getConfig: () => call<{ config: StorefrontConfig }>("GET", "/api/admin/config"),
  putConfig: (patch: Partial<StorefrontConfig>) =>
    call<{ config: StorefrontConfig }>("PUT", "/api/admin/config", patch),

  status: () => call<AdminStatus>("GET", "/api/admin/status"),

  accounts: () => call<{ accounts: AdminAccount[] }>("GET", "/api/admin/accounts"),
  createAccount: (username: string, password: string, role: AdminAccount["role"]) =>
    call<AdminAccount>("POST", "/api/admin/accounts", { username, password, role }),
  patchAccount: (username: string, patch: { role?: AdminAccount["role"]; password?: string }) =>
    call<AdminAccount>("PATCH", `/api/admin/accounts/${encodeURIComponent(username)}`, patch),
  deleteAccount: (username: string) =>
    call<{ deleted: string }>("DELETE", `/api/admin/accounts/${encodeURIComponent(username)}`),
  changeOwnPassword: (old_password: string, new_password: string) =>
    call<{ ok: boolean }>("POST", "/api/admin/me/password", { old_password, new_password }),
};
