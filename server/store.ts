import { DatabaseSync } from "node:sqlite";
import { mkdirSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  areas,
  defaults,
  stock,
  blankDistrict,
  type Home,
  type District,
  type Programme,
} from "../app/model";
import { homeSchema, districtSchema } from "../app/validation";

export const dir = process.env.ABK_DATA_DIR || join(__dirname, "..", "data");
// The host supplies private originals and the optional initial LGA records.
export const mediaDir = join(dir, "media");
function initialProgramme() {
  const source = join(dir, "snapshot.json");
  const snapshot: District[] = existsSync(source)
    ? districtSchema.array().parse(JSON.parse(readFileSync(source, "utf8")))
    : [];
  const photos = stock.filter(({ src }) => {
    const id = src.split("/").pop();
    return [".webp", "-small.webp"].every((suffix) =>
      existsSync(join(mediaDir, id + suffix)),
    );
  });
  const home: Home = {
    ...defaults,
    photos: photos.length
      ? photos.slice(0, 3)
      : [{ src: "/abk.webp", alt: "ABK Prize for Academic Excellence" }],
    news: defaults.news.map((story) => ({
      ...story,
      photos,
      body: photos.length
        ? story.body +
          " These photographs show some of the early tutorial sessions."
        : story.body,
    })),
  };
  return [
    home,
    ...areas.map(
      (s) => snapshot.find((d) => d.scope === s) ?? blankDistrict(s),
    ),
  ];
}
mkdirSync(dir, { recursive: true, mode: 0o700 });
export const db = new DatabaseSync(join(dir, "foundation.sqlite"));
db.exec(`
PRAGMA foreign_keys=ON;
PRAGMA busy_timeout=5000;
PRAGMA journal_mode=WAL;
PRAGMA secure_delete=ON;
CREATE TABLE IF NOT EXISTS users(
 id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, username TEXT COLLATE NOCASE UNIQUE NOT NULL,
 scope TEXT, admin INTEGER NOT NULL DEFAULT 0, hash TEXT NOT NULL,
 active INTEGER NOT NULL DEFAULT 1, temporary_until INTEGER, signed_in INTEGER,
 version INTEGER NOT NULL DEFAULT 1,
 CHECK((admin=1 AND scope IS NULL) OR (admin=0 AND scope IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS owner ON users(admin) WHERE admin=1;
CREATE TABLE IF NOT EXISTS sessions(
 token TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL, last_seen INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts(bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS programme(scope TEXT PRIMARY KEY, content TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS images(key TEXT PRIMARY KEY, scope TEXT NOT NULL, content BLOB NOT NULL);
`);
export function atomic<T>(fn: () => T) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
if (!db.prepare("SELECT 1 FROM programme LIMIT 1").get()) {
  atomic(() => {
    const seed = initialProgramme();
    const insert = db.prepare(
      "INSERT INTO programme(scope,content) VALUES(?,?)",
    );
    for (const row of seed) {
      const doc =
        row.scope === "home"
          ? homeSchema.parse(row)
          : districtSchema.parse(row);
      insert.run(doc.scope, JSON.stringify(doc));
    }
  });
}
export function documentFor(scope: string): Home | District {
  const row = db
    .prepare("SELECT content FROM programme WHERE scope=?")
    .get(scope);
  if (!row) throw new Failure("Unknown page.", 404);
  const doc = JSON.parse(String(row.content));
  // Leave custom headings, existing photos and all programme records intact.
  if (scope === "home") {
    if (doc.title === "JAMB UTME\nTutorial Programme")
      doc.title = defaults.title;
    if (
      doc.subtitle ===
      "Helping students prepare for the JAMB UTME with tutorials in six subjects across all 14 LGAs of Zamfara State."
    )
      doc.subtitle = defaults.subtitle;
    if (
      doc.about ===
      "ABK Foundation organises JAMB UTME tutorials for students across all 14 local government areas of Zamfara State. Students can find their nearest tutorial centre, see when classes take place and meet the tutors and coordinators who run them."
    )
      doc.about = defaults.about;
  }
  return doc;
}
export function programme(): Programme {
  const home = documentFor("home") as Home;
  const districts = areas
    .map((a) => documentFor(a) as District)
    .sort((a, b) => Number(b.active) - Number(a.active));
  return { home, districts };
}
export class Failure extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
