import type { District } from "../model";
import { subjects } from "../model";
import { Intro } from "../ui";
import { Directory } from "../browse";
export default function Team({
  districts,
  subject,
}: {
  districts: District[];
  subject: string;
}) {
  return (
    <>
      <Intro
        title="Tutors &amp; Coordinators"
        body="Find a tutor by subject or see who coordinates tutorials in your LGA."
      />
      <Directory
        data={districts.map((d) => ({ ...d, note: "", news: [] }))}
        subject={subject && subjects.includes(subject) ? subject : ""}
      />
    </>
  );
}
