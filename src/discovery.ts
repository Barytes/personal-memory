import { realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const candidates = {
  codex: [".codex/sessions", ".codex/archived_sessions"],
  agy: [".gemini/antigravity/brain", ".gemini/antigravity-cli/brain", ".gemini/antigravity-ide/brain"],
};

export type Source = keyof typeof candidates;

export const supportedSources = Object.keys(candidates) as Source[];

export function sourceName(name: string): Source {
  const source = supportedSources.find(id => id === name);
  if (!source) throw new Error(`来源必须是 ${supportedSources.join(" 或 ")}`);
  return source;
}

export async function directory(path: string) {
  const resolved = await realpath(path);
  if (!(await stat(resolved)).isDirectory()) throw new Error(`不是目录：${path}`);
  return resolved;
}

export async function discover(source: Source) {
  const found = new Set<string>();
  for (const path of candidates[source]) {
    try {
      found.add(await directory(join(homedir(), path)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  return [...found];
}
