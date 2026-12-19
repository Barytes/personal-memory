import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function fixture(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "memory-list-")));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  function run(...args) {
    return spawnSync(process.execPath, ["src/cli.ts", ...args], {
      env: { ...process.env, HOME: home }, encoding: "utf8", input: "y\n"
    });
  }
  function register(source, path) {
    const dir = join(home, path);
    mkdirSync(dir, { recursive: true });
    const result = run("source", "add", source, "--path", dir);
    assert.equal(result.status, 0, result.stderr);
    return dir;
  }
  return { register, run };
}

test("父子目录重复覆盖的文件只列一次，同名不同路径保留", t => {
  const { register, run } = fixture(t);
  const parent = register("codex", "sessions");
  const child = register("codex", "sessions/2026");
  const files = [parent, child].map(dir => join(dir, "log.jsonl")).sort();
  for (const file of files) writeFileSync(file, "");
  const result = run("files", "codex");
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.stdout.trim().split("\n").sort(), files.map(file => "codex " + file));
});

test("失效位置报错，继续列举同一来源及其他来源", t => {
  const { register, run } = fixture(t);
  const missing = register("codex", "missing");
  for (const source of ["codex", "agy"]) {
    writeFileSync(join(register(source, source), "ok.jsonl"), "");
  }
  rmSync(missing, { recursive: true });
  const result = run("files");
  assert.equal(result.status, 1);
  assert.match(result.stdout, /^codex .*ok.jsonl/m);
  assert.match(result.stdout, /^agy .*ok.jsonl/m);
  assert.ok(result.stderr.includes(missing));
  assert.match(result.stderr, /codex/);
});

test("不可读子目录不影响同级目录的文件", t => {
  const { register, run } = fixture(t);
  const root = register("codex", "sessions");
  const blocked = join(root, "blocked");
  mkdirSync(blocked, { mode: 0 });
  try {
    mkdirSync(join(root, "valid"));
    writeFileSync(join(root, "valid", "ok.jsonl"), "");
    const result = run("files", "codex");
    if (process.getuid?.() === 0) return t.skip("root 可绕过目录权限");
    assert.match(result.stdout, /valid\/ok\.jsonl/);
    assert.ok(result.stderr.includes(blocked));
    assert.equal(result.status, 1);
  } finally {
    chmodSync(blocked, 0o700);
  }
});
