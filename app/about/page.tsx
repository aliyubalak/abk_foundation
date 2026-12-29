import { type Home } from "../model";
import { BookOpen, MapPin } from "lucide-react";
export default function About({ h }: { h: Home }) {
  const p = h.photos[1] || h.photos[0];
  return (
    <>
      <section className="block tint">
        <div className="wrap about">
          <div>
            <h1>About ABK Foundation</h1>
            <p className="prose lead">{h.about}</p>
            {h.contact && (
              <p className="prose lead">
                Contact the foundation at{" "}
                <a className="inline" href={"mailto:" + h.contact}>
                  {h.contact}
                </a>
                .
              </p>
            )}
            <div className="actions">
              <a className="btn" href="/tutorials#centres">
                <MapPin size={18} />
                Find a Centre
              </a>
              <a className="btn outline" href="/tutorials#subjects">
                <BookOpen size={18} />
                Explore Subjects
              </a>
            </div>
          </div>
          <img alt={p.alt} src={p.src} />
        </div>
      </section>
      <section className="block">
        <div className="wrap reading">
          <h2>Finding a tutorial</h2>
          <p className="prose">
            Start with the <a href="/tutorials#centres">centre directory</a> and
            choose your local government area. An active status means classes
            have started in that LGA. Check the venue and timetable before
            travelling. A pending enrolment figure means the centre has yet to
            report its student count.
          </p>
          <h2 id="photos">Photos and student privacy</h2>
          <p className="prose">
            The directory shows student numbers by centre. ABK publishes
            individual award and scholarship stories only with permission. Staff
            should keep student names, exam registration numbers and personal
            contact details out of public updates. Coordinators must confirm
            permission to share photos, including guardian permission for anyone
            under 18. To request a correction or the removal of a photo, contact{" "}
            {h.contact ? (
              <a href={"mailto:" + h.contact}>ABK Foundation</a>
            ) : (
              "your LGA coordinator"
            )}{" "}
            with the LGA and the update title.
          </p>
        </div>
      </section>
    </>
  );
}
