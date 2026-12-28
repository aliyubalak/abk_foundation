// Exercise the shipped release with a simulated HTTPS proxy and disposable storage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as delay } from "node:timers/promises";

test("Private custom domain, restart and recovery from an online backup", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "abk-render-"));
  const origin = "https://abkfoundations.org";
  const env = {
    ...process.env,
    ABK_PUBLIC: "0",
    ABK_BIND_ALL: "0",
    ABK_ORIGIN: origin,
    ABK_DATA_DIR: root,
    NODE_ENV: "production",
  };
  let proc, base;
  async function stop() {
    if (proc && proc.exitCode === null && proc.signalCode === null) {
      const exit = once(proc, "exit");
      proc.kill();
      await exit;
    }
  }
  t.after(async () => {
    await stop();
    rmSync(root, { recursive: true, force: true });
  });
  async function start() {
    const socket = createServer().listen(0, "127.0.0.1");
    await once(socket, "listening");
    env.PORT = String(socket.address().port);
    base = "http://127.0.0.1:" + env.PORT;
    socket.close();
    await once(socket, "close");
    proc = spawn(process.execPath, ["dist/server.cjs"], {
      env,
      stdio: ["ignore", "ignore", "inherit"],
    });
    for (let i = 0; i < 120; i++) {
      if (proc.exitCode !== null)
        throw Error("Release exited before it became healthy");
      const health = await fetch(base + "/health")
        .then((r) => r.json())
        .catch(() => null);
      if (health?.status === "ready") return;
      await delay(80);
    }
    throw Error("Service did not pass its health check");
  }
  async function state(cookie = "") {
    const r = await fetch(base + "/portal", { headers: { cookie } });
    assert.equal(r.status, 200);
    assert.match(r.headers.get("cache-control"), /no-store/);
    const html = await r.text();
    return JSON.parse(
      html.match(/id="initial" type="application\/json">(.*?)<\/script>/s)[1],
    );
  }
  async function post(route, body, cookie = "", from = origin, status = 200) {
    const form = body instanceof FormData;
    const result = await fetch(base + "/api/" + route, {
      method: "POST",
      headers: {
        cookie,
        origin: from,
        "X-ABK-Edit": "1",
        ...(!form ? { "Content-Type": "application/json" } : {}),
      },
      body: form ? body : JSON.stringify(body),
    });
    assert.equal(result.status, status, route);
    await result.arrayBuffer();
    const header = result.headers.get("set-cookie") || "";
    if (status === 200 && (route === "setup" || route === "login")) {
      assert.ok(header.startsWith("__Host-abk="));
      for (const flag of ["Secure", "HttpOnly", "SameSite=Lax", "Path=/"])
        assert.ok(header.split("; ").includes(flag));
      assert.ok(!/domain=/i.test(header));
    }
    return header.split(";")[0];
  }
  const gummi = (view) =>
    view.programme.districts.find((d) => d.scope === "Gummi");
  await start();
  const credentials = {
    username: "abk.test",
    password: randomBytes(24).toString("hex"),
  };
  const file = join(root, "setup-code.txt");
  const owner = {
    ...credentials,
    name: "Test Administrator",
    code: readFileSync(file, "utf8").trim(),
  };
  await post("setup", owner, "", "https://unrelated.example", 403);
  const first = await post("setup", owner);
  assert.ok(!existsSync(file));
  assert.ok(!(await state()).programme);
  assert.equal((await fetch(base + "/api/original/session7")).status, 401);
  const before = await state(first);
  assert.equal(before.programme.districts.length, 14);
  const doc = gummi(before);
  doc.centres = [
    {
      id: "demo",
      name: "Example centre",
      address: "Test address",
      schedule: "Mondays",
      students: 31,
    },
  ];
  const body = new FormData();
  body.set("action", "save");
  body.set("data", JSON.stringify(doc));
  await post("manage", body, first);

  const task = spawnSync(process.execPath, ["abk-backup.mjs"], {
    env,
    encoding: "utf8",
    timeout: 30000,
  });
  assert.equal(task.status, 0, task.stderr);
  const folder = join(root, "backups");
  const files = readdirSync(folder);
  assert.equal(files.length, 1);
  const backup = join(folder, files[0]);
  if (process.platform !== "win32")
    assert.equal(statSync(backup).mode & 0o777, 0o600);
  const copy = new DatabaseSync(backup, { readOnly: true });
  try {
    assert.equal(
      copy.prepare("PRAGMA integrity_check").get().integrity_check,
      "ok",
    );
    assert.equal(copy.prepare("SELECT count(*) AS n FROM sessions").get().n, 0);
  } finally {
    copy.close();
  }
  assert.equal(gummi(await state(first)).centres[0].students, 31);
  await stop();

  // Prove both the original disk and a clean restore work on a new process.
  const restore = join(root, "restored");
  mkdirSync(restore);
  copyFileSync(backup, join(restore, "foundation.sqlite"));
  for (const dir of [root, restore]) {
    env.ABK_DATA_DIR = dir;
    await start();
    assert.ok(!existsSync(join(dir, "setup-code.txt")));
    assert.ok(!(await state()).programme);
    if (dir === restore) assert.ok(!(await state(first)).programme);
    const session = await post("login", credentials);
    assert.equal(gummi(await state(session)).centres[0].students, 31);
    await stop();
  }
});
