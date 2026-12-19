import { events, timestamp, type SessionConnector, type Session } from "../session.ts";

export const codex: SessionConnector = async (files, report) => {
  const groups = new Map<string, Session>();
  const seen = new Map<Session, Set<string>>();
  for (const path of files) {
    let session: Session | undefined;
    try {
      for await (const { event, origin } of events(path, report)) {
        const p = event.payload;
        if (event.type === "session_meta") {
          const id = p?.session_id ?? p?.id;
          if (typeof id !== "string" || !id) throw new Error("缺少会话 ID");
          session = groups.get(id);
          if (!session) {
            session = { id, source: "codex", logs: [], childLogs: [], messages: [] };
            groups.set(id, session);
            seen.set(session, new Set());
          }
          if (p.source?.subagent || p.parent_thread_id || (p.id && p.id !== id)) {
            session.childLogs.push(path);
            break;
          }
          if (typeof p.cwd === "string" && p.cwd) session.metadata ??= { cwd: p.cwd };
          session.logs.push(path);
          continue;
        }
        if (!session || event.type !== "event_msg" || p?.type !== "item_completed") continue;
        const item = p.item;
        if (item?.type !== "UserMessage" && item?.type !== "AgentMessage") continue;
        if (!Array.isArray(item.content)) {
          report(path, `第 ${origin.line} 行消息格式未知`);
          continue;
        }
        const text = item.content.map((part: {text?: unknown} | null) =>
          typeof part?.text === "string" ? part.text : "").join("\n").trim();
        if (!text) continue;
        const ids = seen.get(session)!;
        if (item.id && ids.has(item.id)) continue;
        if (item.id) ids.add(item.id);
        session.messages.push({
          role: item.type === "UserMessage" ? "user" : "assistant",
          text, origin, nativeId: item.id, time: timestamp(event.timestamp),
          commentary: item.phase === "commentary"
        });
      }
    } catch (error) {
      report(path, String(error));
    }
  }
  // 同一主线程可能分散在活跃和归档目录中，路径顺序不能代表时间顺序。
  for (const session of groups.values()) {
    if (session.logs.length > 1 && session.messages.every(m => m.time)) {
      session.messages.sort((a, b) => a.time!.localeCompare(b.time!));
    }
  }
  return [...groups.values()];
};
