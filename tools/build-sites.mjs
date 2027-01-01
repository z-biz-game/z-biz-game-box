#!/usr/bin/env node
// 把目录里的 98 款网页游戏各自组装成静态站，写到目标目录（默认 build/web/games/<id>/）。
//
// 组装规则与桌面端安装管线同源：仓里有 tools/assemble-site.sh 就跑它（Pages 线上发布
// 用的同一支清单）；没有该脚本的仓按静态站点约定拷贝（index.html / manifest / sw /
// css / js / icons / assets …）。组装完立即查 index.html 的相对引用是否齐全，缺文件当场报。
//
// 用法: node tools/build-sites.mjs [输出目录]

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const WORKSPACE = join(ROOT, "..");
const CATALOG = join(ROOT, "public", "catalog.json");

// 没有 assemble-site.sh 的仓：按各仓 pages.yml / 页面引用的静态站点约定拷。
// 根目录下按扩展名收的文件（各仓把 css/js/manifest 放在根目录的命名不统一，
// 例如 styles.css / preload.js / game.js / sw-register.js，不能靠固定文件名清单。）
const ROOT_EXTS = new Set([
  ".html",
  ".css",
  ".js",
  ".mjs",
  ".webmanifest",
  ".svg",
  ".ico",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".txt",
  ".xml",
  ".wasm",
  ".mp3",
  ".ogg",
  ".wav",
]);
const STATIC_DIRS = [
  "css",
  "js",
  "icons",
  "assets",
  "art",
  "textures",
  "levels",
  "og",
  "social",
  "vendor",
  "img",
  "fonts",
  "audio",
  "sounds",
  "data",
];

function resolveRepoDir(id) {
  const direct = join(WORKSPACE, id);
  if (existsSync(direct)) return direct;
  const prefixed = join(WORKSPACE, `z-biz-game-${id}`);
  return existsSync(prefixed) ? prefixed : null;
}

function copyFallback(repoDir, dest) {
  mkdirSync(dest, { recursive: true });
  for (const name of readdirSync(repoDir)) {
    const src = join(repoDir, name);
    if (!statSync(src).isFile()) continue;
    const ext = extname(name).toLowerCase();
    if (!ROOT_EXTS.has(ext)) continue;
    cpSync(src, join(dest, name));
  }
  for (const d of STATIC_DIRS) {
    const src = join(repoDir, d);
    if (!existsSync(src) || !statSync(src).isDirectory()) continue;
    cpSync(src, join(dest, d), {
      recursive: true,
      filter: (p) => !p.split("/").some((seg) => seg.startsWith(".")),
    });
  }
}

export function assembleOne({ id, repoDir, dest }) {
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dirname(dest), { recursive: true });
  const script = join(repoDir, "tools", "assemble-site.sh");
  if (existsSync(script)) {
    const r = spawnSync("bash", [script, dest], { cwd: repoDir, encoding: "utf8" });
    if (r.status !== 0) {
      return {
        id,
        ok: false,
        how: "assemble-site.sh",
        error: (r.stderr || r.stdout || "").trim().slice(-400) || `exit ${r.status}`,
      };
    }
    const ok = existsSync(join(dest, "index.html"));
    return { id, ok, how: "assemble-site.sh", error: ok ? "" : "产物缺 index.html" };
  }
  copyFallback(repoDir, dest);
  const ok = existsSync(join(dest, "index.html"));
  return { id, ok, how: "fallback", error: ok ? "" : "产物缺 index.html" };
}

/** index.html 里的相对 href/src 是否都在产物里（外链 / 锚点 / 绝对路径不算）。 */
export function missingRefs(dest) {
  const html = readFileSync(join(dest, "index.html"), "utf8");
  const refs = [...html.matchAll(/(?:href|src)=["']([^"']+)["']/g)].map((m) => m[1]);
  const missing = new Set();
  for (const raw of refs) {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw) || raw.startsWith("/") || raw.startsWith("#")) continue;
    const ref = raw.split(/[?#]/)[0];
    if (!ref) continue;
    if (!existsSync(join(dest, ref))) missing.add(ref);
  }
  return [...missing];
}

export function buildSites({
  outDir = join(ROOT, "build", "web", "games"),
  log = console.log,
} = {}) {
  const catalog = JSON.parse(readFileSync(CATALOG, "utf8"));
  const desktop = catalog.games.filter((g) => g.platform === "desktop");
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  const failed = [];
  const refWarn = [];
  for (const g of desktop) {
    const repoDir = resolveRepoDir(g.id);
    if (!repoDir) {
      failed.push({ id: g.id, error: "本地找不到仓目录" });
      continue;
    }
    const dest = join(outDir, g.id);
    const r = assembleOne({ id: g.id, repoDir, dest });
    if (!r.ok) {
      failed.push({ id: g.id, error: r.error });
      continue;
    }
    const miss = missingRefs(dest);
    if (miss.length) refWarn.push({ id: g.id, miss });
  }

  log(`组装网页游戏站点 ${desktop.length - failed.length}/${desktop.length}（失败 ${failed.length}）→ ${outDir}`);
  for (const f of failed) log(`  FAIL ${f.id}: ${f.error}`);
  if (refWarn.length) {
    log(`  index.html 有引用缺失的仓 ${refWarn.length} 个（前 10 个）：`);
    for (const w of refWarn.slice(0, 10)) log(`    ${w.id}: ${w.miss.slice(0, 6).join(", ")}`);
  }
  return { total: desktop.length, failed, refWarn };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outArg = process.argv.slice(2).find((a) => !a.startsWith("-"));
  const outDir = resolve(outArg ?? join(ROOT, "build", "web", "games"));
  const { failed } = buildSites({ outDir });
  if (failed.length) process.exit(1);
}
