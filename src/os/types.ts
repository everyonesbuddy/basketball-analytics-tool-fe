export type Category = "P1" | "P2" | "PF1" | "PF2" | "PC1" | "PC2";
/** The pacing boundary (older saved reviews may still carry m1 / m2single / m2tiered). */
export type Mode = "b1" | "b2" | "b3" | "b4";
export type Structure = "single" | "multiple";
export type Form = "rigid" | "articulated" | "network";
export type Arrangement = "series" | "distributed" | "recurring-time" | "recurring-place" | "recurring-both";
export type Nature = "animate" | "inanimate";
export type Situation = "zero-sum" | "non-zero-sum" | "mixed";
export type TimeToResult = "short" | "medium" | "long" | "live";

export interface Obstacle {
  text: string;
  kind: "single" | "tiered";
  bounded: boolean | null;
  parallel: boolean | null;
  structure?: Structure | null;
  form?: Form | null;
  arrangement?: Arrangement | null;
  nature?: Nature | null;
  situation?: Situation | null;
  internal?: boolean;
  hasTool?: boolean | null;
  timeToResult?: TimeToResult | null;
  pacing?: Mode | null;
  permutation?: number | null;
}

export interface PacingInfo {
  name: string;
  short: string;
  time: string;
  what: string;
  execution: string;
  expectation: string;
}

export interface Profile {
  probability: string;
  risk: string;
  time: string;
  cost: string;
}

export interface Permutation {
  n: number;
  name: string;
  tag: string;
  profile: Profile;
  what: string;
  advice: string;
}

/** How to run a goal's blocks, from its obstacle. */
export interface Advice {
  label: string | null;
  subGoal: { kind: "prerequisite" | "incremental"; text: string } | null;
  pacing: (PacingInfo & { key: Mode }) | null;
  rule: { key: string; title: string; core: string; tip: string } | null;
  permutations: { n: number; name: string; tag: string; profile: Profile }[];
  chosen: { n: number; name: string } | null;
  timing: string | null;
  classified: boolean;
}
export type Outcome = "progress" | "cleared";

export interface Goal {
  _id: string;
  category: Category;
  title: string;
  outcome: string;
  status: "active" | "completed" | "rolled" | "archived";
  windowStart: string;
  windowEnd: string;
  obstacle: Obstacle;
  percent: number;
  notes: string;
  completedAt?: string | null;
}

export interface GoalLog {
  _id: string;
  goal: string;
  date: string;
  block?: string | null;
  outcome?: Outcome | null;
  /** Older check-ins only. */
  cleared?: boolean;
  note: string;
}

export interface WindowStatus {
  totalDays: number;
  daysLeft: number;
  ended: boolean;
  done: boolean;
  next: { scenario: "early" | "on-time" | "rollover"; text: string } | null;
}

export interface Block {
  start: string;
  end: string;
  label: string;
  goal?: Category;
  review?: boolean;
  note?: string;
  now: boolean;
  past: boolean;
  category: Category | null;
  goalId: string | null;
  goalTitle: string | null;
  mode: Mode | null;
  modeName: string | null;
  reason: string | null;
  tiered: boolean;
  loggedToday: boolean;
  outcomeToday: Outcome | null;
  logIdToday: string | null;
}

export interface Upcoming {
  date: string;
  day: string;
  start: string;
  end: string;
  label: string;
  review: boolean;
  category: Category | null;
  goalId: string | null;
  goalTitle: string | null;
  minutesAway: number;
}

export interface Focus {
  state: "goal" | "review" | "break" | "free" | "off";
  block: Block | null;
  text: string;
  until: string | null;
  next: Upcoming | null;
}

export interface TodayGoal {
  category: Category;
  categoryName: string;
  goal: Goal | null;
  mode: Mode | null;
  modeName: string | null;
  reason: string | null;
  advice: Advice | null;
  window: WindowStatus | null;
  loggedToday: boolean;
  outcomeToday: Outcome | null;
  logIdToday: string | null;
}

export interface Attention {
  kind: "missing" | "early" | "on-time" | "rollover" | "review" | "gift" | "event" | "food";
  to?: string; // where its link goes, when not the usual page
  category?: Category;
  goalId?: string;
  text: string;
}

export interface ModeInfo {
  name: string;
  short: string;
  what: string;
}

export interface Today {
  focus: Focus;
  date: string;
  weekday: string;
  dayType: "v1" | "v2" | "saturday" | "weekend";
  scheduleName: string;
  now: Block | null;
  nextGoalBlock: Block | null;
  blocks: Block[];
  goals: TodayGoal[];
  attention: Attention[];
  quote: string;
  modes: Record<Mode, ModeInfo>;
}

export interface CategoryInfo {
  key: Category;
  name: string;
  group: string;
  months: number;
  about: string;
}

export interface ScheduleBlock {
  start: string;
  end: string;
  label: string;
  goal?: Category;
  review?: boolean;
  note?: string;
}

export interface Framework {
  categories: CategoryInfo[];
  schedules: Record<"v1" | "v2" | "saturday" | "weekend", { name: string; blocks: ScheduleBlock[] }>;
  modes: Record<Mode, ModeInfo>;
  pacing: Record<Mode, PacingInfo>;
  permutations: Permutation[];
  framework: {
    intro: string;
    sequence: string[];
    terms: { term: string; text: string }[];
    obstacles: {
      note: string;
      single: { about: string; forms: { key: Form; name: string; text: string; examples: string }[] };
      multiple: { about: string; arrangements: { key: Arrangement; name: string; text: string; examples: string; subGoal: string }[]; subGoals: string };
      animate: { about: string; situations: { key: Situation; name: string; text: string; examples: string }[] };
      inanimate: string;
      internal: string;
      naming: string;
    };
    stimulus: {
      definition: string;
      single: string;
      multiple: string;
      countNote: string;
      origin: { name: string; text: string }[];
      channels: { name: string; text: string }[];
      functions: { name: string; text: string }[];
      feigned: string;
    };
    causation: { principle: string; clauses: string[]; timing: string; preference: string };
    rules: { key: string; title: string; examples: string; core: string; best: number[]; tip: string }[];
    setup: string[];
    dailyWin: string;
    windowEnd: { when: string; then: string }[];
    weeklyReview: string[];
  };
  quotes: string[];
}

export interface ReviewGoal {
  goalId: string;
  category: Category;
  title: string;
  mode: Mode;
  modeName: string;
  reason: string;
  advice?: Advice | null;
  sessions: number;
  daysWorked: number;
  cleared: boolean;
  ceiling: { hit: boolean; recent?: number; before?: number; sessions?: number };
  window: WindowStatus;
}
