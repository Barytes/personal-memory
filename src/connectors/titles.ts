import { pathToFileURL } from "node:url";
import { readFile, realpath, stat } from "node:fs/promises";
import { join, dirname, basename } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { Source } from "../discovery.ts";
import type { Report } from "../session.ts";

const indexNames = { codex: "session_index.jsonl", agy: "conversation_summaries.db" };

export async function findIndexes(source: Source, locations: string[]) {
  const files = new Set<string>();
  for (const location of locations) {
    const path = join(dirname(location), indexNames[source]);
    try {
      if ((await realpath(path)) === path && (await stat(path)).isFile()) files.add(path);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
  }
  return [...files];
}

export async function readTitles(source: Source, paths: string[], report: Report) {
  const titles = new Map<string, string>();
  for (const path of paths) {
    try {
      if (basename(path) !== indexNames[source] || await realpath(path) !== path) throw new Error("索引位置改变");
      if (source === "codex") {
        for (const line of (await readFile(path, "utf8")).split("\n")) {
          if (!line.trim()) continue;
          let row;
          try { row = JSON.parse(line); }
          catch { report(path, "跳过损坏的标题行"); continue; }
          if (typeof row?.thread_name === "string" && row.thread_name.trim()) titles.set(row.id, row.thread_name);
        }
      } else {
        const query = (file: string) => promisify(execFile)("sqlite3", [
          "-init", "/dev/null", "-readonly", "-json", file,
          "SELECT conversation_id,title FROM conversation_summaries WHERE title <> ''"
        ], { maxBuffer: 16 * 1024 * 1024 });
        const { stdout } = await query(path).catch(async error => {
          if (await stat(path + "-wal").catch(e => { if (e.code !== "ENOENT") throw e; })) throw error;
          return query(pathToFileURL(path).href + "?immutable=1");
        });
        for (const row of JSON.parse(stdout || "[]")) titles.set(row.conversation_id, row.title);
      }
    } catch {
      report(path, "标题索引不可用，缺失标题将显示 Untitled");
    }
  }
  return titles;
}
