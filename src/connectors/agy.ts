import { basename, dirname } from "node:path";
import { events, timestamp, type SessionConnector, type Message, type Report } from "../session.ts";

async function parse(path: string, report: Report) {
  const messages: Message[] = [];
  for await (const { event, origin } of events(path, report)) {
    if (typeof event.content !== "string") continue;
    const user = event.type === "USER_INPUT";
    if (!user && event.type !== "PLANNER_RESPONSE") continue;
    const text = user
      ? event.content.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/)?.[1]?.trim()
      : event.content.trim();
    if (text) messages.push({ role: user ? "user" : "assistant", text, origin, time: timestamp(event.created_at) });
    else if (user && !event.content.includes("</USER_REQUEST>")) report(path, `第 ${origin.line} 行未识别用户请求`);
  }
  return messages;
}

export const agy: SessionConnector = async (files, report) => {
  const groups = new Map<string, string[]>();
  for (const path of files) {
    if (!/\/\.system_generated\/logs\/transcript(_full)?\.jsonl$/.test(path)) continue;
    const id = basename(dirname(dirname(dirname(path))));
    const paths = groups.get(id) ?? [];
    paths.push(path);
    groups.set(id, paths);
  }
  const sessions = [];
  for (const [id, logs] of groups) {
    let messages: Message[] = [];
    const full = (path: string) => path.endsWith("transcript_full.jsonl");
    logs.sort((a, b) => Number(full(b)) - Number(full(a)));
    let usedFull = false;
    for (const path of logs) {
      if (usedFull && !full(path)) break;
      try {
        const candidate = await parse(path, report);
        if (!candidate.some(m => m.role === "user")) continue;
        usedFull = full(path);
        if (messages.length && candidate.some((m, i) =>
          i < messages.length && (m.role !== messages[i].role || m.text !== messages[i].text))) {
          report(path, "同一 AGY 会话的副本内容冲突，保留较长版本");
        }
        if (candidate.length > messages.length) messages = candidate;
      } catch (error) {
        report(path, String(error));
      }
    }
    sessions.push({ source: "agy" as const, id, logs, messages, childLogs: [] });
  }
  return sessions;
};
