#!/usr/bin/env python3
"""游戏盒子管理端后端的状态层：state/store.json 持久化 + 与静态 catalog.json 合并。

只依赖 Python 标准库。所有写操作先校验再原子替换，读请求直接按 mtime 缓存 catalog。
"""

import hashlib
import hmac
import json
import os
import re
import secrets
import tempfile
import threading
from datetime import datetime, timezone

DEFAULT_CONFIG = {
    "site_title": "游戏盒子",
    "site_kicker": "z-biz-game · 桌面游戏库",
    "site_en": "GAME BOX",
    "banner": "网页形态：点「开始游戏」直接在浏览器里玩；手机上可用浏览器菜单「添加到主屏幕」当应用用。",
    "theme": {
        "paper": "#f4efe3",
        "paper2": "#ebe4d4",
        "ink": "#16130f",
        "inkSoft": "#4a443a",
        "rule": "#2a251d",
        "accent": "#8c2f2f",
    },
}

CONFIG_LIMITS = {
    "site_title": 40,
    "site_kicker": 80,
    "site_en": 40,
    "banner": 200,
}
THEME_KEYS = ("paper", "paper2", "ink", "inkSoft", "rule", "accent")
HEX_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")
USERNAME_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{2,31}$")
ROLES = ("admin", "viewer")
PBKDF2_ROUNDS = 200_000


def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class ApiError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status
        self.message = message


def hash_password(password, salt=None):
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), PBKDF2_ROUNDS
    ).hex()
    return salt, digest


def verify_password(password, salt, expected):
    _, actual = hash_password(password, salt)
    return hmac.compare_digest(actual, expected)


def derive_groups(games):
    seen = {}
    for g in games:
        code = g["group"]
        if code in seen:
            seen[code]["count"] += 1
        else:
            seen[code] = {"code": code, "label": g["group_label"], "count": 1}
    return [seen[k] for k in sorted(seen)]


class Store:
    def __init__(self, www_dir, state_dir):
        self.www_dir = os.path.abspath(www_dir)
        self.state_dir = os.path.abspath(state_dir)
        self.state_path = os.path.join(self.state_dir, "store.json")
        self.lock = threading.RLock()
        self._state = None
        self._catalog = None
        self._catalog_mtime = None

    # ---------- 基础读写 ----------
    def catalog(self):
        path = os.path.join(self.www_dir, "catalog.json")
        try:
            mtime = os.stat(path).st_mtime
        except FileNotFoundError:
            raise ApiError(500, "静态目录缺 catalog.json")
        with self.lock:
            if self._catalog is None or mtime != self._catalog_mtime:
                with open(path, "r", encoding="utf-8") as f:
                    self._catalog = json.load(f)
                self._catalog_mtime = mtime
            return self._catalog

    def _default_state(self):
        return {
            "schema": 1,
            "updated_at": now_iso(),
            "config": json.loads(json.dumps(DEFAULT_CONFIG)),
            "games": {},
            "accounts": [],
        }

    def state(self):
        with self.lock:
            if self._state is None:
                if os.path.exists(self.state_path):
                    with open(self.state_path, "r", encoding="utf-8") as f:
                        self._state = json.load(f)
                else:
                    self._state = self._default_state()
                self._state.setdefault("schema", 1)
                self._state.setdefault("config", json.loads(json.dumps(DEFAULT_CONFIG)))
                self._state.setdefault("games", {})
                self._state.setdefault("accounts", [])
            return self._state

    def save(self):
        with self.lock:
            st = self.state()
            st["updated_at"] = now_iso()
            os.makedirs(self.state_dir, exist_ok=True)
            fd, tmp = tempfile.mkstemp(dir=self.state_dir, prefix=".store-", suffix=".json")
            try:
                with os.fdopen(fd, "w", encoding="utf-8") as f:
                    json.dump(st, f, ensure_ascii=False, indent=2)
                    f.flush()
                    os.fsync(f.fileno())
                os.replace(tmp, self.state_path)
            finally:
                if os.path.exists(tmp):
                    os.unlink(tmp)

    # ---------- 游戏（上架 / 下架 / 排序 / 头条 / 文案） ----------
    def _groups_map(self, cat):
        return {g["code"]: g["label"] for g in cat.get("groups", [])}

    def merged_games(self, include_unpublished=True):
        cat = self.catalog()
        labels = self._groups_map(cat)
        st = self.state()
        out = []
        for idx, g in enumerate(cat.get("games", [])):
            ov = st["games"].get(g["id"], {})
            order = ov.get("order", idx)
            if not isinstance(order, (int, float)):
                order = idx
            group = ov.get("group") or g["group"]
            merged = dict(g)
            merged["display_name"] = ov.get("display_name") or g["display_name"]
            merged["summary"] = ov.get("summary") or g["summary"]
            merged["group"] = group
            merged["group_label"] = labels.get(group, g.get("group_label", group))
            if ov.get("featured") is not None:
                merged["featured"] = bool(ov["featured"])
            merged["published"] = bool(ov.get("published", True))
            merged["order"] = order
            merged["_orig_index"] = idx
            out.append(merged)
        out.sort(key=lambda x: (x["order"], x["_orig_index"]))
        if not include_unpublished:
            out = [x for x in out if x["published"]]
        for x in out:
            x.pop("_orig_index", None)
        return out

    def admin_games(self):
        cat = self.catalog()
        groups = [{"code": k, "label": v} for k, v in sorted(self._groups_map(cat).items())]
        return {"games": self.merged_games(True), "groups": groups}

    def update_game(self, game_id, patch):
        cat = self.catalog()
        ids = [g["id"] for g in cat.get("games", [])]
        if game_id not in ids:
            raise ApiError(404, f"目录里没有游戏 {game_id}")
        if not isinstance(patch, dict):
            raise ApiError(400, "请求体必须是 JSON 对象")
        allowed = {"published", "featured", "order", "display_name", "summary", "group"}
        unknown = set(patch) - allowed
        if unknown:
            raise ApiError(400, f"不支持的字段: {', '.join(sorted(unknown))}")
        labels = self._groups_map(cat)
        updates = {}
        if "published" in patch:
            if not isinstance(patch["published"], bool):
                raise ApiError(400, "published 必须是布尔值")
            updates["published"] = patch["published"]
        if "featured" in patch:
            if not isinstance(patch["featured"], bool):
                raise ApiError(400, "featured 必须是布尔值")
        if "order" in patch:
            if isinstance(patch["order"], bool) or not isinstance(patch["order"], (int, float)):
                raise ApiError(400, "order 必须是数字")
            updates["order"] = int(patch["order"])
        for key, limit in (("display_name", 80), ("summary", 1200)):
            if key in patch:
                if not isinstance(patch[key], str):
                    raise ApiError(400, f"{key} 必须是字符串")
                val = patch[key].strip()
                if len(val) > limit:
                    raise ApiError(400, f"{key} 不能超过 {limit} 字")
                updates[key] = val
        if "group" in patch:
            if patch["group"] not in labels:
                raise ApiError(400, f"未知分组: {patch['group']}")
            updates["group"] = patch["group"]

        with self.lock:
            st = self.state()
            if "featured" in patch:
                if patch["featured"]:
                    for gid in ids:
                        if gid != game_id:
                            st["games"].setdefault(gid, {})["featured"] = False
                updates["featured"] = patch["featured"]
            cur = st["games"].setdefault(game_id, {})
            cur.update(updates)
            # 空字符串覆盖 = 恢复默认（不保留 override 键）
            for key in ("display_name", "summary"):
                if key in cur and not cur[key]:
                    cur.pop(key, None)
            self.save()
            return self._game_view(game_id)

    def _game_view(self, game_id):
        for g in self.merged_games(True):
            if g["id"] == game_id:
                return g
        raise ApiError(404, f"目录里没有游戏 {game_id}")

    def reorder_games(self, ids):
        cat = self.catalog()
        all_ids = [g["id"] for g in cat.get("games", [])]
        if not isinstance(ids, list) or not all(isinstance(x, str) for x in ids):
            raise ApiError(400, "ids 必须是字符串数组")
        if len(ids) != len(all_ids) or set(ids) != set(all_ids):
            raise ApiError(400, "ids 必须恰好包含目录里的全部游戏（不多不少不重复）")
        with self.lock:
            st = self.state()
            for i, gid in enumerate(ids):
                st["games"].setdefault(gid, {})["order"] = i
            self.save()
        return self.admin_games()

    # ---------- 站点配置 ----------
    def config(self):
        st = self.state()
        merged = json.loads(json.dumps(DEFAULT_CONFIG))
        cfg = st.get("config") or {}
        for k in CONFIG_LIMITS:
            if isinstance(cfg.get(k), str):
                merged[k] = cfg[k]
        theme = cfg.get("theme") or {}
        for k in THEME_KEYS:
            if isinstance(theme.get(k), str):
                merged["theme"][k] = theme[k]
        return merged

    def update_config(self, patch):
        if not isinstance(patch, dict):
            raise ApiError(400, "请求体必须是 JSON 对象")
        allowed = set(CONFIG_LIMITS) | {"theme"}
        unknown = set(patch) - allowed
        if unknown:
            raise ApiError(400, f"不支持的字段: {', '.join(sorted(unknown))}")
        clean = {}
        for key, limit in CONFIG_LIMITS.items():
            if key in patch:
                val = patch[key]
                if not isinstance(val, str):
                    raise ApiError(400, f"{key} 必须是字符串")
                val = val.strip()
                if len(val) > limit:
                    raise ApiError(400, f"{key} 不能超过 {limit} 字")
                clean[key] = val
        if "theme" in patch:
            theme = patch["theme"]
            if not isinstance(theme, dict):
                raise ApiError(400, "theme 必须是对象")
            bad = set(theme) - set(THEME_KEYS)
            if bad:
                raise ApiError(400, f"不支持的主题色: {', '.join(sorted(bad))}")
            clean_theme = {}
            for k, v in theme.items():
                if not isinstance(v, str) or not HEX_COLOR.match(v.strip()):
                    raise ApiError(400, f"主题色 {k} 必须是 #rrggbb")
                clean_theme[k] = v.strip().lower()
            clean["theme"] = clean_theme
        with self.lock:
            st = self.state()
            cfg = st.setdefault("config", json.loads(json.dumps(DEFAULT_CONFIG)))
            for k, v in clean.items():
                if k == "theme":
                    cfg.setdefault("theme", {}).update(v)
                else:
                    cfg[k] = v
            self.save()
        return self.config()

    # ---------- 用户端门面（合并后的配置 + 目录） ----------
    def storefront(self):
        cat = self.catalog()
        games = self.merged_games(include_unpublished=False)
        desktop = [g for g in games if g["platform"] == "desktop"]
        mobile = [g for g in games if g["platform"] == "mobile"]
        catalog = {
            "generated_at": cat.get("generated_at", ""),
            "source": cat.get("source", ""),
            "org": cat.get("org", ""),
            "counts": {"total": len(games), "desktop": len(desktop), "mobile": len(mobile)},
            "groups": derive_groups(games),
            "games": games,
        }
        return {
            "config": self.config(),
            "catalog": catalog,
            "updated_at": self.state().get("updated_at", ""),
        }

    # ---------- 账号 ----------
    def _find_account(self, username):
        for a in self.state().get("accounts", []):
            if a["username"] == username:
                return a
        return None

    def accounts_public(self):
        return [
            {
                "username": a["username"],
                "role": a["role"],
                "created_at": a.get("created_at", ""),
                "last_login": a.get("last_login"),
            }
            for a in self.state().get("accounts", [])
        ]

    def create_account(self, username, password, role="viewer"):
        username = (username or "").strip()
        if not USERNAME_RE.match(username):
            raise ApiError(400, "用户名须为 3-32 位小写字母/数字/-/_，且以字母或数字开头")
        if not isinstance(password, str) or not (8 <= len(password) <= 128):
            raise ApiError(400, "密码长度须为 8-128 位")
        if role not in ROLES:
            raise ApiError(400, f"角色只能是 {' / '.join(ROLES)}")
        with self.lock:
            if self._find_account(username):
                raise ApiError(409, "用户名已存在")
            salt, digest = hash_password(password)
            self.state()["accounts"].append(
                {
                    "username": username,
                    "role": role,
                    "salt": salt,
                    "hash": digest,
                    "created_at": now_iso(),
                    "last_login": None,
                }
            )
            self.save()
        return {"username": username, "role": role}

    def update_account(self, username, patch):
        if not isinstance(patch, dict):
            raise ApiError(400, "请求体必须是 JSON 对象")
        unknown = set(patch) - {"role", "password"}
        if unknown:
            raise ApiError(400, f"不支持的字段: {', '.join(sorted(unknown))}")
        with self.lock:
            acc = self._find_account(username)
            if not acc:
                raise ApiError(404, "账号不存在")
            if "role" in patch:
                role = patch["role"]
                if role not in ROLES:
                    raise ApiError(400, f"角色只能是 {' / '.join(ROLES)}")
                if acc["role"] == "admin" and role != "admin":
                    admins = [a for a in self.state()["accounts"] if a["role"] == "admin"]
                    if len(admins) <= 1:
                        raise ApiError(400, "至少保留一个管理员账号")
                acc["role"] = role
            if "password" in patch:
                pwd = patch["password"]
                if not isinstance(pwd, str) or not (8 <= len(pwd) <= 128):
                    raise ApiError(400, "密码长度须为 8-128 位")
                acc["salt"], acc["hash"] = hash_password(pwd)
            self.save()
        return {"username": username, "role": acc["role"]}

    def delete_account(self, username, actor=None):
        with self.lock:
            acc = self._find_account(username)
            if not acc:
                raise ApiError(404, "账号不存在")
            if actor and username == actor:
                raise ApiError(400, "不能删除当前登录的账号")
            if acc["role"] == "admin":
                admins = [a for a in self.state()["accounts"] if a["role"] == "admin"]
                if len(admins) <= 1:
                    raise ApiError(400, "至少保留一个管理员账号")
            self.state()["accounts"] = [
                a for a in self.state()["accounts"] if a["username"] != username
            ]
            self.save()
        return {"deleted": username}

    def authenticate(self, username, password):
        with self.lock:
            acc = self._find_account((username or "").strip())
            if not acc or not isinstance(password, str):
                return None
            if not verify_password(password, acc["salt"], acc["hash"]):
                return None
            acc["last_login"] = now_iso()
            self.save()
            return {"username": acc["username"], "role": acc["role"]}

    def change_own_password(self, username, old_password, new_password):
        with self.lock:
            acc = self._find_account(username)
            if not acc or not verify_password(old_password, acc["salt"], acc["hash"]):
                raise ApiError(400, "原密码不正确")
            if not isinstance(new_password, str) or not (8 <= len(new_password) <= 128):
                raise ApiError(400, "新密码长度须为 8-128 位")
            acc["salt"], acc["hash"] = hash_password(new_password)
            self.save()
        return {"username": username}

    def account_role(self, username):
        acc = self._find_account(username)
        return acc["role"] if acc else None

    # ---------- 状态 ----------
    def status(self, started_at):
        cat = self.catalog()
        games = self.merged_games(True)
        desktop = [g for g in games if g["platform"] == "desktop"]
        missing = []
        for g in desktop:
            idx = os.path.join(self.www_dir, "games", g["id"], "index.html")
            if not os.path.isfile(idx):
                missing.append(g["id"])
        build_info = {}
        bi = os.path.join(self.www_dir, "build-info.json")
        if os.path.isfile(bi):
            try:
                with open(bi, "r", encoding="utf-8") as f:
                    build_info = json.load(f)
            except (OSError, ValueError):
                build_info = {}
        deployed_at = ""
        idx_path = os.path.join(self.www_dir, "index.html")
        if os.path.isfile(idx_path):
            deployed_at = datetime.fromtimestamp(
                os.stat(idx_path).st_mtime, timezone.utc
            ).strftime("%Y-%m-%dT%H:%M:%SZ")
        import platform
        import socket

        return {
            "build": build_info,
            "deployed_at": deployed_at,
            "state_updated_at": self.state().get("updated_at", ""),
            "counts": {
                "total": len(games),
                "published": sum(1 for g in games if g["published"]),
                "desktop": len(desktop),
                "mobile": len(games) - len(desktop),
            },
            "sites": {
                "desktop_total": len(desktop),
                "ready": len(desktop) - len(missing),
                "missing": missing,
            },
            "server": {
                "hostname": socket.gethostname(),
                "python": platform.python_version(),
                "uptime_sec": int(datetime.now(timezone.utc).timestamp() - started_at),
                "www_dir": self.www_dir,
                "state_path": self.state_path,
            },
        }
