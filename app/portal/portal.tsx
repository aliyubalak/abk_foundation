"use client";
import { useState } from "react";
import { Plus, Pencil, Images, ShieldCheck, CheckCircle2 } from "lucide-react";
import {
  ordered,
  formatDate,
  pathFor,
  areas,
  type Identity,
  type Account,
} from "../model";
import { Editor, send, type Edit, type Doc } from "./editor";
import { SupportPanel } from "./support-panel";
import { type Register } from "../support";
import { Accounts, StaffBar, type AdminTab } from "./accounts";
import { Status } from "../ui";

function Row({
  name,
  detail,
  edit,
  remove,
}: {
  name: string;
  detail?: string;
  edit?: () => void;
  remove?: () => void;
}) {
  return (
    <div className="itemRow">
      <div>
        <b>{name}</b>
        <p>{detail}</p>
      </div>
      <div className="rowBtns">
        {edit && <button onClick={edit}>Edit</button>}
        {remove && (
          <button className="danger" onClick={remove}>
            {edit ? "Remove" : "Revoke"}
          </button>
        )}
      </div>
    </div>
  );
}
export function Portal({
  initial,
  user,
  accounts,
  records,
}: {
  initial: Doc[];
  user: Identity;
  records?: Register;
  accounts: Account[];
}) {
  const admin = user.admin;
  const [tab, setTab] = useState<AdminTab>("content");
  const [book, store] = useState(records);
  const [docs, setDocs] = useState(initial);
  const [users, setUsers] = useState(accounts);
  const [scope, choose] = useState(initial[0].scope);
  const [edit, open] = useState<Edit | null>(null);
  const [message, say] = useState("");
  const [error, fail] = useState("");
  const [busy, toggle] = useState(false);
  const doc = docs.find((d) => d.scope === scope)!;

  function done(result: { doc?: Doc }) {
    if (result.doc)
      setDocs((list) =>
        list.map((d) => (d.scope === result.doc?.scope ? result.doc : d)),
      );
    say("Changes saved to the website.");
    fail("");
    open(null);
  }
  async function remove(question: string, data: Doc) {
    if (!window.confirm(question)) return;
    say("");
    toggle(true);
    fail("");
    try {
      done(await send("save", data));
    } catch (e) {
      fail((e as Error).message);
    } finally {
      toggle(false);
    }
  }
  const add = (label: string, action: Edit) => (
    <button className="btn" onClick={() => open(action)}>
      <Plus size={18} />
      {label}
    </button>
  );
  return (
    <section className="tint portal">
      <div className="wrap">
        <StaffBar user={user} showing={tab} switchTab={setTab} />
        {admin && tab === "support" && book ? (
          <SupportPanel
            book={book}
            store={store}
            docs={docs}
            openAlbum={(scope, item) => {
              choose(scope);
              setTab("content");
              open({ type: "story", item });
            }}
          />
        ) : admin && tab === "accounts" ? (
          <Accounts
            accounts={users}
            update={setUsers}
            initialLGA={scope === "home" ? "" : scope}
          />
        ) : (
          <>
            <div className="scope">
              {admin && (
                <label>
                  Manage
                  <select
                    value={scope}
                    disabled={busy}
                    onChange={(e) => {
                      choose(e.target.value);
                      fail("");
                      say("");
                    }}
                  >
                    <option value="home">Homepage &amp; foundation</option>
                    {[...areas].sort().map((a) => (
                      <option key={a} value={a}>
                        {a} LGA
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <a
                className="inline"
                href={scope === "home" ? "/" : pathFor(scope)}
                target="_blank"
                rel="noopener"
              >
                View {scope === "home" ? "homepage" : scope + " page"}
              </a>
            </div>
            {error && (
              <p className="error alert" role="alert">
                {error}
              </p>
            )}
            {message && (
              <div className="alert" role="status">
                <CheckCircle2 size={19} />
                {message}
                <button onClick={() => say("")}>Dismiss</button>
              </div>
            )}
            <fieldset className="panels" disabled={busy}>
              {"photos" in doc ? (
                <>
                  <article className="panel">
                    <div className="headrow">
                      <h2>Homepage &amp; about</h2>
                      <button
                        className="btn outline"
                        onClick={() => open({ type: "homepage" })}
                      >
                        <Pencil size={16} />
                        Edit information
                      </button>
                    </div>
                    <h3>{doc.title}</h3>
                    <p>{doc.subtitle}</p>
                  </article>
                  <article className="panel">
                    <div className="headrow">
                      <h2>Display photos</h2>
                      <button
                        className="btn outline"
                        onClick={() => open({ type: "photos" })}
                      >
                        <Images size={17} />
                        Manage photos
                      </button>
                    </div>
                    <div className="thumbs">
                      {doc.photos.map((p) => (
                        <img key={p.src} src={p.src} alt={p.alt} />
                      ))}
                    </div>
                  </article>
                  <div className="panel guidance">
                    <ShieldCheck />
                    <p>
                      Choose an LGA above to manage its centres and public team
                      profiles. Use <b>Coordinator accounts</b> to give staff a
                      private sign-in.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <article className="panel">
                    <div className="headrow">
                      <h2>{scope} LGA</h2>
                      <button
                        className="btn outline"
                        onClick={() => open({ type: "local" })}
                      >
                        <Pencil size={16} />
                        Edit information
                      </button>
                    </div>
                    <Status active={doc.active} />
                    <p className="prose">
                      {doc.note ||
                        "Add a notice for students or change the tutorial status here."}
                    </p>
                  </article>
                  <article className="panel">
                    <div className="headrow">
                      <h2>Centres &amp; student counts</h2>
                      {add("Add centre", { type: "centre" })}
                    </div>
                    {!doc.centres.length && (
                      <p>
                        No centres listed yet. Add a venue, timetable and
                        enrolment total.
                      </p>
                    )}
                    {doc.centres.map((c) => (
                      <Row
                        key={c.id}
                        name={c.name}
                        detail={[
                          c.students === null
                            ? "Student count pending"
                            : c.students + " students",
                          c.address,
                          c.schedule,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        edit={() => open({ type: "centre", item: c })}
                        remove={() => {
                          if (doc.people.some((p) => p.centre === c.id)) {
                            window.alert(
                              "Reassign the staff at this centre before removing it.",
                            );
                            return;
                          }
                          remove(
                            "Remove " + c.name + " and its enrolment count?",
                            {
                              ...doc,
                              centres: doc.centres.filter((x) => x.id !== c.id),
                            },
                          );
                        }}
                      />
                    ))}
                  </article>
                  <article className="panel">
                    <div className="headrow">
                      <h2>Tutors &amp; coordinators</h2>
                      {add("Add profile", { type: "person" })}
                    </div>
                    {!doc.people.length && (
                      <p>
                        No public profiles yet. Add a tutor or coordinator and
                        select their centre.
                      </p>
                    )}
                    {doc.people.map((p) => (
                      <Row
                        key={p.id}
                        name={p.name}
                        detail={[
                          p.role,
                          ...p.subjects,
                          doc.centres.find((c) => c.id === p.centre)?.name ||
                            "All centres",
                        ].join(" · ")}
                        edit={() => open({ type: "person", item: p })}
                        remove={() =>
                          remove(
                            "Remove this public profile? Editing access will stay the same.",
                            {
                              ...doc,
                              people: doc.people.filter((x) => x.id !== p.id),
                            },
                          )
                        }
                      />
                    ))}
                  </article>
                </>
              )}
              <article className="panel">
                <div className="headrow">
                  <h2>{scope === "home" ? "Foundation" : scope} updates</h2>
                  {add("Add update", { type: "story" })}
                </div>
                {!doc.news.length && (
                  <p>Share a class report, announcement or photos here.</p>
                )}
                {ordered(doc.news).map((s) => (
                  <Row
                    key={s.id}
                    name={s.title}
                    detail={
                      formatDate(s.date) +
                      (s.photos.length
                        ? " · " + s.photos.length + " photos"
                        : "")
                    }
                    edit={() => open({ type: "story", item: s })}
                    remove={() =>
                      remove(
                        "Remove this update and its photos from the website?",
                        { ...doc, news: doc.news.filter((x) => x.id !== s.id) },
                      )
                    }
                  />
                ))}
              </article>
              {admin && scope !== "home" && (
                <div className="panel headrow">
                  <h2>Coordinator accounts</h2>
                  <button
                    type="button"
                    className="btn outline"
                    onClick={() => setTab("accounts")}
                  >
                    Manage {scope} accounts
                  </button>
                </div>
              )}
            </fieldset>
          </>
        )}
        {edit && (
          <Editor doc={doc} edit={edit} close={() => open(null)} done={done} />
        )}
      </div>
    </section>
  );
}
