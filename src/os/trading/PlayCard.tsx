import { useState } from "react";
import os, { errorText } from "../api";
import { BaseTag } from "./BaseTag";
import { daysWord, longDate, money, shortDate, signed } from "./format";
import type { AdviceAction, Play } from "./types";

const ACTION_LABEL: Record<AdviceAction, string> = {
  sell: "Sell",
  take_profit: "Take profit",
  trim: "Sell half",
  cut: "Cut it",
  hold: "Hold",
  watch: "Watch",
};

/** "CALL", "PUT", "SHARES", "CRYPTO": what kind of position it is, in one word. */
function kindWord(p: Play) {
  if (p.kind === "option") return p.option?.type === "put" ? "Put" : "Call";
  return p.kind === "crypto"
    ? "Crypto"
    : p.direction === "down"
      ? "Short"
      : "Shares";
}

/** One sentence that says what you hold, in plain words. */
function holding(p: Play) {
  const sym = (p.underlying || p.symbol).replace("-USD", "");
  const open = p.status === "open";
  if (p.kind === "option" && p.option?.strike) {
    const put = p.option.type === "put";
    const n = p.qty;
    return (
      <>
        You own{" "}
        <strong>
          {n} {sym} {money(p.option.strike)} {put ? "put" : "call"}
          {n === 1 ? "" : "s"}
        </strong>{" "}
        expiring <strong>{longDate(p.option.expiration)}</strong>: the right to{" "}
        {put ? "sell" : "buy"} {n * 100} shares of {sym} at{" "}
        {money(p.option.strike)}. You paid {money(p.entryPrice)} a share,{" "}
        {money(p.entryPrice * 100 * n, 0)} in all. It gains when {sym}{" "}
        {put ? "falls" : "rises"}.
      </>
    );
  }
  const unit = p.kind === "crypto" ? "coin" : "share";
  return (
    <>
      {!open ? "You had" : p.direction === "down" ? "You are short" : "You own"}{" "}
      <strong>
        {p.qty} {sym} {unit}
        {p.qty === 1 ? "" : "s"}
      </strong>{" "}
      bought at {money(p.entryPrice)}, {money(p.entryPrice * p.qty, 0)} in all.
      {!open && p.exitPrice !== null ? ` Sold at ${money(p.exitPrice)}.` : ""}
    </>
  );
}

/** Stop on the left, target on the right, a dot for where the price is now. */
function Track({ p }: { p: Play }) {
  const a = p.advice;
  if (!a || a.progress === null) return null;
  const useStock =
    p.kind === "option" &&
    p.underlyingTarget &&
    p.underlyingStop &&
    p.underlyingPrice;
  const stop = useStock ? p.underlyingStop : p.stop;
  const target = useStock ? p.underlyingTarget : p.target;
  const now = useStock ? p.underlyingPrice : p.lastPrice;
  const left = Math.max(0, Math.min(100, a.progress * 100));
  const sym = (p.underlying || p.symbol).replace("-USD", "");
  return (
    <div
      className="os-tr-track-bar"
      aria-label="Where the price is between the stop and the target"
    >
      <div className="os-tr-track-bar__line">
        <span className="os-tr-track-bar__dot" style={{ left: `${left}%` }} />
      </div>
      <div className="os-tr-track-bar__labels">
        <span className="os-bad">Stop {money(stop)}</span>
        <span>
          {useStock ? `${sym} ` : ""}now {money(now)}
        </span>
        <span className="os-ok">Target {money(target)}</span>
      </div>
    </div>
  );
}

/** An open or closed play: what it is, what to do now, and the numbers. */
export default function PlayCard({
  p,
  reload,
}: {
  p: Play;
  reload: () => void;
}) {
  const [closing, setClosing] = useState(false);
  const [price, setPrice] = useState(String(p.lastPrice ?? ""));
  const [reason, setReason] = useState(p.hit || "manual");
  const [error, setError] = useState("");
  const open = p.status === "open";
  const a = p.advice;
  const opt = p.kind === "option" ? p.option : null;
  const mult = p.kind === "option" ? 100 : 1;
  const sym = (p.underlying || p.symbol).replace("-USD", "");
  const r = p.returnPct;
  const now = open ? p.lastPrice : p.exitPrice;
  const pl =
    now !== null
      ? (now - p.entryPrice) *
        p.qty *
        mult *
        (p.kind !== "option" && p.direction === "down" ? -1 : 1)
      : null;
  const worth = now !== null ? now * p.qty * mult : null;

  const close = async () => {
    try {
      await os.patch(`/trading/plays/${p._id}`, {
        close: { price: Number(price), reason },
      });
      reload();
    } catch (err) {
      setError(errorText(err, "Couldn't close it."));
    }
  };

  return (
    <li className={`os-tr-pcard ${open ? "" : "is-closed"}`}>
      <header className="os-tr-pcard__head">
        <div className="os-row" style={{ gap: 8, flexWrap: "wrap" }}>
          <strong className="os-tr-sym">{sym}</strong>
          <span
            className={`os-tr-kind os-tr-kind--${kindWord(p).toLowerCase()}`}
          >
            {kindWord(p)}
          </span>
          {opt?.strike ? (
            <span className="os-tr-pcard__contract">
              {money(opt.strike)} strike · exp {shortDate(opt.expiration)}
            </span>
          ) : null}
          <BaseTag base={p.base} />
          {open &&
            a?.daysLeft !== null &&
            a?.daysLeft !== undefined &&
            a.daysLeft >= 0 && (
              <span
                className={`os-tag ${a.daysLeft <= 7 ? "os-tag--warn" : ""}`}
              >
                {a.daysLeft === 0
                  ? "Expires today"
                  : `${daysWord(a.daysLeft)} left`}
              </span>
            )}
          {!open && (
            <span className="os-tag">
              Closed {p.exitReason ? `(${p.exitReason})` : ""}
            </span>
          )}
        </div>
        <div
          className={`os-tr-pcard__pl ${r === null ? "" : r >= 0 ? "os-ok" : "os-bad"}`}
        >
          <strong>{signed(r)}</strong>
          {pl !== null && (
            <small>
              {pl >= 0 ? "+" : "-"}
              {money(Math.abs(pl), 0)}
            </small>
          )}
        </div>
      </header>

      <p className="os-tr-pcard__what">{holding(p)}</p>

      {open && a && (
        <div className={`os-tr-advice os-tr-advice--${a.action}`}>
          <div className="os-tr-advice__top">
            <span className="os-tr-advice__badge">
              {ACTION_LABEL[a.action]}
            </span>
            <strong>{a.headline}</strong>
            {a.urgency === "now" && (
              <span className="os-tr-advice__urgent">Now</span>
            )}
            {a.urgency === "soon" && (
              <span className="os-tr-advice__soon">This week</span>
            )}
          </div>
          {a.reasons.length > 0 && (
            <ul>
              {a.reasons.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="os-tr-pcard__grid">
        <div>
          <span>Entered</span>
          <strong>{money(p.entryPrice)}</strong>
          <small>
            {new Date(p.openedAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}
          </small>
        </div>
        <div>
          <span>{open ? "Now" : "Sold at"}</span>
          <strong>{money(now)}</strong>
          <small>
            {worth !== null
              ? `worth ${money(worth, 0)}`
              : open
                ? "update prices"
                : ""}
          </small>
        </div>
        <div>
          <span>Sell at (target)</span>
          <strong className="os-ok">{money(p.target)}</strong>
          {opt && p.underlyingTarget ? (
            <small>
              when {sym} hits {money(p.underlyingTarget)}
            </small>
          ) : null}
        </div>
        <div>
          <span>Get out at (stop)</span>
          <strong className="os-bad">{money(p.stop)}</strong>
          {opt && p.underlyingStop ? (
            <small>
              if {sym} hits {money(p.underlyingStop)}
            </small>
          ) : null}
        </div>
        {opt && open && (
          <>
            <div>
              <span>{sym} now</span>
              <strong>{money(p.underlyingPrice)}</strong>
              <small>
                {a?.moneyness === "in"
                  ? "in the money"
                  : a?.moneyness === "out"
                    ? "out of the money"
                    : a?.moneyness === "at"
                      ? "at the money"
                      : ""}
              </small>
            </div>
            <div>
              <span>Break-even at expiry</span>
              <strong>
                {money(
                  a?.breakeven ??
                    (opt.strike
                      ? opt.strike +
                        (opt.type === "put" ? -p.entryPrice : p.entryPrice)
                      : null),
                )}
              </strong>
              <small>
                {sym} {opt.type === "put" ? "below" : "above"} this
              </small>
            </div>
          </>
        )}
        {open && a && (
          <div>
            <span>Plan ends</span>
            <strong>{shortDate(a.exitBy)}</strong>
            <small>
              {opt
                ? "sell by, don't hold to expiry"
                : "review if it hasn't moved"}
            </small>
          </div>
        )}
      </div>

      {open && <Track p={p} />}
      {open && p.lastCheckedAt && (
        <p className="os-small os-muted os-flat">
          Prices as of{" "}
          {new Date(p.lastCheckedAt).toLocaleString("en-US", {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
        </p>
      )}

      {open &&
        (closing ? (
          <div className="os-row">
            <input
              className="os-input"
              type="number"
              step="any"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              aria-label="Sold at"
              style={{ width: 120 }}
            />
            <select
              className="os-input"
              value={reason}
              onChange={(e) => setReason(e.target.value as typeof reason)}
              aria-label="Why"
            >
              <option value="target">Hit target</option>
              <option value="stop">Hit stop</option>
              <option value="manual">My call</option>
              <option value="expired">Expired</option>
            </select>
            <button
              className="os-btn os-btn--small os-btn--primary"
              onClick={close}
              disabled={!(Number(price) >= 0)}
            >
              Close it
            </button>
            <button
              className="os-btn os-btn--small os-btn--ghost"
              onClick={() => setClosing(false)}
            >
              Cancel
            </button>
            {error && <span className="os-bad os-small">{error}</span>}
          </div>
        ) : (
          <div className="os-row">
            <button
              className="os-btn os-btn--small"
              onClick={() => setClosing(true)}
            >
              I sold it
            </button>
            <button
              className="os-link os-link--muted"
              onClick={async () => {
                if (
                  window.confirm(
                    "Delete this play? (Use 'I sold it' to keep it in your record.)",
                  )
                ) {
                  await os.delete(`/trading/plays/${p._id}`);
                  reload();
                }
              }}
            >
              Delete
            </button>
          </div>
        ))}
    </li>
  );
}
