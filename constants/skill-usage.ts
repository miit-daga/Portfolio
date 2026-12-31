import type { SectionId } from "./sections";

// Where each skill in the Skills section was actually used, shown in the
// panel readout when a visitor hovers or taps a skill.
//
// Only entries with evidence are listed: the work descriptions in
// components/WorkExp.tsx, the education notes, and the featured repos'
// dependencies, plus what Miit has confirmed directly. A skill with no entry
// falls back to FALLBACK_USAGE, so add to this rather than guessing.

export type Usage = {
  label: string;
  /** Which part of the page it points to; colours its dot to match. */
  section: SectionId;
};

const TALENDY: Usage = { label: "Talendy Holdings", section: "workex" };
const TATA: Usage = { label: "Tata Power", section: "workex" };
const AKATSUKI: Usage = { label: "Akatsuki AI", section: "workex" };
const TECHWIRE: Usage = { label: "TechWire Studio", section: "workex" };
const SECULINX: Usage = { label: "Seculinx", section: "workex" };

const QUICK_SEED: Usage = { label: "quick-seed", section: "projects" };
const FLOWSQUIRE: Usage = { label: "flowsquire", section: "projects" };
const ENV_GUARD: Usage = { label: "env-guard", section: "projects" };
const DRIFTGUARD: Usage = { label: "DriftGuard-ETC", section: "projects" };
const FITAI: Usage = { label: "FitAI-backend", section: "projects" };
const DISMAN: Usage = { label: "DisMan", section: "projects" };

const RESEARCH: Usage = { label: "Research papers", section: "publications" };
const ICSE: Usage = { label: "ICSE · Class X", section: "education" };
const THIS_SITE: Usage = { label: "This site", section: "about-me" };

// Tools that run through everything rather than a list of places
const EVERYWHERE: Usage = { label: "Every project and internship", section: "workex" };
const DAILY: Usage = { label: "Daily, for everything", section: "about-me" };

/** Shown for a skill with no entry below, so the readout is never empty. */
export const FALLBACK_USAGE: Usage[] = [{ label: "Various projects", section: "projects" }];

export const SKILL_USAGE: Record<string, Usage[]> = {
  JavaScript: [FITAI, DISMAN],
  TypeScript: [QUICK_SEED, FLOWSQUIRE, ENV_GUARD, THIS_SITE],
  Java: [ICSE],
  Python: [RESEARCH, DRIFTGUARD, DISMAN],
  HTML: [SECULINX, THIS_SITE],
  CSS: [SECULINX, THIS_SITE],
  SQL: [TATA, QUICK_SEED],

  NodeJS: [QUICK_SEED, FLOWSQUIRE, ENV_GUARD, FITAI],
  ExpressJS: [FITAI, DISMAN],
  FastAPI: [TATA, AKATSUKI],
  ReactJS: [THIS_SITE, DISMAN],
  NextJS: [THIS_SITE],

  MongoDB: [DISMAN],
  MySQL: [QUICK_SEED],
  PostgreSQL: [TATA, QUICK_SEED],
  // Leaderboards, the shared drawing and the rest are kept in it (lib/store.ts and its kin)
  Redis: [THIS_SITE],
  Firebase: [TECHWIRE],

  Git: [EVERYWHERE],
  AWS: [TALENDY, AKATSUKI, TATA, TECHWIRE, FITAI],
  // DisMan's services run on Google Cloud Speech-to-Text and Translate
  GCP: [DISMAN],
  Nginx: [TATA, TECHWIRE],
  "VS Code": [DAILY],
  Vercel: [THIS_SITE],
};

// ---- The same, by place: the Skills section lists each place with what it took ----

export type Place = { label: string; line: string; patch?: string; href?: string };
const repo = (name: string) => `https://github.com/miit-daga/${name}`;

export const AT_WORK: Place[] = [
  { label: TALENDY.label, line: "Leading a team on multiple client projects", patch: "/patches/talendy.svg" },
  { label: AKATSUKI.label, line: "Research and full-stack features for the CAIO's unit", patch: "/patches/akatsuki.svg" },
  { label: TATA.label, line: "Three plants' data, from six minutes to under thirty seconds", patch: "/patches/tata-power.svg" },
  { label: TECHWIRE.label, line: "Inventory and ordering, over 1,000 actions a month", patch: "/patches/techwire.svg" },
  { label: SECULINX.label, line: "A smart home startup's site and its API", patch: "/patches/seculinx.svg" },
];
export const ON_MY_OWN: Place[] = [
  { label: QUICK_SEED.label, line: "Fills a database with realistic test data", href: repo("quick-seed") },
  { label: FLOWSQUIRE.label, line: "Sorts your files by rules you write", href: repo("flowsquire") },
  { label: ENV_GUARD.label, line: "Checks a Node app's settings before it starts", href: repo("env-guard") },
  { label: FITAI.label, line: "Turns wearable data into health advice", href: repo("FitAI-backend") },
  { label: DISMAN.label, line: "Sorts emergency calls and sends the nearest team", href: repo("DisMan") },
  { label: DRIFTGUARD.label, line: "Retrains itself when network traffic changes", href: repo("DriftGuard-ETC") },
  { label: RESEARCH.label, line: "Every experiment behind them", href: "#publications" },
  { label: THIS_SITE.label, line: "All of what you're looking at", href: "/log" },
];

/** The skills used at a place, in the order they're listed above. */
export const usedAt = (label: string) => Object.keys(SKILL_USAGE).filter((s) => SKILL_USAGE[s].some((u) => u.label === label));
/** The places a skill was used at, of those listed. */
export const placesOf = (skill: string) => [...AT_WORK, ...ON_MY_OWN].filter((p) => SKILL_USAGE[skill]?.some((u) => u.label === p.label));
