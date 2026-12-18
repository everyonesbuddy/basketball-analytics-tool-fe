import { useState } from "react";
import { FiCheck } from "react-icons/fi";
import os, { errorText } from "./api";
import type { Outcome } from "./types";

/** What you tapped, said back the same way. */
const OUTCOME_DONE: Record<Outcome, string> = {
  progress: "Moved it forward today",
  cleared: "Cleared for this period",
};

/** What you tapped, with Undo (deletes that check-in). */
export function CheckedIn({ outcome, logId, onUndone }: { outcome: Outcome | null | undefined; logId?: string | null; onUndone?: () => void }) {
  if (!outcome) return null;
  return (
    <span className="os-ok os-checkedin">
      <FiCheck /> {OUTCOME_DONE[outcome]}
      {logId && onUndone && (
        <button
          className="os-link os-small"
          style={{ marginLeft: 6 }}
          onClick={async () => {
            await os.delete(`/logs/${logId}`);
            onUndone();
          }}
        >
          Undo
        </button>
      )}
    </span>
  );
}

/** How to run a goal block, by the goal's pacing boundary. The daily win is applying the cause, not the obstacle giving way. */
export function ModeReminders() {
  const rows: [string, string][] = [
    ["Missing a tool?", "The block goes to getting it: a prerequisite sub-goal."],
    ["Boundary 1, minutes or hours each?", "Clear as many as you can; count them."],
    ["Boundary 2, 1 to 2 weeks each?", "Stay locked on the one obstacle; keep the stimulus going."],
    ["Boundary 3, months?", "Sustain it; showing up is the win, the trend is weekly."],
    ["Boundary 4, live?", "Attack each one in real time until the clock runs out."],
  ];
  return (
    <div className="os-modehints">
      <span className="os-kicker">How to run the block</span>
      <ul>
        {rows.map(([q, a]) => (
          <li key={q}>
            {q} <span>{a}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The daily check-in: two buttons, moved it forward today or cleared the
 * goal for this period. `links`: the same two as small links (the timeline).
 */
export default function QuickLog({ goalId, block, date, onSaved, links = false }: { goalId: string; block?: string; date?: string; onSaved: (outcome: Outcome) => void; links?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async (outcome: Outcome) => {
    setBusy(true);
    setError("");
    try {
      await os.post("/logs", { goal: goalId, outcome, block, date });
      onSaved(outcome);
    } catch (err) {
      setError(errorText(err, "Couldn't save."));
    } finally {
      setBusy(false);
    }
  };

  if (links) {
    return (
      <span className="os-row os-small">
        <button className="os-link" disabled={busy} onClick={() => send("progress")}>Moved it forward today</button>
        <button className="os-link" disabled={busy} onClick={() => send("cleared")}>Cleared for this period</button>
        {error && <span className="os-bad">{error}</span>}
      </span>
    );
  }

  return (
    <div className="os-quicklog">
      <div className="os-actions">
        <button className="os-btn os-btn--primary" disabled={busy} onClick={() => send("progress")}>Moved it forward today</button>
        <button className="os-btn" disabled={busy} onClick={() => send("cleared")}>Cleared the goal for this period</button>
      </div>
      {error && <div className="os-error">{error}</div>}
    </div>
  );
}
