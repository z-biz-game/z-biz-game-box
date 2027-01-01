import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { filterGames } from "../src/search.ts";
import { primaryAction } from "../src/gameAction.ts";
import type { GameEntry, InstallRecord } from "../src/types.ts";

function game(partial: Partial<GameEntry> & Pick<GameEntry, "id" | "platform">): GameEntry {
  return {
    display_name: partial.id,
    group: "A",
    group_label: "益智消除与棋类",
    summary: "",
    pages_url: `https://example.test/${partial.id}/`,
    icon_url: "",
    size_kb: 1024,
    head: "abc",
    git_ref: "main",
    ...partial,
  };
}

const akari = game({ id: "z-biz-game-akari-cos", platform: "desktop", display_name: "明路 · Akari", summary: "灯塔推理" });
const ios = game({ id: "z-biz-game-24points-cos", platform: "mobile", display_name: "24 点", summary: "四则运算" });

describe("搜索过滤", () => {
  it("空查询返回原列表；多词需全部命中", () => {
    assert.equal(filterGames([akari, ios], "   ").length, 2);
    assert.deepEqual(
      filterGames([akari, ios], "akari 推理").map((g) => g.id),
      ["z-biz-game-akari-cos"],
    );
    assert.deepEqual(
      filterGames([akari, ios], "四则").map((g) => g.id),
      ["z-biz-game-24points-cos"],
    );
  });
});

describe("卡片主操作判定", () => {
  const calls: string[] = [];
  const cb = {
    onPlayHosted: () => calls.push("playHosted"),
    onInstall: () => calls.push("install"),
    onLaunch: () => calls.push("launch"),
    onOpenOnline: () => calls.push("online"),
  };
  const installed: InstallRecord = {
    repo: akari.id,
    git_ref: "main",
    head: "abc",
    installed_at: "2027-01-01T00:00:00Z",
    bytes: 1,
    files: 1,
  };

  it("手机端始终是仓库链接", () => {
    const a = primaryAction({ game: ios, webHosted: true, ...cb });
    assert.equal(a.label, "仓库链接");
    a.run();
    assert.deepEqual(calls.pop(), "online");
  });

  it("桌面端：托管→开始游戏，未托管→下载，已装→启动", () => {
    const hosted = primaryAction({ game: akari, webHosted: true, ...cb });
    assert.equal(hosted.label, "开始游戏");
    hosted.run();
    assert.deepEqual(calls.pop(), "playHosted");

    const local = primaryAction({ game: akari, webHosted: false, ...cb });
    assert.equal(local.label, "下载");
    local.run();
    assert.deepEqual(calls.pop(), "install");

    const installedAct = primaryAction({ game: akari, installed, busy: true, webHosted: true, ...cb });
    assert.equal(installedAct.label, "开始游戏");
    assert.equal(installedAct.disabled, true);
  });
});
