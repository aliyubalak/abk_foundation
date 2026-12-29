"use client";
import { useEffect, useRef, useState } from "react";
import { channels, type Channel } from "../support";
import { X } from "lucide-react";
import {
  subjects,
  type Home,
  type District,
  type Story,
  type Person,
  type Centre,
} from "../model";
import { PhotoFields, type FileMap } from "./upload";
export type Doc = Home | District;
export type Edit =
  | { type: "homepage" | "photos" | "local" }
  | { type: "centre"; item?: Centre }
  | { type: "person"; item?: Person }
  | { type: "story"; item?: Story };
export async function send(
  action: string,
  data: unknown,
  files?: FileMap,
  consent?: boolean,
) {
  const form = new FormData();
  form.append("action", action);
  const json = JSON.stringify(data);
  form.append("data", json);
  if (consent) form.append("consent", "yes");
  files?.forEach(({ blob }, key) => {
    if (json.includes(key)) form.append(key, blob, "photo.jpg");
  });
  let result;
  try {
    result = await fetch("/api/manage", {
      method: "POST",
      headers: { "X-ABK-Edit": "1" },
      body: form,
    });
  } catch {
    throw Error(
      "Connection lost. Check your internet connection and try again.",
    );
  }
  const reply = (await result.json().catch(() => ({
    message: "Could not complete the request. Reload the page and try again.",
  }))) as { message?: string; doc?: Doc };
  if (!result.ok || reply.message)
    throw Error(reply.message || "Unable to save.");
  return reply;
}
function update<T extends { id: string }>(list: T[], obj: T) {
  return list.some((v) => v.id === obj.id)
    ? list.map((v) => (v.id === obj.id ? obj : v))
    : [obj, ...list];
}
function toDocument(doc: Doc, edit: Edit, data: FormData): Doc {
  const value = (n: string) => String(data.get(n) ?? "").trim();
  const id = ("item" in edit && edit.item?.id) || crypto.randomUUID();
  const photos = () => JSON.parse(value("photos"));
  if (edit.type === "story") {
    const story = {
      id,
      channel: (value("channel") || "tutorials") as Channel,
      title: value("title"),
      body: value("body"),
      date: value("date"),
      photos: photos(),
    };
    return { ...doc, news: update(doc.news, story) };
  }
  if ("photos" in doc) {
    if (edit.type === "homepage")
      return {
        ...doc,
        title: value("title"),
        subtitle: value("subtitle"),
        about: value("about"),
        contact: value("contact"),
      };
    if (edit.type === "photos") return { ...doc, photos: photos() };
  } else {
    if (edit.type === "local")
      return {
        ...doc,
        active: value("status") === "active",
        note: value("note"),
      };
    if (edit.type === "centre")
      return {
        ...doc,
        centres: update<Centre>(doc.centres, {
          id,
          name: value("name"),
          address: value("address"),
          schedule: value("schedule"),
          students: value("students") === "" ? null : Number(value("students")),
        }),
      };
    if (edit.type === "person") {
      const role = value("role") === "Tutor" ? "Tutor" : "Coordinator";
      const chosen = data.getAll("subjects").map(String);
      if (role === "Tutor" && !chosen.length)
        throw Error("Select at least one subject for this tutor.");
      return {
        ...doc,
        people: update<Person>(doc.people, {
          id,
          role,
          name: value("name"),
          subjects: chosen,
          centre: value("centre"),
        }),
      };
    }
  }
  throw Error("Select an editing option.");
}
export function Editor({
  doc,
  edit,
  close,
  done,
}: {
  doc: Doc;
  edit: Edit;
  close: () => void;
  done: (obj: any) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [files] = useState<FileMap>(() => new Map());
  const [busy, toggle] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, fail] = useState("");
  const modified = useRef(false);
  const label = {
    homepage: "Homepage information",
    photos: "Display photos",
    local: "LGA information",

    centre: "Tutorial centre",
    person: "Public profile",
    story: "Programme update",
  }[edit.type];
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const cancel = () => {
    if (
      !busy &&
      !working &&
      (!modified.current || window.confirm("Discard unsaved changes?"))
    )
      close();
  };
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || working) return;
    const data = new FormData(event.currentTarget);
    toggle(true);
    fail("");
    try {
      done(
        await send(
          "save",
          toDocument(doc, edit, data),
          files,
          data.get("consent") === "yes",
        ),
      );
    } catch (e) {
      fail((e as Error).message);
      toggle(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="editor"
      aria-labelledby="editorTitle"
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
    >
      <form
        onSubmit={save}
        onChange={() => (modified.current = true)}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest(".photoFields button"))
            modified.current = true;
        }}
      >
        <div className="editHead">
          <div>
            <span className="role">
              {doc.scope === "home" ? "ABK Foundation" : doc.scope + " LGA"}
            </span>
            <h3 id="editorTitle">{label}</h3>
          </div>
          <button type="button" aria-label="Close editor" onClick={cancel}>
            <X />
          </button>
        </div>
        <fieldset disabled={busy} className="editBody">
          {edit.type === "homepage" && "photos" in doc && (
            <>
              <label>
                Homepage heading
                <textarea
                  name="title"
                  rows={2}
                  maxLength={70}
                  required
                  defaultValue={doc.title}
                />
              </label>
              <label>
                Introduction
                <textarea
                  name="subtitle"
                  rows={3}
                  maxLength={220}
                  required
                  defaultValue={doc.subtitle}
                />
              </label>
              <label>
                About ABK Foundation
                <textarea
                  name="about"
                  rows={5}
                  maxLength={2400}
                  required
                  defaultValue={doc.about}
                />
              </label>
              <label>
                Public contact email (optional)
                <input
                  type="email"
                  name="contact"
                  maxLength={200}
                  defaultValue={doc.contact}
                />
              </label>
            </>
          )}
          {edit.type === "photos" && "photos" in doc && (
            <PhotoFields
              initial={doc.photos}
              files={files}
              working={setWorking}
              homepage
            />
          )}
          {edit.type === "local" && "note" in doc && (
            <>
              <label>
                Tutorial status
                <select
                  name="status"
                  defaultValue={doc.active ? "active" : "upcoming"}
                >
                  <option value="active">Active</option>
                  <option value="upcoming">Upcoming</option>
                </select>
              </label>
              <label>
                Information for students (optional)
                <textarea
                  defaultValue={doc.note}
                  name="note"
                  rows={5}
                  maxLength={1200}
                  placeholder="Starting dates, directions or general instructions"
                />
              </label>
            </>
          )}
          {edit.type === "centre" && (
            <>
              <label>
                Centre name
                <input
                  required
                  maxLength={100}
                  name="name"
                  defaultValue={edit.item?.name}
                />
              </label>
              <label>
                Venue address or landmark
                <input
                  maxLength={240}
                  name="address"
                  defaultValue={edit.item?.address}
                />
              </label>
              <label>
                Class days and times
                <textarea
                  rows={3}
                  name="schedule"
                  maxLength={300}
                  defaultValue={edit.item?.schedule}
                />
              </label>
              <label>
                Enrolled students
                <input
                  type="number"
                  name="students"
                  min={0}
                  step={1}
                  max={1000000}
                  defaultValue={edit.item?.students ?? ""}
                  placeholder="Leave blank if unknown"
                />
              </label>
              <p>
                Enter the total for this centre only. Leave the field blank if
                the number is pending.
              </p>
            </>
          )}
          {edit.type === "person" && "people" in doc && (
            <>
              <p>
                Use the name the staff member has approved for publication. This
                profile does not give editing access.
              </p>
              <label>
                Display name
                <input
                  name="name"
                  maxLength={90}
                  required
                  defaultValue={edit.item?.name}
                />
              </label>
              <label>
                Role
                <select name="role" defaultValue={edit.item?.role}>
                  <option>Tutor</option>
                  <option>Coordinator</option>
                </select>
              </label>
              <label>
                Centre
                <select name="centre" defaultValue={edit.item?.centre || ""}>
                  <option value="">All centres in {doc.scope}</option>
                  {doc.centres.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset>
                <legend>Subjects taught</legend>
                <div className="checks">
                  {subjects.map((s) => (
                    <label className="check" key={s}>
                      <input
                        type="checkbox"
                        name="subjects"
                        value={s}
                        defaultChecked={edit.item?.subjects.includes(s)}
                      />
                      {s}
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          )}
          {edit.type === "story" && (
            <>
              {doc.scope === "home" && (
                <label>
                  Programme
                  <select
                    name="channel"
                    defaultValue={edit.item?.channel || "tutorials"}
                  >
                    {Object.entries(channels).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Headline
                <input
                  required
                  name="title"
                  maxLength={110}
                  defaultValue={edit.item?.title}
                />
              </label>
              <label>
                Date
                <input
                  required
                  type="date"
                  name="date"
                  defaultValue={
                    edit.item?.date ||
                    new Date(Date.now() + 3600000).toISOString().slice(0, 10)
                  }
                />
              </label>
              <label>
                Update
                <textarea
                  required
                  name="body"
                  maxLength={4000}
                  rows={5}
                  defaultValue={edit.item?.body}
                />
              </label>
              <p>
                Keep student names, registration numbers and personal contact
                details out of public posts.
              </p>
              <PhotoFields
                initial={edit.item?.photos || []}
                files={files}
                working={setWorking}
              />
            </>
          )}
        </fieldset>
        <div className="editFoot">
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="button" disabled={busy || working} onClick={cancel}>
            Cancel
          </button>
          <button disabled={busy || working} type="submit" className="btn">
            {busy
              ? "Saving…"
              : working
                ? "Preparing…"
                : edit.type === "story"
                  ? "Publish update"
                  : "Save changes"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
