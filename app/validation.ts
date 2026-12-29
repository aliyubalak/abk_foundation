import { z } from "zod";
import { areas, subjects, type Identity } from "./model";
const string = (max: number) => z.string().trim().max(max);
const required = (max: number) => string(max).min(1);
const id = z.string().regex(/^[a-zA-Z0-9-]{1,50}$/);
const photo = z.object({ src: required(140), alt: required(180) }).strict();
const article = z
  .object({
    id,
    channel: z
      .enum(["tutorials", "mentoring", "awards", "scholarships", "impact"])
      .optional(),
    title: required(110),
    body: required(4000),
    date: z.union([z.string().date(), z.literal("")]),
    photos: z.array(photo).max(8),
  })
  .strict();
const centre = z
  .object({
    id,
    name: required(100),
    address: string(240),
    schedule: string(300),
    students: z.number().int().min(0).max(1000000).nullable(),
  })
  .strict();
const person = z
  .object({
    id,
    name: required(90),
    role: z.enum(["Tutor", "Coordinator"]),
    centre: z.union([id, z.literal("")]),
    subjects: z
      .array(z.string().refine((s) => subjects.includes(s)))
      .max(subjects.length),
  })
  .strict();
const common = {
  revision: z.number().int().nonnegative(),
  news: z.array(article).max(300),
};
export const homeSchema = z
  .object({
    ...common,
    scope: z.literal("home"),
    title: required(70),
    subtitle: required(220),
    photos: z.array(photo).min(1).max(6),
    about: required(2400),
    contact: z.union([z.string().email().max(200), z.literal("")]),
  })
  .strict();
export const districtSchema = z
  .object({
    ...common,
    scope: z.string().refine((a) => areas.includes(a)),
    active: z.boolean(),
    note: string(1200),
    centres: z.array(centre).max(150),
    people: z.array(person).max(500),
  })
  .strict()
  .refine(
    (d) =>
      d.news.every((n) => !n.channel || n.channel === "tutorials") &&
      d.people.every(
        (p) =>
          (!p.centre || d.centres.some((c) => c.id === p.centre)) &&
          (p.role !== "Tutor" || p.subjects.length > 0),
      ),
  );
export function authorised(user: Identity, scope: string) {
  return scope === "home"
    ? user.admin
    : areas.includes(scope) && (user.admin || user.scope === scope);
}
