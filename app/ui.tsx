import {
  BookOpenText,
  Calculator,
  Atom,
  FlaskConical,
  Leaf,
  Monitor,
  UserRound,
  MapPin,
  CalendarDays,
  UsersRound,
  Megaphone,
} from "lucide-react";
import {
  pathFor,
  formatDate,
  subjects,
  type District,
  type Story,
  type Centre,
} from "./model";
import { channels } from "./support";
import { Gallery } from "./gallery";
export function Status({ active }: { active: boolean }) {
  return (
    <span className={active ? "status active" : "status"}>
      {active ? "Active" : "Upcoming"}
    </span>
  );
}
export function AreaCard({ d, team = false }: { d: District; team?: boolean }) {
  const count = d.centres.length;
  const tutors = d.people.filter((p) => p.role === "Tutor").length;
  const staff = d.people.length - tutors;
  return (
    <a className="area" href={pathFor(d.scope) + (team ? "#team" : "")}>
      <div className="area-top">
        <h3>{d.scope}</h3>
        <Status active={d.active} />
      </div>
      {team ? (
        <span className="info">
          <UsersRound size={18} />
          {d.people.length
            ? [
                tutors ? tutors + " tutor" + (tutors === 1 ? "" : "s") : "",
                staff ? staff + " coordinator" + (staff === 1 ? "" : "s") : "",
              ]
                .filter(Boolean)
                .join(" · ")
            : "Team to be announced"}
        </span>
      ) : count ? (
        <div className="smallcentres">
          {d.centres.map((c) => (
            <span className="info" key={c.id}>
              <MapPin size={17} />
              {c.name}
              <b>
                {c.students === null
                  ? "Count pending"
                  : c.students.toLocaleString("en-GB") +
                    " " +
                    (c.students === 1 ? "student" : "students")}
              </b>
            </span>
          ))}
        </div>
      ) : (
        <span className="info">
          <MapPin size={17} />
          {d.active ? "Venue to be announced" : "Start date to be announced"}
        </span>
      )}
      <span className="inline">{team ? "View team" : "View LGA details"}</span>
    </a>
  );
}
export function Subjects() {
  const icons = [Calculator, BookOpenText, Atom, FlaskConical, Leaf, Monitor];
  return (
    <section id="subjects" className="subjects block">
      <div className="wrap">
        <h2>Subjects Offered</h2>
        <p className="lead">
          Explore the six subjects taught in the tutorial programme.
        </p>
        <div className="subjectgrid">
          {subjects.map((label, i) => {
            const Icon = icons[i];
            return (
              <a
                href={"/team?subject=" + encodeURIComponent(label)}
                key={label}
              >
                <Icon size={34} strokeWidth={1.6} />
                <h3>{label}</h3>
                <span>Find tutors</span>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
export function CentreItem({ centre: c }: { centre: Centre }) {
  return (
    <article className="venue">
      <h3>{c.name}</h3>
      <span className="info">
        <MapPin />
        {c.address || "Address to be announced"}
      </span>
      <span className="info">
        <CalendarDays />
        {c.schedule || "Timetable to be announced"}
      </span>
      <strong className="info">
        <UsersRound />
        {c.students === null
          ? "Student count pending"
          : c.students.toLocaleString("en-GB") +
            (c.students === 1 ? " student" : " students") +
            " enrolled"}
      </strong>
    </article>
  );
}
export function People({ district: d }: { district: District }) {
  return (
    <div className="people">
      {(["Tutor", "Coordinator"] as const).map((role) => {
        const people = d.people.filter((p) => p.role === role);
        return (
          <div className="group" key={role}>
            <h3>{role === "Tutor" ? "Tutors" : "Coordinators"}</h3>
            {!people.length ? (
              <p>
                {role === "Tutor" ? "Tutor names" : "Coordinator names"} will
                appear here when confirmed.
              </p>
            ) : (
              people.map((p) => (
                <div key={p.id} className="person">
                  <span>
                    <UserRound size={21} />
                  </span>
                  <div>
                    <b>{p.name}</b>
                    <p>{p.subjects.join(", ")}</p>
                    <p>
                      {d.centres.find((c) => c.id === p.centre)?.name ||
                        d.scope + " LGA"}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        );
      })}
    </div>
  );
}
export type Post = Story & { scope: string };
export function News({ posts }: { posts: Post[] }) {
  return (
    <div className="posts">
      {posts.map((s) => (
        <article key={s.id + s.scope} className="post">
          <div className="byline">
            <Megaphone size={18} />
            {s.scope === "home" ? (
              <a href={"/" + (s.channel || "tutorials")}>
                {channels[s.channel || "tutorials"]}
              </a>
            ) : (
              <a href={pathFor(s.scope)}>{s.scope} LGA</a>
            )}
            <span>·</span>
            {formatDate(s.date)}
          </div>
          <h3>{s.title}</h3>
          <p className="prose">{s.body}</p>
          {!!s.photos.length && <Gallery photos={s.photos} />}
        </article>
      ))}
    </div>
  );
}
export function Intro({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="intro">
      <div className="wrap">
        <h1>{title}</h1>
        {body && <p>{body}</p>}
        {children}
      </div>
    </section>
  );
}
