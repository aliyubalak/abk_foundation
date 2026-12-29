"use client";
import { useState, useRef } from "react";
import { GraduationCap, MapPin, Search } from "lucide-react";
import { type District, type Home } from "./model";
import { AreaCard } from "./ui";
export function Hero({
  home,
}: {
  home: Pick<Home, "title" | "subtitle" | "photos">;
}) {
  const [current, change] = useState(0);
  const start = useRef(0);
  const photo = home.photos[current],
    art = photo.src.startsWith("/api/original/");
  return (
    <section
      className={photo.src === "/abk.webp" ? "hero crestHero" : "hero"}
      aria-label="ABK Foundation programmes"
      onTouchStart={(e) => (start.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const diff = start.current - e.changedTouches[0].clientX;
        if (Math.abs(diff) > 70)
          change(
            (current + (diff > 0 ? 1 : -1) + home.photos.length) %
              home.photos.length,
          );
      }}
    >
      <img
        key={photo.src}
        className="heroimg"
        src={photo.src}
        alt={photo.alt}
        fetchPriority="high"
        srcSet={
          art
            ? photo.src + "-small" + " 760w, " + photo.src + " 1600w"
            : undefined
        }
        sizes="(max-width: 640px) 100vw, 65vw"
      />
      <div className="wrap herowrap">
        <div className="herocopy">
          <div className="eyebrow">
            <MapPin size={19} strokeWidth={2.2} />
            Zamfara State, Nigeria
          </div>
          <h1>{home.title}</h1>
          <p>{home.subtitle}</p>
          <div className="actions">
            <a href="/tutorials#centres" className="btn gold">
              <MapPin size={20} />
              Find a tutorial centre
            </a>
            <a href="/scholarships" className="btn glass">
              <GraduationCap size={21} />
              Explore scholarships
            </a>
          </div>
        </div>
        {home.photos.length > 1 && (
          <div className="dots" aria-label="Choose a display photo">
            {home.photos.map((p, i) => (
              <button
                key={i}
                aria-pressed={current === i}
                aria-label={
                  "View photo " + (i + 1) + " of " + home.photos.length
                }
                onClick={() => change(i)}
              >
                <span />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
export function Centres({ districts }: { districts: District[] }) {
  const [search, update] = useState(""),
    [filter, set] = useState("All LGAs"),
    [all, show] = useState(false);
  const matches = districts.filter(
    (d) =>
      (filter === "All LGAs" || d.active === (filter === "Active")) &&
      [d.scope, ...d.centres.flatMap((c) => [c.name, c.address])].some((str) =>
        str.toLowerCase().includes(search.trim().toLowerCase()),
      ),
  );
  const list =
    all || search || filter !== "All LGAs" ? matches : matches.slice(0, 6);
  return (
    <section className="block centres" id="centres">
      <div className="wrap">
        <div className="sectionhead">
          <div>
            <h2>Tutorial Centres</h2>
            <p className="lead">
              Select an LGA to see its centres, student numbers and teaching
              team.
            </p>
          </div>
          <label className="search">
            <Search size={20} />
            <input
              aria-label="Search by LGA or centre"
              placeholder="Search LGA or centre"
              type="search"
              value={search}
              onChange={(e) => update(e.target.value)}
            />
          </label>
        </div>
        <div className="tabs">
          {["All LGAs", "Active", "Upcoming"].map((label) => (
            <button
              key={label}
              aria-pressed={label === filter}
              onClick={() => {
                set(label);
                show(label === "All LGAs");
              }}
            >
              {label}{" "}
              <span>
                {
                  districts.filter(
                    (d) =>
                      label === "All LGAs" || d.active === (label === "Active"),
                  ).length
                }
              </span>
            </button>
          ))}
        </div>
        <div className="grid" aria-live="polite">
          {list.map((d) => (
            <AreaCard d={d} key={d.scope} />
          ))}
        </div>
        {!list.length && (
          <div className="empty">
            <p>No matching LGAs or centres.</p>
            <button
              className="inline"
              onClick={() => {
                update("");
                set("All LGAs");
              }}
            >
              Clear filters
            </button>
          </div>
        )}
        {list.length < matches.length && (
          <div className="centred">
            <button className="btn outline" onClick={() => show(true)}>
              View all {matches.length} LGAs
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
