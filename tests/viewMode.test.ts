import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { MOBILE_MAX_WIDTH, viewModeForWidth } from "../src/viewMode.ts";

describe("web 端视口形态判定", () => {
  it("手机竖屏宽度判为手机版", () => {
    assert.equal(viewModeForWidth(320), "mobile");
    assert.equal(viewModeForWidth(390), "mobile");
    assert.equal(viewModeForWidth(430), "mobile");
  });

  it("阈值边界：等于 768 算手机版，769 起算桌面版", () => {
    assert.equal(viewModeForWidth(MOBILE_MAX_WIDTH), "mobile");
    assert.equal(viewModeForWidth(MOBILE_MAX_WIDTH + 1), "desktop");
  });

  it("平板横屏与桌面窗口判为桌面版", () => {
    assert.equal(viewModeForWidth(1024), "desktop");
    assert.equal(viewModeForWidth(1280), "desktop");
    assert.equal(viewModeForWidth(1920), "desktop");
  });
});
