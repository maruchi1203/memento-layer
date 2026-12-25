// Starts `memento-layer.exe --mcp` the way an AI client does and checks its tools.
// Usage: npm run test:mcp [-- path/to/memento-layer.exe]
// MEMENTO_DATA points at a temp folder, so your real memos are never touched.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { getDefaultEnvironment, StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { parseLocalDate, remaining } from "../src/lib/time.ts";

const exe = resolve(process.argv[2] ?? `src-tauri/target/debug/memento-layer${process.platform === "win32" ? ".exe" : ""}`);
if (!existsSync(exe)) {
  console.error(`not found: ${exe}`);
  process.exit(1);
}

const temp = mkdtempSync(join(tmpdir(), "memento-mcp-"));
const folder = join(temp, "data"); // Not created yet: check 2 needs it missing.
const file = join(folder, "data.json");
const env = { ...getDefaultEnvironment(), MEMENTO_DATA: file };

const isoDate = (d: Date) => d.toLocaleDateString("sv-SE"); // Swedish dates are YYYY-MM-DD.
const today = isoDate(new Date());
const inDays = (n: number) => isoDate(new Date(Date.now() + n * 86_400_000));
const saved = () => JSON.parse(readFileSync(file, "utf8"));

const client = new Client({ name: "try-mcp", version: "0" });

async function call(name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  const text = (result.content as { text: string }[])[0].text;
  return { text, failed: result.isError === true, json: () => JSON.parse(text) };
}

let count = 0;
let failures = 0;
async function check(name: string, body: () => Promise<void>) {
  count += 1;
  try {
    await body();
    console.log(`ok   ${count} ${name}`);
  } catch (e) {
    failures += 1;
    console.log(`FAIL ${count} ${name}\n     ${(e as Error).message.replaceAll("\n", "\n     ")}`);
  }
}

await check("four tools are listed", async () => {
  await client.connect(new StdioClientTransport({ command: exe, args: ["--mcp"], env }), { timeout: 5000 });
  const names = (await client.listTools()).tools.map((t) => t.name).sort();
  assert.deepEqual(names, ["add_memo", "delete_memo", "get_remaining_time", "list_memos"]);
});

await check("missing folder is an error and is not created", async () => {
  const r = await call("list_memos");
  assert.ok(r.failed);
  assert.match(r.text, /Memento Layer/);
  assert.ok(!existsSync(folder));
});

await check("no profile yet is a plain message", async () => {
  mkdirSync(folder);
  const r = await call("get_remaining_time");
  assert.ok(!r.failed);
  assert.match(r.text, /생년월일/);
});

await check("remaining time equals the wallpaper's", async () => {
  mkdirSync(folder, { recursive: true });
  writeFileSync(file, JSON.stringify({ version: 1, profile: { birthDate: "1998-03-02", targetAge: 80 }, memos: [] }));
  const { months, weeks, days } = remaining(parseLocalDate("1998-03-02"), 80, new Date());
  assert.deepEqual((await call("get_remaining_time")).json(), {
    today, end_date: "2078-03-02", target_age: 80, months, weeks, days,
  });
});

await check("add a memo without a deadline", async () => {
  assert.ok(!(await call("add_memo", { title: " 운동 " })).failed);
  const [memo] = saved().memos;
  assert.equal(memo.title, "운동");
  assert.ok(!("start" in memo) && !("end" in memo));
});

await check("add a memo with a deadline", async () => {
  const added = (await call("add_memo", { title: "자격증", deadline: inDays(30) })).json();
  const [first, memo] = saved().memos;
  assert.equal(memo.id, added.id);
  assert.equal(memo.start, today);
  assert.equal(memo.end, inDays(30));
  assert.notEqual(memo.color, first.color);
});

await check('deadline "" means none', async () => {
  assert.ok(!(await call("add_memo", { title: "x", deadline: "" })).failed);
  assert.ok(!("end" in saved().memos[2]));
});

await check("impossible date is refused", async () => {
  const r = await call("add_memo", { title: "x", deadline: "2027-02-30" });
  assert.ok(r.failed);
  assert.equal(r.text, "없는 날짜예요.");
});

await check("only the dated memo has weeks and a share", async () => {
  const memos: Record<string, unknown>[] = (await call("list_memos")).json();
  assert.equal(memos.length, 3);
  assert.deepEqual(memos.map((m) => "weeks" in m), [false, true, false]);
  assert.deepEqual(memos.map((m) => "percent_of_remaining_life" in m), [false, true, false]);
});

await check("delete works once", async () => {
  const { id } = saved().memos[0];
  assert.ok(!(await call("delete_memo", { id })).failed);
  assert.equal(saved().memos.length, 2);
  assert.ok((await call("delete_memo", { id })).failed);
  assert.equal(saved().memos.length, 2);
});

await check("damaged file is left alone", async () => {
  mkdirSync(folder, { recursive: true });
  writeFileSync(file, "{oops");
  assert.ok((await call("add_memo", { title: "x" })).failed);
  assert.equal(readFileSync(file, "utf8"), "{oops");
});

await client.close();

await check("the process exits when the client leaves", async () => {
  // Not through the SDK: its close() kills a server that doesn't exit, which would hide the bug.
  const child = spawn(exe, ["--mcp"], { env, stdio: ["pipe", "pipe", "ignore"] });
  const params = { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "try-mcp", version: "0" } };
  const within = <T>(ms: number, what: string, p: Promise<T>) =>
    Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error(what)), ms).unref())]);
  try {
    const firstLine = new Promise<string>((yes) => createInterface(child.stdout).once("line", yes));
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params }) + "\n");
    // stdout must hold nothing but the protocol, so even the first line has to parse.
    assert.equal(JSON.parse(await within(5000, "no answer to initialize", firstLine)).id, 1);
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");

    const exit = new Promise<number | null>((yes) => child.once("exit", yes));
    child.stdin.end();
    assert.equal(await within(3000, "still running after 3 seconds", exit), 0);
  } finally {
    child.kill();
  }
});

rmSync(temp, { recursive: true, force: true });
console.log(`${count} checks, ${failures} failed`);
process.exit(failures ? 1 : 0);
