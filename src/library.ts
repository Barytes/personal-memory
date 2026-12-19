import { loadSources } from "./config.ts";
import { sourceName, type Source } from "./discovery.ts";
import { codex } from "./connectors/codex.ts";
import { agy } from "./connectors/agy.ts";
import { readTitles } from "./connectors/titles.ts";
import { listJsonlFiles } from "./list-jsonl-files.ts";
import type { SessionConnector, Report } from "./session.ts";

const connectors: Record<Source, SessionConnector> = { agy, codex };

export async function library(filter: string | undefined, report: Report) {
  const sources = await loadSources();
  const selected = filter ? [sourceName(filter)] : Object.keys(sources).map(sourceName);
  if (!selected.length) throw new Error("尚未注册来源，请运行 memory source discover");
  const result = [];
  for (const source of selected) {
    const registration = sources[source];
    if (!registration) throw new Error(`${source} 尚未注册`);
    const { files, errors } = await listJsonlFiles(registration.locations);
    for (const error of errors) report(error.path, source + " " + error.message);
    const titles = await readTitles(source, registration.indexes ?? [], report);
    for (const session of await connectors[source](files, report)) {
      if (!session.messages.some(m => m.role === "user")) continue;
      const times = session.messages.flatMap(m => m.time ? [m.time] : []).sort();
      result.push({ ...session, title: titles.get(session.id) ?? "Untitled",
        createdAt: times[0] ?? null, updatedAt: times.at(-1) ?? null });
    }
  }
  return result.sort((a,b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "") || a.id.localeCompare(b.id));
}

export type Query = { command: "list" } | {
  command: "read" | "search";
  value: string;
  commentary?: boolean;
};

export function query(sessions: Awaited<ReturnType<typeof library>>, request: Query) {
  const output = [];
  for (const session of sessions) {
    const { source, id, title, updatedAt, createdAt } = session;
    const key = source + ":" + id;
    if (request.command === "read" && !id.startsWith(request.value) && !key.startsWith(request.value)) continue;
    const summary = { source, id, title, createdAt, updatedAt, metadata: session.metadata };
    if (request.command === "list") {
      output.push({ ...summary, messages: undefined });
      continue;
    }
    const messages = session.messages.filter(m => (request.commentary || !m.commentary) &&
      (request.command === "read" || m.text.toLowerCase().includes(request.value.toLowerCase())));
    if (messages.length) output.push({ ...summary, messages });
  }
  if (request.command === "read" && output.length !== 1) {
    throw new Error(output.length ? "前缀不唯一，请使用更长的 ID 或 来源:ID" : "未找到会话");
  }
  return output;
}
