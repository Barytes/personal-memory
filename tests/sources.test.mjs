import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("发现与注册分离，读取范围仅随用户确认改变", t => {
  const home = mkdtempSync(join(tmpdir(), "memory-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  function run(args, input = "", status = 0) {
    const result = spawnSync(process.execPath, ["src/cli.ts", ...args], {
      input, encoding: "utf8", env: { ...process.env, HOME: home }
    });
    assert.equal(result.status, status, result.stderr);
    return result.stdout;
  }
  function log(path, name) {
    const dir = join(home, path);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, name + ".jsonl"), "");
    return dir;
  }
  log(".gemini/antigravity/brain", "first");
  const add = ["source", "add", "agy"];
  assert.match(run(["source", "discover"]), /antigravity/);
  run(add, "n\n");
  assert.equal(existsSync(join(home, ".memory/config.json")), false);
  run(add, "y\n");
  log(".gemini/antigravity-cli/brain", "later");
  run(["source", "discover"]);
  assert.doesNotMatch(run(["files"]), /later/);
  run(add, "y\n");
  run(add);
  assert.equal(run(["files", "agy"]).trim().split("\n").length, 2);
  const custom = log("custom path", "selected");
  log(".codex/sessions", "excluded");
  run(["source", "add", "codex", "--path", custom], "yes\n");
  assert.match(run(["source", "list"]), /custom path/);
  assert.match(run(["files", "codex"]), /selected/);
  assert.doesNotMatch(run(["files"]), /excluded/);
  run(["source", "remove", "codex"]);
  run(["files", "codex"], "", 1);
  assert.ok(existsSync(join(custom, "selected.jsonl")));
  assert.match(run(["files"]), /first/);
});

test("帮助、发现和注册校验使用同一组来源", async () => {
  const { supportedSources, sourceName } = await import("../src/discovery.ts");
  const home = mkdtempSync(join(tmpdir(), "memory-"));
  try {
    function output(...args) {
      const result = spawnSync(process.execPath, ["src/cli.ts", ...args], {
        encoding: "utf8", env: { ...process.env, HOME: home }
      });
      assert.equal(result.status, 0, result.stderr);
      return result.stdout;
    }
    assert.ok(output("--help").includes(supportedSources.join("|")));
    const names = output("source", "discover").trim().split("\n").map(line => line.split(" ")[0]);
    assert.deepEqual(names, supportedSources);
    for (const name of names) assert.equal(sourceName(name), name);
    assert.throws(() => sourceName("constructor"));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("确认添加时不会恢复另一终端已移除的来源", { timeout: 10000 }, async t => {
  const { spawn } = await import("node:child_process");
  const { once } = await import("node:events");
  const home = mkdtempSync(join(tmpdir(), "memory-"));
  const env = { ...process.env, HOME: home };
  const cli = ["src/cli.ts", "source"];
  function run(...args) {
    const result = spawnSync(process.execPath, [...cli, ...args], { env, input: "y\n", encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  }
  run("add", "codex", "--path", home);
  const child = spawn(process.execPath, [...cli, "add", "agy", "--path", home], { env });
  t.after(() => {
    child.kill();
    rmSync(home, { recursive: true, force: true });
  });
  const done = once(child, "close");
  let output = "";
  child.stdout.setEncoding("utf8");
  for await (const chunk of child.stdout) {
    output += chunk;
    if (!child.stdin.writableEnded && output.includes("[y/N]")) {
      run("remove", "codex");
      child.stdin.end("y\n");
    }
  }
  assert.equal((await done)[0], 0);
  const registered = run("list");
  assert.match(registered, /^agy /m);
  assert.doesNotMatch(registered, /^codex /m);
});
