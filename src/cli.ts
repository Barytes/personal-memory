#!/usr/bin/env node

import { createInterface } from "node:readline/promises";
import { loadSources, updateSources } from "./config.ts";
import { directory, discover, sourceName, supportedSources } from "./discovery.ts";
import { listJsonlFiles } from "./list-jsonl-files.ts";

import { runQuery } from "./query-cli.ts";
import { findIndexes } from "./connectors/titles.ts";

const choices = supportedSources.join("|");
const usage = `memory hello
memory source discover | list
memory source add <${choices}> [--path <目录>]
memory source remove <${choices}>
memory list [${choices}]  [--json]
memory read <ID> [--commentary] [--json]
memory search <关键词> [--source <来源>] [--json]
memory files [来源]  列出日志文件`;

async function confirm(label: string) {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return /^(y|yes)$/i.test((await prompt.question(`连接 ${label}？[y/N] `)).trim());
  } finally {
    prompt.close();
  }
}

async function main([command, action, name, ...args]: string[]) {
  if (!command || command === "--help") return console.log(usage);
  if (command === "hello") return console.log("hello world");
  if (command === "source" && action === "discover" && !name) {
    for (const source of supportedSources) {
      const paths = await discover(source);
      console.log(source, paths.length ? paths.join("\n  ") : "未发现");
    }
    return;
  }

  if (command === "list" || command === "read" || command === "search") {
    return runQuery(command, process.argv.slice(3));
  }
  if (command === "files" && !name) {
    const sources = await loadSources();
    const selected = action ? [sourceName(action)] : Object.keys(sources).map(sourceName);
    if (!selected.length) return console.log("尚未注册来源，请运行 memory source discover");
    for (const source of selected) {
      const registration = sources[source];
      if (!registration) throw new Error(`${source} 尚未注册`);
      const { files, errors } = await listJsonlFiles(registration.locations);
      for (const file of files) console.log(source, file);
      for (const error of errors) {
        console.error(source, error.path, error.message);
        process.exitCode = 1;
      }
    }
    return;
  }

  if (command !== "source") throw new Error(usage);
  if (action === "list" && !name) {
    const sources = await loadSources();
    if (!Object.keys(sources).length) console.log("尚未注册来源");
    for (const [id, entry] of Object.entries(sources)) console.log(id, entry.locations.join("\n  "));
    return;
  }
  if (!name) throw new Error(usage);
  const source = sourceName(name);
  if (action === "remove" && !args.length) {
    await updateSources(sources => {
      if (!sources[source]) throw new Error(`${source} 尚未注册`);
      delete sources[source];
    });
    return console.log("已移除注册", source);
  }
  if (action !== "add" || (args.length && (args.length !== 2 || args[0] !== "--path"))) {
    throw new Error(usage);
  }
  const paths = args.length ? [await directory(args[1])] : await discover(source);
  if (!paths.length) throw new Error("未发现位置，请使用 --path 指定目录");
  const registration = (await loadSources())[source];
  const added = paths.filter(path => !registration?.locations.includes(path));
  const indexes = args.length ? [] : (await findIndexes(source, paths))
    .filter(path => !registration?.indexes?.includes(path));
  if (!added.length && !indexes.length) return console.log("位置已注册");
  if (!await confirm(source)) return console.log("已取消");
  await updateSources(sources => {
    const current = sources[source];
    sources[source] = {
      locations: [...new Set([...(current?.locations ?? []), ...added])],
      indexes: [...new Set([...(current?.indexes ?? []), ...indexes])]
    };
  });
  console.log("已注册", source);
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
