import { Header, Footer } from "./navigation";
import Page, { Tutorials } from "./page";
import { ProgrammePage, ProgrammeGallery } from "./programmes";
import Team from "./team/page";
import About from "./about/page";
import Updates from "./updates/page";
import LGA from "./centres/[slug]/page";
import { Portal } from "./portal/portal";
import { SignIn } from "./portal/accounts";
import { pathFor, type Screen } from "./model";
export function Site({ state: s }: { state: Screen }) {
  const { path, programme: p, user } = s;
  function content() {
    if (s.setup) return <SignIn mode="setup" />;
    if (user?.temporary) return <SignIn mode="temporary" />;
    if (!user && (s.locked || path === "/portal"))
      return <SignIn mode="login" />;
    if (path === "/portal" && user) {
      const initial = p ? [p.home, ...p.districts] : [s.localDoc!];
      return (
        <Portal
          records={s.register}
          user={user}
          initial={initial}
          accounts={s.accounts ?? []}
        />
      );
    }
    if (p) {
      if (path === "/") return <Page {...p} support={s.support!} />;
      if (path === "/tutorials") return <Tutorials {...p} />;
      if (path === "/gallery") return <ProgrammeGallery {...p} />;
      if (
        s.support &&
        ["/mentoring", "/awards", "/scholarships", "/impact"].includes(path)
      )
        return (
          <ProgrammePage
            programme={p}
            data={s.support}
            path={path}
            selected={s.year}
          />
        );
      if (path === "/about") return <About h={p.home} />;
      if (path === "/updates") return <Updates {...p} />;
      if (path === "/team")
        return <Team districts={p.districts} subject={s.subject} />;
      const d = p.districts.find((d) => pathFor(d.scope) === path);
      if (d) return <LGA d={d} />;
    }
    return (
      <section className="block wrap">
        <h1>Page not found</h1>
        <a className="inline" href="/">
          Return to homepage
        </a>
      </section>
    );
  }
  const gate = s.setup || user?.temporary || (s.locked && !user);
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      {gate ? (
        <div className="privateHeader">
          <img src="/abk.webp" alt="ABK Prize for Academic Excellence" />
          <b>ABK Foundation</b>
        </div>
      ) : (
        <Header path={path} />
      )}
      <main id="main">{content()}</main>
      {!gate && <Footer />}
    </>
  );
}
