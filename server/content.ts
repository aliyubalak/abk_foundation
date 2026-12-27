import { randomUUID } from "node:crypto";
import { homeSchema, districtSchema, authorised } from "../app/validation";
import { photosOf, type District, type Home } from "../app/model";
import { requireUser } from "./auth";
import { db, documentFor, atomic, Failure } from "./store";
function verifyPhoto(bytes: Buffer) {
  if (
    bytes.length < 100 ||
    bytes.readUInt16BE(0) !== 0xffd8 ||
    bytes.readUInt16BE(bytes.length - 2) !== 0xffd9
  )
    return false;
  let sawFrame = false;
  for (let i = 2; i + 4 < bytes.length;) {
    if (bytes[i++] !== 255) return false;
    const tag = bytes[i++],
      len = bytes.readUInt16BE(i);
    if (len < 2 || i + len > bytes.length || tag === 0xe1 || tag === 0xfe)
      return false;
    if (tag === 0xc0 || tag === 0xc1 || tag === 0xc2) {
      if (len < 8) return false;
      const h = bytes.readUInt16BE(i + 3),
        w = bytes.readUInt16BE(i + 5);
      if (!w || !h || h > 1920 || w > 1920) return false;
      sawFrame = true;
    }
    if (tag === 0xda) return sawFrame;
    i += len;
  }
  return false;
}
export async function save(sid: string, form: FormData) {
  const user = requireUser(sid);
  let src;
  try {
    src = JSON.parse(String(form.get("data")));
  } catch {
    throw new Failure("Invalid submission.");
  }
  if (form.get("action") !== "save" || !authorised(user, src?.scope))
    throw new Failure("Permission denied.", 403);
  const parsed = (src.scope === "home" ? homeSchema : districtSchema).safeParse(
    src,
  );
  if (!parsed.success)
    throw new Failure(
      "Check your centre details, subjects, dates and photo descriptions.",
    );
  const doc: Home | District = parsed.data;
  const before = documentFor(doc.scope);
  const old = new Set(photosOf(before).map((p) => p.src));
  const files: { key: string; body: Buffer }[] = [];
  for (const p of photosOf(doc)) {
    if (old.has(p.src)) continue;
    const f = form.get(p.src);
    if (
      !/^upload-[a-f0-9-]{36}$/.test(p.src) ||
      files.length >= 8 ||
      form.get("consent") !== "yes"
    )
      throw new Failure("Confirm you have permission to publish these photos.");
    if (
      !f ||
      typeof f === "string" ||
      f.type !== "image/jpeg" ||
      f.size > 1600000
    )
      throw new Failure("Invalid photo or file size.");
    const body = Buffer.from(await f.arrayBuffer());
    if (!verifyPhoto(body))
      throw new Failure("Choose a valid classroom photo.");
    const key = randomUUID() + ".jpg";
    files.push({ key, body });
    p.src = "/api/photo/" + key;
  }
  const keep = new Set(photosOf(doc).map((p) => p.src));
  return atomic(() => {
    if (!authorised(requireUser(sid), doc.scope))
      throw new Failure("Permission denied.", 403);
    if (documentFor(doc.scope).revision !== doc.revision)
      throw new Failure(
        "Another editor saved changes. Refresh and check the page before trying again.",
        409,
      );
    doc.revision++;
    const json = JSON.stringify(doc);
    if (Buffer.byteLength(json) > 1500000)
      throw new Failure("Remove some older updates before adding more.");
    for (const f of files)
      db.prepare("INSERT INTO images(key,scope,content) VALUES(?,?,?)").run(
        f.key,
        doc.scope,
        f.body,
      );
    db.prepare("UPDATE programme SET content=? WHERE scope=?").run(
      json,
      doc.scope,
    );
    for (const path of old)
      if (path.startsWith("/api/photo/") && !keep.has(path))
        db.prepare("DELETE FROM images WHERE key=? AND scope=?").run(
          path.slice(11),
          doc.scope,
        );
    return { doc };
  });
}
