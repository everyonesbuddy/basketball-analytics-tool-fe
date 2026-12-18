export type Category = "P1" | "P2" | "PF1" | "PF2" | "PC1" | "PC2";
export type Mode = "m1" | "m2single" | "m2tiered";
export type Outcome = "progress" | "cleared";

export interface Goal {
  _id: string;
  category: Category;
  title: string;
  outcome: string;
  status: "active" | "completed" | "rolled" | "archived";
  windowStart: string;
  windowEnd: string;
  obstacle: {
    text: string;
    kind: "single" | "tiered";
    bounded: boolean | null;
    parallel: boolean | null;
    structure?: "single" | "multiple" | null;
    nature?: "animate" | "inanimate" | null;
    timeToResult?: "short" | "medium" | "long" | "live" | null;
    hasTool?: boolean | null;
  };
  percent: number;
  notes: string;
  completedAt?: string | null;
}

/** A goal's execution pointers, from its toggles. */
export interface Pointers {
  target: string;
  causation: string;
  pacing: string | null;
  tool: string | null;
  tag: string | null;
}

export type ReviewStatus = "on-track" | "stalled" | "cleared";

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
  pointers: Pointers | null;
  daysLeft: number | null;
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
  /** Goals alternate: true when this category has a block on today's schedule. */
  scheduledToday: boolean;
  /** "Every weekday", "Mon, Wed, Fri" or "Tue, Thu". */
  days: string;
  pointers: Pointers | null;
  goal: Goal | null;
  mode: Mode | null;
  modeName: string | null;
  reason: string | null;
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
  framework: {
    title: string;
    sub: string;
    sequence: string[];
    coreRule: string;
    quickPicker: { name: string; path: string; text: string }[];
    pacingNote: string;
    pacing: { name: string; when: string; text: string }[];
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
  days: string;
  pointers: Pointers | null;
  sessions: number;
  daysWorked: number;
  cleared: boolean;
  ceiling: { hit: boolean; recent?: number; before?: number; sessions?: number };
  window: WindowStatus;
}
