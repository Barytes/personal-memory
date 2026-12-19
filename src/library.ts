import { parseArgs, stripVTControlCharacters } from "node:util";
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

export async function query(command: string, args: string[]) {
  const { positionals, values } = parseArgs({ args, allowPositionals: true, options: {
    source: { type: "string" }, json: { type: "boolean" }, commentary: { type: "boolean" },
  } });
  const [arg] = positionals;
  if (positionals.length > 1 || (command !== "list" && !arg?.trim()) ||
      (command === "list" && arg && values.source)) throw new Error("参数错误，查看 memory --help");
  const sessions = await library(command === "list" ? arg ?? values.source : values.source, (path, reason) => {
    console.error(path, reason);
    process.exitCode = 1;
  });
  const output = [];
  for (const session of sessions) {
    const { source, id, title, updatedAt, createdAt } = session;
    const key = source + ":" + id;
    if (command === "read" && !id.startsWith(arg) && !key.startsWith(arg)) continue;
    const summary = { source, id, title, createdAt, updatedAt, metadata: session.metadata };
    if (command === "list") {
      output.push({ ...summary, messages: undefined });
      continue;
    }
    const messages = session.messages.filter(m => (values.commentary || !m.commentary) &&
      (command === "read" || m.text.toLowerCase().includes(arg.toLowerCase())));
    if (messages.length) output.push({ ...summary, messages });
  }
  if (command === "read" && output.length !== 1) {
    throw new Error(output.length ? "前缀不唯一，请使用更长的 ID 或 来源:ID" : "未找到会话");
  }
  if (values.json) return console.log(JSON.stringify(command === "read" ? output[0] : output));
  for (const row of output) {
    let size = 8;
    while (size < row.id.length && sessions.some(other => other.source === row.source &&
      other.id !== row.id && other.id.startsWith(row.id.slice(0, size)))) size++;
    const label = row.source + ":" + row.id.slice(0, size);
    const time = row.updatedAt ? new Date(row.updatedAt).toLocaleString("sv-SE") : "—";
    console.log(stripVTControlCharacters(`${label}  ${time}  ${row.title.replace(/\s+/g," ")}`));
    if (row.messages) for (const m of row.messages) {
      let text = m.text;
      if (command === "search") {
        const at = text.toLowerCase().indexOf(arg.toLowerCase());
        text = text.slice(Math.max(0, at - 40), at + arg.length + 60).replace(/\s+/g," ");
      }
      console.log(stripVTControlCharacters(`  ${m.role}  ${text}`));
    }
  }
  if (!output.length) console.log("没有匹配的会话");
}
