import { loadSources } from "../src/config.ts";
import { sourceName } from "../src/discovery.ts";
import { listJsonlFiles } from "../src/list-jsonl-files.ts";
import { events } from "../src/session.ts";

const source = sourceName(process.argv[2]);
const registration = (await loadSources())[source];
if (!registration) throw new Error("请先注册来源");
const { files, errors } = await listJsonlFiles(registration.locations);
const counts: Record<string, number> = { files: files.length, errors: errors.length };
function count(key: string) { counts[key] = (counts[key] ?? 0) + 1; }
for (const file of files) {
  if (source === "agy" && !/\/\.system_generated\/logs\/transcript(_full)?\.jsonl$/.test(file)) {
    count("otherFilesSkipped");
    continue;
  }
  try {
    for await (const { event } of events(file, () => count("errors"))) {
      if (source === "codex") {
        if (event.type === "session_meta") count("metadata");
        const item = event.payload?.item;
        if (event.type === "event_msg" && event.payload?.type === "item_completed" &&
            ["UserMessage","AgentMessage"].includes(item?.type)) {
          count(item.type);
          if (!Array.isArray(item.content)) count("unexpectedContent");
        }
      } else {
        const variant = file.endsWith("transcript_full.jsonl") ? "full" : "other";
        if (event.type === "USER_INPUT" || event.type === "PLANNER_RESPONSE") {
          count(variant + "." + event.type);
          if (event.type === "USER_INPUT" && !event.content?.includes("</USER_REQUEST>")) count("missingTag");
          if (event.content?.includes("<truncated ")) count(variant + ".truncationMarkers");
        }
      }
    }
  } catch { count("errors"); }
}
console.log(JSON.stringify(counts, null, 2));
if (counts.errors || counts.missingTag || counts.unexpectedContent) process.exitCode = 1;
