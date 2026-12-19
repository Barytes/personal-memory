import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, realpathSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { codex } from "../src/connectors/codex.ts";
import { agy } from "../src/connectors/agy.ts";

function setup(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(),"memory-")));
  t.after(() => rmSync(home,{recursive:true,force:true}));
  function log(name,...rows) {
    const path = join(home,name);
    mkdirSync(dirname(path),{recursive:true});
    writeFileSync(path,rows.map(row => JSON.stringify(row)).join("\n"));
    return path;
  }
  function cli(...args) {
    return spawnSync(process.execPath,["src/cli.ts",...args],{encoding:"utf8",env:{...process.env,HOME:home},input:"y\n"});
  }
  return {log,cli,home};
}

const meta = extra => ({type:"session_meta",payload:{id:"abc100",...extra}});
const msg = (text, phase) => ({type:"event_msg",payload:{type:"item_completed",item:{
  type: phase ? "AgentMessage":"UserMessage",phase,content:[{text}]
}}});
const user = {type:"USER_INPUT",step_index:0,content:"<USER_REQUEST>问题</USER_REQUEST>hidden"};
const reply = content => ({type:"PLANNER_RESPONSE",step_index:0,content,tool_calls:[{}],thinking:"hidden"});

test("注册只问来源，原生标题、短 ID、过滤、全文和引用",t=>{
  const {log,cli,home}=setup(t);
  log(".codex/sessions/root.jsonl",meta(),msg("问题"),msg("进度","commentary"),msg("回答","final_answer"));
  log(".codex/sessions/child.jsonl",meta({parent_thread_id:"abc100"}),msg("hidden"));
  log(".codex/session_index.jsonl",{id:"abc100",thread_name:"原题"});
  log(".gemini/antigravity/brain/abc200/.system_generated/logs/transcript.jsonl",user,reply("短"));
  log(".gemini/antigravity/brain/abc200/.system_generated/logs/transcript_full.jsonl",user,reply("完整"));
  execFileSync("sqlite3",[join(home,".gemini/antigravity/conversation_summaries.db"),
    "CREATE TABLE conversation_summaries(conversation_id,title); INSERT INTO conversation_summaries VALUES('abc200','标题');"]);
  for(const name of ["agy","codex"]) {
    const r=cli("source","add",name);
    assert.equal(r.status,0,r.stderr);
    assert.ok(!r.stdout.includes(home));
  }
  const rows=JSON.parse(cli("list","--json").stdout);
  assert.deepEqual(rows.map(r=>r.title),["原题","标题"]);
  assert.equal(cli("read","abc").status,1);
  const read=JSON.parse(cli("read","agy:abc","--json").stdout);
  assert.deepEqual(read.messages.map(m=>m.text),["问题","完整"]);
  assert.equal(read.messages[1].origin.line,2);
  assert.doesNotMatch(cli("read","abc1").stdout,/进度|hidden/);
  assert.match(cli("read","abc1","--commentary").stdout,/进度/);
  assert.deepEqual(JSON.parse(cli("search","问题","--source","agy","--json").stdout).map(r=>r.source),["agy"]);
  assert.equal(cli("search","hidden","--json").stdout.trim(),"[]");
  writeFileSync(join(home,".codex/session_index.jsonl"),'{\n{"id":"abc100","thread_name":"有效"}');
  const result=cli("list","codex");
  assert.equal(result.status,1);
  assert.match(result.stdout,/有效/);
});

test("Codex 未知消息结构不影响后续内容，子任务隔离",async t=>{
  const {log}=setup(t);
  const bad=msg("bad");
  bad.payload.item.content={};
  const errors=[];
  const [s]=await codex([log("a",meta(),bad,msg("ok")),log("b",meta({source:{subagent:"review"}}),msg("hidden"))],
    (...e)=>errors.push(e));
  assert.equal(errors.length,1);
  assert.deepEqual(s.messages.map(m=>m.text),["ok"]);
  assert.equal(s.childLogs.length,1);
});

test("AGY 多位置普通副本取长，重复 step 保留，冲突可见",async t=>{
  const {log}=setup(t);
  const name="/one/.system_generated/logs/transcript.jsonl";
  const errors=[];
  const [s]=await agy([log("a"+name,user),log("b"+name,user,reply("long")),log("c"+name,user,reply("other"))],
    (...e)=>errors.push(e));
  assert.deepEqual(s.messages.map(m=>m.text),["问题","long"]);
  assert.equal(errors.length,1);
});

test("新归档需确认；跨目录主线程合并、排序、去重并保留工作目录", t => {
  const { log, cli } = setup(t);
  const root = meta({ cwd: "/work/diary" });
  function turn(id, date) {
    const row = msg(id);
    row.payload.item.id = id;
    return { ...row, timestamp: date };
  }
  const first = turn("first", "2026-12-01");
  const last = turn("last", "2026-12-03");
  log(".codex/sessions/current.jsonl", root, first, last);
  cli("source", "add", "codex");
  log(".codex/archived_sessions/old.jsonl", root, first, turn("middle", "2026-12-02"));
  log(".codex/archived_sessions/other.jsonl", meta({ id: "other" }), msg("archive only"));
  assert.match(cli("source", "discover").stdout, /archived_sessions/);
  assert.equal(JSON.parse(cli("list", "--json").stdout).length, 1);
  assert.equal(cli("source", "add", "codex").status, 0);
  const rows = JSON.parse(cli("list", "--json").stdout);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].metadata.cwd, "/work/diary");
  assert.equal(rows[1].metadata, undefined);
  const read = JSON.parse(cli("read", "abc100", "--json").stdout);
  assert.deepEqual(read.messages.map(m => m.text), ["first", "middle", "last"]);
  assert.equal(read.metadata.cwd, "/work/diary");
});

test("查询可直接使用内存中的会话，不需要 CLI 或注册配置", async () => {
  const { query } = await import("../src/library.ts");
  const sessions = [{ id: "abcdef", source: "codex", title: "示例", messages: [
    { text: "Memory", role: "user" }, { text: "其他", role: "assistant" }
  ] }];
  const result = query(sessions, { command: "search", value: "memory" });
  assert.deepEqual(result[0].messages, [sessions[0].messages[0]]);
  assert.equal(query(sessions, { command: "read", value: "abc" })[0].messages.length, 2);
});
