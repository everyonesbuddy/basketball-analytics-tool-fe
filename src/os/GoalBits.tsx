import { useState } from "react";
import os, { errorText } from "./api";
import { ErrorNote } from "./Bits";
import type { Pointers } from "./types";

/** The goal's execution pointers: target, causation check, pacing rule, and the tool line when one is missing. */
export function PointerList({ p }: { p: Pointers }) {
  const rows: [string, string][] = [
    ...(p.tool ? ([["Tool", p.tool]] as [string, string][]) : []),
    ["Target", p.target],
    ["Causation check", p.causation],
    ...(p.pacing ? ([["Pacing", p.pacing]] as [string, string][]) : []),
  ];
  return (
    <ol className="os-pointers">
      {rows.map(([k, v]) => (
        <li key={k}>
          <strong>{k}:</strong> {v}
        </li>
      ))}
    </ol>
  );
}

/**
 * When a goal is cleared (or its window ends): expand the scope, roll it over
 * one window, or close it and set the next goal.
 */
export function WindowEndChoices({ goalId, onDone, onCancel }: { goalId: string; onDone: (outcome: "completed" | "expand" | "rollover") => void; onCancel?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const close = async (outcome: "completed" | "expand" | "rollover") => {
    setBusy(true);
    setError("");
    try {
      await os.post(`/goals/${goalId}/close`, { outcome });
      onDone(outcome);
    } catch (err) {
      setError(errorText(err, "Couldn't update the goal."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="os-close">
      <div className="os-actions">
        <button className="os-btn" disabled={busy} onClick={() => close("expand")} title="Done early: keep going with a wider scope until the window ends">Expand scope</button>
        <button className="os-btn" disabled={busy} onClick={() => close("rollover")} title="Start a fresh window with the same goal">Roll over 1 window</button>
        <button className="os-btn os-btn--primary" disabled={busy} onClick={() => close("completed")} title="Close it, then set the next goal in this category">Set next goal</button>
        {onCancel && <button className="os-btn os-btn--ghost" onClick={onCancel}>Cancel</button>}
      </div>
      {error && <ErrorNote text={error} />}
    </div>
  );
}
