import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { sourceName, type Source } from "./discovery.ts";

export type Sources = Partial<Record<Source, { locations: string[]; indexes?: string[] }>>;
const folder = join(homedir(), ".memory");
const file = join(folder, "config.json");

export async function loadSources(): Promise<Sources> {
  let text;
  try {
    text = await readFile(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
  const { sources } = JSON.parse(text);
  if (!sources || typeof sources !== "object" || Array.isArray(sources)) throw new Error("配置缺少 sources");
  for (const [name, value] of Object.entries(sources)) {
    sourceName(name);
    const indexes = (value as { indexes?: unknown })?.indexes;
    if (indexes !== undefined && (!Array.isArray(indexes) || !indexes.every(p => typeof p === "string" && isAbsolute(p)))) {
      throw new Error("标题索引配置无效");
    }
    const paths = (value as { locations?: unknown })?.locations;
    if (!Array.isArray(paths) || !paths.length || !paths.every(p => typeof p === "string" && isAbsolute(p))) {
      throw new Error(`${name} 的位置配置无效`);
    }
  }
  return sources;
}

// 确认后重新读取，仍不保证多进程写入互斥。
export async function updateSources(modify: (sources: Sources) => void) {
  const sources = await loadSources();
  modify(sources);
  await saveSources(sources);
}

async function saveSources(sources: Sources) {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const temp = file + "." + process.pid;
  await writeFile(temp, JSON.stringify({ sources }, null, 2) + "\n", { mode: 0o600, flag: "wx" });
  await rename(temp, file);
}
