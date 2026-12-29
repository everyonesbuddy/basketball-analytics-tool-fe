import { useState, type ReactNode } from "react";
import { Area, AreaChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import os, { errorText } from "../api";
import { Card, ErrorNote, Loading } from "../Bits";
import { useLoad } from "../useLoad";
import { POOL_COLORS, monthName, poolMonthly, project, reachBy, usd, type PlanData, type PlanPool, type Split } from "./moneyPlanLib";

/**
 * The money plan: how income splits between needs, wants and savings, and how
 * savings split across the pools. Shows what you do now, what I'd recommend
 * from your history, and your own percentages, with charts of where each
 * leaves your pools; and turns on filling the pools from real transfers.
 */

const SPLIT_COLORS = { needs: "#475569", wants: "#f59e0b", savings: "#7c3aed", transfers: "#0ea5e9", left: "#cbd5e1" };
const SPLIT_NAMES = { needs: "Needs", wants: "Wants", savings: "Savings", transfers: "Transfers out", left: "Left in checking" };
type Part = keyof typeof SPLIT_COLORS;

export function SplitBar({ split, income, label, dollars }: { split: Split; income: number; label?: string; dollars?: Partial<Record<Part, number>> }) {
  const t = split.transfers || 0;
  const left = 100 - split.needs - split.wants - split.savings - t;
  const parts: [Part, number][] = [
    ["needs", split.needs],
    ["wants", split.wants],
    ["savings", split.savings],
    ...(t > 0 ? ([["transfers", t]] as [Part, number][]) : []),
    ...(left !== 0 ? ([["left", left]] as [Part, number][]) : []),
  ];
  return (
    <div className="os-mo-split">
      {label && <span className="os-small os-muted">{label}</span>}
      <div className="os-mo-split__bar">
        {parts.map(([k, v]) =>
          v > 0 ? (
            <span key={k} style={{ width: `${v}%`, background: SPLIT_COLORS[k] }} title={`${SPLIT_NAMES[k]} ${v}%`}>
              {v >= 8 ? `${v}%` : ""}
            </span>
          ) : null,
        )}
      </div>
      <div className="os-mo-split__legend">
        {parts.map(([k, v]) => {
          const dollarsOf = dollars?.[k] ?? (v / 100) * income;
          const short = k === "left" && dollarsOf < 0;
          return (
            <span key={k} className={short ? "os-bad" : ""}>
              <i style={{ background: SPLIT_COLORS[k] }} />
              {short ? "Out of your balance" : SPLIT_NAMES[k]} <strong>{Math.abs(v)}%</strong> <span className={short ? "" : "os-muted"}>{usd(Math.abs(dollarsOf))}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Each pool's share of the savings, in percent and dollars a month. */
export function PoolSplit({ pools, shares, monthly }: { pools: PlanPool[]; shares: Record<string, number>; monthly: number }) {
  if (!pools.length) return null;
  return (
    <ul className="os-mo-poolsplit">
      {pools.map((p, i) => (
        <li key={p._id}>
          <span>
            <i className="os-mo-dot" style={{ background: POOL_COLORS[i % POOL_COLORS.length] }} />
            {p.name}
          </span>
          <span>
            <strong>{shares[p._id] || 0}%</strong> <span className="os-muted">{usd((monthly * (shares[p._id] || 0)) / 100)}/mo</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function MoneyPlan({ onSaved }: { onSaved: () => void }) {
  const plan = useLoad(() => os.get("/money/plan").then((r) => r.data as PlanData));
  if (plan.error) return <ErrorNote text={plan.error} />;
  if (!plan.data) return <Loading />;
  return (
    <PlanBody
      d={plan.data}
      onSaved={() => {
        plan.reload();
        onSaved();
      }}
    />
  );
}

function PlanBody({ d, onSaved }: { d: PlanData; onSaved: () => void }) {
  const rec = d.recommended;
  // Your own percentages start from your saved plan, else from what you do now.
  const start = d.mine || (d.current ? { split: d.current.split, shares: d.current.shares } : rec ? { split: rec.split, shares: rec.shares } : null);
  const [touched, setTouched] = useState(false);
  const showMine = !!d.mine || touched;
  const [split, setSplit] = useState<Split>(start?.split || { needs: 50, wants: 30, savings: 20 });
  const [shares, setShares] = useState<Record<string, number>>(() => Object.fromEntries(d.pools.map((p) => [p._id, start?.shares[p._id] ?? 0])));
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [from, setFrom] = useState(d.autoFundFrom || `${d.month}-01`);

  const shareTotal = Object.values(shares).reduce((a, b) => a + b, 0);
  const left = 100 - split.needs - split.wants - split.savings;
  const scenarios = (() => {
    const out: { key: string; name: string; color: string; monthly: Record<string, number> }[] = [];
    if (d.current) out.push({ key: "current", name: "What you do now", color: "#94a3b8", monthly: Object.fromEntries(Object.entries(d.current.shares).map(([k, v]) => [k, (d.current!.monthlySavings * v) / 100])) });
    if (rec) out.push({ key: "rec", name: "My recommendation", color: "#7c3aed", monthly: poolMonthly(d.income, rec.split, rec.shares) });
    if (showMine) out.push({ key: "mine", name: "Your percentages", color: "#ea580c", monthly: poolMonthly(d.income, split, shares) });
    return out;
  })();
  const per = scenarios.map((s) => project(d.pools, s.monthly, d.month));
  const lines = per[0].map((row, i) => Object.fromEntries([["month", row.month], ...scenarios.map((s, j) => [s.key, per[j][i].total])]));
  const [stackOf, setStackOf] = useState<"rec" | "mine" | "current">(d.mode === "custom" ? "mine" : "rec");
  const stackScenario = scenarios.find((s) => s.key === stackOf) || scenarios.find((s) => s.key === "rec") || scenarios[0];
  const stack = project(d.pools, stackScenario.monthly, d.month);

  const save = async (body: Record<string, unknown>, done: string) => {
    setBusy(true);
    try {
      await os.put("/money/plan", body);
      setMsg(done);
      onSaved();
    } catch (err) {
      setMsg(errorText(err, "Couldn't save."));
    } finally {
      setBusy(false);
    }
  };
  const evenOut = () => {
    if (shareTotal <= 0) return;
    const keys = Object.keys(shares);
    const scaled = keys.map((k) => ({ k, v: (shares[k] / shareTotal) * 100 }));
    const out = Object.fromEntries(scaled.map((x) => [x.k, Math.floor(x.v)]));
    let rest = 100 - Object.values(out).reduce((a, b) => a + b, 0);
    for (const x of scaled.sort((a, b) => b.v - Math.floor(b.v) - (a.v - Math.floor(a.v)))) if (rest-- > 0) out[x.k] += 1;
    setShares(out);
  };
  const planWants = ((d.active?.split.wants ?? split.wants) / 100) * d.income;
  const planNeeds = ((d.active?.split.needs ?? split.needs) / 100) * d.income;
  const fitWants = async () => {
    const wantsKeys = d.categories.filter((c) => c.group === "wants").map((c) => c.key);
    const cur = wantsKeys.reduce((s, k) => s + (d.limits[k] || 0), 0);
    const base = cur > 0 ? Object.fromEntries(wantsKeys.map((k) => [k, d.limits[k] || 0])) : Object.fromEntries(wantsKeys.map((k) => [k, d.baseline?.byCategory[k] || 0]));
    const baseTotal = Object.values(base).reduce((a, b) => a + b, 0);
    if (!baseTotal) return;
    const limits: Record<string, number> = { ...d.limits };
    for (const k of wantsKeys) if (base[k]) limits[k] = Math.max(10, Math.floor(((base[k] / baseTotal) * planWants) / 10) * 10);
    await os.put("/money/budget", { limits });
    setMsg("Wants limits now fit the plan.");
    onSaved();
  };

  if (!d.baseline || !rec)
    return (
      <Card title="Your plan">
        <p className="os-small">I need at least one full month of income and spending from your banks to suggest a split. Check back after this month ends, or set your own percentages below.</p>
      </Card>
    );

  return (
    <>
      <Card
        title="How your income should split"
        sub={`From your last ${d.baseline.months} full months (${monthName(d.baseline.from)} – ${monthName(d.baseline.to)}): about ${usd(d.baseline.income)} a month coming in. Planned on ${usd(d.income)} a month.`}
        accent="#7c3aed"
      >
        <div className="os-mo-compare">
          <div>
            <h4>What you do now</h4>
            <SplitBar
              split={{ ...d.current!.split, transfers: d.baseline.pct.transfers }}
              income={d.baseline.income}
              dollars={{ needs: d.baseline.needs, wants: d.baseline.wants, savings: d.baseline.saved, transfers: d.baseline.transfers, left: d.baseline.cash }}
            />
            <p className={`os-small os-flat ${d.baseline.cash < 0 ? "os-bad" : "os-muted"}`}>
              {d.baseline.cash < 0
                ? `More goes out than comes in: about ${usd(-d.baseline.cash)} a month comes out of your existing balance.`
                : `About ${usd(d.baseline.cash)} a month stays in checking without a job.`}
            </p>
            <PoolSplit pools={d.pools} shares={d.current!.shares} monthly={d.baseline.saved} />
          </div>
          <div className={d.mode === "recommended" ? "is-active" : ""}>
            <h4>
              My recommendation {d.mode === "recommended" && <span className="os-tag">In use</span>}
            </h4>
            <SplitBar split={{ ...rec.split, transfers: rec.transfers }} income={d.income} />
            <p className="os-small os-muted os-flat">{usd((rec.split.savings / 100) * d.income)} a month into your pools:</p>
            <PoolSplit pools={d.pools} shares={rec.shares} monthly={(rec.split.savings / 100) * d.income} />
          </div>
          <div className={d.mode === "custom" ? "is-active" : ""}>
            <h4>
              Your percentages {d.mode === "custom" && <span className="os-tag">In use</span>}
            </h4>
            {showMine ? (
              <>
                <SplitBar split={split} income={d.income} />
                <p className="os-small os-muted os-flat">
                  {usd((split.savings / 100) * d.income)} a month into your pools{!d.mine ? " (not saved yet)" : ""}:
                </p>
                <PoolSplit pools={d.pools} shares={shares} monthly={(split.savings / 100) * d.income} />
              </>
            ) : (
              <p className="os-small os-muted os-flat">Not set. Move the sliders below to try your own split (they start from what you do now), or copy my recommendation and adjust it.</p>
            )}
          </div>
        </div>
        <ul className="os-mo-why">
          {rec.why.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
        <div className="os-row" style={{ gap: 8, flexWrap: "wrap" }}>
          <button className="os-btn os-btn--primary" disabled={busy || d.mode === "recommended"} onClick={() => save({ mode: "recommended" }, "Following the recommendation. It updates itself as your pools fill.")}>
            {d.mode === "recommended" ? "Following my recommendation" : "Use my recommendation"}
          </button>
          <button
            className="os-btn"
            onClick={() => {
              setSplit(rec.split);
              setShares(Object.fromEntries(d.pools.map((p) => [p._id, rec.shares[p._id] ?? 0])));
              setTouched(true);
            }}
          >
            Copy it into your percentages
          </button>
        </div>
        {msg && <p className="os-small">{msg}</p>}
      </Card>

      <Breakdown d={d} onSaved={onSaved} />

      <Card title="Your percentages" sub={d.mine ? "Your saved split. Move these to change it; the charts below update as you go." : "Starts from what you do now. Move these to try your own plan; the charts below update as you go. Save to put it in use."}>
        <div className="os-mo-sliders">
          {(["needs", "wants", "savings"] as const).map((k) => (
            <label key={k}>
              <span>
                {k[0].toUpperCase() + k.slice(1)} <strong>{split[k]}%</strong> <span className="os-muted">{usd((split[k] / 100) * d.income)}</span>
                {k === "needs" && <span className="os-muted os-small"> · now {d.baseline!.pct.needs}%</span>}
                {k === "wants" && <span className="os-muted os-small"> · now {d.baseline!.pct.wants}%</span>}
              </span>
              <input type="range" min={0} max={100} value={split[k]} onChange={(e) => {
                  setSplit({ ...split, [k]: Number(e.target.value) });
                  setTouched(true);
                }} />
            </label>
          ))}
        </div>
        <p className={`os-small ${left < 0 ? "os-bad" : "os-muted"}`}>{left < 0
            ? `That's ${-left}% more than your income. Bring one down.`
            : `${left}% (${usd((left / 100) * d.income)}) left over${d.baseline!.transfers > 0 ? `. Transfers out average ${d.baseline!.pct.transfers}% (${usd(d.baseline!.transfers)}) a month, so leave at least that much until they're labeled` : " as a cushion"}.`}</p>
        {d.pools.length > 0 && (
          <>
            <h4 className="os-mo-h4">Savings split across pools</h4>
            <div className="os-mo-sliders">
              {d.pools.map((p, i) => (
                <label key={p._id}>
                  <span>
                    <i className="os-mo-dot" style={{ background: POOL_COLORS[i % POOL_COLORS.length] }} />
                    {p.name} <strong>{shares[p._id] || 0}%</strong> <span className="os-muted">{usd(poolMonthly(d.income, split, shares)[p._id])}/mo</span>
                    <span className="os-muted os-small"> · recommended {rec.shares[p._id] ?? 0}%</span>
                  </span>
                  <input type="range" min={0} max={100} value={shares[p._id] || 0} onChange={(e) => {
                      setShares({ ...shares, [p._id]: Number(e.target.value) });
                      setTouched(true);
                    }} />
                  {rec.poolWhy[p._id] && <small className="os-muted">{rec.poolWhy[p._id]}</small>}
                </label>
              ))}
            </div>
            <p className={`os-small ${shareTotal !== 100 ? "os-bad" : "os-muted"}`}>
              Pools add up to {shareTotal}%.{" "}
              {shareTotal !== 100 && shareTotal > 0 && (
                <button className="os-link" onClick={evenOut}>
                  Scale to 100%
                </button>
              )}
            </p>
          </>
        )}
        <button className="os-btn os-btn--primary" disabled={busy || left < 0 || (d.pools.length > 0 && shareTotal !== 100)} onClick={() => save({ mode: "custom", split, shares }, "Your percentages are in use.")}>
          Use my percentages
        </button>
      </Card>

      {d.pools.length > 0 && (
        <>
          <Card title="Where each plan leaves your pools" sub="Total in all pools over the next 2 years. Doesn't count interest, investment returns, or money you spend from the pools.">
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer>
                <LineChart data={lines} margin={{ top: 8, right: 28, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#eef2f7" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} interval={5} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} width={48} />
                  <Tooltip formatter={(v) => usd(Number(v))} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {/* Yours is drawn wide and light underneath, so it still shows when it matches the recommendation. */}
                  {[...scenarios].reverse().map((s) => (
                    <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={s.key === "mine" ? 6 : s.key === "current" ? 2 : 2.5} strokeOpacity={s.key === "mine" ? 0.45 : 1} strokeDasharray={s.key === "current" ? "5 4" : undefined} dot={false} isAnimationActive={false} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <PoolTable pools={d.pools} scenarios={scenarios} start={d.month} />
          </Card>

          <Card
            title="Each pool, month by month"
            right={
              <select className="os-input os-input--small" value={stackOf} onChange={(e) => setStackOf(e.target.value as typeof stackOf)} aria-label="Plan to show">
                {scenarios.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.name}
                  </option>
                ))}
              </select>
            }
          >
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer>
                <AreaChart data={stack} margin={{ top: 8, right: 28, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#eef2f7" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} interval={5} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} width={48} />
                  <Tooltip formatter={(v) => usd(Number(v))} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {d.pools.map((p, i) => (
                    <Area key={p._id} type="monotone" dataKey={p._id} name={p.name} stackId="1" stroke={POOL_COLORS[i % POOL_COLORS.length]} fill={POOL_COLORS[i % POOL_COLORS.length]} fillOpacity={0.55} isAnimationActive={false} />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}

      <Card title="Fill the pools automatically" sub="When money moves from checking to savings, or into one of your own savings or investing accounts, it's split across the pools by the plan's percentages. No need to mark anything funded.">
        <div className="os-row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <label className="os-small">
            Count transfers from <input className="os-input os-input--small" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          {d.autoFund ? (
            <>
              <span className="os-tag">On</span>
              {from !== d.autoFundFrom && (
                <button className="os-btn os-btn--small" disabled={busy} onClick={() => save({ autoFundFrom: from }, "Start date changed.")}>
                  Save date
                </button>
              )}
              <button className="os-btn os-btn--small" disabled={busy} onClick={() => save({ autoFund: false }, "Auto-split is off. What it already split stays in the pools.")}>
                Turn off
              </button>
            </>
          ) : (
            <button className="os-btn os-btn--small os-btn--primary" disabled={busy || !d.mode} onClick={() => save({ autoFund: true, autoFundFrom: from }, "Auto-split is on.")}>
              Turn on
            </button>
          )}
        </div>
        {!d.mode && <p className="os-small os-muted">Pick a plan above first, so it knows how to split.</p>}
        <p className="os-small os-muted">If you already marked a month funded by hand, start from the next month so it isn't counted twice. A transfer you re-label as something else takes its split back out.</p>
      </Card>

      {d.active && (
        <Card title="Does your budget fit the plan?">
          <ul className="os-mo-list">
            <li>
              <span>Needs: your category limits</span>
              <span>
                <strong>{usd(d.limitTotals.needs)}</strong> <span className="os-muted os-small">plan gives {usd(planNeeds)}</span>
              </span>
            </li>
            <li>
              <span>Wants: your category limits</span>
              <span>
                <strong className={d.limitTotals.wants > planWants + 5 ? "os-bad" : ""}>{usd(d.limitTotals.wants)}</strong> <span className="os-muted os-small">plan gives {usd(planWants)}</span>
              </span>
            </li>
          </ul>
          {Math.abs(d.limitTotals.wants - planWants) > 10 && (
            <button className="os-btn os-btn--small" onClick={fitWants}>
              Fit my wants limits to {usd(planWants)}
            </button>
          )}
        </Card>
      )}
    </>
  );
}

export function PoolTable({ pools, scenarios, start }: { pools: PlanPool[]; scenarios: { key: string; name: string; monthly: Record<string, number> }[]; start: string }) {
  return (
    <div className="os-tr-tablewrap">
      <table className="os-table os-table--wide">
        <thead>
          <tr>
            <th>Pool</th>
            <th className="os-num">Now</th>
            {scenarios.map((s) => (
              <th key={s.key} className="os-num">
                {s.name}
                <br />
                <span className="os-muted">a month · in 1 year</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pools.map((p) => (
            <tr key={p._id}>
              <td>
                {p.name}
                {p.target ? <div className="os-small os-muted">target {usd(p.target)}{p.targetDate ? ` by ${monthName(p.targetDate)}` : ""}</div> : null}
              </td>
              <td className="os-num">{usd(p.balance)}</td>
              {scenarios.map((s) => {
                const m = s.monthly[p._id] || 0;
                const r = reachBy(p, m, start);
                return (
                  <td key={s.key} className="os-num">
                    {usd(m)} · {usd(p.balance + m * 12)}
                    {r && <div className="os-small os-muted">target: {r}</div>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * What's in needs, wants, savings and unplanned, category by category and
 * month by month, with where the money went; and what isn't counted at all.
 * Any category can be moved between needs and wants.
 */
function Breakdown({ d, onSaved }: { d: PlanData; onSaved: () => void }) {
  const b = d.baseline!;
  const [msg, setMsg] = useState("");
  const [open, setOpen] = useState<string>("");
  const move = async (key: string, group: "needs" | "wants") => {
    try {
      await os.put("/money/plan", { groups: { ...d.groups, [key]: group } });
      setMsg("");
      onSaved();
    } catch (err) {
      setMsg(errorText(err, "Couldn't save."));
    }
  };
  const cols = b.perMonth.map((m) => monthName(m.month).split(" ")[0]);
  const cell = (v: number, signed: boolean) => (v ? `${signed && v > 0 ? "+" : ""}${usd(v)}` : "–");
  const row = (label: ReactNode, values: number[], avg: number, cls = "", signed = false) => (
    <tr className={cls}>
      <td>{label}</td>
      {values.map((v, i) => (
        <td key={i} className={`os-num ${signed ? (v < 0 ? "os-bad" : v > 0 ? "os-ok" : "") : v < 0 ? "os-bad" : ""}`}>
          {cell(v, signed)}
        </td>
      ))}
      <td className={`os-num ${signed ? (avg < 0 ? "os-bad" : "os-ok") : ""}`}>
        <strong>{cell(avg, signed)}</strong>
      </td>
    </tr>
  );
  const group = (g: "needs" | "wants") => {
    const cats = b.categories.filter((c) => c.group === g);
    return (
      <>
        {row(g === "needs" ? "Needs" : "Wants", b.perMonth.map((m) => m[g]), b[g], "os-mo-bd__group")}
        {cats.map((c) => (
          <tr key={c.key} className="os-mo-bd__cat">
            <td>
              <button className="os-link" onClick={() => setOpen(open === c.key ? "" : c.key)} aria-expanded={open === c.key}>
                {c.label}
              </button>
              <select className="os-input os-input--small os-mo-bd__move" value={c.group} onChange={(e) => move(c.key, e.target.value as "needs" | "wants")} aria-label={`${c.label}: need or want`}>
                <option value="needs">need</option>
                <option value="wants">want</option>
              </select>
              {c.moved && <span className="os-small os-muted"> moved by you</span>}
              {open === c.key && c.top.length > 0 && (
                <div className="os-small os-muted">
                  Mostly: {c.top.map((t) => `${t.name} (${usd(t.perMonth)}/mo)`).join(", ")}
                </div>
              )}
            </td>
            {c.months.map((v, i) => (
              <td key={i} className="os-num">
                {v ? usd(v) : "–"}
              </td>
            ))}
            <td className="os-num">{usd(c.average)}</td>
          </tr>
        ))}
      </>
    );
  };
  const nc = b.notCounted;
  const names = (g: "needs" | "wants") =>
    b.categories
      .filter((c) => c.group === g)
      .map((c) => c.label.toLowerCase())
      .join(", ") || "nothing yet";
  return (
    <Card title="What's in each" sub={`Your last ${b.months} full months, category by category. Tap a category to see where the money went; switch any category between need and want and everything recalculates.`}>
      <ul className="os-mo-defs">
        <li>
          <strong>Needs</strong> (what you have to pay to live and work): {names("needs")}.
        </li>
        <li>
          <strong>Wants</strong> (everything else you choose to spend on): {names("wants")}.
        </li>
        <li>
          <strong>Savings:</strong> money moved into a savings or investing account (including your own linked savings accounts).
        </li>
        <li>
          <strong>Left over:</strong> income minus needs, wants and savings. Negative means you spent more than came in that month.
        </li>
        <li>
          <strong>Transfers out:</strong> money sent by Zelle, Venmo, Cash App or to another account. It isn't counted as spending because we can't tell what it was for, so label the big ones on the Transactions tab.
        </li>
        <li>
          <strong>What your cash did:</strong> left over minus transfers out. Plus means money stayed in your accounts; minus means it came out of the balance you already had.
        </li>
      </ul>
      {msg && <ErrorNote text={msg} />}
      <div className="os-tr-tablewrap">
        <table className="os-table os-table--wide os-mo-bd">
          <thead>
            <tr>
              <th />
              {cols.map((c, i) => (
                <th key={i} className="os-num">
                  {c}
                </th>
              ))}
              <th className="os-num">Average</th>
            </tr>
          </thead>
          <tbody>
            {row("Income", b.perMonth.map((m) => m.income), b.income, "os-mo-bd__income")}
            {group("needs")}
            {group("wants")}
            {row("Savings", b.perMonth.map((m) => m.saved), b.saved, "os-mo-bd__group")}
            {row(
              <>
                Left over <span className="os-small os-muted">income − needs − wants − savings</span>
              </>,
              b.perMonth.map((m) => m.left),
              b.left,
              "os-mo-bd__group",
            )}
            {row(
              <>
                <button className="os-link" onClick={() => setOpen(open === "transfers" ? "" : "transfers")} aria-expanded={open === "transfers"}>
                  Transfers out
                </button>{" "}
                <span className="os-small os-muted">Zelle, Venmo, other accounts</span>
                {open === "transfers" && nc.transfersOut.top.length > 0 && (
                  <div className="os-small os-muted">To: {nc.transfersOut.top.map((t) => `${t.name} (${usd(t.perMonth)}/mo)`).join(", ")}</div>
                )}
              </>,
              b.perMonth.map((m) => m.transfers),
              b.transfers,
              "os-mo-bd__group",
            )}
            {row(
              <>
                What your cash did <span className="os-small os-muted">left over − transfers out</span>
              </>,
              b.perMonth.map((m) => m.cash),
              b.cash,
              "os-mo-bd__group os-mo-bd__cash",
              true,
            )}
          </tbody>
        </table>
      </div>
      <ul className="os-mo-defs">
        {b.perMonth.slice(-2).map((m) => (
          <li key={m.month}>
            <strong>{monthName(m.month)}:</strong> {usd(m.income)} came in and {usd(m.needs + m.wants)} went to needs and wants
            {m.saved ? `, ${usd(m.saved)} to savings` : ""}, so {m.left >= 0 ? `${usd(m.left)} was left over` : `you spent ${usd(-m.left)} more than came in`}.
            {m.transfers ? ` Then ${usd(m.transfers)} went out as transfers, ` : " "}
            {m.cash >= 0 ? `so ${usd(m.cash)} stayed in your accounts.` : `so about ${usd(-m.cash)} came out of the balance you already had.`}
          </li>
        ))}
      </ul>
      <p className="os-small os-muted">
        Not counted as spending: credit card payments ({usd(nc.cardPayments.average)} a month), because the purchases on the card already are. Paying for something from a savings pool isn't counted either; it comes out of the pool.
        {nc.transfersOut.average > 0 ? " If a transfer is really spending (rent paid by Zelle, say), give it a category on the Transactions tab and tick \"always\"." : ""}
      </p>
    </Card>
  );
}
