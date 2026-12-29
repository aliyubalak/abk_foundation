import {
  BookOpen,
  GraduationCap,
  MessagesSquare,
  Trophy,
  ArrowRight,
  MapPinned,
  School,
} from "lucide-react";
import { type Programme, subjects } from "./model";
import { type PublicSupport } from "./support";
import { Centres, Hero } from "./home";
import { News, Subjects } from "./ui";
import { allNews, Related } from "./programmes";

const cards = [
  {
    Icon: BookOpen,
    title: "UTME Tutorials",
    url: "/tutorials",
    text: "Find a centre, a timetable and tutors for six subjects across 14 LGAs.",
    action: "Find a centre",
  },
  {
    Icon: MessagesSquare,
    title: "Mentoring",
    url: "/mentoring",
    text: "Explore study habits, course choices and the move to university.",
    action: "Explore mentoring",
  },
  {
    Icon: Trophy,
    title: "UTME Awards",
    url: "/awards",
    text: "Learn how ABK recognises students who meet the UTME score requirement.",
    action: "View award criteria",
  },
  {
    Icon: GraduationCap,
    title: "Scholarships",
    url: "/scholarships",
    text: "Explore undergraduate support for exceptional students at Nigerian universities.",
    action: "See scholarships",
  },
];
export default function Page({
  home,
  districts,
  support,
}: Programme & { support: PublicSupport }) {
  const posts = allNews({ home, districts }).slice(0, 3);
  return (
    <>
      <Hero home={home} />
      <section className="wrap choices">
        <div className="sectionhead">
          <h2>Our programmes</h2>
          <p>Choose the support you need.</p>
        </div>
        <div className="pathways">
          {cards.map(({ Icon, title, url, text, action }) => (
            <a key={url} href={url} className="pathway">
              <span>
                <Icon size={27} strokeWidth={1.8} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
              <b>
                {action}
                <ArrowRight size={17} />
              </b>
            </a>
          ))}
        </div>
        <div className="historyBand">
          <div>
            <span className="kicker">Our impact</span>
            <h3>Student sponsorship since 2024</h3>
            <a className="more" href="/impact">
              Explore support by year <ArrowRight size={17} />
            </a>
          </div>
          <nav aria-label="Recent sponsorship years">
            {support.years
              .slice(0, 3)
              .reverse()
              .map((y) => (
                <a key={y.year} href={"/impact?year=" + y.year}>
                  {y.year}
                </a>
              ))}
          </nav>
        </div>
      </section>
      <section className="block tint">
        <div className="wrap">
          <div className="sectionhead">
            <h2>Latest updates</h2>
            <div className="quicklinks">
              <a href="/gallery">Gallery</a>
              <a href="/updates">All updates</a>
            </div>
          </div>
          {posts.length ? (
            <News posts={posts} />
          ) : (
            <p className="lead">Programme announcements will appear here.</p>
          )}
        </div>
      </section>
    </>
  );
}
export function Tutorials(p: Programme) {
  const stats = [
    { label: "LGAs covered", n: p.districts.length, Icon: MapPinned },
    {
      label: "Active LGAs",
      n: p.districts.filter((d) => d.active).length,
      Icon: School,
    },
    { label: "Subjects offered", n: subjects.length, Icon: BookOpen },
  ];
  return (
    <>
      <section className="programmeIntro">
        <div className="wrap">
          <span className="kicker">Zamfara State, Nigeria</span>
          <h1>JAMB UTME Tutorials</h1>
          <p>
            Choose your LGA to check the venue, enrolment and class times before
            travelling.
          </p>
          <div className="actions">
            <a className="btn gold" href="#centres">
              Find a centre
            </a>
            <a className="btn glass" href="#subjects">
              Subjects
            </a>
            <a className="btn glass" href="/team">
              Tutors &amp; Coordinators
            </a>
          </div>
        </div>
      </section>
      <section className="stats" aria-label="Tutorial overview">
        <div className="wrap numbers">
          {stats.map(({ label, n, Icon }) => (
            <div key={label} className="stat">
              <span className="orb">
                <Icon size={30} strokeWidth={1.7} />
              </span>
              <div>
                <strong>{n}</strong>
                <span>{label}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
      <Centres districts={p.districts} />
      <Subjects />
      <Related programme={p} section="tutorials" />
    </>
  );
}
