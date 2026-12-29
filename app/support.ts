// The private register is only used by the administrator. Visitors receive the
// separate, explicit public projection in server/support.ts, never a redacted copy.
export const channels = {
  tutorials: "UTME Tutorials",
  mentoring: "Mentoring",
  awards: "UTME Awards",
  scholarships: "Scholarships",
  impact: "Our Impact",
};
export type Channel = keyof typeof channels;
export type Policy = {
  year: number;
  listed: boolean;
  summary: string;
  publishAwards: boolean;
  publishScholars: boolean;
  examYear: number | null;
  minimum: number | null;
  criteria: string;
  prize: string;
  eligibility: string;
  terms: string;
  selection: string;
  open: string;
  close: string;
  apply: string;
};
export function newYear(year: number): Policy {
  return {
    year,
    listed: false,
    summary: "",
    publishAwards: false,
    publishScholars: false,
    examYear: null,
    minimum: null,
    criteria: "",
    prize: "",
    eligibility: "",
    terms: "",
    selection: "",
    open: "",
    close: "",
    apply: "",
  };
}
export type Student = { id: string; name: string; reference: string };
export const kinds = {
  award: "UTME award",
  new: "New scholarship",
  renewal: "Continuing scholarship",
};
export type Kind = keyof typeof kinds;
export type Entry = {
  id: string;
  student: string;
  year: number;
  kind: Kind;
  date: string;
  examYear: number | null;
  score: number | null;
  university: string;
  course: string;
  session: string;
  verified: boolean;
  consent: boolean;
  display: string;
  showScore: boolean;
  showStudy: boolean;
  story: string;
};
export type Mentoring = { intro: string; mentors: string; sessions: string };
export type Register = {
  revision: number;
  years: Policy[];
  students: Student[];
  entries: Entry[];
  mentoring: Mentoring;
};
export type PublicStory = {
  kind: Kind;
  display: string;
  score?: number;
  university?: string;
  course?: string;
  story: string;
};
export type PublicYear = Omit<
  Policy,
  "listed" | "publishAwards" | "publishScholars" | "open" | "apply" | "close"
> & {
  apply?: string;
  close?: string;
  awards?: number;
  started?: number;
  continuing?: number;
  unique?: number;
  stories: PublicStory[];
};
export type PublicSupport = {
  years: PublicYear[];
  students?: number;
  mentoring: Mentoring;
};
export function countSupport(records: Entry[]) {
  const students = (set: Entry[]) => new Set(set.map((x) => x.student)).size;
  const count = (k: Kind) => students(records.filter((x) => x.kind === k));
  return {
    awards: count("award"),
    started: count("new"),
    continuing: count("renewal"),
    unique: students(records),
  };
}
export function todayWAT() {
  return new Date(Date.now() + 3600000).toISOString().slice(0, 10);
}
