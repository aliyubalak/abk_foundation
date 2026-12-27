import assert from "node:assert/strict";
import { test } from "node:test";
import { randomBytes, randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import {
  mkdirSync,
  writeFileSync,
  copyFileSync,
  mkdtempSync,
  rmSync,
  readFileSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";

const password = () => randomBytes(24).toString("hex");
const codePath = (dir) => join(dir, "setup-code.txt");
const entry = "dist/server.cjs";
async function freePort() {
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  socket.close();
  await once(socket, "close");
  return port;
}
test("Owner bootstrap, ABK credentials, area checks, privacy and recovery", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "abk-check-"));
  const port = await freePort();
  const origin = "http://127.0.0.1:" + port;
  const env = {
    ...process.env,
    ABK_ORIGIN: "",
    PORT: String(port),
    ABK_DATA_DIR: dir,
    ABK_PUBLIC: "0",
  };
  let proc, db;
  async function stop() {
    if (proc && proc.exitCode === null && !proc.killed) {
      proc.kill();
      await once(proc, "exit");
    }
  }
  t.after(async () => {
    db?.close();
    await stop();
    rmSync(dir, { recursive: true, force: true });
  });
  async function start() {
    proc = spawn(process.execPath, [entry], {
      env,
      stdio: ["ignore", "ignore", "inherit"],
    });
    for (let n = 0; n < 100; n++) {
      if (proc.exitCode !== null) throw Error("Server exited");
      if (
        await fetch(origin + "/health")
          .then((r) => r.ok)
          .catch(() => false)
      )
        return;
      await delay(80);
    }
    throw Error("Server did not start");
  }
  async function read(path, cookie = "", status = 200) {
    const r = await fetch(origin + path, { headers: { cookie } });
    assert.equal(r.status, status, path);
    return r.text();
  }
  async function send(path, body, cookie = "", status = 200, from = origin) {
    const form = body instanceof FormData;
    const r = await fetch(origin + "/api/" + path, {
      method: "POST",
      headers: {
        origin: from,
        cookie,
        "X-ABK-Edit": "1",
        ...(!form ? { "Content-Type": "application/json" } : {}),
      },
      body: form ? body : JSON.stringify(body),
    });
    const data = await r.json();
    assert.equal(r.status, status, path + " " + (data.message || ""));
    return {
      data,
      cookie: (r.headers.get("set-cookie") || "").split(";")[0],
      header: r.headers.get("set-cookie"),
    };
  }
  const state = (s) =>
    JSON.parse(
      s.match(/id="initial" type="application\/json">(.*?)<\/script>/s)[1],
    );
  function edit(doc) {
    const form = new FormData();
    form.set("data", JSON.stringify(doc));
    form.set("action", "save");
    return form;
  }
  // Stand in for a private media mount without committing any classroom images.
  mkdirSync(join(dir, "media"));
  for (const number of [0, 1, 2, 3, 4, 5, 7]) {
    for (const size of ["", "-small"]) {
      copyFileSync(
        "static/abk.webp",
        join(dir, "media", "session" + number + size + ".webp"),
      );
    }
  }
  writeFileSync(
    join(dir, "snapshot.json"),
    JSON.stringify([
      {
        scope: "Bungudu",
        revision: 0,
        active: true,
        note: "",
        news: [],
        people: [],
        centres: [
          {
            id: "demo",
            name: "Example classroom",
            address: "",
            schedule: "",
            students: null,
          },
        ],
      },
    ]),
  );
  await start();
  const owner = {
    username: "abk.admin",
    name: "Private administrator",
    password: password(),
    code: readFileSync(codePath(dir), "utf8").trim(),
  };
  assert(!(await read("/setup")).includes(owner.code));
  await send("setup", { ...owner, code: "invalid" }, "", 403);
  const session = await send("setup", owner);
  const admin = session.cookie;
  assert(!existsSync(codePath(dir)));
  assert.match(session.header, /HttpOnly/);
  assert.match(session.header, /SameSite=Lax/);
  await send("setup", owner, "", 403);
  assert.equal(state(await read("/")).programme, undefined);
  await read("/api/original/session7", "", 401);
  const view = state(await read("/portal", admin));
  assert.equal(view.programme.districts.length, 14);
  assert.deepEqual(
    view.programme.districts
      .filter((d) => d.active)
      .map((d) => d.scope)
      .sort(),
    ["Anka", "Bungudu", "Gummi", "Tsafe", "Zurmi"],
  );
  assert.equal(view.programme.home.photos.length, 3);
  for (const p of view.programme.home.news[0].photos) {
    await read(p.src, admin);
    await read(p.src + "-small", admin);
  }
  const changed = (
    await send(
      "manage",
      edit({
        ...view.programme.home,
        title: "Revised title",
        photos: [...view.programme.home.photos].reverse(),
      }),
      admin,
    )
  ).data.doc;
  const changedState = state(await read("/", admin)).programme.home;
  assert.equal(changedState.title, "Revised title");
  assert.equal(changedState.photos[0].src, view.programme.home.photos[2].src);
  await send(
    "manage",
    edit({ ...view.programme.home, revision: changed.revision }),
    admin,
  );
  assert.equal(view.programme.home.news[0].photos.length, 7);
  assert(
    view.programme.districts
      .find((d) => d.scope === "Bungudu")
      .centres.some((c) => c.name === "Example classroom"),
  );
  assert.deepEqual(view.accounts, []);
  await send("accounts", { action: "create" }, "", 401);
  const create = {
    action: "create",
    scope: "Gummi",
    username: "Staff.Gummi",
    name: "Test coordinator",
  };
  await send("accounts", create, admin, 403, "https://unrelated.example");
  await send("accounts", { ...create, scope: "Unknown" }, admin, 400);
  const issued = (await send("accounts", create, admin)).data;
  const account = issued.accounts[0];
  const first = issued.issued;
  assert.equal(first.username, "staff.gummi");
  assert(!(await read("/portal", admin)).includes(first.password));
  assert(!("hash" in account));
  await send("accounts", create, admin, 409);
  await send(
    "login",
    { username: first.username, password: password() },
    "",
    401,
  );
  const temp = (await send("login", first)).cookie;
  assert.equal(state(await read("/portal", temp)).user.temporary, true);
  await send("manage", edit(view.programme.home), temp, 403);
  await send("accounts", create, temp, 403);
  await send("password", { password: "short" }, temp, 400);
  await send("password", { password: first.password }, temp, 400);
  const login = { username: first.username, password: password() };
  let staff = (await send("password", login, temp)).cookie;
  await send("manage", edit(view.programme.home), temp, 401);
  await send("login", first, "", 401);
  await send("accounts", create, staff, 403);
  const local = state(await read("/portal", staff));
  assert.equal(local.localDoc.scope, "Gummi");
  assert.equal(local.accounts, undefined);
  assert.equal(local.programme, undefined);
  await send("manage", edit(view.programme.home), staff, 403);
  await send(
    "manage",
    edit(view.programme.districts.find((d) => d.scope === "Anka")),
    staff,
    403,
  );
  const g = local.localDoc;
  g.centres = [10, 20, 30].map((students, n) => ({
    name: "Test centre " + n,
    id: "c" + n,
    address: "Test address",
    schedule: "Mondays",
    students,
  }));
  g.people = [
    {
      id: "p1",
      name: "Sample tutor",
      role: "Tutor",
      centre: "c1",
      subjects: ["Physics"],
    },
    {
      id: "p2",
      name: "Sample coordinator",
      role: "Coordinator",
      centre: "",
      subjects: [],
    },
  ];
  const updated = (await send("manage", edit(g), staff)).data.doc;
  await send("manage", edit(g), staff, 409);
  assert.match(await read("/centres/gummi", staff), /60.*students.*enrolled/s);
  const ref = "upload-" + randomUUID();
  updated.news = [
    {
      id: "test",
      title: "Class report",
      date: "2026-12-20",
      body: "Class update",
      photos: [{ src: ref, alt: "Test photo" }],
    },
  ];
  const upload = edit(updated);
  upload.set(
    ref,
    new Blob([Buffer.from(TESTPHOTO, "base64")], { type: "image/jpeg" }),
    "photo.jpg",
  );
  await send("manage", upload, staff, 400);
  upload.set("consent", "yes");
  const saved = (await send("manage", upload, staff)).data.doc;
  const photo = saved.news[0].photos[0].src;
  await read(photo, "", 401);
  await read(photo, admin);
  await send("manage", edit({ ...saved, news: [] }), staff);
  await read(photo, staff, 404);
  const action = (action, account, extra = {}) =>
    send(
      "accounts",
      { action, id: account.id, version: account.version, ...extra },
      admin,
    );
  await send(
    "accounts",
    { action: "suspend", id: account.id, version: account.version },
    admin,
    409,
  );
  const fresh = (await send("accounts", { action: "list" }, admin)).data
    .accounts[0];
  await send("accounts", { action: "list" }, staff, 403);
  const disabled = (await action("suspend", fresh)).data.accounts[0];
  await send("login", login, "", 401);
  await send("manage", edit(g), staff, 401);
  const enabled = (await action("enable", disabled)).data.accounts[0];
  staff = (await send("login", login)).cookie;
  const moved = (
    await action("edit", enabled, { scope: "Zurmi", name: "Updated person" })
  ).data.accounts[0];
  await send("manage", edit(g), staff, 401);
  staff = (await send("login", login)).cookie;
  assert.equal(state(await read("/portal", staff)).localDoc.scope, "Zurmi");
  const reset = (await action("reset", moved)).data;
  await send("manage", edit(g), staff, 401);
  await send("login", login, "", 401);
  const temp2 = (await send("login", reset.issued)).cookie;
  db = new DatabaseSync(join(dir, "foundation.sqlite"));
  db.prepare("UPDATE users SET temporary_until=1 WHERE admin=0").run();
  await send("login", reset.issued, "", 401);
  await send("password", { password: password() }, temp2, 401);
  const hashRows = db.prepare("SELECT hash FROM users").all();
  assert(!JSON.stringify(hashRows).includes(owner.password));
  await action("delete", reset.accounts[0]);
  assert.equal(state(await read("/portal", admin)).accounts.length, 0);
  await send("logout", {}, admin);
  await send("accounts", create, admin, 401);
  for (let i = 0; i < 10; i++)
    await send("login", { username: "unknown", password: password() }, "", 401);
  await send("login", { username: "unknown", password: password() }, "", 429);
  await stop();
  env.ABK_PUBLIC = "1";
  await start();
  const html = await read("/");
  assert.match(html, /JAMB UTME/);
  assert(!html.includes("Private administrator"));
  const directory = await read("/team");
  assert.match(directory, /Sample tutor/);
  assert.match(directory, /Sample coordinator/);
  assert(!directory.includes(login.username));
  assert(!html.includes("abk.admin"));
  assert(!html.includes(login.username));
  assert.equal(state(await read("/portal")).programme, undefined);
  for (const route of [
    "/about",
    "/updates",
    "/team?subject=Physics",
    "/centres/gummi",
    "/browser.css",
    "/fonts/dm-sans.woff2",
    "/api/original/session7-small",
  ])
    await read(route);
  for (const route of [
    "/data/setup-code.txt",
    "/server/snapshot.json",
    "/data/foundation.sqlite",
    "/media/session7.webp",
  ])
    await read(route, "", 404);
  assert.match(await read("/centres/gummi"), /60.*students.*enrolled/s);
  const old = (await send("login", owner)).cookie;
  const recovery = spawnSync(process.execPath, [entry, "recover"], { env });
  assert.equal(recovery.status, 0);
  await send("setup", {
    ...owner,
    code: readFileSync(codePath(dir), "utf8").trim(),
    password: password(),
  });
  await send("accounts", create, old, 401);
  await send("login", owner, "", 401);
  await stop();

  // A clean clone has neither the private snapshot nor the original photos.
  env.ABK_DATA_DIR = join(dir, "empty");
  env.ABK_PUBLIC = "0";
  await start();
  const freshOwner = await send("setup", {
    ...owner,
    code: readFileSync(codePath(env.ABK_DATA_DIR), "utf8").trim(),
  });
  const cleanHome = await read("/", freshOwner.cookie);
  assert.match(cleanHome, /crestHero/);
  assert(!cleanHome.includes("/api/original/"));
  assert.equal(state(cleanHome).programme.home.photos[0].src, "/abk.webp");
  assert.equal(state(cleanHome).programme.home.news[0].photos.length, 0);
  assert(state(cleanHome).programme.districts.every((d) => !d.centres.length));
  await read("/abk.webp", freshOwner.cookie);
  await read("/api/original/session7", freshOwner.cookie, 404);
});

const TESTPHOTO =
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCAAQABADAREAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFgEBAQEAAAAAAAAAAAAAAAAAAAUI/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8Amk1WiAAAP//Z";
