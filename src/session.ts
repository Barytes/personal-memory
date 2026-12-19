import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import type { Source } from "./discovery.ts";

export interface Message {
  role: "user" | "assistant";
  text: string;
  time: string | null;
  origin: { path: string; line: number };
  commentary?: boolean;
  nativeId?: string;
}

export interface Session {
  source: Source;
  id: string;
  messages: Message[];
  logs: string[];
  childLogs: string[];
  metadata?: { cwd: string };
}

export type Report = (path: string, reason: string) => void;
export type SessionConnector = (files: string[], report: Report) => Promise<Session[]>;

export function timestamp(value: unknown) {
  return typeof value === "string" && Number.isFinite(Date.parse(value))
    ? new Date(value).toISOString() : null;
}

export async function* events(path: string, report: Report) {
  const stream = createReadStream(path, { encoding: "utf8" });
  const lines = createInterface({ input: stream, crlfDelay: Infinity });
  let line = 0;
  try {
    for await (const text of lines) {
      line++;
      if (!text.trim()) continue;
      let event;
      try {
        event = JSON.parse(text);
      } catch {
        report(path, `第 ${line} 行 JSON 不完整或无效`);
        continue;
      }
      if (event && typeof event.type === "string") yield { event, origin: { path, line } };
    }
  } finally {
    stream.destroy();
  }
}
