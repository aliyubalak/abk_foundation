"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { areas, subjects, pathFor, type District } from "./model";
import { News, AreaCard, type Post } from "./ui";
export function AreaPicker({
  value,
  set,
  extra = false,
}: {
  value: string;
  set: (v: string) => void;
  extra?: boolean;
}) {
  return (
    <select
      aria-label="Filter by LGA"
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      <option value="">All LGAs</option>
      {extra && <option value="home">Foundation news</option>}
      {[...areas].sort().map((a) => (
        <option key={a}>{a}</option>
      ))}
    </select>
  );
}
export function Directory({
  data,
  subject,
}: {
  data: District[];
  subject: string;
}) {
  const [lga, change] = useState(""),
    [sub, choose] = useState(subject),
    [term, find] = useState("");
  const places = data.filter((d) => !lga || lga === d.scope);
  const list = places
    .flatMap((d) =>
      d.people.map((p) => ({
        ...p,
        lga: d.scope,
        place: d.centres.find((c) => c.id === p.centre)?.name,
      })),
    )
    .filter(
      (p) =>
        (!sub || p.subjects.includes(sub)) &&
        [p.lga, p.name, p.role, p.place, ...p.subjects]
          .join(" ")
          .toLowerCase()
          .includes(term.trim().toLowerCase()),
    );
  return (
    <div className="wrap block">
      <div className="filters">
        <label className="search">
          <Search size={20} />
          <input
            aria-label="Search the teaching team"
            type="search"
            placeholder="Search by name, role or LGA"
            value={term}
            onChange={(e) => find(e.target.value)}
          />
        </label>
        <AreaPicker value={lga} set={change} />
        <select
          aria-label="Filter by subject"
          value={sub}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">All subjects</option>
          {subjects.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div aria-live="polite">
        {list.length ? (
          <div className="grid">
            {list.map((p) => (
              <a
                href={pathFor(p.lga) + "#team"}
                key={p.id + p.lga}
                className="area"
              >
                <span className="role">{p.role}</span>
                <h3>{p.name}</h3>
                <p>
                  {p.subjects.join(" · ")}
                  {p.place && <span className="venue-name">{p.place}</span>}
                </p>
                <span className="inline">{p.lga} LGA</span>
              </a>
            ))}
          </div>
        ) : (
          <div className="empty">
            {sub || term || lga ? (
              <>
                <p>No published profiles match these filters.</p>
                <button
                  className="inline"
                  onClick={() => {
                    change("");
                    choose("");
                    find("");
                  }}
                >
                  Clear filters
                </button>
              </>
            ) : (
              <p>
                Staff profiles will appear here as each LGA confirms its team.
              </p>
            )}
          </div>
        )}
      </div>
      <h2 className="secondary">Teams by LGA</h2>
      <div className="grid">
        {places.map((d) => (
          <AreaCard key={d.scope} d={d} team />
        ))}
      </div>
    </div>
  );
}
export function Bulletin({ posts }: { posts: Post[] }) {
  const [lga, set] = useState(""),
    [n, more] = useState(8);
  const list = posts.filter((p) => !lga || p.scope === lga);
  return (
    <div className="wrap block">
      <div className="filters">
        <AreaPicker
          value={lga}
          set={(v) => {
            set(v);
            more(8);
          }}
          extra
        />
      </div>
      {!list.length ? (
        <div className="empty">
          <p>No updates have been posted here yet.</p>
          {lga && (
            <button className="inline" onClick={() => set("")}>
              View all updates
            </button>
          )}
        </div>
      ) : (
        <News posts={list.slice(0, n)} />
      )}
      {n < list.length && (
        <div className="centred">
          <button className="btn outline" onClick={() => more(n + 8)}>
            Show more updates
          </button>
        </div>
      )}
    </div>
  );
}
