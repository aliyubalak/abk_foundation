import { MapPinned, School, BookOpen } from "lucide-react";
import type { Programme } from "./model";
import { subjects } from "./model";
import { Centres, Hero } from "./home";
import { News, Subjects } from "./ui";
export default function Page({ home, districts }: Programme) {
  const active = districts.filter((d) => d.active).length;
  const stats = [
    { label: "LGAs Covered", n: districts.length, Icon: MapPinned },
    { label: "Active LGAs", n: active, Icon: School },
    { label: "Subjects Offered", n: subjects.length, Icon: BookOpen },
  ];
  const posts = [home, ...districts]
    .flatMap((d) => d.news.map((s) => ({ ...s, scope: d.scope })))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);
  return (
    <>
      <Hero
        home={{
          title: home.title,
          subtitle: home.subtitle,
          photos: home.photos,
        }}
      />
      <section className="stats" aria-label="Programme overview">
        <div className="wrap numbers">
          {stats.map(({ label, n, Icon }) => (
            <div className="stat" key={label}>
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
      <Centres
        districts={districts.map((d) => ({
          ...d,
          people: [],
          news: [],
          note: "",
        }))}
      />
      <Subjects />
      {!!posts.length && (
        <section className="block">
          <div className="wrap">
            <div className="sectionhead">
              <h2>Latest Updates</h2>
              <a href="/updates" className="inline">
                View all updates
              </a>
            </div>
            <News posts={posts} />
          </div>
        </section>
      )}
    </>
  );
}
