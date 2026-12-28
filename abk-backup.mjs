// Run in a private server shell. This script never reads setup credentials.
import { backup, DatabaseSync } from "node:sqlite";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  statfsSync,
  statSync,
} from "node:fs";
import { join, isAbsolute, resolve } from "node:path";

process.umask(0o077);
if (!isAbsolute(process.env.ABK_DATA_DIR || ""))
  throw Error(
    "Set ABK_DATA_DIR to the absolute path of the private data directory first.",
  );
const dir = resolve(process.env.ABK_DATA_DIR);
const source = join(dir, "foundation.sqlite");
const size = statSync(source).size;
const { bavail, bsize } = statfsSync(dir);
if (bavail * bsize < size * 1.2 + 128 * 1024 * 1024)
  throw Error(
    "Insufficient space for a safe backup. Check disk usage and existing backups.",
  );
const targetDir = join(dir, "backups");
mkdirSync(targetDir, { recursive: true, mode: 0o700 });
const stage = mkdtempSync(join(targetDir, ".creating-"));
const temp = join(stage, "copy.sqlite");
const name =
  "abk-" +
  new Date().toISOString().replaceAll(":", "-") +
  "-" +
  stage.slice(-6) +
  ".sqlite";
const destination = join(targetDir, name);
try {
  const src = new DatabaseSync(source, { readOnly: true });
  try {
    if (!src.prepare("SELECT 1 FROM users WHERE admin=1").get())
      throw Error("Complete administrator setup before creating a backup.");
    await backup(src, temp);
  } finally {
    src.close();
  }
  const copy = new DatabaseSync(temp);
  try {
    // Never restore login sessions. Keep the user and programme records intact.
    copy.exec(
      "PRAGMA journal_mode=DELETE; PRAGMA secure_delete=ON; BEGIN IMMEDIATE; DELETE FROM sessions; DELETE FROM attempts; COMMIT;",
    );
    const checks = copy.prepare("PRAGMA integrity_check").all();
    if (
      checks.length !== 1 ||
      checks[0].integrity_check !== "ok" ||
      copy.prepare("PRAGMA foreign_key_check").get() ||
      !copy.prepare("SELECT 1 FROM programme WHERE scope='home'").get()
    )
      throw Error("Backup failed verification.");
  } finally {
    copy.close();
  }
  chmodSync(temp, 0o600);
  renameSync(temp, destination);
  console.log("Verified private database backup", destination);
  console.log(
    "Copy it off the service securely. Back up the separate media directory too if you imported originals.",
  );
} finally {
  rmSync(stage, { recursive: true, force: true });
}
