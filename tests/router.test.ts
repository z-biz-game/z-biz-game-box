import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { parseRoute, pathOf } from "../src/router.ts";

describe("商店路由解析", () => {
  it("首页、分类、手机端、我的库与搜索", () => {
    assert.deepEqual(parseRoute("/", ""), { name: "home" });
    assert.deepEqual(parseRoute("/browse/desktop", "?group=B"), { name: "desktop", group: "B" });
    assert.deepEqual(parseRoute("/browse/mobile", ""), { name: "mobile", group: "" });
    assert.deepEqual(parseRoute("/browse/mobile", "?group=B"), { name: "mobile", group: "B" });
    assert.deepEqual(parseRoute("/category/A", ""), { name: "category", code: "A" });
    assert.deepEqual(parseRoute("/category/E%20x", ""), { name: "category", code: "E x" });
    assert.deepEqual(parseRoute("/library", ""), { name: "library" });
    assert.deepEqual(parseRoute("/search", "?q=akari"), { name: "search", query: "akari" });
  });

  it("详情页深链接、编码与未知路径回落", () => {
    assert.deepEqual(parseRoute("/app/z-biz-game-akari-cos", ""), { name: "app", id: "z-biz-game-akari-cos" });
    assert.deepEqual(parseRoute("/app/a%20b/", ""), { name: "app", id: "a b" });
    assert.deepEqual(parseRoute("/no-such-page", ""), { name: "home" });
    assert.equal(pathOf({ name: "app", id: "z-biz-game-akari-cos" }), "/app/z-biz-game-akari-cos");
    assert.equal(pathOf({ name: "desktop", group: "A" }), "/browse/desktop?group=A");
    assert.equal(pathOf({ name: "search", query: "akari" }), "/search?q=akari");
    assert.equal(pathOf({ name: "mobile", group: "B" }), "/browse/mobile?group=B");
    assert.equal(pathOf({ name: "mobile", group: "" }), "/browse/mobile");
    assert.equal(pathOf({ name: "category", code: "A" }), "/category/A");
  });
});
