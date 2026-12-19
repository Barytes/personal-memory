import { parseArgs, stripVTControlCharacters } from "node:util";
import { library, query } from "./library.ts";

export async function runQuery(command: "list" | "read" | "search", args: string[]) {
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
  const output = query(sessions, command === "list"
    ? { command }
    : { command, value: arg, commentary: values.commentary });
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
