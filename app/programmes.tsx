import { useState } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  Compass,
  Landmark,
  ArrowUpRight,
} from "lucide-react";
import { formatDate, type Programme } from "./model";
import {
  channels,
  kinds,
  type Channel,
  type PublicSupport,
  type PublicYear,
} from "./support";
import { News, Intro } from "./ui";
import { Gallery } from "./gallery";
export function allNews(p: Programme) {
  return [p.home, ...p.districts]
    .flatMap((d) =>
      d.news.map((n) => ({
        ...n,
        scope: d.scope,
        channel: n.channel || ("tutorials" as const),
      })),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
}
export function Related({
  programme,
  section,
}: {
  programme: Programme;
  section: Channel;
}) {
  const posts = allNews(programme)
    .filter((x) => x.channel === section)
    .slice(0, 3);
  return posts.length ? (
    <section className="block wrap">
      <div className="sectionhead">
        <h2>Latest updates</h2>
        <a href="/updates" className="inline">
          All updates
        </a>
      </div>
      <News posts={posts} />
    </section>
  ) : null;
}
export function ProgrammeGallery(p: Programme) {
  const [filter, set] = useState("");
  const albums = allNews(p).filter(
    (n) => n.photos.length && (!filter || filter === n.channel),
  );
  return (
    <>
      <Intro
        title="Photo gallery"
        body="Browse photographs from ABK Foundation activities."
      />
      <section className="block wrap">
        <div className="sectionhead">
          <select
            value={filter}
            onChange={(e) => set(e.target.value)}
            aria-label="Filter by programme"
          >
            <option value="">All programmes</option>
            {Object.entries(channels).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
          <a href="/updates" className="inline">
            Read updates
          </a>
        </div>
        <div className="posts">
          {albums.map((a) => (
            <article key={a.id + a.scope} className="post">
              <a className="inline" href={"/" + a.channel}>
                {channels[a.channel]}
              </a>
              <h3>{a.title}</h3>
              <p>
                {a.scope === "home" ? "ABK Foundation" : a.scope + " LGA"} ·{" "}
                {formatDate(a.date)}
              </p>
              <Gallery photos={a.photos} />
            </article>
          ))}
          {!albums.length && (
            <p>No photo albums have been published for this selection.</p>
          )}
        </div>
      </section>
    </>
  );
}
const pages = {
  mentoring: ["Mentoring", "Guidance for students", "Plan your next step"],
  awards: [
    "ABK Prize for Academic Excellence",
    "UTME Awards",
    "ABK Foundation recognises students who meet the UTME score requirement for the award year. Scholarship selection is a separate process.",
  ],
  scholarships: [
    "Undergraduate Scholarships",
    "Study in Nigeria",
    "ABK Foundation identifies exceptional students for undergraduate sponsorship at Nigerian universities. Learn how the foundation selects and supports scholars.",
  ],
  impact: [
    "Student sponsorship by year",
    "Our Impact",
    "ABK Foundation has sponsored students since 2024. Explore each year’s undergraduate support and UTME awards.",
  ],
};
const guides = [
  {
    Icon: BookOpenCheck,
    title: "Plan your study week",
    body: "Pick a topic you find difficult. Try a short set of questions, mark the ones you missed and bring them to your next tutorial.",
    link: "Find a subject tutor",
    url: "/team",
  },
  {
    Icon: Compass,
    title: "Choose a course",
    body: "Compare two courses that interest you. Check the subject requirements with each university and ask a mentor how the courses differ in practice.",
    link: "Explore tutorial subjects",
    url: "/tutorials#subjects",
  },
  {
    Icon: Landmark,
    title: "Prepare for university",
    body: "List the costs of tuition, accommodation, books and travel. Ask which expenses a scholarship covers before planning your budget.",
    link: "Explore scholarships",
    url: "/scholarships",
  },
];
function Detail({ title, body }: { title: string; body: string }) {
  return (
    <article className="detail">
      <h3>{title}</h3>
      <p className="prose">{body}</p>
    </article>
  );
}
function Mentoring({ data }: { data: PublicSupport }) {
  return (
    <>
      <div className="guideGrid">
        {guides.map(({ Icon, title, body, link, url }) => (
          <article className="guide" key={url}>
            <Icon size={32} />
            <h3>{title}</h3>
            <p>{body}</p>
            <a className="more" href={url}>
              {link}
              <ArrowRight size={17} />
            </a>
          </article>
        ))}
      </div>
      <div className="details">
        {data.mentoring.mentors && (
          <Detail title="Meet the mentors" body={data.mentoring.mentors} />
        )}
        <Detail
          title="Mentoring sessions"
          body={
            data.mentoring.sessions ||
            "Dates and joining instructions will appear here when confirmed."
          }
        />
      </div>
    </>
  );
}
function Awards({ y }: { y: PublicYear }) {
  return (
    <div className="details">
      <Detail
        title={
          y.examYear
            ? y.examYear + " UTME score requirement"
            : "UTME score requirement"
        }
        body={[
          y.minimum !== null
            ? "Minimum score for this award year — " + y.minimum + " points."
            : "The foundation has not published a minimum score for this year.",
          y.criteria,
        ]
          .filter(Boolean)
          .join("\n")}
      />
      {y.prize && <Detail title="Prize and presentation" body={y.prize} />}
      {y.awards !== undefined && (
        <Detail title="UTME award recipients" body={String(y.awards)} />
      )}
    </div>
  );
}
function Scholarships({ y }: { y: PublicYear }) {
  return (
    <>
      <div className="details">
        <Detail
          title="Who can be considered?"
          body={
            y.eligibility ||
            "ABK selects exceptional students for university study. Detailed eligibility requirements for this year have not been published."
          }
        />
        {y.terms && (
          <Detail title="Costs, duration and renewal" body={y.terms} />
        )}
        {y.selection && (
          <Detail title="How students are selected" body={y.selection} />
        )}
        {y.started !== undefined && (
          <Detail
            title="Scholarships this year"
            body={
              "New scholars — " +
              y.started +
              "\nContinuing scholars — " +
              y.continuing
            }
          />
        )}
      </div>
      {y.apply && y.close ? (
        <div className="applyBanner">
          <span>Applications close on {formatDate(y.close)} (WAT).</span>
          <a href={y.apply} rel="noreferrer" className="btn">
            Apply for a scholarship <ArrowUpRight size={18} />
          </a>
        </div>
      ) : (
        <p className="notice">
          There is no open application link for {y.year}.
        </p>
      )}
    </>
  );
}
function Impact({ y, data }: { y: PublicYear; data: PublicSupport }) {
  const metrics = [
    ["UTME award recipients", y.awards],
    ["New scholars", y.started],
    ["Continuing scholars", y.continuing],
    ["Students supported", y.unique],
  ].filter(([, v]) => v !== undefined);
  return (
    <>
      <h2>{y.year} sponsorship</h2>
      {y.summary ? (
        <p className="lead prose">{y.summary}</p>
      ) : [2024, 2025, 2026].includes(y.year) ? (
        <p className="lead">ABK Foundation sponsored students in {y.year}.</p>
      ) : null}
      {metrics.length ? (
        <div className="impactStats">
          {metrics.map(([k, v]) => (
            <div key={k}>
              <strong>{v}</strong>
              <span>{k}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="notice">
          Annual figures have not been published for this year.
        </p>
      )}
      {data.students !== undefined && (
        <p className="notice">
          Across all listed years, ABK has supported <b>{data.students}</b>{" "}
          individual students through these awards and scholarships. Each person
          counts once, including returning scholars.
        </p>
      )}
      <div className="quicklinks">
        <a href={"/awards?year=" + y.year}>{y.year} UTME Awards</a>
        <a href={"/scholarships?year=" + y.year}>{y.year} Scholarships</a>
      </div>
    </>
  );
}
function YearView({
  y,
  section,
  data,
}: {
  y: PublicYear;
  section: string;
  data: PublicSupport;
}) {
  const profiles = y.stories.filter(
    (s) =>
      section === "impact" || (section === "awards") === (s.kind === "award"),
  );
  return (
    <>
      {section === "awards" ? (
        <Awards y={y} />
      ) : section === "scholarships" ? (
        <Scholarships y={y} />
      ) : (
        <Impact y={y} data={data} />
      )}
      {profiles.length > 0 && (
        <section className="scholarStories">
          <h2>Student stories &amp; recognition</h2>
          <div className="guideGrid">
            {profiles.map((s, i) => (
              <article key={i} className="guide">
                <span className="kicker">{kinds[s.kind]}</span>
                {s.display && <h3>{s.display}</h3>}
                {s.score !== undefined && <b>UTME score · {s.score}</b>}
                {(s.course || s.university) && (
                  <p>{[s.course, s.university].filter(Boolean).join(" · ")}</p>
                )}
                {s.story && <p className="prose">{s.story}</p>}
              </article>
            ))}
          </div>
        </section>
      )}
      {section !== "impact" && (
        <div className="quicklinks">
          <a href={"/impact?year=" + y.year}>Our impact in {y.year}</a>
          <a
            href={
              (section === "awards" ? "/scholarships" : "/awards") +
              "?year=" +
              y.year
            }
          >
            {section === "awards"
              ? "Undergraduate scholarships"
              : "UTME awards"}
          </a>
        </div>
      )}
    </>
  );
}
export function ProgrammePage({
  path,
  data,
  programme,
  selected,
}: {
  path: string;
  data: PublicSupport;
  programme: Programme;
  selected?: number;
}) {
  const section = path.slice(1) as keyof typeof pages;
  const [heading, tag, intro] = pages[section];
  const y =
    data.years.find((a) => a.year === selected) ??
    (section === "scholarships"
      ? data.years.find((a) => a.apply)
      : undefined) ??
    data.years[0];
  const multiple = section !== "mentoring";
  return (
    <>
      <section className="programmeIntro">
        <div className="wrap">
          <span className="kicker">{tag}</span>
          <h1>{heading}</h1>
          <p className="prose">
            {multiple ? intro : data.mentoring.intro || intro}
          </p>
          {multiple && data.years.length > 0 && (
            <nav aria-label="Choose a year" className="yearNav">
              {data.years.map((row) => (
                <a
                  key={row.year}
                  aria-current={row.year === y.year ? "page" : undefined}
                  href={path + "?year=" + row.year}
                >
                  {row.year}
                </a>
              ))}
            </nav>
          )}
        </div>
      </section>
      <section className="block wrap programmeContent">
        {!multiple ? (
          <Mentoring data={data} />
        ) : y ? (
          <YearView y={y} section={section} data={data} />
        ) : (
          <p>Annual information will appear here when published.</p>
        )}
      </section>
      <Related programme={programme} section={section} />
    </>
  );
}
