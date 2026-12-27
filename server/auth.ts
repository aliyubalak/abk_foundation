import {
  scrypt,
  randomUUID,
  randomBytes,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { existsSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { db, dir, Failure, atomic } from "./store";
import { areas, type Account, type Identity } from "../app/model";

const hour = 3600000,
  setupPath = join(dir, "setup-code.txt");
const token = () => randomBytes(32).toString("base64url");
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const same = (a: string, b: string) =>
  timingSafeEqual(Buffer.from(digest(a)), Buffer.from(digest(b)));
const newPassword = () =>
  [1, 2, 3, 4].map(() => randomBytes(3).toString("hex")).join("-");
const dummy =
  randomBytes(32).toString("hex") + ":" + randomBytes(64).toString("hex");
export const hasOwner = () =>
  !!db.prepare("SELECT id FROM users WHERE admin=1").get();
export const setupAvailable = () => existsSync(setupPath);
export function issueSetupCode() {
  const code = token();
  writeFileSync(setupPath, code + "\n", { mode: 0o600 });
}
let running = 0;
async function hash(value: string, salt = randomBytes(32).toString("hex")) {
  if (running >= 4)
    throw new Failure("Sign-in is busy. Try again shortly.", 429);
  running++;
  try {
    const bytes = await new Promise<Buffer>((resolve, reject) =>
      scrypt(
        value.normalize("NFC"),
        salt,
        64,
        { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
        (e, b) => (e ? reject(e) : resolve(b)),
      ),
    );
    return salt + ":" + bytes.toString("hex");
  } finally {
    running--;
  }
}
async function verify(secret: string, actual: string) {
  return same(await hash(secret, actual.split(":")[0]), actual);
}
function newSecret(raw: unknown, username: string) {
  const pw = typeof raw === "string" ? raw.normalize("NFC") : "";
  if ([...pw].length < 15 || pw.length > 256 || pw.trim().length < 15)
    throw new Failure(
      "Use a password of 15 to 256 characters. A few unrelated words work well.",
    );
  const normal = pw.toLowerCase().trim();
  if (
    normal === username ||
    /^(.{1,5})\1+$/.test(normal) ||
    [
      "123456789012345",
      "1234567890123456",
      "password123456789",
      "qwertyuiopasdfghjkl",
      "abkfoundation123",
      "abkfoundation1234",
      "abkfoundation12345",
      "passwordpassword",
    ].includes(normal)
  )
    throw new Failure("Choose a less predictable password.");
  return pw;
}
function field(v: unknown, max = 90) {
  if (
    typeof v !== "string" ||
    !v.trim() ||
    v.length > max ||
    /[\u0000-\u001f]/.test(v)
  )
    throw new Failure("Complete all required fields.");
  return v.trim();
}
function identifier(v: unknown) {
  const username = field(v, 40).toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username))
    throw new Failure(
      "Use 3–40 letters, numbers, full stops, underscores or hyphens. Start with a letter or number.",
    );
  return username;
}
function limit(key: string, max: number) {
  const now = Date.now();
  db.prepare("DELETE FROM attempts WHERE until<=?").run(now);
  const r = db
    .prepare(
      "INSERT INTO attempts(bucket,count,until) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count",
    )
    .get(digest(key), now + 15 * 60000);
  if (Number(r?.count) > max)
    throw new Failure("Too many attempts. Try again in 15 minutes.", 429);
}
type User = {
  id: string;
  username: string;
  name: string;
  admin: number;
  hash: string;
  active: number;
  scope: string | null;
  temporary_until: number | null;
  version: number;
};
function byName(name: string) {
  return db.prepare("SELECT * FROM users WHERE username=?").get(name) as
    User | undefined;
}
export function identity(tokenValue: string): Identity | null {
  const t = Date.now();
  const row = db
    .prepare(
      "SELECT u.id,u.name,u.username,u.scope,u.admin,u.temporary_until FROM users u JOIN sessions s ON s.uid=u.id WHERE s.token=? AND s.expires>? AND s.last_seen>? AND u.active=1 AND (u.temporary_until IS NULL OR u.temporary_until>?)",
    )
    .get(digest(tokenValue), t, t - hour, t);
  if (!row) return null;
  db.prepare(
    "UPDATE sessions SET last_seen=? WHERE token=? AND last_seen<?",
  ).run(t, digest(tokenValue), t - 60000);
  return {
    id: String(row.id),
    username: String(row.username),
    name: String(row.name),
    scope: row.scope ? String(row.scope) : null,
    admin: !!row.admin,
    temporary: !!row.temporary_until,
  };
}
export function requireUser(value: string, admin = false) {
  const u = identity(value);
  if (!u) throw new Failure("Your session has ended. Sign in again.", 401);
  if (u.temporary || (admin && !u.admin))
    throw new Failure("Permission denied.", 403);
  return u;
}
export function logout(s: string) {
  db.prepare("DELETE FROM sessions WHERE token=?").run(digest(s));
}
function endAll(uid: string) {
  db.prepare("DELETE FROM sessions WHERE uid=?").run(uid);
}
function createSession(uid: string, short = false) {
  const raw = token(),
    now = Date.now();
  db.prepare("DELETE FROM sessions WHERE expires<=? OR last_seen<=?").run(
    now,
    now - hour,
  );
  db.prepare("INSERT INTO sessions VALUES(?,?,?,?)").run(
    digest(raw),
    uid,
    now + (short ? 10 * 60000 : 12 * hour),
    now,
  );
  db.prepare("UPDATE users SET signed_in=? WHERE id=?").run(now, uid);
  return raw;
}
export type Fields = Record<string, unknown>;
export async function setup(data: Fields, ip: string) {
  limit("setup:" + ip, 8);
  const check = () =>
    setupAvailable() &&
    same(
      String(data.code || "").trim(),
      readFileSync(setupPath, "utf8").trim(),
    );
  if (!check())
    throw new Failure(
      "The setup code is invalid or has already been used.",
      403,
    );
  const name = field(data.name),
    username = identifier(data.username);
  const encoded = await hash(newSecret(data.password, username));
  if (!check()) throw new Failure("This code is no longer available.", 403);
  if (byName(username) && !byName(username)?.admin)
    throw new Failure("That username is already assigned.", 409);
  return atomic(() => {
    const existing = db.prepare("SELECT id FROM users WHERE admin=1").get();
    const id = existing ? String(existing.id) : randomUUID();
    if (existing) {
      endAll(id);
      db.prepare(
        "UPDATE users SET name=?,username=?,hash=?,version=version+1 WHERE id=?",
      ).run(name, username, encoded, id);
    } else
      db.prepare(
        "INSERT INTO users(id,name,username,hash,admin) VALUES(?,?,?,?,1)",
      ).run(id, name, username, encoded);
    const session = createSession(id);
    rmSync(setupPath);
    return session;
  });
}
export async function login(data: Fields, ip: string) {
  const username = String(data.username || "")
    .trim()
    .toLowerCase()
    .slice(0, 100);
  const password =
    typeof data.password === "string" && data.password.length <= 256
      ? data.password
      : "";
  const key = "login:" + username;
  limit("ip:" + ip, 80);
  limit(key, 10);
  const row = byName(username);
  const correct = await verify(password, row?.hash ?? dummy);
  const current = byName(username);
  if (
    !correct ||
    !row ||
    !current ||
    current.id !== row.id ||
    current.version !== row.version ||
    !current.active ||
    (current.temporary_until !== null && current.temporary_until <= Date.now())
  )
    throw new Failure(
      "Sign-in failed. Check your details or ask the administrator to reset your password.",
      401,
    );
  db.prepare("DELETE FROM attempts WHERE bucket=?").run(digest(key));
  return createSession(row.id, !!current.temporary_until);
}
export async function changePassword(s: string, data: Fields) {
  const u = identity(s);
  if (!u) throw new Failure("Please sign in again.", 401);
  limit("change:" + u.id, 10);
  const row = byName(u.username)!;
  const password = newSecret(data.password, u.username);
  if (
    !u.temporary &&
    !(await verify(String(data.current || "").slice(0, 256), row.hash))
  )
    throw new Failure("Check your current password.", 403);
  if (await verify(password, row.hash))
    throw new Failure("Choose a different password.");
  const encoded = await hash(password);
  if (identity(s)?.id !== u.id || byName(u.username)?.version !== row.version)
    throw new Failure("Please sign in again.", 401);
  return atomic(() => {
    db.prepare(
      "UPDATE users SET hash=?, temporary_until=NULL, version=version+1 WHERE id=?",
    ).run(encoded, u.id);
    endAll(u.id);
    return createSession(u.id);
  });
}
export function listAccounts(): Account[] {
  return db
    .prepare(
      "SELECT id,username,name,scope,active,temporary_until,signed_in,version FROM users WHERE admin=0 ORDER BY scope,username",
    )
    .all()
    .map((row) => ({
      id: String(row.id),
      username: String(row.username),
      name: String(row.name),
      scope: String(row.scope),
      active: !!row.active,
      expiry: row.temporary_until ? Number(row.temporary_until) : null,
      last: row.signed_in ? Number(row.signed_in) : null,
      version: Number(row.version),
    }));
}
export async function manage(s: string, fields: Fields) {
  requireUser(s, true);
  const action = fields.action;
  if (action === "list") return { accounts: listAccounts() };
  if (
    !["create", "reset", "suspend", "enable", "edit", "delete"].includes(
      String(action),
    )
  )
    throw new Failure("Unknown account action.");
  const temp = ["create", "reset"].includes(String(action))
    ? newPassword()
    : null;
  const encoded = temp ? await hash(temp) : null;
  requireUser(s, true);
  const expires = Date.now() + 24 * hour;
  return atomic(() => {
    const scope = String(fields.scope);
    if ((action === "create" || action === "edit") && !areas.includes(scope))
      throw new Failure("Choose a valid LGA.");
    let username = "";
    if (action === "create") {
      username = identifier(fields.username);
      if (byName(username))
        throw new Failure("That username is already in use.", 409);
      db.prepare(
        "INSERT INTO users(id,username,name,scope,hash,temporary_until) VALUES(?,?,?,?,?,?)",
      ).run(
        randomUUID(),
        username,
        field(fields.name),
        scope,
        encoded,
        expires,
      );
    } else {
      const account = db
        .prepare("SELECT * FROM users WHERE id=? AND admin=0")
        .get(String(fields.id)) as User | undefined;
      if (!account || account.version !== fields.version)
        throw new Failure(
          "This account changed. Refresh the page to see the current details.",
          409,
        );
      username = account.username;
      if (action === "edit")
        db.prepare(
          "UPDATE users SET scope=?,name=?,version=version+1 WHERE id=?",
        ).run(scope, field(fields.name), account.id);
      if (action === "reset")
        db.prepare(
          "UPDATE users SET hash=?,temporary_until=?,version=version+1 WHERE id=?",
        ).run(encoded, expires, account.id);
      if (action === "suspend" || action === "enable")
        db.prepare(
          "UPDATE users SET active=?,version=version+1 WHERE id=?",
        ).run(action === "enable" ? 1 : 0, account.id);
      if (action === "delete")
        db.prepare("DELETE FROM users WHERE id=?").run(account.id);
      endAll(account.id);
    }
    db.prepare("DELETE FROM attempts WHERE bucket=?").run(
      digest("login:" + username),
    );
    return {
      accounts: listAccounts(),
      issued: temp ? { username, password: temp, expires } : null,
    };
  });
}
