import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { directory } from "./discovery.ts";

export async function listJsonlFiles(locations: readonly string[]) {
  const files = new Set<string>();
  const errors: { path: string; message: string }[] = [];

  const pending = new Set(locations);
  for (const path of pending) {
    try {
      if (await directory(path) !== path) throw new Error("位置发生变化，请重新注册");
      const entries = await readdir(path, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) pending.add(join(path, entry.name));
        if (entry.isFile() && entry.name.endsWith(".jsonl")) {
          files.add(join(entry.parentPath, entry.name));
        }
      }
    } catch (error) {
      errors.push({ path, message: error instanceof Error ? error.message : String(error) });
    }
  }

  return { files: [...files].sort(), errors };
}
