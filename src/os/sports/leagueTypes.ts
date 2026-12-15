// NFL fantasy league: settings, rosters and the matchup report (see the backend's utils/os/fantasyLeague).

export type Slot = "QB" | "RB" | "WR" | "TE" | "FLEX" | "DST" | "K" | "BE" | "IR";
export const SLOTS: Slot[] = ["QB", "RB", "WR", "TE", "FLEX", "DST", "K", "BE", "IR"];
export const STARTING: Slot[] = ["QB", "RB", "WR", "TE", "FLEX", "DST", "K"];
export const POSITIONS = ["QB", "RB", "WR", "TE", "DST", "K"] as const;
export const FLEX_OK = ["RB", "WR", "TE"];

export type RosterPlayer = { playerId: number; name: string; position: string; proTeam: string; slot: Slot };
export type Status = "in" | "bubble" | "out";
export type Team = {
  _id: string;
  name: string;
  mine: boolean;
  eliminated?: boolean;
  wins?: number;
  losses?: number;
  ties?: number;
  pointsFor?: number; // points scored: breaks ties
  status?: Status | null; // set by you; empty = worked out from the standings
  players: RosterPlayer[];
};
export type StandingRow = { teamId: string; name: string; mine: boolean; wins: number; losses: number; ties: number; pointsFor?: number; rank: number; record: string; auto: Status | null; status: Status | null; gamesBehind: number };

export type League = {
  _id: string;
  name: string;
  platform: string;
  teamCount: number;
  scoringId: 1 | 3 | 4;
  scoringType: string;
  slots: Partial<Record<Slot, number>>;
  maxes: Partial<Record<string, number>>;
  regularSeasonWeeks: number;
  playoffTeams: number;
  playoffRounds: number[];
  tradeDeadline: string | null;
  standingsWeek?: number | null;
  rules: string[];
  teams: Team[];
  schedule: { week: number; teamId: string; myScore?: number | null; theirScore?: number | null }[];
};

export type LeagueView = {
  league: League;
  problems: Record<string, string[]>;
  currentWeek: number | null;
  projections?: Record<string, Projection>; // this week's, by player id
  slotLabels: Record<Slot, string>;
  scoring: Record<string, string>;
};

export type Projection = { points: number; source: "week" | "bye" | "out" | "recent" | "season" | "none"; bye?: boolean; byeWeek?: number; injury?: string; injuryLabel?: string };

export type FoundPlayer = { playerId: number; name: string; position: string; proTeam: string; ownershipPct: number | null; onTeam: string | null; week: Projection };

export type Brief = { playerId: number; name: string; position: string; team: string; points: number | null; source: string; injury: string | null; noGame: boolean; byeWeeks?: number[]; slot: string };

export type Rank = { rank: number; points: number; of: number; avg: number };

export type Side = {
  teamId: string;
  name: string;
  total: number;
  starters: { slot: Slot; player: Brief | null }[];
  bench: Brief[];
  ir: Brief[];
  ranks: Record<string, Rank>;
  strong: (Rank & { position: string })[];
  weak: (Rank & { position: string })[];
  flags: { kind: string; text: string }[];
};

export type Moves = { moves: { start: Brief; sit: Brief | null; gain: number; why: string | null; at?: string }[]; gain: number; best?: number; current?: number; note?: string };

export type WeekPlan = {
  week: number;
  current: boolean;
  played: boolean;
  // A played week's final score once you've entered it (it replaces the projection in the round total).
  final?: { mine: number; theirs: number } | null;
  needsScore?: boolean;
  mine: { total: number; starters: { slot: Slot; player: Brief | null }[]; flags: { kind: string; text: string }[] };
  theirs: { total: number; starters: { slot: Slot; player: Brief | null }[] };
  moves: Moves;
};

export type Claim = {
  order: number;
  position: string;
  add: { playerId: number; name: string; points: number | null };
  drop: string | null;
  backup: boolean;
  chance: "yours" | "likely" | "contested" | "long shot";
  rivals: { team: string; priority: number; status: string | null; why: string }[];
};
export type Report = {
  waivers?: { myPriority: number | null; of: number; ahead: { team: string; priority: number; status: string | null }[]; claims: Claim[]; needsStandings?: boolean; text: string; tips: string[] } | null;
  standings?: { week: number | null; stale: boolean; rows: StandingRow[]; them: StandingRow | null };
  week: number;
  weeks: number[];
  label: string;
  phase: string;
  projectionsFrom: string;
  mine: Side;
  theirs: Side;
  chance: number;
  margin: number;
  // A two-week playoff round: each week's best lineup, its changes and both totals (the round total adds them up).
  byWeek?: WeekPlan[] | null;
  // A two-week round: final scores so far, the lead they make, and played weeks still missing a score.
  round?: { finals: { week: number; mine: number; theirs: number }[]; lead: number; toPlay: number[]; projDiff: number; missing: number[] } | null;
  edges: { slot: Slot; mine: Brief | null; theirs: Brief | null; diff: number; edge: "mine" | "theirs" | "even" }[];
  moves: Moves;
  adds: { position: string; replace: Brief | null; options: (Brief & { gain: number; ownershipPct: number | null })[]; drop?: Drop | null }[];
  trades: { position: string; team: string; teamId: string; eliminated?: boolean; status?: Status | null; note?: string; get: Brief; give: Brief | null; replaces: Brief | null; gain: number }[];
  tradeDeadline: string | null;
  deadlinePassed: boolean;
  ideas: string[];
  improve?: {
    // The week's roster moves as one list: each pickup with its own drop.
    weekPlan?: {
      week: number | null;
      text: string;
      steps: { kind: "start" | "add" | "swap"; text: string; add?: string; drop?: string | null; week?: number | null }[];
      notes: string[];
    } | null;
    gameStrong?: { position: string; text: string }[];
    strong?: { position: string; rank: number; of: number; points: number; avg: number; lead: number; starters: string[]; text: string; chip: (Brief & { perGame: number }) | null }[];
    opponent?: string;
    game: {
      kind: "lineup" | "add";
      position: string;
      week?: number | null;
      text: string;
      options: (Brief & { gain: number; ownershipPct: number | null })[];
      trades?: { team: string; teamId: string; eliminated: boolean; player: Brief & { perGame: number | null } }[];
    }[];
    league: {
      position: string;
      rank: number;
      of: number;
      points: number;
      avg: number;
      gap: number;
      text: string;
      replace: (Brief & { perGame: number }) | null;
      freeAgents: (Brief & { perGame: number; gain: number })[];
      trades: { team: string; teamId: string; eliminated?: boolean; player: Brief & { perGame: number }; gain: number }[];
    }[];
    tradeNote: string;
    plan?: RosterPlan;
  };
  league: { teamId: string; name: string; mine: boolean; total: number; players: number }[];
};

// Who to drop for a pickup: an open roster spot, or a player from the cut list.
export type Drop = (Partial<PlanPlayer> & { none?: boolean; text: string }) | null;

export type Stance = "untouchable" | "upgrade" | "cover" | "offers" | "package" | "swap" | "stream" | "ir" | "out";

export type PlanPlayer = Brief & {
  perGame: number;
  why: string;
  teams?: string[];
  ownershipPct?: number | null;
  trade?: string;
  best?: boolean;
  stance?: Stance;
  stanceLabel?: string;
  context?: string; // his position's standing in your league
  tradeNote?: string | null; // set while trades are closed: how to use him when they open
  lineupSlot?: Slot | null;
};

// A clear upgrade on waivers: one free agent for one of your players.
export type Swap = { drop: Brief & { perGame: number }; add: Brief & { perGame: number }; gain: number; text: string };

// Your roster for the rest of the season: keep, trade chips, upgrade swaps, and who goes first if you need a spot.
export type RosterPlan = { swaps: Swap[]; untouchable?: PlanPlayer[]; core: PlanPlayer[]; depth: PlanPlayer[]; chips: PlanPlayer[]; droppable: PlanPlayer[]; dropOrder: PlanPlayer[]; keep: PlanPlayer[]; openSpots: number; tradesOpen?: boolean; groups?: { starters: PlanPlayer[]; bench: PlanPlayer[]; ir: PlanPlayer[] } };
