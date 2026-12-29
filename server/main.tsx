import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import { Site } from "../app/screen";
import {
  type Screen,
  type District,
  areas,
  pathFor,
  photosOf,
} from "../app/model";
import { db, dir, mediaDir, Failure, programme, documentFor } from "./store";
import {
  setup,
  login,
  logout,
  changePassword,
  manage,
  identity,
  requireUser,
  listAccounts,
  setupAvailable,
  issueSetupCode,
  hasOwner,
  type Fields,
} from "./auth";
import { changeRegister, register, publicSupport } from "./support";
import { save } from "./content";

const root = join(__dirname, "..");
const port = Number(process.env.PORT || 3210);
const origin = process.env.ABK_ORIGIN || "http://127.0.0.1:" + port;
const live = origin.startsWith("https://");
const locked = process.env.ABK_PUBLIC !== "1";
const cookieName = live ? "__Host-abk" : "abk";
if (
  (!live && origin !== "http://127.0.0.1:" + port) ||
  new URL(origin).origin !== origin
)
  throw Error(
    "Use a bare HTTPS origin without a trailing slash, or leave ABK_ORIGIN unset for a local preview.",
  );
const routes: Record<string, string> = {
  "/": "JAMB UTME tutorials, awards and scholarships in Zamfara",
  "/tutorials": "JAMB UTME Tutorials",
  "/mentoring": "Mentoring",
  "/awards": "ABK Prize for Academic Excellence",
  "/scholarships": "Undergraduate Scholarships",
  "/impact": "Our Impact",
  "/gallery": "Programme Gallery",
  "/about": "About",
  "/portal": "Staff portal",
  "/team": "Tutors & Coordinators",
  "/updates": "Programme updates",
  "/setup": "Administrator setup",
  ...Object.fromEntries(areas.map((a) => [pathFor(a), a + " LGA"])),
};
const assets: Record<string, [string, string]> = {
  "/abk.webp": ["static/abk.webp", "image/webp"],
  "/fonts/dm-sans.woff2": ["static/fonts/dm-sans.woff2", "font/woff2"],
  "/fonts/source-serif-4.woff2": [
    "static/fonts/source-serif-4.woff2",
    "font/woff2",
  ],
  "/browser.js": ["dist/browser.js", "text/javascript; charset=utf-8"],
  "/browser.css": ["dist/browser.css", "text/css; charset=utf-8"],
};
async function input(req: IncomingMessage, limit: number) {
  if (Number(req.headers["content-length"] || 0) > limit)
    throw new Failure("Upload too large.", 413);
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > limit) throw new Failure("Upload too large.", 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
function sid(req: IncomingMessage) {
  const value = (req.headers.cookie || "")
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
  return value && /^[a-zA-Z0-9_-]{43}$/.test(value) ? value : "";
}
function cookie(res: ServerResponse, value: string) {
  res.setHeader(
    "Set-Cookie",
    cookieName +
      "=" +
      value +
      "; Path=/; HttpOnly; SameSite=Lax" +
      (live ? "; Secure" : "") +
      (value ? "" : "; Max-Age=0"),
  );
}
function send(
  res: ServerResponse,
  body: string | Uint8Array,
  type: string,
  status = 200,
) {
  res.writeHead(status, { "Content-Type": type });
  res.end(body);
}
function json(res: ServerResponse, obj: unknown, status = 200) {
  send(res, JSON.stringify(obj), "application/json; charset=utf-8", status);
}
async function post(
  path: string,
  req: IncomingMessage,
  res: ServerResponse,
  session: string,
) {
  if (
    req.headers.origin !== origin ||
    req.headers["x-abk-edit"] !== "1" ||
    req.headers["sec-fetch-site"] === "cross-site"
  )
    throw new Failure(
      "Use the original ABK website address and try again.",
      403,
    );
  const type = req.headers["content-type"] || "";
  if (path === "/api/manage") {
    requireUser(session);
    if (!type.startsWith("multipart/form-data;"))
      throw new Failure("Expected form data.");
    const bytes = await input(req, 15_000_000);
    const form = await new Request(origin, {
      method: "POST",
      headers: { "Content-Type": type },
      body: new Uint8Array(bytes),
    })
      .formData()
      .catch(() => {
        throw new Failure("Invalid form.");
      });
    return json(res, await save(session, form));
  }
  if (!type.startsWith("application/json")) throw new Failure("Expected JSON.");
  if (path === "/api/support") requireUser(session, true);
  const raw = await input(req, path === "/api/support" ? 65000 : 8192);
  let data: Fields;
  try {
    data = JSON.parse(raw.toString());
    if (!data || typeof data !== "object" || Array.isArray(data)) throw Error();
  } catch {
    throw new Failure("Invalid request.");
  }
  if (path === "/api/support") return json(res, changeRegister(session, data));
  const ip =
    process.env.ABK_PROXY === "1"
      ? String(req.headers["x-real-ip"] || "proxy").slice(0, 64)
      : String(req.socket.remoteAddress);
  if (path === "/api/accounts") return json(res, await manage(session, data));
  if (path === "/api/logout") {
    logout(session);
    cookie(res, "");
    return json(res, { ok: true });
  }
  let key;
  if (path === "/api/login") key = await login(data, ip);
  else if (path === "/api/setup") key = await setup(data, ip);
  else if (path === "/api/password") key = await changePassword(session, data);
  else throw new Failure("Unknown request.", 404);
  logout(session);
  cookie(res, key);
  return json(res, { ok: true });
}
async function handle(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; base-uri 'none'; object-src 'none'; script-src 'self'; img-src 'self' data: blob:; style-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; form-action 'self'",
  );
  if (live) res.setHeader("Strict-Transport-Security", "max-age=31536000");
  const url = new URL(req.url || "/", origin);
  const path = url.pathname;
  if (path === "/health") return json(res, { status: "ready" });
  if (!live && req.headers.host !== new URL(origin).host)
    throw new Failure("Open the local address shown by the server.", 403);
  const session = sid(req);
  if (req.method === "POST") return post(path, req, res, session);
  if (!["GET", "HEAD"].includes(req.method || ""))
    throw new Failure("Method not supported.", 405);
  if (Object.hasOwn(assets, path)) {
    const [filename, type] = assets[path];
    res.setHeader("Cache-Control", "public,max-age=300");
    return send(res, readFileSync(join(root, filename)), type);
  }
  const user = identity(session);
  const mayView = (!locked || !!user) && !user?.temporary && hasOwner();
  if (path.startsWith("/api/")) {
    if (!mayView) throw new Failure("Sign in first.", 401);
    const original = path.match(/^\/api\/original\/(session[0-7])(-small)?$/);
    if (
      original &&
      photosOf(documentFor("home")).some(
        (p) => p.src === "/api/original/" + original[1],
      )
    ) {
      const file = join(mediaDir, original[1] + (original[2] || "") + ".webp");
      if (!existsSync(file))
        throw new Failure("Original photo unavailable.", 404);
      return send(res, readFileSync(file), "image/webp");
    }
    const image = path.match(/^\/api\/photo\/([0-9a-f-]{36}\.jpg)$/);
    if (image) {
      const found = db
        .prepare("SELECT content FROM images WHERE key=?")
        .get(image[1]);
      if (found) return send(res, found.content as Uint8Array, "image/jpeg");
    }
    throw new Failure("Image unavailable.", 404);
  }
  const boot = !hasOwner() || (path === "/setup" && setupAvailable());
  if (path === "/setup" && !boot) {
    res.writeHead(303, { Location: "/portal" });
    return res.end();
  }
  const state: Screen = {
    path,
    subject: (url.searchParams.get("subject") || "").slice(0, 90),
    user,
    setup: boot,
    locked,
  };
  const exists = Object.hasOwn(routes, path);
  if (mayView && !boot && exists) {
    if (path === "/portal") {
      if (user?.admin) {
        state.programme = programme();
        state.accounts = listAccounts();
        state.register = register();
      } else if (user?.scope)
        state.localDoc = documentFor(user.scope) as District;
    } else {
      state.programme = programme();
      if (
        ["/", "/impact", "/awards", "/mentoring", "/scholarships"].includes(
          path,
        )
      ) {
        state.support = publicSupport();
        state.year = Number(url.searchParams.get("year")) || undefined;
      }
    }
  }
  if (!mayView || path === "/portal" || boot)
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
  const title = boot
    ? "Administrator setup"
    : !mayView
      ? "Staff sign-in"
      : exists
        ? routes[path]
        : "Page not found";
  const html = renderToString(<Site state={state} />);
  const data = JSON.stringify(state).replace(/</g, "\\u003c");
  send(
    res,
    '<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
      title +
      ' | ABK Foundation</title><meta name="description" content="Find JAMB UTME tutorials in Zamfara State, mentoring, academic awards and undergraduate scholarships at Nigerian universities."><link rel="icon" href="/abk.webp"><link rel="stylesheet" href="/browser.css?v=2"></head><body><div id="root">' +
      html +
      '</div><script id="initial" type="application/json">' +
      data +
      '</script><script src="/browser.js?v=2" defer></script></body></html>',
    "text/html; charset=utf-8",
    exists ? 200 : 404,
  );
}

if (process.argv[2] === "recover") {
  issueSetupCode();
  console.log("Visit /setup and use the new one-time code in " + setupFile());
  db.close();
} else {
  if (!hasOwner() && !setupAvailable()) issueSetupCode();
  const server = createServer(
    { requestTimeout: 90000, headersTimeout: 15000 },
    (req, res) => {
      handle(req, res).catch((reason) => {
        const err =
          reason instanceof Failure
            ? reason
            : new Failure("The server could not complete the request.", 500);
        if (err.status === 500)
          console.error(
            "Internal error",
            reason?.code || reason?.name || "unexpected",
          );
        if (!res.headersSent) json(res, { message: err.message }, err.status);
        else res.end();
      });
    },
  );
  server.listen(
    port,
    live && process.env.ABK_BIND_ALL === "1" ? "0.0.0.0" : "127.0.0.1",
    () => {
      console.log("ABK Foundation is running at " + origin);
      if (!hasOwner()) console.log("For first-time setup, open " + setupFile());
      if (!live && process.argv.includes("--open")) {
        const { spawn } = require("node:child_process");
        if (process.platform === "win32") {
          const launch = (app: string, target: string) => {
            const child = spawn(app, [target], {
              detached: true,
              stdio: "ignore",
            });
            child.on("error", () => console.log("Please open " + target));
            child.unref();
          };
          if (!hasOwner()) launch("notepad.exe", setupFile());
          launch("explorer.exe", origin + "/portal");
        }
      }
    },
  );
}
function setupFile() {
  return join(dir, "setup-code.txt");
}
