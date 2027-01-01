import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { mergeConfig } from "../src/storefront.ts";

describe("用户端门面配置合并", () => {
  it("空/残缺输入回落到默认配置", () => {
    const d = mergeConfig(null);
    assert.equal(d.site_title, "游戏盒子");
    assert.equal(d.theme.accent, "#24aa42");
    const p = mergeConfig({ site_title: "  新盒子  ", theme: { accent: "#112233" } });
    assert.equal(p.site_title, "新盒子");
    assert.equal(p.theme.accent, "#112233");
    assert.equal(p.theme.paper, "#ffffff", "没给的字段保留默认");
  });

  it("非法颜色与空标题不覆盖默认", () => {
    const c = mergeConfig({
      site_title: "   ",
      site_en: "MY BOX",
      theme: { accent: "red", ink: "#16130f" },
    });
    assert.equal(c.site_title, "游戏盒子");
    assert.equal(c.site_en, "MY BOX");
    assert.equal(c.theme.accent, "#24aa42");
    assert.equal(c.theme.ink, "#16130f");
  });
});
