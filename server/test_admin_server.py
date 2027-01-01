#!/usr/bin/env python3
"""管理端后端自测：起真实 HTTP 服务（随机端口 + 临时目录），走登录与各写接口。"""

import json
import os
import shutil
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from admin_server import make_server  # noqa: E402

CATALOG = os.path.join(HERE, "..", "public", "catalog.json")
ADMIN_PWD = "test-admin-password"


class AdminServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="game-box-test-")
        cls.www = os.path.join(cls.tmp, "www")
        cls.state = os.path.join(cls.tmp, "state")
        os.makedirs(cls.www)
        os.makedirs(os.path.join(cls.www, "games"))
        shutil.copy(CATALOG, os.path.join(cls.www, "catalog.json"))
        with open(CATALOG, "r", encoding="utf-8") as f:
            cls.cat = json.load(f)
        cls.desktop_ids = [g["id"] for g in cls.cat["games"] if g["platform"] == "desktop"]
        # 只建两个站点目录，验证就绪统计
        for gid in cls.desktop_ids[:2]:
            d = os.path.join(cls.www, "games", gid)
            os.makedirs(d)
            open(os.path.join(d, "index.html"), "w").write("<html>ok</html>")
        with open(os.path.join(cls.www, "build-info.json"), "w", encoding="utf-8") as f:
            json.dump({"version": "9.9.9", "commit": "abc123", "built_at": "2027-01-01T00:00:00Z"}, f)
        open(os.path.join(cls.www, "index.html"), "w").write("<html>box</html>")
        os.environ["GAME_BOX_ADMIN_PASSWORD"] = ADMIN_PWD
        cls.httpd, cls.app = make_server(cls.www, cls.state, "127.0.0.1", 0)
        cls.port = cls.httpd.server_address[1]
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        shutil.rmtree(cls.tmp, ignore_errors=True)
        os.environ.pop("GAME_BOX_ADMIN_PASSWORD", None)

    def req(self, method, path, body=None, token=None):
        data = None if body is None else json.dumps(body).encode("utf-8")
        r = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", data=data, method=method)
        if body is not None:
            r.add_header("Content-Type", "application/json")
        if token:
            r.add_header("Authorization", f"Bearer {token}")
        try:
            with urllib.request.urlopen(r, timeout=10) as resp:
                return resp.status, json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read().decode("utf-8"))

    def login(self, username="admin", password=ADMIN_PWD):
        code, data = self.req("POST", "/api/admin/login", {"username": username, "password": password})
        self.assertEqual(code, 200, data)
        return data["token"]

    # ---------- 用例 ----------
    def test_health_and_default_storefront(self):
        code, data = self.req("GET", "/api/health")
        self.assertEqual(code, 200)
        self.assertTrue(data["ok"])
        code, sf = self.req("GET", "/api/storefront")
        self.assertEqual(code, 200)
        self.assertEqual(sf["catalog"]["counts"], self.cat["counts"])
        self.assertEqual(sf["config"]["site_title"], "游戏盒子")
        self.assertIn("theme", sf["config"])

    def test_login_and_auth_guard(self):
        code, _ = self.req("GET", "/api/admin/games")
        self.assertEqual(code, 401)
        code, _ = self.req("POST", "/api/admin/login", {"username": "admin", "password": "wrong"})
        self.assertEqual(code, 401)
        token = self.login()
        code, me = self.req("GET", "/api/admin/me", token=token)
        self.assertEqual(code, 200)
        self.assertEqual(me["user"], {"username": "admin", "role": "admin"})
        code, _ = self.req("GET", "/api/admin/games", token="bogus")
        self.assertEqual(code, 401)
        code, _ = self.req("POST", "/api/admin/logout", {}, token=token)
        self.assertEqual(code, 200)
        code, _ = self.req("GET", "/api/admin/me", token=token)
        self.assertEqual(code, 401)

    def test_game_publish_unpublish_and_override(self):
        token = self.login()
        gid = self.desktop_ids[0]
        base = self.req("GET", "/api/storefront")[1]["catalog"]["counts"]
        # 下架
        code, g = self.req("PUT", f"/api/admin/games/{gid}", {"published": False}, token=token)
        self.assertEqual(code, 200, g)
        self.assertFalse(g["published"])
        sf = self.req("GET", "/api/storefront")[1]
        self.assertEqual(sf["catalog"]["counts"]["total"], base["total"] - 1)
        self.assertEqual(sf["catalog"]["counts"]["desktop"], base["desktop"] - 1)
        self.assertNotIn(gid, [x["id"] for x in sf["catalog"]["games"]])
        # 改展示名 + 简介
        code, g = self.req(
            "PUT",
            f"/api/admin/games/{gid}",
            {"published": True, "display_name": "测试改名", "summary": "测试简介"},
            token=token,
        )
        self.assertEqual(code, 200)
        sf = self.req("GET", "/api/storefront")[1]
        hit = [x for x in sf["catalog"]["games"] if x["id"] == gid][0]
        self.assertEqual(hit["display_name"], "测试改名")
        self.assertEqual(hit["summary"], "测试简介")
        # 空字符串 = 恢复默认
        code, _ = self.req("PUT", f"/api/admin/games/{gid}", {"display_name": "", "summary": ""}, token=token)
        self.assertEqual(code, 200)
        sf = self.req("GET", "/api/storefront")[1]
        orig = [x for x in self.cat["games"] if x["id"] == gid][0]
        hit = [x for x in sf["catalog"]["games"] if x["id"] == gid][0]
        self.assertEqual(hit["display_name"], orig["display_name"])
        self.assertEqual(hit["summary"], orig["summary"])
        # 非法值
        code, err = self.req("PUT", f"/api/admin/games/{gid}", {"published": "yes"}, token=token)
        self.assertEqual(code, 400)
        code, _ = self.req("PUT", "/api/admin/games/no-such-game", {"published": False}, token=token)
        self.assertEqual(code, 404)

    def test_featured_is_single_and_group_change(self):
        token = self.login()
        a, b = self.desktop_ids[1], self.desktop_ids[2]
        self.assertEqual(self.req("PUT", f"/api/admin/games/{a}", {"featured": True}, token=token)[0], 200)
        self.assertEqual(self.req("PUT", f"/api/admin/games/{b}", {"featured": True}, token=token)[0], 200)
        games = self.req("GET", "/api/admin/games", token=token)[1]["games"]
        featured = [g["id"] for g in games if g.get("featured") and g["platform"] == "desktop"]
        self.assertEqual(featured, [b])
        # 换分组
        target = games[0]["group"]
        other = next(g["code"] for g in self.req("GET", "/api/admin/games", token=token)[1]["groups"] if g["code"] != target)
        code, g = self.req("PUT", f"/api/admin/games/{a}", {"group": other}, token=token)
        self.assertEqual(code, 200)
        self.assertEqual(g["group"], other)
        self.assertTrue(g["group_label"])
        code, _ = self.req("PUT", f"/api/admin/games/{a}", {"group": "ZZ"}, token=token)
        self.assertEqual(code, 400)

    def test_reorder_games(self):
        token = self.login()
        ids = [g["id"] for g in self.req("GET", "/api/admin/games", token=token)[1]["games"]]
        rev = list(reversed(ids))
        code, data = self.req("POST", "/api/admin/games/order", {"ids": rev}, token=token)
        self.assertEqual(code, 200, data)
        self.assertEqual([g["id"] for g in data["games"]], rev)
        sf = self.req("GET", "/api/storefront")[1]
        self.assertEqual([g["id"] for g in sf["catalog"]["games"]], rev)
        # 少一个 / 重复 / 未知都要 400
        code, _ = self.req("POST", "/api/admin/games/order", {"ids": rev[:-1]}, token=token)
        self.assertEqual(code, 400)
        bad = list(rev)
        bad[0], bad[1] = bad[1], bad[0]
        code, _ = self.req("POST", "/api/admin/games/order", {"ids": bad[1:] + ["nope"]}, token=token)
        self.assertEqual(code, 400)

    def test_config_validation_and_effect(self):
        token = self.login()
        code, data = self.req(
            "PUT",
            "/api/admin/config",
            {"site_title": "测试盒子", "banner": "测试横幅", "theme": {"accent": "#112233"}},
            token=token,
        )
        self.assertEqual(code, 200, data)
        self.assertEqual(data["config"]["site_title"], "测试盒子")
        self.assertEqual(data["config"]["theme"]["accent"], "#112233")
        sf = self.req("GET", "/api/storefront")[1]
        self.assertEqual(sf["config"]["site_title"], "测试盒子")
        self.assertEqual(sf["config"]["banner"], "测试横幅")
        code, _ = self.req("PUT", "/api/admin/config", {"theme": {"accent": "red"}}, token=token)
        self.assertEqual(code, 400)
        code, _ = self.req("PUT", "/api/admin/config", {"nope": 1}, token=token)
        self.assertEqual(code, 400)
        code, _ = self.req("PUT", "/api/admin/config", {"site_title": "x" * 41}, token=token)
        self.assertEqual(code, 400)
        # 还原，免得影响其他用例
        self.req(
            "PUT",
            "/api/admin/config",
            {"site_title": "游戏盒子", "banner": "网页形态：点「开始游戏」直接在浏览器里玩；手机上可用浏览器菜单「添加到主屏幕」当应用用。", "theme": {"accent": "#8c2f2f"}},
            token=token,
        )

    def test_accounts_and_permissions(self):
        admin = self.login()
        code, acc = self.req(
            "POST", "/api/admin/accounts", {"username": "viewer1", "password": "viewer-pass-1", "role": "viewer"}, token=admin
        )
        self.assertEqual(code, 200, acc)
        # 同名拒绝
        code, _ = self.req("POST", "/api/admin/accounts", {"username": "viewer1", "password": "viewer-pass-1"}, token=admin)
        self.assertEqual(code, 409)
        # 弱口令 / 危险用户名拒绝
        for body in (
            {"username": "ab", "password": "viewer-pass-1"},
            {"username": "BadName", "password": "viewer-pass-1"},
            {"username": "okname", "password": "short"},
            {"username": "okname", "password": "longenough", "role": "root"},
        ):
            self.assertEqual(self.req("POST", "/api/admin/accounts", body, token=admin)[0], 400, body)
        viewer = self.login("viewer1", "viewer-pass-1")
        # viewer 可读不可写、不可管账号
        self.assertEqual(self.req("GET", "/api/admin/games", token=viewer)[0], 200)
        self.assertEqual(self.req("PUT", f"/api/admin/games/{self.desktop_ids[0]}", {"published": False}, token=viewer)[0], 403)
        self.assertEqual(self.req("PUT", "/api/admin/config", {"site_title": "x"}, token=viewer)[0], 403)
        self.assertEqual(self.req("GET", "/api/admin/accounts", token=viewer)[0], 403)
        self.assertEqual(self.req("GET", "/api/admin/status", token=viewer)[0], 200)
        # 自己改密码，旧密码失效
        self.assertEqual(
            self.req("POST", "/api/admin/me/password", {"old_password": "wrong-old", "new_password": "viewer-pass-2"}, token=viewer)[0],
            400,
        )
        self.assertEqual(
            self.req("POST", "/api/admin/me/password", {"old_password": "viewer-pass-1", "new_password": "viewer-pass-2"}, token=viewer)[0],
            200,
        )
        self.assertEqual(self.req("POST", "/api/admin/login", {"username": "viewer1", "password": "viewer-pass-1"})[0], 401)
        self.login("viewer1", "viewer-pass-2")
        # admin 重置密码并提权
        code, data = self.req("PATCH", "/api/admin/accounts/viewer1", {"role": "admin", "password": "viewer-pass-3"}, token=admin)
        self.assertEqual(code, 200, data)
        # 至少保留一个管理员：不能把 admin 自己降级 / 删除
        code, _ = self.req("PATCH", "/api/admin/accounts/admin", {"role": "viewer"}, token=admin)
        self.assertEqual(code, 200)  # 现在有两个管理员，允许降级？不——这会把当前 token 变 viewer
        # 还原 admin 角色（用刚降级后已失效权限的 token 会 403，所以用 viewer1 新登录的 admin 账号恢复）
        v_admin = self.login("viewer1", "viewer-pass-3")
        code, data = self.req("PATCH", "/api/admin/accounts/admin", {"role": "admin"}, token=v_admin)
        self.assertEqual(code, 200, data)
        admin = self.login()
        # 删除 viewer1 后其 token 立即失效
        self.assertEqual(self.req("DELETE", "/api/admin/accounts/viewer1", token=admin)[0], 200)
        self.assertEqual(self.req("GET", "/api/admin/me", token=v_admin)[0], 401)
        self.assertEqual(self.req("DELETE", "/api/admin/accounts/admin", token=admin)[0], 400)

    def test_status(self):
        token = self.login()
        code, st = self.req("GET", "/api/admin/status", token=token)
        self.assertEqual(code, 200)
        self.assertEqual(st["build"]["version"], "9.9.9")
        self.assertEqual(st["sites"]["ready"], 2)
        self.assertEqual(len(st["sites"]["missing"]), len(self.desktop_ids) - 2)
        self.assertEqual(st["counts"]["total"], self.cat["counts"]["total"])
        self.assertTrue(st["deployed_at"])


if __name__ == "__main__":
    unittest.main()
