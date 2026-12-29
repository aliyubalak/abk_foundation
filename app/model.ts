export const areas = [
  "Gummi",
  "Anka",
  "Tsafe",
  "Bungudu",
  "Zurmi",
  "Bakura",
  "Birnin Magaji",
  "Bukkuyum",
  "Gusau",
  "Kaura Namoda",
  "Maradun",
  "Maru",
  "Shinkafi",
  "Talata Mafara",
];
export const subjects = [
  "Mathematics",
  "English Language",
  "Physics",
  "Chemistry",
  "Biology",
  "Computer Science",
];
export const slug = (area: string) => area.toLowerCase().replaceAll(" ", "-");
export const pathFor = (area: string) => "/centres/" + slug(area);
export type Photo = { src: string; alt: string };
export type Centre = {
  id: string;
  name: string;
  address: string;
  schedule: string;
  students: number | null;
};
export type Person = {
  id: string;
  name: string;
  role: "Tutor" | "Coordinator";
  subjects: string[];
  centre: string;
};
export type Story = {
  channel?: import("./support").Channel;
  id: string;
  title: string;
  body: string;
  date: string;
  photos: Photo[];
};
export type Group = { scope: string; revision: number; news: Story[] };
export type District = Group & {
  active: boolean;
  note: string;
  centres: Centre[];
  people: Person[];
};
export type Home = Group & {
  title: string;
  subtitle: string;
  photos: Photo[];
  about: string;
  contact: string;
};
export type Programme = { home: Home; districts: District[] };
export type Account = {
  id: string;
  username: string;
  name: string;
  scope: string;
  active: boolean;
  expiry: number | null;
  last: number | null;
  version: number;
};
export type Identity = {
  id: string;
  username: string;
  name: string;
  scope: string | null;
  admin: boolean;
  temporary: boolean;
};
export type Screen = {
  support?: import("./support").PublicSupport;
  register?: import("./support").Register;
  year?: number;
  path: string;
  subject: string;
  user: Identity | null;
  accounts?: Account[];
  programme?: Programme;
  localDoc?: District;
  setup: boolean;
  locked: boolean;
};
export const stock = [
  {
    src: "/api/original/session7",
    alt: "A tutor leads a lesson at the front of an ABK Foundation classroom.",
  },
  {
    src: "/api/original/session1",
    alt: "Students taking notes during a JAMB UTME tutorial.",
  },
  {
    src: "/api/original/session3",
    alt: "A tutor and students discuss work on the classroom board.",
  },
  {
    src: "/api/original/session0",
    alt: "A group addresses students gathered for a tutorial.",
  },
  {
    src: "/api/original/session2",
    alt: "Students work through a mathematics lesson.",
  },
  {
    src: "/api/original/session5",
    alt: "A tutor explains the notes posted on a classroom board.",
  },
  {
    src: "/api/original/session4",
    alt: "Students seated with their books during a tutorial session.",
  },
];
export const defaults: Home = {
  scope: "home",
  revision: 0,
  title: "Supporting students\nfrom UTME to university",
  subtitle:
    "ABK Foundation helps students prepare for the UTME, rewards high scores and funds undergraduate study at Nigerian universities.",
  photos: stock.slice(0, 3),
  about:
    "ABK Foundation supports students from exam preparation through undergraduate study. We organise JAMB UTME tutorials across the 14 local government areas of Zamfara State, provide mentoring, recognise high UTME scores and sponsor exceptional students at Nigerian universities. The foundation has sponsored students since 2024.",
  contact: "",
  news: [
    {
      id: "launch",
      channel: "tutorials",
      date: "",
      title: "Tutorials begin in five LGAs",
      body: "Classes have started in Gummi, Anka, Tsafe, Bungudu and Zurmi. Check your LGA page for venue details, class times and announcements from your coordinator.",
      photos: stock,
    },
  ],
};
export function blankDistrict(scope: string): District {
  return {
    scope,
    revision: 0,
    active: ["Gummi", "Anka", "Tsafe", "Bungudu", "Zurmi"].includes(scope),
    note: "",
    centres: [],
    people: [],
    news: [],
  };
}
export function photosOf(doc: Home | District) {
  return [
    ...("photos" in doc ? doc.photos : []),
    ...doc.news.flatMap((s) => s.photos),
  ];
}
export function districtCount(d: District) {
  return !d.centres.length || d.centres.some((c) => c.students === null)
    ? null
    : d.centres.reduce((sum, c) => sum + (c.students ?? 0), 0);
}
export function formatDate(date: string) {
  return date
    ? new Date(date + "T12:00:00Z").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Africa/Lagos",
      })
    : "Programme notice";
}
export function ordered(stories: Story[]) {
  return [...stories].sort((a, b) => b.date.localeCompare(a.date));
}
