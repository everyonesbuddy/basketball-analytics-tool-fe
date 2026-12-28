import { useState } from "react";
import { FiArrowDownRight, FiArrowUpRight, FiPlus } from "react-icons/fi";
import os, { errorText } from "../api";
import { BaseTag } from "./BaseTag";
import { Link } from "react-router-dom";
import {
  BASE_NAME,
  daysWord,
  longDate,
  money,
  pctOf,
  scoreParts,
  shortDate,
  signed,
} from "./format";
import type { BaseKey, Idea, OptionPick } from "./types";

type Draft = {
  kind: "stock" | "option" | "crypto";
  symbol: string;
  underlying: string;
  direction: "up" | "down";
  base: BaseKey;
  setup: string;
  option?: { type: "call" | "put"; strike: number; expiration: string };
  entryPrice: string;
  qty: string;
  target: string;
  stop: string;
  underlyingTarget: number;
  underlyingStop: number;
};

/** Record that you took it: price you got, how many, target and stop (filled in from the idea). */
function TrackForm({
  draft,
  onDone,
  onCancel,
}: {
  draft: Draft;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [d, setD] = useState(draft);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await os.post("/trading/plays", {
        ...d,
        entryPrice: Number(d.entryPrice),
        qty: Number(d.qty),
        target: Number(d.target) || null,
        stop: Number(d.stop) || null,
      });
      onDone();
    } catch (err) {
      setError(errorText(err, "Couldn't save it."));
      setSaving(false);
    }
  };
  const unit =
    d.kind === "option"
      ? "contracts"
      : d.kind === "crypto"
        ? "coins"
        : "shares";
  return (
    <div className="os-tr-track">
      <strong>
        Track it:{" "}
        {d.kind === "option" && d.option
          ? `${d.underlying} ${money(d.option.strike)} ${d.option.type}, expires ${longDate(d.option.expiration)}`
          : `${d.symbol.replace("-USD", "")} ${unit}`}
      </strong>
      <span className="os-small os-muted">
        You placed this with your broker; the desk tracks it and tells you when
        to sell.
      </span>
      <div className="os-tr-track__fields">
        <label>
          {d.kind === "option"
            ? "Price you paid (per share, e.g. 1.20)"
            : "Price you paid"}
          <input
            className="os-input"
            type="number"
            step="any"
            value={d.entryPrice}
            onChange={(e) => setD({ ...d, entryPrice: e.target.value })}
          />
        </label>
        <label>
          How many {unit}
          <input
            className="os-input"
            type="number"
            step="any"
            value={d.qty}
            onChange={(e) => setD({ ...d, qty: e.target.value })}
          />
        </label>
        <label>
          {d.kind === "option"
            ? "Sell the contract at (target)"
            : "Sell at (target)"}
          <input
            className="os-input"
            type="number"
            step="any"
            value={d.target}
            onChange={(e) => setD({ ...d, target: e.target.value })}
          />
        </label>
        <label>
          Get out at (stop)
          <input
            className="os-input"
            type="number"
            step="any"
            value={d.stop}
            onChange={(e) => setD({ ...d, stop: e.target.value })}
          />
        </label>
      </div>
      {error && <p className="os-bad os-small os-flat">{error}</p>}
      <div className="os-row">
        <button
          className="os-btn os-btn--primary os-btn--small"
          disabled={
            saving || !(Number(d.entryPrice) > 0) || !(Number(d.qty) > 0)
          }
          onClick={save}
        >
          Save to my plays
        </button>
        <button
          className="os-btn os-btn--ghost os-btn--small"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

/** One contract written out as a trade: what to buy, what to pay, when to sell, when to get out. */
function OptionPlan({
  o,
  idea,
  onTrack,
  maxContract,
}: {
  o: OptionPick;
  idea: Idea;
  onTrack: () => void;
  maxContract: number | null;
}) {
  const sym = idea.symbol;
  const put = o.type === "put";
  // The plan's last day, as the desk tracks it: 3 days before expiration, or
  // the setup's 4-week window from today, whichever comes first.
  const sellBy = (() => {
    const [y, m, d] = o.expiration.split("-").map(Number);
    const beforeExpiry = new Date(y, m - 1, d - 3);
    const windowEnd = new Date();
    windowEnd.setDate(windowEnd.getDate() + 28);
    const t = beforeExpiry < windowEnd ? beforeExpiry : windowEnd;
    return t.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  })();
  const oneRisks = o.mid * 100 * (o.base === "homeRun" ? 1 : o.lossPct / 100);
  return (
    <div className={`os-tr-opt ${o.overBudget ? "os-tr-over" : ""}`}>
      <div className="os-tr-opt__head">
        <div className="os-row" style={{ gap: 8, flexWrap: "wrap" }}>
          <BaseTag base={o.base} />
          <span className={`os-tr-kind os-tr-kind--${o.type}`}>
            {put ? "Put" : "Call"}
          </span>
          <strong>
            Buy the {sym} {money(o.strike)} {o.type}
          </strong>
          <span className="os-muted os-small">
            expires {longDate(o.expiration)} ({daysWord(o.days)})
          </span>
          {o.intent === "budget" && (
            <span className="os-tr-budgettag">Best under ${maxContract}</span>
          )}
        </div>
        <button
          className="os-btn os-btn--small"
          onClick={onTrack}
          aria-label={`Track ${o.contract}`}
        >
          <FiPlus /> I bought it
        </button>
      </div>
      <p className="os-small os-flat">
        The right to {put ? "sell" : "buy"} 100 shares of {sym} at{" "}
        {money(o.strike)} until {shortDate(o.expiration)}. It moves about{" "}
        {money(Math.abs(o.delta))} for each $1 {sym} moves; {o.note}.
      </p>
      <div className="os-tr-opt__grid">
        <div>
          <span>Enter at</span>
          <strong>{money(o.mid, 2)}</strong>
          <small className={o.overBudget ? "os-bad" : ""}>
            {money(o.cost, 0)} per contract
            {o.overBudget ? `, over your $${maxContract}` : ""}
          </small>
        </div>
        <div>
          <span>
            Sell when {sym} hits {money(idea.target)}
          </span>
          <strong className="os-ok">≈ {money(o.atTarget, 2)}</strong>
          <small className="os-ok">{signed(o.gainPct)}</small>
        </div>
        <div>
          <span>
            Get out if {sym} hits {money(idea.stop)}
          </span>
          <strong className="os-bad">≈ {money(o.atStop, 2)}</strong>
          <small className="os-bad">-{o.lossPct}%</small>
        </div>
        <div>
          <span>Break-even at expiry</span>
          <strong>{money(o.breakevenAtExpiry)}</strong>
          <small>
            {sym} {put ? "below" : "above"} this
          </small>
        </div>
        <div>
          <span>How many</span>
          <strong>
            {o.size?.qty
              ? `${o.size.qty} contract${o.size.qty === 1 ? "" : "s"}`
              : "1 at most"}
          </strong>
          <small title="More than this base's share of your weekly risk">
            {o.size?.qty
              ? `risk ${money(o.size.maxLoss, 0)}`
              : `1 risks ${money(oneRisks, 0)}`}
          </small>
        </div>
        <div>
          <span>Sell by</span>
          <strong>{sellBy}</strong>
          <small>don't hold to expiry</small>
        </div>
      </div>
      <p className="os-small os-muted os-flat">
        Use a limit order near {money(o.mid, 2)} (bid {money(o.bid, 2)}, ask{" "}
        {money(o.ask, 2)}).
      </p>
    </div>
  );
}

/** The score split into its parts, with what each means for this idea. */
function WhyScore({ idea }: { idea: Idea }) {
  const p = scoreParts(idea);
  const h = idea.history;
  const checks = Math.round(idea.strength / 20);
  return (
    <details className="os-tr-why">
      <summary>
        Why {idea.score}? Fit {p.fit} + reward {p.rr} + record {p.past}
      </summary>
      <ul>
        <li>
          <strong>Fit {p.fit}/30:</strong> {checks} of 5 checks passed for{" "}
          {idea.setupName.toLowerCase()} (the ticks above).
        </li>
        <li>
          <strong>Reward {p.rr}/24:</strong> {idea.rewardRisk.toFixed(1)} : 1.
          The target is {idea.gainPct}% away and the stop {idea.lossPct}%, set
          from support, resistance and this symbol's normal daily range.
        </li>
        <li>
          <strong>Record {p.past}/50:</strong>{" "}
          {h.n >= 5
            ? `in the last two years this setup fired ${h.n} times on ${idea.symbol.replace("-USD", "")} and reached the same gain before the same loss ${h.wins} times (${pctOf(h.hitRate)}), averaging ${signed(h.avgReturnPct)}.`
            : h.n
              ? `only ${h.n} past example${h.n === 1 ? "" : "s"} here, so it gets a neutral ${p.past} instead of a real hit rate.`
              : "no past examples here, so it gets a neutral 10."}
        </li>
      </ul>
      <Link to="/trading/how" className="os-small">
        How the desk decides
      </Link>
    </details>
  );
}

/** One idea: why it fired, the plan, how it's done before, and the ways to play it. */
export default function IdeaCard({
  idea,
  onTracked,
  openOptions = false,
  maxContract = null,
}: {
  idea: Idea;
  onTracked: () => void;
  openOptions?: boolean;
  maxContract?: number | null;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const up = idea.direction === "up";
  const h = idea.history;
  const base = {
    symbol: idea.symbol,
    underlying: idea.symbol,
    direction: idea.direction,
    setup: idea.setup,
    underlyingTarget: idea.target,
    underlyingStop: idea.stop,
  };
  const trackShares = () =>
    setDraft({
      ...base,
      kind: idea.kind,
      base: idea.base,
      entryPrice: String(idea.entry),
      qty: String(idea.size?.qty || ""),
      target: String(idea.target),
      stop: String(idea.stop),
    });
  const trackOption = (o: OptionPick) =>
    setDraft({
      ...base,
      kind: "option",
      symbol: o.contract,
      base: o.base,
      option: { type: o.type, strike: o.strike, expiration: o.expiration },
      entryPrice: String(o.mid),
      qty: String(o.size?.qty || 1),
      target: String(o.atTarget),
      stop: String(o.atStop),
    });

  return (
    <article
      className={`os-tr-idea ${idea.warning && h.n >= 5 ? "os-tr-idea--weak" : ""}`}
    >
      <header className="os-tr-idea__head">
        <div>
          <div className="os-row" style={{ gap: 8 }}>
            <strong className="os-tr-sym">
              {idea.symbol.replace("-USD", "")}
            </strong>
            <span className={`os-tr-dir ${up ? "up" : "down"}`}>
              {up ? <FiArrowUpRight /> : <FiArrowDownRight />}{" "}
              {up
                ? idea.kind === "crypto"
                  ? "Long"
                  : "Bullish"
                : "Bearish: puts"}
            </span>
            <BaseTag base={idea.base} />
          </div>
          <span className="os-small os-muted">
            {idea.setupName} · {idea.style} · {idea.asOf}
          </span>
        </div>
        <div
          className="os-tr-score"
          title="Signal strength, reward for the risk, and how it's done before"
        >
          <strong>{idea.score}</strong>
          <span>score</span>
        </div>
      </header>

      <div className="os-tr-plan">
        <div>
          <span>Enter around</span>
          <strong>{money(idea.entry)}</strong>
          <small>now {money(idea.price)}</small>
        </div>
        <div>
          <span>Sell at (target)</span>
          <strong className="os-ok">{money(idea.target)}</strong>
          <small>{signed(up ? idea.gainPct : -idea.gainPct)}</small>
        </div>
        <div>
          <span>Get out at (stop)</span>
          <strong className="os-bad">{money(idea.stop)}</strong>
          <small>{signed(up ? -idea.lossPct : idea.lossPct)}</small>
        </div>
        <div>
          <span>Reward : risk</span>
          <strong>{idea.rewardRisk.toFixed(1)} : 1</strong>
        </div>
        <div>
          <span>Before, here</span>
          <strong>{h.n ? `${h.wins} of ${h.n}` : "–"}</strong>
          <small>
            {h.n
              ? `${pctOf(h.hitRate)} hit · avg ${signed(h.avgReturnPct)}`
              : "no history"}
          </small>
        </div>
      </div>

      <ul className="os-tr-reasons">
        {idea.reasons.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      {idea.warning && <p className="os-tr-warn">{idea.warning}</p>}
      <WhyScore idea={idea} />

      {!idea.optionsOnly && (
        <div className="os-tr-shares">
          <span>
            <strong>
              {idea.kind === "crypto" ? "Buy the coin" : "Shares"}:
            </strong>{" "}
            {idea.size?.qty ? (
              <>
                {idea.size.qty} {idea.size.unit}
                {idea.size.qty === 1 ? "" : "s"} ≈{" "}
                {money(idea.size.qty * idea.entry, 0)}, risking about{" "}
                {money(idea.size.maxLoss, 0)} at the stop
              </>
            ) : idea.size?.budget ? (
              <>
                one {idea.kind === "crypto" ? "coin" : "share"} risks{" "}
                {money(Math.abs(idea.entry - idea.stop))} at the stop, more than
                this base's {money(idea.size.budget, 0)} of your weekly risk.
                {idea.kind === "crypto"
                  ? " Buy a fraction, or skip it."
                  : " Skip it, or raise the budget in Settings."}
              </>
            ) : (
              "set a weekly risk budget in Settings to size it"
            )}
          </span>
          <button className="os-btn os-btn--small" onClick={trackShares}>
            <FiPlus /> I bought it
          </button>
        </div>
      )}

      {idea.options && idea.options.length > 0 && (
        <details className="os-tr-ladder" open={openOptions}>
          <summary>
            <strong>
              {idea.options.length} {up ? "call" : "put"}
              {idea.options.length === 1 ? "" : "s"}
            </strong>{" "}
            <span className="os-muted">
              · ways to play it with options, pick your base:{" "}
              {[...new Set(idea.options.map((o) => o.base))]
                .map((b) => BASE_NAME[b])
                .join(", ")}
            </span>
          </summary>
          <p className="os-small os-muted os-flat">
            Each is one trade written out: what to buy, what to pay, and when to
            sell. Prices are the mid; gain and loss assume {idea.symbol} reaches
            the target or stop in about two weeks (or halfway to expiry).
            {maxContract
              ? idea.options.every((o) => o.overBudget)
                ? ` Nothing on ${idea.symbol} fits your $${maxContract} a contract: it's shown so you can see it, but this one is probably a pass. Try Find symbols for cheaper names.`
                : ` Contracts over your $${maxContract} are greyed out at the bottom.`
              : " Set a max per contract in Settings to see what fits your budget first."}
          </p>
          <div className="os-tr-opts">
            {[...idea.options]
              .sort((a, b) => Number(!!a.overBudget) - Number(!!b.overBudget))
              .map((o) => (
                <OptionPlan
                  key={o.contract}
                  o={o}
                  idea={idea}
                  onTrack={() => trackOption(o)}
                  maxContract={maxContract}
                />
              ))}
          </div>
        </details>
      )}
      {idea.kind === "stock" && idea.options && idea.options.length === 0 && (
        <p className="os-small os-muted os-flat">
          {idea.optionsError || "No liquid options that fit right now."}
        </p>
      )}

      {draft && (
        <TrackForm
          draft={draft}
          onCancel={() => setDraft(null)}
          onDone={() => {
            setDraft(null);
            onTracked();
          }}
        />
      )}
    </article>
  );
}
