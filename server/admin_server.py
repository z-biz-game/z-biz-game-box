#!/usr/bin/env python3
"""游戏盒子管理端 API 服务（Python 标准库，无第三方依赖）。

路由（nginx 把 /api/ 反代到这里，同源，无需 CORS）：
  GET  /api/health
  GET  /api/storefront                     用户端门面：配置 + 上架后的目录（公开）
  POST /api/admin/login                    口令登录 → Bearer token
  POST /api/admin/logout
  GET  /api/admin/me
  POST /api/admin/me/password
  GET  /api/admin/games                    全部游戏（含下架）+ 分组
  PUT  /api/admin/games/<id>               上架/下架、头条、排序号、展示名、简介、分组
  POST /api/admin/games/order              整表重排（ids 全量）
  GET  /api/admin/config                   站点外观与配置
  PUT  /api/admin/config
  GET  /api/admin/status                   部署与版本状态、各游戏站点就绪情况
  GET  /api/admin/accounts                 账号列表（admin）
  POST /api/admin/accounts                 新建账号（admin）
  PATCH /api/admin/accounts/<username>     改角色 / 重置密码（admin）
  DELETE /api/admin/accounts/<username>    删除账号（admin）
"""

import argparse
import json
import os
import secrets
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

from store import ApiError, Store

SESSION_TTL = 12 * 3600
MAX_BODY = 256 * 1024
LOGIN_WINDOW = 300
LOGIN_MAX_FAILS = 10


class App:
    def __init__(self, store, started_at=None):
        self.store = store
        self.started_at = started_at or time.time()
        self.sessions = {}
        self.lock = threading.RLock()
        self.failed_logins = {}

    def new_session(self, user):
        token = secrets.token_urlsafe(32)
        with self.lock:
            self.sessions[token] = {
                "username": user["username"],
                "role": user["role"],
                "exp": time.time() + SESSION_TTL,
            }
        return token

    def resolve(self, token):
        if not token:
            return None
        with self.lock:
            sess = self.sessions.get(token)
            if not sess:
                return None
            if sess["exp"] < time.time():
                self.sessions.pop(token, None)
                return None
            role = self.store.account_role(sess["username"])
            if role is None:
                self.sessions.pop(token, None)
                return None
            sess["role"] = role
            return dict(sess)

    def drop_user_sessions(self, username, keep=None):
        with self.lock:
            for tok in [t for t, s in self.sessions.items() if s["username"] == username and t != keep]:
                self.sessions.pop(tok, None)

    def login_blocked(self, ip):
        now = time.time()
        with self.lock:
            hits = [t for t in self.failed_logins.get(ip, []) if now - t < LOGIN_WINDOW]
            self.failed_logins[ip] = hits
            return len(hits) >= LOGIN_MAX_FAILS

    def record_login_fail(self, ip):
        with self.lock:
            self.failed_logins.setdefault(ip, []).append(time.time())


class Handler(BaseHTTPRequestHandler):
    server_version = "GameBoxAdmin/1.0"
    app = None  # 由 serve() 注入

    # ---------- 工具 ----------
    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.log_date_time_string(), fmt % args))

    def _send(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def _fail(self, code, message):
        self._send(code, {"error": message})

    def _body(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            raise ApiError(400, "Content-Length 非法")
        if length <= 0:
            return {}
        if length > MAX_BODY:
            raise ApiError(413, "请求体过大")
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, ValueError):
            raise ApiError(400, "请求体不是合法 JSON")

    def _token(self):
        auth = self.headers.get("Authorization") or ""
        if auth.lower().startswith("bearer "):
            return auth[7:].strip()
        return ""

    def _require(self, role=None):
        sess = self.app.resolve(self._token())
        if not sess:
            raise ApiError(401, "未登录或登录已过期")
        if role == "admin" and sess["role"] != "admin":
            raise ApiError(403, "需要管理员权限")
        return sess

    def _ip(self):
        fwd = (self.headers.get("X-Real-IP") or "").split(",")[0].strip()
        return fwd or self.client_address[0]

    def _dispatch(self, method, path, query):
        store = self.app.store
        parts = [unquote(p) for p in path.split("/") if p]
        # ---- 公开 ----
        if method == "GET" and path == "/api/health":
            return {"ok": True, "service": "game-box-admin"}
        if method == "GET" and path == "/api/storefront":
            return store.storefront()
        if method == "POST" and path == "/api/admin/login":
            ip = self._ip()
            if self.app.login_blocked(ip):
                raise ApiError(429, "登录失败次数过多，请 5 分钟后再试")
            body = self._body()
            user = store.authenticate(body.get("username", ""), body.get("password", ""))
            if not user:
                self.app.record_login_fail(ip)
                raise ApiError(401, "用户名或密码不正确")
            token = self.app.new_session(user)
            return {"token": token, "user": user, "expires_in": SESSION_TTL}
        if method == "GET" and path == "/api/admin/me":
            sess = self._require()
            return {"user": {"username": sess["username"], "role": sess["role"]}}
        if method == "POST" and path == "/api/admin/logout":
            token = self._token()
            with self.app.lock:
                self.app.sessions.pop(token, None)
            return {"ok": True}
        if method == "POST" and path == "/api/admin/me/password":
            sess = self._require()
            body = self._body()
            store.change_own_password(
                sess["username"], body.get("old_password", ""), body.get("new_password", "")
            )
            return {"ok": True}
        # ---- 游戏管理 ----
        if method == "GET" and path == "/api/admin/games":
            self._require()
            return store.admin_games()
        if method == "POST" and path == "/api/admin/games/order":
            self._require("admin")
            body = self._body()
            return store.reorder_games(body.get("ids"))
        if method == "PUT" and len(parts) == 4 and parts[:3] == ["api", "admin", "games"]:
            self._require("admin")
            return store.update_game(parts[3], self._body())
        # ---- 站点配置 ----
        if method == "GET" and path == "/api/admin/config":
            self._require()
            return {"config": store.config()}
        if method == "PUT" and path == "/api/admin/config":
            self._require("admin")
            return {"config": store.update_config(self._body())}
        # ---- 状态 ----
        if method == "GET" and path == "/api/admin/status":
            self._require()
            return store.status(self.app.started_at)
        # ---- 账号管理 ----
        if path == "/api/admin/accounts":
            if method == "GET":
                self._require("admin")
                return {"accounts": store.accounts_public()}
            if method == "POST":
                self._require("admin")
                body = self._body()
                return store.create_account(
                    body.get("username"), body.get("password"), body.get("role", "viewer")
                )
        if len(parts) == 4 and parts[:3] == ["api", "admin", "accounts"]:
            username = parts[3]
            if method == "PATCH":
                sess = self._require("admin")
                body = self._body()
                res = store.update_account(username, body)
                if "password" in body or body.get("role") != "admin":
                    self.app.drop_user_sessions(username)
                return res
            if method == "DELETE":
                sess = self._require("admin")
                res = store.delete_account(username, actor=sess["username"])
                self.app.drop_user_sessions(username)
                return res
        raise ApiError(404, "接口不存在")

    def _handle(self, method):
        try:
            parsed = urlparse(self.path)
            if not parsed.path.startswith("/api/"):
                raise ApiError(404, "接口不存在")
            result = self._dispatch(method, parsed.path, parsed.query)
            self._send(200, result)
        except ApiError as e:
            self._fail(e.status, e.message)
        except Exception as e:  # noqa: BLE001 —— 兜底防连接悬挂
            sys.stderr.write("internal error: %r\n" % (e,))
            self._fail(500, "服务器内部错误")

    def do_GET(self):
        self._handle("GET")

    def do_POST(self):
        self._handle("POST")

    def do_PUT(self):
        self._handle("PUT")

    def do_PATCH(self):
        self._handle("PATCH")

    def do_DELETE(self):
        self._handle("DELETE")


def read_or_create_initial_password(state_dir):
    """首次启动：沿用已有的初始口令文件；没有就生成一个并落盘（0600）。"""
    path = os.path.join(state_dir, "initial-admin-password.txt")
    if os.path.isfile(path):
        with open(path, "r", encoding="utf-8") as f:
            pwd = f.read().strip()
        if pwd:
            return pwd
    pwd = secrets.token_urlsafe(12)
    os.makedirs(state_dir, exist_ok=True)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(pwd + "\n")
    return pwd


def ensure_initial_admin(store, state_dir):
    if store.accounts_public():
        return None
    pwd = os.environ.get("GAME_BOX_ADMIN_PASSWORD") or read_or_create_initial_password(state_dir)
    store.create_account("admin", pwd, "admin")
    return pwd


def make_server(www_dir, state_dir, host="127.0.0.1", port=18080):
    store = Store(www_dir, state_dir)
    store.catalog()  # 启动即校验静态目录可读
    ensure_initial_admin(store, state_dir)
    app = App(store)
    handler = type("BoundHandler", (Handler,), {"app": app})
    httpd = ThreadingHTTPServer((host, port), handler)
    httpd.daemon_threads = True
    return httpd, app


def main():
    ap = argparse.ArgumentParser(description="游戏盒子管理端 API 服务")
    ap.add_argument("--www", required=True, help="静态产物目录（含 catalog.json 与 games/）")
    ap.add_argument("--state", required=True, help="持久化状态目录（store.json）")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=18080)
    args = ap.parse_args()
    httpd, _ = make_server(args.www, args.state, args.host, args.port)
    print(f"game-box-admin listening on http://{args.host}:{args.port}", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
