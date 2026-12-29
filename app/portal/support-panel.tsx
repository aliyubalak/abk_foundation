import { useEffect, useRef, useState, type FormEvent } from "react";
import { Plus, X, ExternalLink } from "lucide-react";
import type { Story } from "../model";
import {
  type Entry,
  type Kind,
  type Policy,
  type Student,
  type Register,
  type Mentoring,
  channels,
  kinds,
  newYear,
  countSupport,
} from "../support";
import type { Doc } from "./editor";
import { request } from "./accounts";
const tabs = [
  "Annual impact",
  "Beneficiaries",
  "UTME awards",
  "Scholarships",
  "Mentoring",
  "Gallery",
] as const;
type Tab = (typeof tabs)[number];
type Edit =
  | { action: "student"; item?: Student }
  | { action: "entry"; kind: Kind; item?: Entry; student?: string }
  | { action: "year"; item?: Policy }
  | { action: "mentoring"; item: Mentoring };
type Props = {
  book: Register;
  store: (r: Register) => void;
  docs: Doc[];
  openAlbum: (scope: string, s?: Story) => void;
};

function Checkbox({
  name,
  initial,
  label,
}: {
  name: string;
  initial?: boolean;
  label: string;
}) {
  return (
    <label className="check">
      <input type="checkbox" name={name} defaultChecked={initial} />
      {label}
    </label>
  );
}
function Note({
  name,
  label,
  initial = "",
  limit = 1600,
}: {
  name: string;
  label: string;
  initial?: string;
  limit?: number;
}) {
  return (
    <label>
      {label}
      <textarea rows={3} name={name} maxLength={limit} defaultValue={initial} />
    </label>
  );
}
function CalendarYear({
  name,
  label,
  value,
}: {
  name: string;
  label: string;
  value?: number | null;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        min={2000}
        max={2200}
        name={name}
        defaultValue={value ?? ""}
      />
    </label>
  );
}
function YearFields({ y }: { y?: Policy }) {
  return (
    <>
      <label>
        Sponsorship year
        <input
          name="year"
          type="number"
          required
          min={2000}
          max={2200}
          defaultValue={y?.year}
          readOnly={!!y}
        />
      </label>
      <Note
        label="Public summary for Our Impact"
        name="summary"
        initial={y?.summary}
      />
      <h3>UTME awards</h3>
      <div className="splitFields">
        <CalendarYear name="examYear" label="Exam year" value={y?.examYear} />
        <label>
          Minimum UTME score
          <input
            type="number"
            name="minimum"
            min={0}
            max={400}
            defaultValue={y?.minimum ?? ""}
          />
        </label>
      </div>
      <Note
        name="criteria"
        label="Additional requirements"
        initial={y?.criteria}
        limit={1200}
      />
      <Note
        name="prize"
        label="Selection, prize and presentation"
        initial={y?.prize}
        limit={1200}
      />
      <h3>Undergraduate scholarships</h3>
      <Note
        name="eligibility"
        label="Eligibility and admission requirements"
        initial={y?.eligibility}
      />
      <Note
        name="terms"
        label="Coverage, duration and renewal"
        initial={y?.terms}
      />
      <Note
        name="selection"
        label="How students are selected and contacted"
        initial={y?.selection}
      />
      <h3>Applications (optional)</h3>
      <p>
        For an open call, use an approved HTTPS form. Leave all three fields
        blank for direct selection. Dates include the entire day in Nigeria.
      </p>
      <label>
        Application link
        <input
          type="url"
          name="apply"
          maxLength={500}
          defaultValue={y?.apply}
        />
      </label>
      <div className="splitFields">
        {(["open", "close"] as const).map((field) => (
          <label key={field}>
            {field === "open" ? "Opening" : "Closing"} date
            <input type="date" name={field} defaultValue={y?.[field]} />
          </label>
        ))}
      </div>
      <h3>What visitors can see</h3>
      <Checkbox
        name="listed"
        initial={y?.listed}
        label="List this year, its summary and programme information on the website."
      />
      <p>
        Only tick categories after checking the entire year. An empty confirmed
        category shows zero. Unchecked categories hide their totals and all
        individual details.
      </p>
      <Checkbox
        name="publishAwards"
        initial={y?.publishAwards}
        label="Publish verified award totals and approved recipient details."
      />
      <Checkbox
        name="publishScholars"
        initial={y?.publishScholars}
        label="Publish verified scholarship totals and approved scholar details."
      />
    </>
  );
}
function EntryFields({
  edit,
  book,
  year,
}: {
  edit: Extract<Edit, { action: "entry" }>;
  book: Register;
  year: number;
}) {
  const e = edit.item;
  const scholarship = edit.kind !== "award";
  return (
    <>
      <label>
        Beneficiary
        <select
          required
          name="student"
          defaultValue={e?.student || edit.student || ""}
        >
          <option value="" disabled>
            Select a student
          </option>
          {book.students
            .filter((s) => !e || e.student === s.id)
            .map((s) => (
              <option value={s.id} key={s.id}>
                {s.name} · {s.reference}
              </option>
            ))}
        </select>
      </label>
      <div className="splitFields">
        <label>
          Year of support
          <select name="year" required defaultValue={e?.year ?? year}>
            {book.years.map((y) => (
              <option key={y.year}>{y.year}</option>
            ))}
          </select>
        </label>
        <label>
          Date of support
          <input type="date" name="date" defaultValue={e?.date} />
        </label>
      </div>
      {scholarship ? (
        <>
          <label>
            Scholarship type
            <select name="kind" defaultValue={edit.kind}>
              <option value="new">New scholarship</option>
              <option value="renewal">Continuing scholarship</option>
            </select>
          </label>
          <label>
            Academic session
            <input
              name="session"
              placeholder="e.g. 2025/2026"
              maxLength={20}
              defaultValue={e?.session}
            />
          </label>
          <label>
            University
            <input
              name="university"
              maxLength={180}
              defaultValue={e?.university}
            />
          </label>
          <label>
            Course
            <input name="course" maxLength={150} defaultValue={e?.course} />
          </label>
        </>
      ) : (
        <input type="hidden" name="kind" value="award" />
      )}
      <div className="splitFields">
        <CalendarYear
          name="examYear"
          label="UTME exam year"
          value={e?.examYear}
        />
        <label>
          UTME score
          <input
            type="number"
            min={0}
            max={400}
            name="score"
            defaultValue={e?.score ?? ""}
          />
        </label>
      </div>
      <Checkbox
        name="verified"
        initial={e?.verified}
        label="I have verified this record. Include it in the annual count for review."
      />
      <h3>Optional public recognition</h3>
      <p>
        Leave these fields blank for an anonymous record. To withdraw
        permission, untick the permission box. Saving will remove all public
        details for this entry.
      </p>
      <label>
        Approved public name
        <input maxLength={100} name="display" defaultValue={e?.display} />
      </label>
      <Checkbox
        name="showScore"
        initial={e?.showScore}
        label="Share the UTME score."
      />
      {scholarship && (
        <Checkbox
          name="showStudy"
          initial={e?.showStudy}
          label="Share the university and course."
        />
      )}
      <Note
        name="story"
        label="Approved student story"
        initial={e?.story}
        limit={1400}
      />
      <p>
        Keep JAMB numbers, contact details and documents out of the website. If
        you change the details for a published category, the update can appear
        immediately.
      </p>
      <Checkbox
        name="consent"
        initial={e?.consent}
        label="I have permission for all the selected details, including guardian permission for anyone under 18."
      />
    </>
  );
}
function readForm(edit: Edit, f: FormData, book: Register) {
  const val = (key: string) => String(f.get(key) ?? "").trim();
  const numeric = (key: string) => (val(key) ? Number(val(key)) : null);
  const checked = (key: string) => f.has(key);
  const year = Number(val("year"));
  switch (edit.action) {
    case "year":
      if (!edit.item && book.years.some((y) => y.year === year))
        throw Error(
          "This year already exists. Choose it in Annual impact and select Edit year.",
        );
      return {
        ...newYear(year),
        listed: checked("listed"),
        publishAwards: checked("publishAwards"),
        publishScholars: checked("publishScholars"),
        examYear: numeric("examYear"),
        minimum: numeric("minimum"),
        summary: val("summary"),
        criteria: val("criteria"),
        prize: val("prize"),
        eligibility: val("eligibility"),
        terms: val("terms"),
        selection: val("selection"),
        open: val("open"),
        close: val("close"),
        apply: val("apply"),
      };
    case "student":
      return {
        id: edit.item?.id || crypto.randomUUID(),
        name: val("name"),
        reference: val("reference"),
      };
    case "mentoring":
      return {
        intro: val("intro"),
        mentors: val("mentors"),
        sessions: val("sessions"),
      };
    case "entry": {
      const consent = checked("consent");
      if (
        !consent &&
        !edit.item?.consent &&
        (val("display") ||
          val("story") ||
          checked("showScore") ||
          checked("showStudy"))
      )
        throw Error("Confirm permission or clear the public details.");
      return {
        id: edit.item?.id || crypto.randomUUID(),
        student: val("student"),
        kind: val("kind"),
        date: val("date"),
        year,
        session: val("session"),
        course: val("course"),
        university: val("university"),
        examYear: numeric("examYear"),
        score: numeric("score"),
        verified: checked("verified"),
        consent,
        display: consent ? val("display") : "",
        showStudy: consent && checked("showStudy"),
        showScore: consent && checked("showScore"),
        story: consent ? val("story") : "",
      };
    }
  }
}
function RegisterDialog({
  edit,
  book,
  year,
  close,
  save,
}: {
  edit: Edit;
  book: Register;
  year: number;
  close: () => void;
  save: (action: string, item: unknown) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const dirty = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  function cancel() {
    if (!busy && (!dirty.current || confirm("Discard your unsaved changes?")))
      close();
  }
  async function onSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    fail("");
    try {
      await save(
        edit.action,
        readForm(edit, new FormData(e.currentTarget), book),
      );
      close();
    } catch (err) {
      fail((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <dialog
      className="editor"
      ref={dialog}
      aria-labelledby="recordTitle"
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
    >
      <form
        onSubmit={onSave}
        onChange={() => (dirty.current = true)}
        autoComplete="off"
      >
        <div className="editHead">
          <h3 id="recordTitle">
            {
              {
                student: "Beneficiary",
                entry: "Record student support",
                year: "Annual information",
                mentoring: "Mentoring",
              }[edit.action]
            }
          </h3>
          <button type="button" onClick={cancel} aria-label="Close">
            <X />
          </button>
        </div>
        <fieldset className="editBody" disabled={busy}>
          {edit.action === "year" && <YearFields y={edit.item} />}
          {edit.action === "student" && (
            <>
              <p>
                These two fields are private. Use the same reference each year.
                Do not use a JAMB number or phone number.
              </p>
              <label>
                Full name
                <input
                  name="name"
                  required
                  maxLength={100}
                  defaultValue={edit.item?.name}
                />
              </label>
              <label>
                Private student reference
                <input
                  placeholder="e.g. ABK-001"
                  name="reference"
                  maxLength={60}
                  required
                  defaultValue={edit.item?.reference}
                />
              </label>
            </>
          )}
          {edit.action === "entry" && (
            <EntryFields edit={edit} book={book} year={year} />
          )}
          {edit.action === "mentoring" && (
            <>
              <p>
                Only include approved public information. Saving updates the
                mentoring page.
              </p>
              <Note
                name="intro"
                label="Introduction"
                initial={edit.item.intro}
                limit={1500}
              />
              <Note
                name="mentors"
                label="Mentor introductions"
                initial={edit.item.mentors}
                limit={2000}
              />
              <Note
                name="sessions"
                label="Session dates and joining instructions"
                initial={edit.item.sessions}
                limit={2000}
              />
            </>
          )}
        </fieldset>
        <div className="editFoot">
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button type="button" onClick={cancel} disabled={busy}>
            Cancel
          </button>
          <button className="btn" disabled={busy}>
            {busy ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
export function SupportPanel({ book, store, docs, openAlbum }: Props) {
  const [tab, setTab] = useState<Tab>("Annual impact");
  const [year, setYear] = useState(book.years[0]?.year || 0);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [search, setSearch] = useState("");
  const [message, say] = useState(""),
    [error, fail] = useState(""),
    [busy, toggle] = useState(false);
  const selected = book.years.find((y) => y.year === year) ?? book.years[0];
  const entries = book.entries.filter((e) => e.year === selected?.year);
  const verified = entries.filter((e) => e.verified);
  const counts = countSupport(verified);
  const award = tab === "UTME awards";
  const needsYear = award || tab === "Scholarships" || tab === "Annual impact";
  const forYear = entries.filter((e) => (e.kind === "award") === award);
  const people = new Map(book.students.map((s) => [s.id, s]));
  const matches = (s: Student) =>
    (s.name + " " + s.reference)
      .toLowerCase()
      .includes(search.toLowerCase().trim());
  const visibleStudents = book.students.filter(matches);
  const records = forYear.filter((e) => matches(people.get(e.student)!));
  const ready = !!book.students.length && !!selected;
  async function save(action: string, item: unknown) {
    say("");
    fail("");
    const response = await request("support", {
      action,
      item,
      revision: book.revision,
    });
    const next: Register = response.register;
    store(next);
    if (action === "year" || action === "entry")
      setYear((item as { year: number }).year);
    if (action === "student") setSearch("");
    say(
      action === "entry" || action === "removeEntry"
        ? "Record saved. Review the publication settings under Annual impact when totals change."
        : "Changes saved.",
    );
  }
  async function remove(action: string, item: string | number, label: string) {
    if (!confirm("Remove " + label + "? This cannot be undone.")) return;
    toggle(true);
    try {
      await save(action, item);
    } catch (err) {
      fail((err as Error).message);
    } finally {
      toggle(false);
    }
  }
  function go(t: Tab) {
    setTab(t);
    say("");
    fail("");
    setSearch("");
  }
  const addYear = (
    <button className="btn" onClick={() => setEdit({ action: "year" })}>
      <Plus size={16} />
      Add year
    </button>
  );
  const find = (
    <label className="search">
      <input
        type="search"
        placeholder="Search by name or reference"
        aria-label="Find a beneficiary"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
    </label>
  );
  return (
    <div className="supportPanel">
      <div className="registerMenu">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => go(t)}>
            {t}
          </button>
        ))}
      </div>
      {message && (
        <div role="status" className="alert">
          {message}
          <button onClick={() => say("")}>Dismiss</button>
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <fieldset className="panels" disabled={busy}>
        {needsYear && (
          <div className="headrow yearTools">
            {selected ? (
              <label>
                Year of support{" "}
                <select
                  value={selected.year}
                  onChange={(e) => {
                    setYear(+e.target.value);
                    setSearch("");
                  }}
                >
                  {book.years.map((y) => (
                    <option key={y.year} value={y.year}>
                      {y.year}
                      {y.listed ? "" : " (draft)"}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p>Add a year to get started.</p>
            )}
            {addYear}
          </div>
        )}
        {tab === "Annual impact" && selected && (
          <>
            <article className="panel">
              <div className="headrow">
                <h2>
                  {selected.year} · {selected.listed ? "Listed" : "Draft"}
                </h2>
                <button
                  className="btn outline"
                  onClick={() => setEdit({ action: "year", item: selected })}
                >
                  Edit year &amp; publication
                </button>
              </div>
              <p className="prose">
                {selected.summary ||
                  "Set this year’s UTME criteria, scholarship terms and summary in Edit year & publication."}
              </p>
              <div className="impactStats">
                {Object.entries({
                  Awards: counts.awards,
                  "New scholars": counts.started,
                  "Continuing scholars": counts.continuing,
                  "Individual students": counts.unique,
                }).map(([k, v]) => (
                  <div key={k}>
                    <strong>{v}</strong>
                    <span>{k}</span>
                  </div>
                ))}
              </div>
              <p>
                {verified.length} verified entries ·{" "}
                {entries.length - verified.length} awaiting verification
              </p>
              <p>
                Published totals · Awards{" "}
                {selected.listed && selected.publishAwards
                  ? "visible"
                  : "hidden"}{" "}
                · Scholarships{" "}
                {selected.listed && selected.publishScholars
                  ? "visible"
                  : "hidden"}
              </p>
              <div className="rowBtns">
                {selected.listed && (
                  <a
                    target="_blank"
                    rel="noopener"
                    href={"/impact?year=" + selected.year}
                    className="more"
                  >
                    View impact <ExternalLink size={15} />
                  </a>
                )}
                {!entries.length && (
                  <button
                    className="danger"
                    onClick={() =>
                      remove(
                        "removeYear",
                        selected.year,
                        "the " + selected.year + " information",
                      )
                    }
                  >
                    Remove year
                  </button>
                )}
              </div>
            </article>
            <article className="panel">
              <h2>How to publish a year</h2>
              <ol>
                <li>
                  Register each student once in <b>Beneficiaries</b>. Reuse the
                  same student for each year.
                </li>
                <li>
                  Add verified entries in <b>UTME awards</b> or{" "}
                  <b>Scholarships</b>. Choose continuing scholarship for a
                  renewal.
                </li>
                <li>
                  Check the totals above. Use <b>Edit year &amp; publication</b>{" "}
                  to approve the categories you want visitors to see. New
                  records and changes to counts hide the affected totals until
                  you review them again.
                </li>
              </ol>
              <p>
                Across all years in the private register,{" "}
                {countSupport(book.entries.filter((e) => e.verified)).unique}{" "}
                individual students have verified support. Published totals
                cover listed years only.
              </p>
            </article>
          </>
        )}
        {tab === "Beneficiaries" && (
          <article className="panel">
            <div className="headrow">
              <h2>Private beneficiaries</h2>
              <button
                className="btn"
                onClick={() => setEdit({ action: "student" })}
              >
                <Plus size={16} />
                Add beneficiary
              </button>
            </div>
            {find}
            <p>
              Search before adding a student. Private names and references stay
              in the administrator portal.
            </p>
            {!visibleStudents.length && <p>No matching records.</p>}
            {visibleStudents.map((s) => (
              <div key={s.id} className="itemRow registerRow">
                <div>
                  <b>{s.name}</b>
                  <p>{s.reference}</p>
                  {book.entries
                    .filter((e) => e.student === s.id)
                    .map((e) => (
                      <button
                        key={e.id}
                        className="inline supportHistory"
                        onClick={() =>
                          setEdit({ action: "entry", kind: e.kind, item: e })
                        }
                      >
                        {e.year} · {kinds[e.kind]}{" "}
                        {e.verified ? "" : " (draft)"}
                      </button>
                    ))}
                </div>
                <div className="rowBtns">
                  <button
                    onClick={() => setEdit({ action: "student", item: s })}
                  >
                    Edit
                  </button>
                  {ready && (
                    <>
                      <button
                        onClick={() =>
                          setEdit({
                            action: "entry",
                            kind: "award",
                            student: s.id,
                          })
                        }
                      >
                        Add award
                      </button>
                      <button
                        onClick={() =>
                          setEdit({
                            action: "entry",
                            kind: book.entries.some(
                              (e) => e.student === s.id && e.kind !== "award",
                            )
                              ? "renewal"
                              : "new",
                            student: s.id,
                          })
                        }
                      >
                        Add scholarship
                      </button>
                    </>
                  )}
                  <button
                    className="danger"
                    onClick={() =>
                      remove("removeStudent", s.id, "this beneficiary")
                    }
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </article>
        )}
        {(award || tab === "Scholarships") && selected && (
          <article className="panel">
            <div className="headrow">
              <h2>{tab}</h2>
              {ready ? (
                <button
                  className="btn"
                  onClick={() =>
                    setEdit({ action: "entry", kind: award ? "award" : "new" })
                  }
                >
                  <Plus size={16} />
                  {award ? "Add award" : "Add scholarship"}
                </button>
              ) : (
                <button className="btn" onClick={() => go("Beneficiaries")}>
                  Register a beneficiary first
                </button>
              )}
            </div>
            <div className="rowBtns">
              <button
                onClick={() => setEdit({ action: "year", item: selected })}
              >
                {award
                  ? "Edit award criteria"
                  : "Edit scholarship terms and application dates"}
              </button>
              {selected.listed && (
                <a
                  target="_blank"
                  rel="noopener"
                  className="inline"
                  href={
                    (award ? "/awards" : "/scholarships") +
                    "?year=" +
                    selected.year
                  }
                >
                  View page
                </a>
              )}
            </div>
            {find}
            {!records.length && <p>No matching entries for {selected.year}.</p>}
            {records.map((e) => {
              const s = people.get(e.student)!;
              return (
                <div key={e.id} className="itemRow">
                  <div>
                    <b>
                      {s.name} · {s.reference}
                    </b>
                    <p>
                      {[
                        kinds[e.kind],
                        e.date,
                        e.score !== null ? "UTME " + e.score : "",
                        e.university,
                        e.course,
                        e.session,
                        e.verified ? "Verified" : "Awaiting verification",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="rowBtns">
                    <button
                      onClick={() =>
                        setEdit({ action: "entry", kind: e.kind, item: e })
                      }
                    >
                      Edit
                    </button>
                    <button
                      className="danger"
                      onClick={() => remove("removeEntry", e.id, "this entry")}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </article>
        )}
        {tab === "Mentoring" && (
          <article className="panel">
            <div className="headrow">
              <h2>Mentoring</h2>
              <button
                className="btn"
                onClick={() =>
                  setEdit({ action: "mentoring", item: book.mentoring })
                }
              >
                Edit mentoring
              </button>
            </div>
            <p className="prose">{book.mentoring.intro}</p>
            <p className="prose">{book.mentoring.mentors}</p>
            <p className="prose">{book.mentoring.sessions}</p>
            <a
              target="_blank"
              rel="noopener"
              className="inline"
              href="/mentoring"
            >
              View mentoring
            </a>
          </article>
        )}
        {tab === "Gallery" && (
          <article className="panel">
            <div className="headrow">
              <h2>Programme gallery</h2>
              <button className="btn" onClick={() => openAlbum("home")}>
                Add photo update
              </button>
            </div>
            <p>
              Photos are published with their updates. Edit the original update
              to change or remove photos. Only upload images approved for
              publication.
            </p>
            <a
              target="_blank"
              rel="noopener"
              href="/gallery"
              className="inline"
            >
              View gallery
            </a>
            {docs.flatMap((d) =>
              d.news
                .filter((n) => n.photos.length)
                .map((n) => (
                  <div key={d.scope + n.id} className="itemRow">
                    <div>
                      <b>{n.title}</b>
                      <p>
                        {d.scope === "home"
                          ? channels[n.channel || "tutorials"]
                          : d.scope + " LGA"}{" "}
                        · {n.photos.length} photos
                      </p>
                    </div>
                    <button
                      className="inline"
                      onClick={() => openAlbum(d.scope, n)}
                    >
                      Edit album
                    </button>
                  </div>
                )),
            )}
          </article>
        )}
      </fieldset>
      {edit && (
        <RegisterDialog
          book={book}
          edit={edit}
          year={selected?.year}
          close={() => setEdit(null)}
          save={save}
        />
      )}
    </div>
  );
}
