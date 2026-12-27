import type { Programme } from "../model";
import { Intro } from "../ui";
import { Bulletin } from "../browse";
export default function Updates({ home, districts }: Programme) {
  const posts = [home, ...districts]
    .flatMap((d) => d.news.map((s) => ({ ...s, scope: d.scope })))
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <Intro
        title="Programme Updates"
        body="Read announcements from ABK Foundation and see the latest news and photos from tutorial centres."
      />
      <Bulletin posts={posts} />
    </>
  );
}
