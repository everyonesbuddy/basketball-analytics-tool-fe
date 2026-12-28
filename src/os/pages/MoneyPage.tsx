import { useCallback, useEffect, useState } from "react";
import { Link, Route, Routes } from "react-router-dom";
import os, { errorText } from "../api";
import { Card, ErrorNote, Loading, PageHead, Progress } from "../Bits";
import { SubNav } from "../gifting/SubNav";
import { useLoad } from "../useLoad";
import MoneyPlan from "./MoneyPlan";
import MoneyReport from "./MoneyReport";

/**
 * Money: banks connected through Plaid (read-only), this month's budget and
 * plan, savings pools that carry over month to month, 12 months of history,
 * and every transaction.
 */

type Category = { key: string; label: string; group: string };
type Summary = { month: string; income: number; spent: number; saved: number; fromPools: number; net: number; byCategory: Record<string, number>; incomeSources: { name: string; amount: number; count?: number }[] };
type PoolState = { balance: number; fundedThisMonth: number; spentThisMonth: number; fundedTotal: number; spentTotal: number; dueThisMonth: number; progress: number | null; toGo: number | null; reachBy: string | null; neededMonthly: number | null; onTrack: boolean | null };
type Pool = { _id: string; name: string; kind: string; monthly: number; target: number | null; targetDate: string; startBalance: number; accountId: string; state: PoolState };
type Overview = {
  month: string;
  label: string;
  isNow: boolean;
  categories: Category[];
  summary: Summary;
  plan: { expected: number | null; poolMonthly: number; left: number | null; daysLeft: number; items: { kind: "todo" | "done" | "info" | "warn"; text: string }[] };
  budget: { income: number | null; limits: Record<string, number> };
  suggested: { income: number | null; limits: Record<string, number> };
  average: Record<string, number>;
  pools: Pool[];
  poolTotal: number;
  balances: { cash: number; savings: number; credit: number; loans: number; investments: number; netWorth: number };
  unassigned: number;
  history: (Summary & { label: string })[];
  hasBanks: boolean;
  autoFund: boolean;
  planMode: "" | "recommended" | "custom";
};
type Account = { accountId: string; name: string; officialName: string; mask: string; type: string; subtype: string; current: number | null; available: number | null; limit: number | null; hidden: boolean; nickname: string };
type Bank = { _id: string; institution: string; status: "ok" | "relink" | "error"; error: string; lastSyncedAt: string | null; accounts: Account[] };
type Status = { ready: boolean; missing: string[]; env: string; banks: Bank[] };
type Txn = { txnId: string; date: string; payee: string; name: string; amount: number; pending: boolean; category: string; categorySource: string; pool: string | null; note: string; account: string; hidden: boolean };

const usd = (n: number | null | undefined, cents = false) =>
  n === null || n === undefined ? "–" : `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`;
const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const shift = (m: string, n: number) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1 + n, 1)).toISOString().slice(0, 7);
};
const KIND_ICON: Record<string, string> = { travel: "✈️", experiences: "🎟️", emergency: "🛟", investing: "📈", home: "🏠", car: "🚗", gifts: "🎁", other: "💰" };
const KINDS = Object.keys(KIND_ICON);

export default function MoneyPage() {
  const [month, setMonth] = useState("");
  const ov = useLoad(() => os.get("/money/overview", { params: month ? { month } : {} }).then((r) => r.data as Overview), month);
  const status = useLoad(() => os.get("/money/status").then((r) => r.data as Status));
  const reloadAll = useCallback(() => {
    ov.reload();
    status.reload();
  }, [ov, status]);
  const relink = status.data?.banks.filter((b) => b.status === "relink").length || 0;
  return (
    <div className="os-page">
      <div className="no-print">
      <PageHead
        title="Money"
        sub="Your banks (read-only), this month's budget, savings pools that keep growing, and where the money goes."
        right={
          <Link className="os-btn os-btn--small" to="/money/report">
            Print report
          </Link>
        }
      />
      <SubNav
        items={[
          ["/money", "This month", true],
          ["/money/plan", "Plan"],
          ["/money/pools", "Savings pools"],
          ["/money/history", "History"],
          ["/money/transactions", "Transactions"],
          ["/money/banks", `Banks${relink ? " (sign in again)" : ""}`],
        ]}
      />
      </div>
      <OAuthReturn onDone={reloadAll} />
      {ov.error && <ErrorNote text={ov.error} />}
      {!ov.data || !status.data ? (
        !ov.error && <Loading />
      ) : (
        <Routes>
          <Route index element={<ThisMonth o={ov.data} status={status.data} setMonth={setMonth} reload={ov.reload} />} />
          <Route path="plan" element={<MoneyPlan onSaved={ov.reload} />} />
          <Route path="report" element={<MoneyReport />} />
          <Route path="pools" element={<Pools o={ov.data} status={status.data} reload={ov.reload} />} />
          <Route path="history" element={<History o={ov.data} />} />
          <Route path="transactions" element={<Transactions o={ov.data} reload={ov.reload} />} />
          <Route path="banks" element={<Banks status={status.data} reload={reloadAll} />} />
        </Routes>
      )}
      <p className="os-small os-muted no-print">Bank access is read-only through Plaid: nothing here can move money. Budgets and pools are your plan; moving the money is up to you.</p>
    </div>
  );
}

// ── Plaid Link ───────────────────────────────────────────────────────────

type PlaidHandler = { open: () => void };
declare global {
  interface Window {
    Plaid?: { create: (o: Record<string, unknown>) => PlaidHandler };
  }
}
function loadPlaid(): Promise<void> {
  if (window.Plaid) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.plaid.com/link/v2/stable/link-initialize.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load Plaid."));
    document.head.appendChild(s);
  });
}
const TOKEN_KEY = "money_link_token";

/** Opens Plaid Link; after you pick your bank and sign in there, the bank is saved on the server. */
async function openLink(bankId: string | undefined, onDone: (msg: string) => void, received?: string) {
  await loadPlaid();
  let token = received ? sessionStorage.getItem(TOKEN_KEY) : null;
  if (!token) {
    const r = await os.post("/money/link-token", bankId ? { bankId } : {});
    token = r.data.linkToken as string;
    sessionStorage.setItem(TOKEN_KEY, token);
  }
  window.Plaid!.create({
    token,
    ...(received ? { receivedRedirectUri: received } : {}),
    onSuccess: async (publicToken: string) => {
      sessionStorage.removeItem(TOKEN_KEY);
      if (bankId) {
        await os.post("/money/sync");
        onDone("Fixed: the bank is syncing again.");
      } else {
        await os.post("/money/exchange", { publicToken });
        onDone("Connected. Transactions can take a few minutes to arrive the first time; tap Sync now if they're not here yet.");
      }
    },
    onExit: (err: { display_message?: string; error_message?: string } | null) => {
      sessionStorage.removeItem(TOKEN_KEY);
      if (err) onDone(err.display_message || err.error_message || "The bank connection was cancelled.");
    },
  }).open();
}

/** Banks that sign in on their own site send you back here with ?oauth_state_id=: finish the connection. */
function OAuthReturn({ onDone }: { onDone: () => void }) {
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!window.location.search.includes("oauth_state_id")) return;
    const href = window.location.href;
    window.history.replaceState(null, "", window.location.pathname);
    openLink(undefined, (m) => {
      setMsg(m);
      onDone();
    }, href).catch((err) => setMsg(errorText(err, "Couldn't finish connecting the bank.")));
  }, [onDone]);
  return msg ? <p className="os-small">{msg}</p> : null;
}

// ── This month ───────────────────────────────────────────────────────────

function ThisMonth({ o, status, setMonth, reload }: { o: Overview; status: Status; setMonth: (m: string) => void; reload: () => void }) {
  const s = o.summary;
  const label = (k: string) => o.categories.find((c) => c.key === k)?.label || k;
  return (
    <>
      <div className="os-row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <div className="os-row" style={{ gap: 6 }}>
          <button className="os-btn os-btn--small" onClick={() => setMonth(shift(o.month, -1))} aria-label="Previous month">
            ‹
          </button>
          <strong>{monthName(o.month)}</strong>
          <button className="os-btn os-btn--small" disabled={o.isNow} onClick={() => setMonth(shift(o.month, 1))} aria-label="Next month">
            ›
          </button>
        </div>
        {!o.hasBanks && <span className="os-small">Connect a bank on the Banks tab to fill this in.</span>}
      </div>

      {!status.ready && <ErrorNote text={`Bank connections need these server settings first: ${status.missing.join(", ")}.`} />}

      <div className="os-mo-tiles">
        <Tile label="Income" value={usd(s.income)} sub={o.plan.expected ? `of about ${usd(o.plan.expected)}` : ""} tone="ok" />
        <Tile label="Spent" value={usd(s.spent)} sub={s.fromPools ? `+ ${usd(s.fromPools)} paid from pools` : "rent, bills and everything else"} />
        <Tile label="Into pools" value={usd(o.pools.reduce((a, p) => a + p.state.fundedThisMonth, 0))} sub={`of ${usd(o.plan.poolMonthly)} planned`} tone="pool" />
        <Tile label="Left to spend" value={usd(o.plan.left)} sub={o.isNow && o.plan.left !== null && o.plan.left > 0 ? `about ${usd(o.plan.left / o.plan.daysLeft)} a day` : "after your pools"} tone={o.plan.left !== null && o.plan.left < 0 ? "bad" : undefined} />
      </div>

      <Card title="The plan" accent="#1d5fd4">
        <ul className="os-mo-plan">
          {o.plan.items.map((i) => (
            <li key={i.text} className={`os-mo-plan--${i.kind}`}>
              {i.text}
            </li>
          ))}
        </ul>
      </Card>

      <Budget o={o} reload={reload} label={label} />

      {s.incomeSources.length > 0 && (
        <Card title="Where income came from" sub={monthName(o.month)}>
          <ul className="os-mo-list">
            {s.incomeSources.map((x) => (
              <li key={x.name}>
                <span>
                  {x.name}
                  {x.count && x.count > 1 ? <span className="os-muted os-small"> · {x.count} deposits</span> : null}
                </span>
                <strong className="os-ok">{usd(x.amount)}</strong>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

function Tile({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "ok" | "bad" | "pool" }) {
  return (
    <div className={`os-mo-tile ${tone ? `os-mo-tile--${tone}` : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {sub && <small>{sub}</small>}
    </div>
  );
}

function Budget({ o, reload, label }: { o: Overview; reload: () => void; label: (k: string) => string }) {
  const spending = o.categories.filter((c) => ["needs", "wants", "debt"].includes(c.group));
  const [editing, setEditing] = useState(false);
  const [income, setIncome] = useState(o.budget.income === null ? "" : String(o.budget.income));
  const [limits, setLimits] = useState<Record<string, string>>(Object.fromEntries(spending.map((c) => [c.key, o.budget.limits[c.key] === undefined ? "" : String(o.budget.limits[c.key])])));
  const [msg, setMsg] = useState("");
  const save = async () => {
    try {
      await os.put("/money/budget", { income: income === "" ? null : Number(income), limits });
      setEditing(false);
      reload();
    } catch (err) {
      setMsg(errorText(err, "Couldn't save."));
    }
  };
  const useSuggested = () => {
    setLimits(Object.fromEntries(spending.map((c) => [c.key, o.suggested.limits[c.key] ? String(o.suggested.limits[c.key]) : ""])));
    if (!income && o.suggested.income) setIncome(String(o.suggested.income));
  };
  const rows = spending.filter((c) => editing || o.budget.limits[c.key] || o.summary.byCategory[c.key] || o.average[c.key]);
  const totalLimit = Object.values(o.budget.limits).reduce((a, b) => a + (b || 0), 0);
  return (
    <Card
      title="Budget"
      sub={
        editing
          ? "A monthly limit for each category. Blank income means it's learned from your last 3 months."
          : `Limits total ${usd(totalLimit)} a month${o.plan.expected ? `, plus ${usd(o.plan.poolMonthly)} to pools, against about ${usd(o.plan.expected)} income` : ""}.`
      }
      right={
        editing ? (
          <div className="os-row" style={{ gap: 6 }}>
            <button className="os-btn os-btn--small" onClick={useSuggested}>
              Use my averages
            </button>
            <button className="os-btn os-btn--small os-btn--primary" onClick={save}>
              Save
            </button>
          </div>
        ) : (
          <button className="os-btn os-btn--small" onClick={() => setEditing(true)}>
            Edit budget
          </button>
        )
      }
    >
      {msg && <ErrorNote text={msg} />}
      {editing && (
        <label className="os-small" style={{ display: "block", marginBottom: 8 }}>
          Expected monthly income{" "}
          <input className="os-input" style={{ width: 110 }} inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} placeholder={o.suggested.income ? String(o.suggested.income) : "from history"} />
        </label>
      )}
      {!rows.length ? (
        <p className="os-small">No spending yet this month. Set limits with Edit budget (Use my averages fills them from your last 3 months).</p>
      ) : (
        <div className="os-tr-tablewrap">
          <table className="os-table os-table--wide">
            <thead>
              <tr>
                <th>Category</th>
                <th className="os-num">Spent</th>
                <th className="os-num">Limit</th>
                <th>Used</th>
                <th className="os-num">3-month avg</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const spent = o.summary.byCategory[c.key] || 0;
                const limit = o.budget.limits[c.key];
                const pct = limit ? (spent / limit) * 100 : 0;
                return (
                  <tr key={c.key}>
                    <td>{label(c.key)}</td>
                    <td className="os-num">{usd(spent)}</td>
                    <td className="os-num">
                      {editing ? (
                        <input className="os-input" style={{ width: 90 }} inputMode="decimal" value={limits[c.key]} onChange={(e) => setLimits({ ...limits, [c.key]: e.target.value })} placeholder={o.suggested.limits[c.key] ? String(o.suggested.limits[c.key]) : ""} />
                      ) : (
                        usd(limit)
                      )}
                    </td>
                    <td style={{ minWidth: 120 }}>{limit ? <Progress value={pct} color={pct > 100 ? "#dc2626" : pct > 85 ? "#d97706" : "#16a34a"} label={`${Math.round(pct)}%`} /> : <span className="os-muted os-small">no limit</span>}</td>
                    <td className="os-num os-muted">{usd(o.average[c.key])}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

// ── Savings pools ────────────────────────────────────────────────────────

function Pools({ o, status, reload }: { o: Overview; status: Status; reload: () => void }) {
  const [msg, setMsg] = useState("");
  const [adding, setAdding] = useState(false);
  const [moving, setMoving] = useState(false);
  const due = o.pools.reduce((a, p) => a + p.state.dueThisMonth, 0);
  const accounts = status.banks.flatMap((b) => b.accounts);
  const act = async (fn: () => Promise<unknown>, done?: string) => {
    try {
      await fn();
      setMsg(done || "");
      reload();
    } catch (err) {
      setMsg(errorText(err, "Couldn't save."));
    }
  };
  return (
    <>
      <Card
        title="Savings pools"
        sub="Money set aside each month for one thing: travel, experiences, your emergency fund, investing. You don't have to spend it; what's left keeps growing. Pay for a trip from its pool on the Transactions tab and it won't count against the month's budget."
      >
        <div className="os-mo-tiles">
          <Tile label="In your pools" value={usd(o.poolTotal)} tone="pool" />
          <Tile label="Planned each month" value={usd(o.plan.poolMonthly)} />
          <Tile label="Still to fund this month" value={usd(due)} tone={due > 0 ? "bad" : "ok"} />
          {o.balances.savings > 0 && <Tile label="Savings accounts hold" value={usd(o.balances.savings)} sub={o.unassigned >= 0 ? `${usd(o.unassigned)} not in a pool yet` : `${usd(-o.unassigned)} less than your pools`} />}
        </div>
        <div className="os-row" style={{ gap: 8, marginTop: 10, flexWrap: "wrap" }}>
          {o.autoFund && <span className="os-small os-mo-auto">Auto-split is on: transfers to savings fill these on their own (Plan tab).</span>}
          {due > 0 && o.isNow && !o.autoFund && (
            <button className="os-btn os-btn--primary" onClick={() => act(() => os.post("/money/pools/fund", { month: o.month }), `Funded ${usd(due)} for ${monthName(o.month)}.`)}>
              I moved {usd(due)} to savings: mark this month funded
            </button>
          )}
          <button className="os-btn" onClick={() => setAdding(true)}>
            New pool
          </button>
          {o.pools.length > 0 && !o.planMode && (
            <Link className="os-btn" to="/money/plan">
              Get a suggested split
            </Link>
          )}
          {o.pools.length === 0 && (
            <button className="os-btn" onClick={() => act(() => os.post("/money/pools/starter"))}>
              Start with Emergency fund, Travel, Experiences, Investing
            </button>
          )}
          {o.pools.length > 1 && (
            <button className="os-btn" onClick={() => setMoving(!moving)}>
              Move money between pools
            </button>
          )}
        </div>
        {msg && <p className="os-small">{msg}</p>}
        {adding && <PoolForm accounts={accounts} onSave={(b) => act(() => os.post("/money/pools", b)).then(() => setAdding(false))} onCancel={() => setAdding(false)} />}
        {moving && <MoveForm pools={o.pools} onMove={(b) => act(() => os.post("/money/pools/move", b), "Moved.").then(() => setMoving(false))} />}
      </Card>
      <div className="os-mo-pools">
        {o.pools.map((p) => (
          <PoolCard key={p._id} p={p} accounts={accounts} reload={reload} />
        ))}
      </div>
    </>
  );
}

function PoolCard({ p, accounts, reload }: { p: Pool; accounts: Account[]; reload: () => void }) {
  const [mode, setMode] = useState<"" | "edit" | "add" | "spend" | "history">("");
  const s = p.state;
  const acct = accounts.find((a) => a.accountId === p.accountId);
  const save = async (fn: () => Promise<unknown>) => {
    await fn();
    setMode("");
    reload();
  };
  return (
    <section className="os-card os-mo-pool">
      <div className="os-mo-pool__head">
        <span className="os-mo-pool__icon">{KIND_ICON[p.kind] || "💰"}</span>
        <div>
          <h3>{p.name}</h3>
          <span className="os-small os-muted">
            {p.monthly ? `${usd(p.monthly)} a month` : "No monthly amount yet"}
            {acct ? ` · in ${acct.name}${acct.mask ? ` ••${acct.mask}` : ""}` : ""}
          </span>
        </div>
        <strong className="os-mo-pool__bal">{usd(s.balance)}</strong>
      </div>
      {p.target ? (
        <>
          <Progress value={(s.progress || 0) * 100} color="#7c3aed" label={`${Math.round((s.progress || 0) * 100)}% of ${usd(p.target)}`} />
          <p className="os-small os-flat">
            {s.toGo ? `${usd(s.toGo)} to go. ` : "Target reached. "}
            {s.reachBy && s.toGo ? `At ${usd(p.monthly)} a month you get there in ${monthName(s.reachBy)}. ` : ""}
            {s.neededMonthly !== null && s.toGo ? (s.onTrack ? `On track for ${monthName(p.targetDate)}.` : `To hit it by ${monthName(p.targetDate)}, put in ${usd(s.neededMonthly)} a month.`) : ""}
          </p>
        </>
      ) : (
        <p className="os-small os-flat os-muted">No target: it just keeps growing.</p>
      )}
      <p className="os-small os-flat">
        {s.fundedThisMonth >= p.monthly && p.monthly > 0 ? <span className="os-ok">✓ Funded this month ({usd(s.fundedThisMonth)})</span> : p.monthly > 0 ? <span>{usd(s.dueThisMonth)} still to put in this month</span> : null}
        {s.spentThisMonth > 0 && <span className="os-muted"> · {usd(s.spentThisMonth)} spent from it this month</span>}
        <span className="os-muted">
          {" "}
          · {usd(s.fundedTotal)} in, {usd(s.spentTotal)} spent so far
        </span>
      </p>
      <div className="os-row" style={{ gap: 6, flexWrap: "wrap" }}>
        <button className="os-btn os-btn--small" onClick={() => setMode(mode === "add" ? "" : "add")}>
          Add money
        </button>
        <button className="os-btn os-btn--small" onClick={() => setMode(mode === "spend" ? "" : "spend")}>
          Spend from it
        </button>
        <button className="os-link" onClick={() => setMode(mode === "history" ? "" : "history")}>
          History
        </button>
        <button className="os-link" onClick={() => setMode(mode === "edit" ? "" : "edit")}>
          Edit
        </button>
      </div>
      {(mode === "add" || mode === "spend") && <EntryForm kind={mode === "add" ? "fund" : "spend"} onSave={(b) => save(() => os.post(`/money/pools/${p._id}/entries`, b))} />}
      {mode === "edit" && (
        <PoolForm
          initial={p}
          accounts={accounts}
          onSave={(b) => save(() => os.patch(`/money/pools/${p._id}`, b))}
          onCancel={() => setMode("")}
          onRemove={() => window.confirm(`Remove ${p.name}? If it has history it's archived instead.`) && save(() => os.delete(`/money/pools/${p._id}`))}
        />
      )}
      {mode === "history" && <PoolHistory id={p._id} reload={reload} />}
    </section>
  );
}

function PoolForm({ initial, accounts, onSave, onCancel, onRemove }: { initial?: Pool; accounts: Account[]; onSave: (b: Record<string, unknown>) => void; onCancel: () => void; onRemove?: () => void }) {
  const [f, setF] = useState({
    name: initial?.name || "",
    kind: initial?.kind || "travel",
    monthly: initial ? String(initial.monthly || "") : "",
    target: initial?.target ? String(initial.target) : "",
    targetDate: initial?.targetDate || "",
    startBalance: initial ? String(initial.startBalance || "") : "",
    accountId: initial?.accountId || "",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="os-mo-form">
      <label>
        Name
        <input className="os-input" value={f.name} onChange={set("name")} placeholder="e.g. Japan trip" />
      </label>
      <label>
        Kind
        <select className="os-input" value={f.kind} onChange={set("kind")}>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_ICON[k]} {k[0].toUpperCase() + k.slice(1)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Each month
        <input className="os-input" inputMode="decimal" value={f.monthly} onChange={set("monthly")} placeholder="200" />
      </label>
      <label>
        Target (optional)
        <input className="os-input" inputMode="decimal" value={f.target} onChange={set("target")} placeholder="3000" />
      </label>
      <label>
        By (optional)
        <input className="os-input" type="month" value={f.targetDate} onChange={set("targetDate")} />
      </label>
      <label>
        Already saved
        <input className="os-input" inputMode="decimal" value={f.startBalance} onChange={set("startBalance")} placeholder="0" />
      </label>
      <label>
        Kept in
        <select className="os-input" value={f.accountId} onChange={set("accountId")}>
          <option value="">Any account</option>
          {accounts
            .filter((a) => a.type === "depository" || a.type === "investment")
            .map((a) => (
              <option key={a.accountId} value={a.accountId}>
                {a.name}
                {a.mask ? ` ••${a.mask}` : ""}
              </option>
            ))}
        </select>
      </label>
      <div className="os-row" style={{ gap: 6, alignSelf: "end" }}>
        <button
          className="os-btn os-btn--small os-btn--primary"
          disabled={!f.name.trim()}
          onClick={() => onSave({ ...f, monthly: Number(f.monthly) || 0, target: f.target ? Number(f.target) : null, startBalance: Number(f.startBalance) || 0 })}
        >
          Save
        </button>
        <button className="os-link os-link--muted" onClick={onCancel}>
          Cancel
        </button>
        {onRemove && (
          <button className="os-link os-link--muted" onClick={onRemove}>
            Remove
          </button>
        )}
      </div>
    </div>
  );
}

function EntryForm({ kind, onSave }: { kind: "fund" | "spend"; onSave: (b: Record<string, unknown>) => void }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  return (
    <div className="os-row" style={{ gap: 6, marginTop: 8, flexWrap: "wrap" }}>
      <input className="os-input" style={{ width: 100 }} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" autoFocus />
      <input className="os-input" style={{ flex: 1, minWidth: 140 }} value={note} onChange={(e) => setNote(e.target.value)} placeholder={kind === "fund" ? "e.g. birthday money" : "e.g. concert tickets"} />
      <button className="os-btn os-btn--small os-btn--primary" disabled={!(Number(amount) > 0)} onClick={() => onSave({ kind, amount: Number(amount), note })}>
        {kind === "fund" ? "Add" : "Spend"}
      </button>
    </div>
  );
}

function MoveForm({ pools, onMove }: { pools: Pool[]; onMove: (b: Record<string, unknown>) => void }) {
  const [from, setFrom] = useState(pools[0]?._id || "");
  const [to, setTo] = useState(pools[1]?._id || "");
  const [amount, setAmount] = useState("");
  return (
    <div className="os-row" style={{ gap: 6, marginTop: 10, flexWrap: "wrap" }}>
      Move
      <input className="os-input" style={{ width: 90 }} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="$" />
      from
      <select className="os-input" value={from} onChange={(e) => setFrom(e.target.value)}>
        {pools.map((p) => (
          <option key={p._id} value={p._id}>
            {p.name} ({usd(p.state.balance)})
          </option>
        ))}
      </select>
      to
      <select className="os-input" value={to} onChange={(e) => setTo(e.target.value)}>
        {pools.map((p) => (
          <option key={p._id} value={p._id}>
            {p.name}
          </option>
        ))}
      </select>
      <button className="os-btn os-btn--small os-btn--primary" disabled={!(Number(amount) > 0) || from === to} onClick={() => onMove({ from, to, amount: Number(amount) })}>
        Move
      </button>
    </div>
  );
}

function PoolHistory({ id, reload }: { id: string; reload: () => void }) {
  const h = useLoad(() => os.get(`/money/pools/${id}/entries`).then((r) => r.data as { entries: { _id: string; date: string; amount: number; kind: string; note: string; balance: number }[] }), id);
  if (!h.data) return <Loading />;
  if (!h.data.entries.length) return <p className="os-small os-muted">Nothing in or out yet.</p>;
  return (
    <ul className="os-mo-list" style={{ marginTop: 8 }}>
      {h.data.entries.map((e) => (
        <li key={e._id}>
          <span>
            <span className="os-muted os-small">{e.date}</span> {e.note || e.kind}
          </span>
          <span>
            <strong className={e.amount >= 0 ? "os-ok" : "os-bad"}>{e.amount >= 0 ? "+" : ""}{usd(e.amount, true)}</strong> <span className="os-muted os-small">→ {usd(e.balance)}</span>{" "}
            <button
              className="os-link os-link--muted"
              onClick={async () => {
                await os.delete(`/money/pools/${id}/entries/${e._id}`);
                h.reload();
                reload();
              }}
            >
              undo
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}

// ── History ──────────────────────────────────────────────────────────────

function History({ o }: { o: Overview }) {
  const months = o.history;
  const max = Math.max(1, ...months.map((m) => Math.max(m.income, m.spent + m.saved)));
  const recent = months.slice(-6);
  const cats = o.categories.filter((c) => ["needs", "wants", "debt"].includes(c.group) && recent.some((m) => m.byCategory[c.key]));
  const sources = new Map<string, number>();
  for (const m of months.slice(-4, -1)) for (const s of m.incomeSources) sources.set(s.name, (sources.get(s.name) || 0) + s.amount);
  return (
    <>
      <Card title="12 months" sub="Income against spending and money moved to savings, month by month.">
        <div className="os-mo-bars">
          {months.map((m) => (
            <div key={m.month} className="os-mo-bars__col" title={`${m.label}: income ${usd(m.income)}, spent ${usd(m.spent)}, saved ${usd(m.saved)}`}>
              <div className="os-mo-bars__pair">
                <span className="os-mo-bars__in" style={{ height: `${(m.income / max) * 100}%` }} />
                <span className="os-mo-bars__out" style={{ height: `${((m.spent + m.saved) / max) * 100}%` }}>
                  <span className="os-mo-bars__saved" style={{ height: `${m.spent + m.saved ? (m.saved / (m.spent + m.saved)) * 100 : 0}%` }} />
                </span>
              </div>
              <small>{m.label.split(" ")[0]}</small>
            </div>
          ))}
        </div>
        <p className="os-small os-muted os-flat">
          <span className="os-mo-key os-mo-key--in" /> income <span className="os-mo-key os-mo-key--out" /> spent <span className="os-mo-key os-mo-key--saved" /> moved to savings
        </p>
        <div className="os-tr-tablewrap">
          <table className="os-table os-table--wide">
            <thead>
              <tr>
                <th>Month</th>
                <th className="os-num">Income</th>
                <th className="os-num">Spent</th>
                <th className="os-num">To savings</th>
                <th className="os-num">From pools</th>
                <th className="os-num">Left over</th>
              </tr>
            </thead>
            <tbody>
              {[...months].reverse().map((m) => (
                <tr key={m.month}>
                  <td>{m.label}</td>
                  <td className="os-num">{usd(m.income)}</td>
                  <td className="os-num">{usd(m.spent)}</td>
                  <td className="os-num">{usd(m.saved)}</td>
                  <td className="os-num os-muted">{m.fromPools ? usd(m.fromPools) : ""}</td>
                  <td className={`os-num ${m.net < 0 ? "os-bad" : "os-ok"}`}>{usd(m.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {sources.size > 0 && (
        <Card title="Where income comes from" sub="The last 3 full months.">
          <ul className="os-mo-list">
            {[...sources.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([name, amt]) => (
                <li key={name}>
                  <span>{name}</span>
                  <span>
                    <strong>{usd(amt / 3)}</strong> <span className="os-muted os-small">a month</span>
                  </span>
                </li>
              ))}
          </ul>
        </Card>
      )}
      {cats.length > 0 && (
        <Card title="Where it goes" sub="Spending by category, last 6 months.">
          <div className="os-tr-tablewrap">
            <table className="os-table os-table--wide">
              <thead>
                <tr>
                  <th>Category</th>
                  {recent.map((m) => (
                    <th key={m.month} className="os-num">
                      {m.label.split(" ")[0]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cats.map((c) => (
                  <tr key={c.key}>
                    <td>{c.label}</td>
                    {recent.map((m) => (
                      <td key={m.month} className="os-num">
                        {m.byCategory[c.key] ? usd(m.byCategory[c.key]) : ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}

// ── Transactions ─────────────────────────────────────────────────────────

function Transactions({ o, reload }: { o: Overview; reload: () => void }) {
  const [month, setMonth] = useState(o.month);
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const list = useLoad(() => os.get("/money/transactions", { params: { month, ...(category ? { category } : {}), ...(query ? { q: query } : {}) } }).then((r) => r.data.transactions as Txn[]), `${month}:${category}:${query}`);
  const update = async (t: Txn, body: Record<string, unknown>) => {
    await os.patch(`/money/transactions/${t.txnId}`, body);
    list.reload();
    reload();
  };
  return (
    <Card title="Transactions" sub='Change a category here; tick "always" to do it for that merchant from now on. Pick a pool to pay something from your savings (it leaves the monthly budget).'>
      <div className="os-row" style={{ gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
        <input className="os-input" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        <select className="os-input" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {o.categories.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        <input className="os-input" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && setQuery(q)} placeholder="Search" />
      </div>
      {list.error && <ErrorNote text={list.error} />}
      {!list.data ? (
        <Loading />
      ) : !list.data.length ? (
        <p className="os-small">Nothing here.</p>
      ) : (
        <ul className="os-mo-txns">
          {list.data.map((t) => (
            <TxnRow key={t.txnId} t={t} o={o} update={update} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function TxnRow({ t, o, update }: { t: Txn; o: Overview; update: (t: Txn, b: Record<string, unknown>) => void }) {
  const [always, setAlways] = useState(false);
  const inflow = t.amount < 0;
  return (
    <li className={t.hidden ? "is-hidden" : ""}>
      <div className="os-mo-txns__main">
        <span className="os-muted os-small">{t.date.slice(5)}</span>
        <span>
          <strong>{t.payee || t.name}</strong>
          {t.pending && <span className="os-tag" style={{ marginLeft: 6 }}>Pending</span>}
          <div className="os-small os-muted">{t.account}</div>
        </span>
        <strong className={inflow ? "os-ok" : ""}>{inflow ? "+" : ""}{usd(-t.amount, true).replace("-", "")}</strong>
      </div>
      <div className="os-row" style={{ gap: 6, flexWrap: "wrap" }}>
        <select className="os-input os-input--small" value={t.category} onChange={(e) => update(t, { category: e.target.value, always })} aria-label="Category">
          {o.categories.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        <label className="os-small">
          <input type="checkbox" checked={always} onChange={(e) => setAlways(e.target.checked)} /> always
        </label>
        {!inflow && o.pools.length > 0 && (
          <select className="os-input os-input--small" value={t.pool || ""} onChange={(e) => update(t, { pool: e.target.value || null })} aria-label="Paid from pool">
            <option value="">Not from a pool</option>
            {o.pools.map((p) => (
              <option key={p._id} value={p._id}>
                Paid from {p.name}
              </option>
            ))}
          </select>
        )}
        {t.categorySource !== "plaid" && <span className="os-small os-muted">{t.categorySource === "rule" ? "by your rule" : "set by you"}</span>}
      </div>
    </li>
  );
}

// ── Banks ────────────────────────────────────────────────────────────────

function Banks({ status, reload }: { status: Status; reload: () => void }) {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setMsg(errorText(err, "Something went wrong."));
    } finally {
      setBusy(false);
    }
  };
  const done = (m: string) => {
    setMsg(m);
    reload();
  };
  const all = status.banks.flatMap((b) => b.accounts.filter((a) => !a.hidden));
  const sum = (f: (a: Account) => boolean) => all.filter(f).reduce((s, a) => s + (a.current || 0), 0);
  return (
    <>
      <Card
        title="Banks"
        sub="Connect each bank once (yours and your partner's can both go here). You sign in on Plaid's screen; this app never sees your password and can only read balances and transactions."
        right={
          <div className="os-row" style={{ gap: 6 }}>
            {status.banks.length > 0 && (
              <button className="os-btn os-btn--small" disabled={busy} onClick={() => run(() => os.post("/money/sync").then(() => done("Synced.")))}>
                Sync now
              </button>
            )}
            <button className="os-btn os-btn--small os-btn--primary" disabled={busy || !status.ready} onClick={() => run(() => openLink(undefined, done))}>
              Connect a bank
            </button>
          </div>
        }
      >
        {!status.ready && <ErrorNote text={`Set these on the server (Heroku config vars) first: ${status.missing.join(", ")}.`} />}
        {status.ready && status.env === "sandbox" && <p className="os-small">Test mode (PLAID_ENV=sandbox): use Plaid's test bank, user_good / pass_good.</p>}
        {msg && <p className="os-small">{msg}</p>}
        {all.length > 0 && (
          <div className="os-mo-tiles">
            <Tile label="Cash" value={usd(sum((a) => a.type === "depository" && !/saving|money market|cd|hsa/.test(a.subtype)))} />
            <Tile label="Savings" value={usd(sum((a) => a.type === "depository" && /saving|money market|cd|hsa/.test(a.subtype)))} tone="pool" />
            <Tile label="Investments" value={usd(sum((a) => a.type === "investment"))} />
            <Tile label="Cards & loans owed" value={usd(sum((a) => a.type === "credit" || a.type === "loan"))} tone="bad" />
          </div>
        )}
      </Card>
      {status.banks.map((b) => (
        <Card
          key={b._id}
          title={b.institution}
          sub={b.lastSyncedAt ? `Synced ${new Date(b.lastSyncedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : "Not synced yet"}
          accent={b.status === "ok" ? undefined : "#dc2626"}
          right={
            <div className="os-row" style={{ gap: 6 }}>
              {b.status !== "ok" && (
                <button className="os-btn os-btn--small os-btn--primary" onClick={() => run(() => openLink(b._id, done))}>
                  Sign in again
                </button>
              )}
              <button
                className="os-link os-link--muted"
                onClick={() => window.confirm(`Disconnect ${b.institution}? Its accounts and transactions are deleted here.`) && run(() => os.delete(`/money/banks/${b._id}`).then(() => done("Disconnected.")))}
              >
                Disconnect
              </button>
            </div>
          }
        >
          {b.status !== "ok" && <ErrorNote text={b.error || "This bank needs attention."} />}
          <ul className="os-mo-list">
            {b.accounts.map((a) => (
              <li key={a.accountId} className={a.hidden ? "is-hidden" : ""}>
                <span>
                  <strong>{a.name}</strong> <span className="os-muted os-small">{a.subtype}{a.mask ? ` ••${a.mask}` : ""}</span>
                  <div className="os-small">
                    <button className="os-link os-link--muted" onClick={() => run(() => os.patch(`/money/accounts/${a.accountId}`, { hidden: !a.hidden }).then(() => done("")))}>
                      {a.hidden ? "Count it again" : "Leave out of budgets"}
                    </button>
                  </div>
                </span>
                <span className="os-num">
                  <strong className={a.type === "credit" || a.type === "loan" ? "os-bad" : ""}>{usd(a.current, true)}</strong>
                  {a.available !== null && a.type === "depository" && <div className="os-small os-muted">{usd(a.available, true)} available</div>}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
      <Rules />
    </>
  );
}

function Rules() {
  const r = useLoad(() => os.get("/money/rules").then((x) => x.data.rules as { _id: string; match: string; category: string }[]));
  if (!r.data?.length) return null;
  return (
    <Card title="Your category rules" sub='Made when you tick "always" on a transaction.'>
      <ul className="os-mo-list">
        {r.data.map((x) => (
          <li key={x._id}>
            <span>
              "{x.match}" → {x.category}
            </span>
            <button
              className="os-link os-link--muted"
              onClick={async () => {
                await os.delete(`/money/rules/${x._id}`);
                r.reload();
              }}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
