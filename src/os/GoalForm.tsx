import { useState } from "react";
import type { FormEvent } from "react";
import os, { errorText } from "./api";
import { todayIso } from "./format";
import type { Arrangement, Category, CategoryInfo, Goal, Structure, TimeToResult } from "./types";

const ARRANGEMENTS: [Arrangement, string][] = [
  ["series", "In order: each one unlocks the next"],
  ["distributed", "Any order, or they keep coming"],
];
const TIMES: [TimeToResult, string][] = [
  ["short", "Minutes or hours"],
  ["medium", "1 to 2 weeks"],
  ["long", "1 to 6 months"],
  ["live", "Live, during an event"],
];
/** A select whose empty choice is "Not sure yet". */
function Choice<T extends string | number>({ label, value, onChange, options }: { label: string; value: T | null; onChange: (v: T | null) => void; options: [T, string][] }) {
  return (
    <label>
      {label}
      <select
        value={value === null ? "" : String(value)}
        onChange={(e) => {
          const hit = options.find(([v]) => String(v) === e.target.value);
          onChange(hit ? hit[0] : null);
        }}
      >
        <option value="">Not sure yet</option>
        {options.map(([v, text]) => (
          <option key={String(v)} value={String(v)}>{text}</option>
        ))}
      </select>
    </label>
  );
}

/**
 * Set or edit a goal. The window comes from the category. Optional: what
 * "done" looks like, the obstacle, single or multiple, and the time to
 * result, which together give the goal's daily reminder.
 */
export default function GoalForm({ category, info, goal, onSaved, onCancel, onDelete }: { category: Category; info?: CategoryInfo; goal?: Goal | null; onSaved: () => void; onCancel: () => void; onDelete?: () => void }) {
  const o = goal?.obstacle;
  const [title, setTitle] = useState(goal?.title || "");
  const [outcome, setOutcome] = useState(goal?.outcome || "");
  const [obstacleText, setObstacleText] = useState(o?.text || "");
  const [structure, setStructure] = useState<Structure | null>(o?.structure || (o?.kind === "tiered" ? "multiple" : null));
  const [arrangement, setArrangement] = useState<Arrangement | null>(o?.arrangement === "series" ? "series" : o?.arrangement ? "distributed" : null);
  const [time, setTime] = useState<TimeToResult | null>(o?.timeToResult || null);
  const [start, setStart] = useState(goal?.windowStart || todayIso());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    const body = {
      title,
      outcome,
      obstacle: { text: obstacleText, structure, arrangement, timeToResult: time },
      ...(goal ? {} : { category, windowStart: start }),
    };
    try {
      if (goal) await os.patch(`/goals/${goal._id}`, body);
      else await os.post("/goals", body);
      onSaved();
    } catch (err) {
      setError(errorText(err, "Couldn't save the goal."));
    } finally {
      setSaving(false);
    }
  };

  const classified = Boolean(o?.structure || o?.timeToResult);

  return (
    <form className="os-form" onSubmit={submit}>
      <label>
        Goal
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Get a six pack and improve strength" required maxLength={200} autoFocus />
      </label>
      {!goal && info && (
        <p className="os-small os-muted os-flat">
          Runs {info.months === 1 ? "1 month" : `${info.months} months`} from{" "}
          <input type="date" className="os-inline-date" value={start} onChange={(e) => setStart(e.target.value)} aria-label="Window starts" />
        </p>
      )}
      <details className="os-details" open={Boolean(goal?.outcome || o?.text || classified)}>
        <summary>Obstacle and daily reminder (optional)</summary>
        <div className="os-form" style={{ marginTop: 8 }}>
          <label>
            What "done" looks like
            <input value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="e.g. Visible abs and +20 lb on my main lifts" />
          </label>
          <label>
            The obstacle
            <input value={obstacleText} onChange={(e) => setObstacleText(e.target.value)} placeholder="e.g. Late-night snacking; 200 prospects; 3 locked doors" />
          </label>
          <Choice<Structure>
            label="Single or multiple obstacles?"
            value={structure}
            onChange={setStructure}
            options={[
              ["single", "Single: one connected obstacle"],
              ["multiple", "Multiple: separate obstacles"],
            ]}
          />
          {structure === "multiple" && <Choice<Arrangement> label="Order" value={arrangement} onChange={setArrangement} options={ARRANGEMENTS} />}
          <Choice<TimeToResult> label="Time to result per obstacle (longest option)" value={time} onChange={setTime} options={TIMES} />
        </div>
      </details>
      {error && <div className="os-error">{error}</div>}
      <div className="os-actions">
        <button type="submit" className="os-btn os-btn--primary" disabled={saving}>{goal ? "Save" : "Set goal"}</button>
        <button type="button" className="os-btn" onClick={onCancel}>Cancel</button>
        {goal && onDelete && <button type="button" className="os-btn os-btn--ghost" onClick={onDelete} style={{ marginLeft: "auto" }}>Delete goal</button>}
      </div>
    </form>
  );
}
