import { z } from "zod";
import { requireUser } from "./auth";
import { db, atomic, Failure } from "./store";
import {
  type Register,
  type PublicYear,
  type PublicSupport,
  type Entry,
  newYear,
  countSupport,
  todayWAT,
} from "../app/support";

const text = (n: number) => z.string().trim().max(n);
const year = z.number().int().min(2000).max(2200);
const score = z.number().int().min(0).max(400).nullable();
const date = z.union([z.literal(""), z.string().date()]);
const id = z.string().uuid();
const flag = z.boolean();
const policy = z
  .object({
    year,
    listed: flag,
    summary: text(1600),
    publishAwards: flag,
    publishScholars: flag,
    examYear: year.nullable(),
    minimum: score,
    criteria: text(1200),
    prize: text(1200),
    eligibility: text(1600),
    terms: text(1600),
    selection: text(1600),
    open: date,
    close: date,
    apply: text(500),
  })
  .strict();
const student = z
  .object({ id, name: text(100).min(1), reference: text(60).min(1) })
  .strict();
const entry = z
  .object({
    id,
    student: id,
    year,
    kind: z.enum(["award", "new", "renewal"]),
    date,
    examYear: year.nullable(),
    score,
    university: text(180),
    course: text(150),
    session: text(20),
    verified: flag,
    consent: flag,
    display: text(100),
    showScore: flag,
    showStudy: flag,
    story: text(1400),
  })
  .strict();
const mentoring = z
  .object({ intro: text(1500), mentors: text(2000), sessions: text(2000) })
  .strict();
const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("year"), item: policy }),
  z.object({ action: z.literal("mentoring"), item: mentoring }),
  z.object({ action: z.literal("student"), item: student }),
  z.object({ action: z.literal("entry"), item: entry }),
  z.object({ action: z.literal("removeYear"), item: year }),
  z.object({ action: z.literal("removeStudent"), item: id }),
  z.object({ action: z.literal("removeEntry"), item: id }),
]);
db.exec(
  "CREATE TABLE IF NOT EXISTS support_register (key INTEGER PRIMARY KEY CHECK(key=1), content TEXT NOT NULL)",
);
const initial: Register = {
  revision: 0,
  years: [2026, 2025, 2024].map((y) => ({ ...newYear(y), listed: true })),
  mentoring: {
    intro:
      "Whether you are choosing a course or preparing to start university, these questions can help you plan a conversation with a mentor.",
    mentors: "",
    sessions: "",
  },
  students: [],
  entries: [],
};
db.prepare("INSERT OR IGNORE INTO support_register VALUES(1,?)").run(
  JSON.stringify(initial),
);
export function register(): Register {
  const row = db
    .prepare("SELECT content FROM support_register WHERE key=1")
    .get()!;
  return JSON.parse(String(row.content));
}
function replace<T extends { id: string }>(list: T[], item: T) {
  return [item, ...list.filter((x) => x.id !== item.id)];
}
function checkEntry(r: Register, e: Entry) {
  if (
    !r.years.some((y) => y.year === e.year) ||
    !r.students.some((s) => s.id === e.student)
  )
    throw new Failure("Select an existing year and beneficiary.");
  if (e.date && Number(e.date.slice(0, 4)) !== e.year)
    throw new Failure("The support date must be in the selected year.");
  if (e.score !== null && !e.examYear)
    throw new Failure("Enter the UTME year for this score.");
  if (e.showScore && e.score === null)
    throw new Failure("Enter a verified score or leave it private.");
  if (
    e.kind === "award" &&
    (e.course || e.university || e.session || e.showStudy)
  )
    throw new Failure(
      "Use a separate scholarship entry for education details.",
    );
  if (e.showStudy && !e.course && !e.university)
    throw new Failure("Enter the course or university before sharing it.");
  if (e.display || e.showStudy || e.showScore || e.story) {
    if (!e.verified || !e.consent)
      throw new Failure(
        "Verify the entry and confirm publication permission before sharing any details.",
      );
  }
  if (
    r.entries.some(
      (other) =>
        other.id !== e.id &&
        other.student === e.student &&
        other.year === e.year &&
        (other.kind === "award") === (e.kind === "award"),
    )
  )
    throw new Failure(
      "This student already has this type of support for that year. Edit the existing entry.",
    );
  if (
    e.kind === "new" &&
    r.entries.some(
      (other) =>
        other.id !== e.id &&
        other.student === e.student &&
        other.kind === "new",
    )
  )
    throw new Failure(
      "This student already has a new scholarship. Choose continuing scholarship for a later year.",
    );
}
// Adding, moving or removing verified records invalidates approval for the affected totals.
function resetTotals(r: Register, e: Entry) {
  if (!e.verified) return;
  const y = r.years.find((y) => y.year === e.year)!;
  if (e.kind === "award") y.publishAwards = false;
  else y.publishScholars = false;
}
export function changeRegister(sid: string, input: Record<string, unknown>) {
  requireUser(sid, true);
  const parsed = command.safeParse(input);
  if (!parsed.success)
    throw new Failure("Check the form, dates and UTME scores before saving.");
  const c = parsed.data;
  return atomic(() => {
    const r = register();
    if (input.revision !== r.revision)
      throw new Failure(
        "These records have changed. Reload the portal before editing.",
        409,
      );
    switch (c.action) {
      case "year": {
        const y = c.item;
        if (y.minimum !== null && !y.examYear)
          throw new Failure("Enter the UTME year for this minimum score.");
        if (y.apply || y.open || y.close) {
          const url = URL.parse(y.apply);
          if (
            !url ||
            url.protocol !== "https:" ||
            url.username ||
            url.password ||
            !y.open ||
            !y.close ||
            y.close < y.open
          )
            throw new Failure(
              "Provide an HTTPS application link and valid opening and closing dates, or leave all three blank.",
            );
        }
        if (
          r.entries.some(
            (e) =>
              e.year === y.year &&
              !e.verified &&
              (e.kind === "award" ? y.publishAwards : y.publishScholars),
          )
        )
          throw new Failure(
            "Finish verifying the relevant records or untick the corresponding totals.",
          );
        r.years = [y, ...r.years.filter((old) => old.year !== y.year)].sort(
          (a, b) => b.year - a.year,
        );
        break;
      }
      case "student": {
        const s = c.item;
        if (
          r.students.some(
            (o) =>
              o.id !== s.id &&
              o.reference.toLowerCase() === s.reference.toLowerCase(),
          )
        )
          throw new Failure(
            "That private reference is already in use. Find the existing student or enter a different reference.",
          );
        r.students = replace(r.students, s);
        break;
      }
      case "mentoring":
        r.mentoring = c.item;
        break;
      case "entry": {
        const e = c.item;
        checkEntry(r, e);
        const old = r.entries.find((o) => o.id === e.id);
        if (old && old.student !== e.student)
          throw new Failure(
            "An existing record cannot be assigned to a different student.",
          );
        if (
          !old ||
          old.year !== e.year ||
          old.kind !== e.kind ||
          old.verified !== e.verified
        ) {
          if (old) resetTotals(r, old);
          resetTotals(r, e);
        }
        if (
          !e.verified &&
          r.years.some(
            (y) =>
              y.year === e.year &&
              (e.kind === "award" ? y.publishAwards : y.publishScholars),
          )
        ) {
          const y = r.years.find((y) => y.year === e.year)!;
          if (e.kind === "award") y.publishAwards = false;
          else y.publishScholars = false;
        }
        r.entries = replace(r.entries, e);
        break;
      }
      case "removeEntry": {
        const old = r.entries.find((o) => o.id === c.item);
        if (old) resetTotals(r, old);
        r.entries = r.entries.filter((e) => e.id !== c.item);
        break;
      }
      case "removeYear":
        if (r.entries.some((e) => e.year === c.item))
          throw new Failure(
            "Keep the year while it has records. Unlist it to hide it from visitors.",
          );
        r.years = r.years.filter((y) => y.year !== c.item);
        break;
      case "removeStudent":
        if (r.entries.some((e) => e.student === c.item))
          throw new Failure("Remove this student’s support entries first.");
        r.students = r.students.filter((s) => s.id !== c.item);
        break;
    }
    r.revision++;
    db.prepare("UPDATE support_register SET content=? WHERE key=1").run(
      JSON.stringify(r),
    );
    return { register: r };
  });
}
// Explicitly select public fields. Do not put private IDs, dates, session records,
// unpublished application links or unverified entries into the page's initial JSON.
export function publicSupport(): PublicSupport {
  const r = register(),
    today = todayWAT();
  const approved: Entry[] = [];
  const years = r.years
    .filter((y) => y.listed)
    .map((y) => {
      const entries = r.entries.filter(
        (e) =>
          e.year === y.year &&
          e.verified &&
          (e.kind === "award" ? y.publishAwards : y.publishScholars),
      );
      approved.push(...entries);
      const { awards, started, continuing, unique } = countSupport(entries);
      const p: PublicYear = {
        year: y.year,
        summary: y.summary,
        examYear: y.examYear,
        minimum: y.minimum,
        criteria: y.criteria,
        prize: y.prize,
        eligibility: y.eligibility,
        terms: y.terms,
        selection: y.selection,
        stories: entries
          .filter(
            (e) =>
              e.consent && (e.display || e.story || e.showScore || e.showStudy),
          )
          .map((e) => ({
            kind: e.kind,
            display: e.display,
            story: e.story,
            ...(e.showScore && e.score !== null ? { score: e.score } : {}),
            ...(e.showStudy
              ? { course: e.course, university: e.university }
              : {}),
          })),
      };
      if (y.publishAwards) p.awards = awards;
      if (y.publishScholars) {
        p.started = started;
        p.continuing = continuing;
      }
      if (y.publishAwards && y.publishScholars) p.unique = unique;
      if (y.apply && y.open <= today && y.close >= today) {
        p.apply = y.apply;
        p.close = y.close;
      }
      return p;
    });
  const all = years.length && years.every((y) => y.unique !== undefined);
  return {
    years,
    mentoring: r.mentoring,
    ...(all ? { students: countSupport(approved).unique } : {}),
  };
}
