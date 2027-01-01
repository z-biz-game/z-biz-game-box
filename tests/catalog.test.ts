import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  allowlistOf,
  deriveGroups,
  isSafeRepoName,
  isStale,
  pickFeatured,
  platformOf,
  webIconUrl,
  webPlayUrl,
} from "../src/catalog.ts";
import type { Catalog, GameEntry } from "../src/types.ts";

const CATALOG_PATH = new URL("../public/catalog.json", import.meta.url);
const catalog: Catalog = JSON.parse(readFileSync(CATALOG_PATH, "utf8"));

describe("catalog.json（头版的数据源）", () => {
  it("计数自洽：counts 与 games 数组一致，总数等于桌面 + 手机端", () => {
    assert.equal(catalog.games.length, catalog.counts.total);
    assert.equal(
      catalog.counts.desktop + catalog.counts.mobile,
      catalog.counts.total,
      "total 必须拆得干净：desktop + mobile = total",
    );
    assert.equal(
      catalog.games.filter((g) => g.platform === "desktop").length,
      catalog.counts.desktop,
    );
  });

  it("id 全仓唯一且都是安全仓名", () => {
    const ids = catalog.games.map((g) => g.id);
    assert.equal(new Set(ids).size, ids.length, "目录里有重复 id");
    for (const id of ids) {
      assert.ok(isSafeRepoName(id), `不安全仓名: ${id}`);
    }
  });

  it("每个桌面游戏都带 Pages 地址与可读简介，iOS 游戏不带下载承诺", () => {
    for (const g of catalog.games) {
      if (g.platform === "desktop") {
        assert.match(
          g.pages_url,
          /^https:\/\/z-biz-game\.github\.io\/[a-z0-9-]+\/$/,
          `${g.id} 的 pages_url 形态不对`,
        );
        assert.ok(g.summary.length > 0, `${g.id} 缺简介`);
        assert.ok(g.git_ref.length > 0, `${g.id} 缺 git_ref`);
      } else {
        assert.doesNotMatch(g.pages_url, /^https:\/\/z-biz-game\.github\.io\//, `${g.id} 是 iOS 仓却给了 Pages 地址`);
      }
    }
  });

  it("每个桌面游戏的图标 URL（若有）指向它自己的 Pages", () => {
    for (const g of catalog.games) {
      if (g.platform === "desktop" && g.icon_url) {
        assert.ok(
          g.icon_url.startsWith(g.pages_url),
          `${g.id} 的图标不在它自己的站点上: ${g.icon_url}`,
        );
      }
    }
  });

  it("分组表与 games 一致", () => {
    assert.deepEqual(deriveGroups(catalog.games), catalog.groups);
    const counted = catalog.groups.reduce((s, g) => s + g.count, 0);
    assert.equal(counted, catalog.games.length, "分组的 count 加起来不等于游戏总数");
  });

  it("平台由仓库结构决定：网页形态有 Pages 站点，手机形态只给仓库链接", () => {
    for (const g of catalog.games) {
      assert.equal(g.platform, platformOf(catalog.games, g.id), `${g.id} 平台字段与目录不一致`);
      if (g.platform === "desktop") {
        assert.ok(
          g.pages_url.startsWith("https://z-biz-game.github.io/"),
          `${g.id} 是网页形态却没有 Pages 站点：${g.pages_url}`,
        );
      } else {
        assert.ok(
          !g.pages_url.includes("github.io"),
          `${g.id} 是手机形态却被指到 Pages 站点：${g.pages_url}`,
        );
        assert.equal(g.icon_url, "", `${g.id} 是手机形态，不该有网页图标`);
      }
    }
  });
});

describe("安装白名单", () => {
  it("整份目录就是白名单，且不含路径穿越形状", () => {
    const allowed = allowlistOf(catalog);
    assert.equal(allowed.length, catalog.games.length);
    for (const id of allowed) {
      assert.ok(!id.includes(".."), id);
      assert.ok(!id.includes("/") && !id.includes("\\"), id);
    }
  });

  it("仓名校验拒绝危险形状、放行本组织真实仓", () => {
    assert.ok(isSafeRepoName("z-biz-game-slither-cos"));
    assert.ok(isSafeRepoName("pentapack-cos"), "本组织有不带前缀的仓，不能按前缀拒绝");
    assert.equal(isSafeRepoName("../etc"), false);
    assert.equal(isSafeRepoName("Foo_Bar"), false);
    assert.equal(isSafeRepoName("-lead"), false);
    assert.equal(isSafeRepoName("ab"), false);
  });
});

describe("头条与版本判定", () => {
  const g = (over: Partial<GameEntry>): GameEntry => ({
    id: "z-biz-game-x-cos",
    display_name: "x",
    group: "E",
    group_label: "生成艺术与交互视觉",
    platform: "desktop",
    summary: "s",
    pages_url: "https://z-biz-game.github.io/z-biz-game-x-cos/",
    icon_url: "",
    size_kb: 1,
    head: "aaa",
    git_ref: "main",
    ...over,
  });

  it("头条优先取 featured 标记，否则取第一个桌面游戏；手机端永不当头条", () => {
    const games = [
      g({ id: "z-biz-game-a-cos" }),
      g({ id: "z-biz-game-b-cos", featured: true }),
      g({ id: "z-biz-game-c-cos", platform: "mobile" }),
    ];
    assert.equal(pickFeatured(games)?.id, "z-biz-game-b-cos");
    assert.equal(pickFeatured([g({ id: "z-biz-game-a-cos" })])?.id, "z-biz-game-a-cos");
    assert.equal(
      pickFeatured([g({ id: "z-biz-game-c-cos", platform: "mobile" })]),
      undefined,
      "只有手机端游戏时不能推出头条",
    );
  });

  it("有新版 = 目录 head 与装机 head 不一致；双方缺 head 时不误报", () => {
    const game = g({ head: "bbb" });
    const rec = (head: string) => ({
      repo: game.id,
      git_ref: "main",
      head,
      installed_at: "",
      bytes: 0,
      files: 0,
    });
    assert.equal(isStale(game, rec("aaa")), true);
    assert.equal(isStale(game, rec("bbb")), false);
    assert.equal(isStale(g({ head: "" }), rec("")), false);
    assert.equal(isStale(game, undefined), false);
  });

  it("网页形态开始游戏地址：托管前缀非空指向 /games/<id>/，否则退回 Pages；手机端始终仓库链接", () => {
    const desktop = g({ id: "z-biz-game-slither-cos", platform: "desktop" });
    assert.equal(webPlayUrl(desktop, "/games"), "/games/z-biz-game-slither-cos/");
    assert.equal(webPlayUrl(desktop, "/games/"), "/games/z-biz-game-slither-cos/");
    assert.equal(webPlayUrl(desktop, "  /games  "), "/games/z-biz-game-slither-cos/");
    assert.equal(webPlayUrl(desktop, ""), desktop.pages_url);
    const mobile = g({ id: "z-biz-game-sudoku-cos", platform: "mobile", pages_url: "https://github.com/z-biz-game/z-biz-game-sudoku-cos" });
    assert.equal(webPlayUrl(mobile, "/games"), mobile.pages_url);
  });

  it("网页形态图标改走同源 /games/<id>/，无托管前缀或手机端保持原样", () => {
    const desktop = g({
      id: "z-biz-game-x-cos",
      icon_url: "https://z-biz-game.github.io/z-biz-game-x-cos/icons/apple-touch-icon.png",
    });
    assert.equal(webIconUrl(desktop, "/games"), "/games/z-biz-game-x-cos/icons/apple-touch-icon.png");
    assert.equal(webIconUrl(desktop, "/games/"), "/games/z-biz-game-x-cos/icons/apple-touch-icon.png");
    assert.equal(webIconUrl(desktop, ""), desktop.icon_url);
    assert.equal(webIconUrl(g({ icon_url: "" }), "/games"), "");
    assert.equal(webIconUrl(g({ platform: "mobile", icon_url: "https://x/y.png" }), "/games"), "https://x/y.png");
  });
});
