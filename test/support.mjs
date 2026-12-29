import assert from "node:assert/strict";
import { test } from "node:test";
import { randomBytes, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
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
test("Annual programmes, consent, authorisation, renewals and upgrade", async (t) => {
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
  let proc;
  async function stop() {
    if (proc && proc.exitCode === null && !proc.killed) {
      proc.kill();
      await once(proc, "exit");
    }
  }
  t.after(async () => {
    await stop();
    rmSync(dir, { recursive: true, force: true });
  });
  async function start(server = entry) {
    proc = spawn(process.execPath, [server], {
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
  // The optional previous build lets a maintainer rehearse an upgrade using
  // a disposable database. No production data or live credentials are used.
  await start(process.env.ABK_OLD_SERVER || entry);
  const owner = {
    name: "Owner",
    username: "owner.abk",
    password: password(),
    code: readFileSync(codePath(dir), "utf8").trim(),
  };
  const admin = (await send("setup", owner)).cookie;
  const previous = state(await read("/portal", admin));
  const bungudu = previous.programme.districts.find(
    (d) => d.scope === "Bungudu",
  );
  bungudu.centres.push({
    id: "c1",
    name: "Test school",
    address: "Main hall",
    schedule: "Sunday",
    students: 120,
  });
  await send("manage", edit(bungudu), admin);
  await send(
    "manage",
    edit({
      ...previous.programme.home,
      subtitle: "Custom introduction for migration",
    }),
    admin,
  );
  const a = await send(
    "accounts",
    {
      action: "create",
      name: "Test staff",
      username: "staff.bungudu",
      scope: "Bungudu",
    },
    admin,
  );
  const first = (await send("login", a.data.issued)).cookie;
  const staff = (await send("password", { password: password() }, first))
    .cookie;
  await stop();
  await start();
  const portal = state(await read("/portal", admin));
  assert.equal(
    portal.programme.home.subtitle,
    "Custom introduction for migration",
  );
  assert.match(portal.programme.home.title, /Supporting students/);
  assert.equal(portal.accounts.length, 1);
  assert.equal(portal.programme.districts.length, 14);
  const local = state(await read("/portal", staff));
  assert.equal(local.localDoc.centres[0].students, 120);
  assert.equal(local.register, undefined);
  const home = await read("/", admin);
  assert.match(home, /Our programmes/);
  assert.match(home, /Explore scholarships/);
  assert.match(home, /href="\/tutorials#centres"/);
  for (const page of [
    "/impact",
    "/scholarships",
    "/mentoring",
    "/awards",
    "/gallery",
    "/tutorials",
  ]) {
    const gate = await read(page);
    assert.match(gate, /Staff sign-in/);
    assert.equal(state(gate).register, undefined);
    assert.equal(state(gate).support, undefined);
  }
  let r = portal.register;
  const write = async (action, item, status = 200) => {
    const result = await send(
      "support",
      { action, item, revision: r.revision },
      admin,
      status,
    );
    if (status === 200) r = result.data.register;
  };
  assert.deepEqual(
    r.years.map((y) => y.year),
    [2026, 2025, 2024],
  );
  const year = (n) => r.years.find((y) => y.year === n);
  const visible = async () => state(await read("/impact", staff)).support;
  assert.equal((await visible()).years[0].awards, undefined);
  const alex = {
    id: randomUUID(),
    name: "PRIVATE_NAME",
    reference: "PRIVATE_REFERENCE",
  };
  await send(
    "support",
    { action: "student", item: alex, revision: 0 },
    "",
    401,
  );
  await send(
    "support",
    { action: "student", item: alex, revision: 0 },
    staff,
    403,
  );
  await write("student", alex);
  await send(
    "support",
    { action: "student", item: alex, revision: 0 },
    admin,
    409,
  );
  await write("student", { ...alex, id: randomUUID() }, 400);
  const other = {
    id: randomUUID(),
    name: "PRIVATE_OTHER",
    reference: "PRIVATE_SECOND",
  };
  await write("student", other);
  const award = {
    student: alex.id,
    id: randomUUID(),
    year: 2024,
    date: "2024-06-01",
    kind: "award",
    examYear: 2024,
    score: 321,
    session: "",
    course: "",
    university: "",
    verified: true,
    consent: false,
    display: "",
    story: "",
    showScore: false,
    showStudy: false,
  };
  await write("entry", { ...award, display: "test" }, 400);
  await write("entry", { ...award, score: 450 }, 400);
  await write("entry", award);
  await write("entry", { ...award, id: randomUUID() }, 400);
  await write("removeStudent", alex.id, 400);
  await write("removeYear", 2024, 400);
  const scholarship = {
    ...award,
    id: randomUUID(),
    kind: "new",
    university: "PRIVATE_UNIVERSITY",
    course: "PRIVATE_COURSE",
    session: "2024/25",
    date: "2024-09-02",
  };
  await write("entry", scholarship);
  await write(
    "entry",
    { ...scholarship, id: randomUUID(), kind: "renewal" },
    400,
  );
  await write("entry", {
    ...scholarship,
    id: randomUUID(),
    kind: "renewal",
    year: 2025,
    session: "2025/26",
    date: "2025-12-12",
  });
  await write("entry", {
    ...scholarship,
    id: randomUUID(),
    kind: "renewal",
    year: 2026,
    session: "2026/27",
    date: "2026-08-10",
  });
  const second = {
    ...award,
    id: randomUUID(),
    student: other.id,
    verified: false,
  };
  await write("entry", second);
  await write("year", { ...year(2024), publishAwards: true }, 400);
  await write("entry", { ...second, verified: true });
  await write("entry", {
    ...award,
    consent: true,
    display: "Approved name",
    story: "Approved story",
  });
  assert(!JSON.stringify(await visible()).includes("Approved name"));
  for (const n of [2024, 2025, 2026])
    await write("year", {
      ...year(n),
      publishAwards: true,
      publishScholars: true,
    });
  let data = await visible();
  assert.equal(data.students, 2);
  assert.deepEqual(
    data.years.map((y) => [y.awards, y.started, y.continuing, y.unique]),
    [
      [0, 0, 1, 1],
      [0, 0, 1, 1],
      [2, 1, 0, 2],
    ],
  );
  assert.deepEqual(data.years[2].stories, [
    { kind: "award", display: "Approved name", story: "Approved story" },
  ]);
  assert.match(await read("/awards?year=2024", staff), /Approved name/);
  await write("entry", award);
  assert(!JSON.stringify(await visible()).includes("Approved name"));
  await write("year", {
    ...year(2026),
    year: 2027,
    listed: false,
    summary: "PRIVATE_DRAFT",
  });
  assert.equal((await visible()).years.length, 3);
  await write(
    "year",
    {
      ...year(2026),
      apply: "http://example.org/form",
      open: "2026-01-01",
      close: "2027-01-01",
    },
    400,
  );
  const url = "https://example.org/test-form";
  await write("year", {
    ...year(2026),
    apply: url,
    open: "2100-01-01",
    close: "2100-12-01",
  });
  assert(!(await read("/scholarships", staff)).includes(url));
  await write("year", { ...year(2026), open: "2001-01-01" });
  assert.match(await read("/scholarships", staff), /Apply for a scholarship/);
  await write("year", { ...year(2026), close: "2002-01-01" });
  await write("mentoring", {
    intro: "Career guidance",
    mentors: "Mentor introduction",
    sessions: "Study circle",
  });
  const notice = {
    id: "post",
    title: "Study skills",
    body: "Review practice questions.",
    date: "2026-08-11",
    channel: "mentoring",
    photos: [],
  };
  await send("manage", edit({ ...local.localDoc, news: [notice] }), staff, 400);
  await send(
    "manage",
    edit({ ...portal.programme.home, news: [notice] }),
    admin,
  );
  await stop();
  env.ABK_PUBLIC = "1";
  await start();
  assert.match(await read("/mentoring"), /Study circle/);
  assert.match(await read("/mentoring"), /Review practice questions/);
  assert.match(await read("/tutorials"), /Test school/);
  assert.match(
    await read("/impact?year=2024"),
    /2<\/strong><span>Students supported/,
  );
  for (const path of [
    "/",
    "/team",
    "/gallery",
    "/updates",
    "/about",
    "/tutorials",
    "/awards?year=2024",
    "/mentoring",
    "/scholarships",
    "/impact",
    "/centres/bungudu",
    "/portal",
  ]) {
    const page = await read(path);
    assert(!page.includes("PRIVATE_"));
    assert(!page.includes(alex.id));
    assert(!page.includes(other.id));
    assert(!page.includes(award.id));
    assert(!page.includes(url));
    assert(!page.includes('"score":321'));
    assert.equal(state(page).register, undefined);
  }
  await write("removeEntry", scholarship.id);
  assert.equal(
    (await visible()).years.find((y) => y.year === 2024).started,
    undefined,
  );
  assert.equal((await visible()).students, undefined);
  await write("removeYear", 2027);
  await stop();
});
