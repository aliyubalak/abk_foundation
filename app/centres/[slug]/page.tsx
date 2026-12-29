import {
  areas,
  districtCount,
  slug,
  type District,
  ordered,
} from "../../model";
import { CentreItem, News, People, Status } from "../../ui";
export default function LGA({ d }: { d: District }) {
  const name = d.scope;
  const total = districtCount(d);
  return (
    <>
      <div className="intro">
        <div className="wrap">
          <a className="inline" href="/tutorials#centres">
            All tutorial centres
          </a>
          <div className="titleline">
            <h1>{name} LGA</h1>
            <Status active={d.active} />
          </div>
          <p>
            {d.active
              ? "JAMB UTME tutorials are under way in " + name + "."
              : "Tutorials are planned for " + name + "."}
          </p>
          {d.note && <p className="prose">{d.note}</p>}
        </div>
      </div>
      <section className="block">
        <div className="wrap">
          <div className="sectionhead">
            <h2>Tutorial Centres</h2>
            {total !== null && (
              <h3>
                {total.toLocaleString("en-GB")}{" "}
                {total === 1 ? "student" : "students"} enrolled
              </h3>
            )}
          </div>
          {d.centres.length ? (
            <div className="grid">
              {d.centres.map((c) => (
                <CentreItem key={c.id} centre={c} />
              ))}
            </div>
          ) : (
            <p className="lead">
              Centre addresses, timetables and enrolment figures will appear
              here when confirmed.
            </p>
          )}
        </div>
      </section>
      <section className="block tint" id="team">
        <div className="wrap">
          <div className="sectionhead">
            <h2>Tutors &amp; Coordinators</h2>
            <a className="inline" href="/team">
              All teaching teams
            </a>
          </div>
          <People district={d} />
        </div>
      </section>
      <section className="block">
        <div className="wrap">
          <div className="sectionhead">
            <h2>{d.scope} Updates</h2>
            <a className="inline" href="/updates">
              All updates
            </a>
          </div>
          {d.news.length ? (
            <News
              posts={ordered(d.news).map((s) => ({ ...s, scope: d.scope }))}
            />
          ) : (
            <p className="lead">No local updates have been posted yet.</p>
          )}
        </div>
      </section>
    </>
  );
}
