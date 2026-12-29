import { CartesianGrid, Legend, Line, LineChart, XAxis, YAxis } from "recharts";
import os from "../api";
import { ErrorNote, Loading } from "../Bits";
import { useLoad } from "../useLoad";
import { PoolTable, SplitBar } from "./MoneyPlan";
import { POOL_COLORS, poolMonthly, project, usd, type PlanData } from "./moneyPlanLib";

/**
 * A one-stop printable report of where your money stands: this month, the
 * plan, every pool, the budget, and 12 months of history. Print it or save it
 * as a PDF from the browser's print dialog.
 */

type Hist = { month: string; label: string; income: number; spent: number; saved: number; fromPools: number; net: number; byCategory: Record<string, number>; incomeSources: { name: string; amount: number }[] };
type Overview = {
  month: string;
  summary: Hist;
  plan: { expected: number | null; poolMonthly: number; left: number | null };
  budget: { limits: Record<string, number> };
  categories: { key: string; label: string; group: string }[];
  pools: { _id: string; name: string; kind: string; monthly: number; target: number | null; targetDate: string; state: { balance: number; fundedThisMonth: number; spentTotal: number; fundedTotal: number } }[];
  poolTotal: number;
  balances: { cash: number; savings: number; credit: number; loans: number; investments: number; netWorth: number };
  history: Hist[];
};

export default function MoneyReport() {
  const ov = useLoad(() => os.get("/money/overview").then((r) => r.data as Overview));
  const plan = useLoad(() => os.get("/money/plan").then((r) => r.data as PlanData));
  if (ov.error || plan.error) return <ErrorNote text={ov.error || plan.error || ""} />;
  if (!ov.data || !plan.data) return <Loading />;
  const o = ov.data;
  const p = plan.data;
  const split = p.active?.split || p.recommended?.split || null;
  const shares = p.active?.shares || p.recommended?.shares || {};
  const monthly = split ? poolMonthly(p.income, split, shares) : {};
  const proj = project(p.pools, monthly, p.month, 24).filter((_, i) => i % 3 === 0);
  const label = (k: string) => o.categories.find((c) => c.key === k)?.label || k;
  const spendCats = o.categories.filter((c) => ["needs", "wants", "debt"].includes(c.group) && (o.summary.byCategory[c.key] || o.budget.limits[c.key]));
  const made = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const last12 = o.history;
  const totals = last12.reduce((a, h) => ({ income: a.income + h.income, spent: a.spent + h.spent, saved: a.saved + h.saved }), { income: 0, spent: 0, saved: 0 });

  return (
    <div className="os-mo-report">
      <div className="no-print os-row" style={{ gap: 8, marginBottom: 12 }}>
        <button className="os-btn os-btn--primary" onClick={() => window.print()}>
          Print or save as PDF
        </button>
        <span className="os-small os-muted">In the print window, pick "Save as PDF" as the printer to get a file you can share.</span>
      </div>

      <header className="os-mo-report__head">
        <h1>Money report</h1>
        <p>
          {o.history[o.history.length - 1].label} · made {made}
        </p>
      </header>

      <section>
        <h2>Where things stand</h2>
        <div className="os-mo-report__tiles">
          <div>
            <span>Net worth</span>
            <strong>{usd(o.balances.netWorth)}</strong>
          </div>
          <div>
            <span>Cash</span>
            <strong>{usd(o.balances.cash)}</strong>
          </div>
          <div>
            <span>Savings accounts</span>
            <strong>{usd(o.balances.savings)}</strong>
          </div>
          <div>
            <span>Investments</span>
            <strong>{usd(o.balances.investments)}</strong>
          </div>
          <div>
            <span>Cards &amp; loans owed</span>
            <strong>{usd(o.balances.credit + o.balances.loans)}</strong>
          </div>
          <div>
            <span>In savings pools</span>
            <strong>{usd(o.poolTotal)}</strong>
          </div>
        </div>
        <p>
          This month so far: {usd(o.summary.income)} in, {usd(o.summary.spent)} spent, {usd(o.summary.saved)} moved to savings
          {o.plan.left !== null ? `; ${usd(o.plan.left)} left to spend after pools` : ""}.
        </p>
      </section>

      {split && (
        <section>
          <h2>The plan</h2>
          <p>
            {p.mode === "custom" ? "Our own percentages" : "Following the recommendation"}, planned on {usd(p.income)} a month of income.
            {p.autoFund ? " Transfers to savings are split across the pools automatically." : ""}
          </p>
          {p.current && <SplitBar
              split={{ ...p.current.split, transfers: p.baseline?.pct.transfers }}
              income={p.baseline?.income || p.income}
              dollars={p.baseline ? { needs: p.baseline.needs, wants: p.baseline.wants, savings: p.baseline.saved, transfers: p.baseline.transfers, left: p.baseline.cash } : undefined}
              label={`What we did (last ${p.baseline?.months} months)`}
            />}
          <SplitBar split={{ ...split, transfers: p.active ? undefined : p.recommended?.transfers }} income={p.income} label="The plan" />
        </section>
      )}

      {p.pools.length > 0 && (
        <section>
          <h2>Savings pools</h2>
          <table className="os-mo-report__table">
            <thead>
              <tr>
                <th>Pool</th>
                <th>Balance</th>
                <th>Each month</th>
                <th>Target</th>
                <th>Put in so far</th>
                <th>Spent from it</th>
              </tr>
            </thead>
            <tbody>
              {o.pools.map((x) => (
                <tr key={x._id}>
                  <td>{x.name}</td>
                  <td>{usd(x.state.balance)}</td>
                  <td>{usd(x.monthly)}</td>
                  <td>{x.target ? `${usd(x.target)}${x.targetDate ? ` by ${x.targetDate}` : ""}` : "–"}</td>
                  <td>{usd(x.state.fundedTotal)}</td>
                  <td>{usd(x.state.spentTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {split && (
            <>
              <h3>Over the next 2 years at the plan's amounts</h3>
              <LineChart width={680} height={220} data={proj} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e5e7eb" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} width={44} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {p.pools.map((x, i) => (
                  <Line key={x._id} dataKey={x._id} name={x.name} stroke={POOL_COLORS[i % POOL_COLORS.length]} strokeWidth={2} dot={false} isAnimationActive={false} />
                ))}
              </LineChart>
              <PoolTable pools={p.pools} scenarios={[{ key: "plan", name: "The plan", monthly }]} start={p.month} />
              <p className="os-mo-report__note">Projections don't count interest, investment returns or spending from the pools.</p>
            </>
          )}
        </section>
      )}

      <section>
        <h2>Budget this month</h2>
        <table className="os-mo-report__table">
          <thead>
            <tr>
              <th>Category</th>
              <th>Spent</th>
              <th>Limit</th>
              <th>Left</th>
            </tr>
          </thead>
          <tbody>
            {spendCats.map((c) => {
              const s = o.summary.byCategory[c.key] || 0;
              const l = o.budget.limits[c.key];
              return (
                <tr key={c.key}>
                  <td>{label(c.key)}</td>
                  <td>{usd(s)}</td>
                  <td>{l ? usd(l) : "–"}</td>
                  <td className={l && s > l ? "os-bad" : ""}>{l ? usd(l - s) : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section>
        <h2>Last 12 months</h2>
        <p>
          {usd(totals.income)} came in, {usd(totals.spent)} was spent and {usd(totals.saved)} moved to savings: about {usd(totals.income / 12)} / {usd(totals.spent / 12)} / {usd(totals.saved / 12)} a month.
        </p>
        <table className="os-mo-report__table">
          <thead>
            <tr>
              <th>Month</th>
              <th>Income</th>
              <th>Spent</th>
              <th>To savings</th>
              <th>Left over</th>
            </tr>
          </thead>
          <tbody>
            {[...last12].reverse().map((h) => (
              <tr key={h.month}>
                <td>{h.label}</td>
                <td>{usd(h.income)}</td>
                <td>{usd(h.spent)}</td>
                <td>{usd(h.saved)}</td>
                <td className={h.net < 0 ? "os-bad" : ""}>{usd(h.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {p.baseline && (
          <>
            <h3>Average month by category (last {p.baseline.months} months)</h3>
            <table className="os-mo-report__table">
              <tbody>
                {Object.entries(p.baseline.byCategory)
                  .sort((a, b) => b[1] - a[1])
                  .map(([k, v]) => (
                    <tr key={k}>
                      <td>{label(k)}</td>
                      <td>{usd(v)}</td>
                      <td>{Math.round((v / p.baseline!.income) * 100)}% of income</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </>
        )}
      </section>
      <p className="os-mo-report__note">From bank data synced through Plaid. A planning summary, not financial advice.</p>
    </div>
  );
}
