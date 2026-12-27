"use client";
import { useEffect, useState } from "react";

import { UserRound, Menu, X, MapPin } from "lucide-react";

const menu = [
  ["Home", "/"],
  ["Centres", "/#centres"],
  ["Subjects", "/#subjects"],
  ["Tutors & Coordinators", "/team"],
  ["Updates", "/updates"],
  ["About", "/about"],
];
function Logo() {
  return (
    <a href="/" className="logo" aria-label="ABK Foundation home">
      <span className="crest">
        <img
          width="98"
          height="98"
          alt="ABK Prize for Academic Excellence"
          src="/abk.webp"
        />
      </span>
      <span>
        ABK<small>Foundation</small>
      </span>
    </a>
  );
}
export function Header({
  path,
  signedIn,
}: {
  path: string;
  signedIn: boolean;
}) {
  const [open, toggle] = useState(false);
  const [hash, setHash] = useState("");
  useEffect(() => {
    const update = () => {
      setHash(window.location.hash);
      toggle(false);
    };
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, [path]);
  const active = path.startsWith("/centres/")
    ? "/#centres"
    : path === "/" && ["#centres", "#subjects"].includes(hash)
      ? "/" + hash
      : path;
  return (
    <header
      className="top"
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      <div className="wrap nav">
        <Logo />
        <nav aria-label="Main" id="navigation" className={open ? "open" : ""}>
          {menu.map(([title, url]) => (
            <a
              key={url}
              href={url}
              onClick={() => toggle(false)}
              aria-current={active === url ? "page" : undefined}
            >
              {title}
            </a>
          ))}
        </nav>
        <a href="/portal" className="btn login" onClick={() => toggle(false)}>
          <UserRound size={18} strokeWidth={2} />
          <span>{signedIn ? "Staff portal" : "Coordinator Login"}</span>
        </a>
        <button
          className="burger"
          aria-expanded={open}
          aria-controls="navigation"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => toggle(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer>
      <div className="wrap">
        <div className="footnav">
          <Logo />
          <nav aria-label="Footer">
            {menu.slice(1).map(([title, url]) => (
              <a key={url} href={url}>
                {title}
              </a>
            ))}
            <a href="/portal">Staff portal</a>
          </nav>
        </div>
        <div className="footline">
          <span>© ABK Foundation</span>
          <a href="/about#photos">Photo policy</a>
          <span>
            <MapPin size={16} />
            Zamfara State, Nigeria
          </span>
        </div>
      </div>
    </footer>
  );
}
