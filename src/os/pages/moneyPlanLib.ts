/** Shared money-plan types and math for the Plan tab and the printed report. */
export type Split = { needs: number; wants: number; savings: number; transfers?: number };
export type PlanPool = { _id: string; name: string; kind: string; balance: number; target: number | null; targetDate: string; monthly: number };
export type PlanData = {
  month: string;
  income: number;
  baseline: {
    months: number;
    from: string;
    to: string;
    income: number;
    needs: number;
    wants: number;
    saved: number;
    left: number;
    transfers: number;
    cash: number;
    pct: Split & { left: number };
    byCategory: Record<string, number>;
    categories: { key: string; label: string; group: "needs" | "wants"; moved: boolean; average: number; months: number[]; top: { name: string; perMonth: number }[] }[];
    perMonth: { month: string; income: number; needs: number; wants: number; saved: number; left: number; fromPools: number; transfers: number; cash: number }[];
    notCounted: { cardPayments: { months: number[]; average: number }; transfersOut: { months: number[]; average: number; top: { name: string; perMonth: number }[] } };
  } | null;
  groups: Record<string, "needs" | "wants">;
  current: { split: Split; shares: Record<string, number>; monthlySavings: number } | null;
  recommended: { split: Split; transfers: number; cushion: number; why: string[]; shares: Record<string, number>; poolWhy: Record<string, string>; emergencyTarget: number | null; cover: number | null } | null;
  mine: { split: Split; shares: Record<string, number> } | null;
  active: { split: Split; shares: Record<string, number>; monthlySavings: number } | null;
  mode: "" | "recommended" | "custom";
  autoFund: boolean;
  autoFundFrom: string;
  limits: Record<string, number>;
  limitTotals: { needs: number; wants: number };
  categories: { key: string; label: string; group: string }[];
  pools: PlanPool[];
};

export const usd = (n: number | null | undefined) => (n === null || n === undefined ? "–" : `${n < 0 ? "-" : ""}$${Math.round(Math.abs(n)).toLocaleString("en-US")}`);
export const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
export const addMonths = (m: string, n: number) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1 + n, 1)).toISOString().slice(0, 7);
};
export const POOL_COLORS = ["#7c3aed", "#0891b2", "#ea580c", "#16a34a", "#db2777", "#ca8a04", "#2563eb", "#64748b"];

/** Monthly dollars per pool from a split and shares. */
export function poolMonthly(income: number, split: Split, shares: Record<string, number>) {
  const total = (split.savings / 100) * income;
  return Object.fromEntries(Object.entries(shares).map(([k, v]) => [k, (total * v) / 100]));
}

/** Each pool's balance month by month: today's balance plus its monthly amount (no interest, returns or spending). */
export function project(pools: PlanPool[], monthly: Record<string, number>, start: string, months = 24) {
  return Array.from({ length: months + 1 }, (_, i) => {
    const row: Record<string, number | string> = { month: monthName(addMonths(start, i)), i };
    let total = 0;
    for (const p of pools) {
      const v = p.balance + (monthly[p._id] || 0) * i;
      row[p._id] = Math.round(v);
      total += v;
    }
    row.total = Math.round(total);
    return row;
  });
}

/** When a pool reaches its target at a monthly amount. */
export function reachBy(p: PlanPool, monthly: number, start: string) {
  if (!p.target) return null;
  if (p.balance >= p.target) return "Reached";
  if (!(monthly > 0)) return "Never at this rate";
  return monthName(addMonths(start, Math.ceil((p.target - p.balance) / monthly)));
}

