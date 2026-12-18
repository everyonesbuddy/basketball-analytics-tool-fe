import { useState } from "react";
import type { FormEvent } from "react";
import os, { errorText } from "./api";
import { todayIso } from "./format";
import type { Category, CategoryInfo, Goal } from "./types";

type Structure = "single" | "multiple";
type Nature = "inanimate" | "animate";
type Time = "short" | "medium" | "long" | "live";

/** A row of tap-toggles; tapping the selected one clears it. */
function Toggles<T extends string>({ label, value, onChange, options }: { label: string; value: T | null; onChange: (v: T | null) => void; options: [T, string, string?][] }) {
  return (
    <div className="os-field" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="os-toggles">
        {options.map(([v, text, hint]) => (
          <button key={v} type="button" aria-pressed={value === v} title={hint} onClick={() => onChange(value === v ? null : v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Set, edit or reclassify a goal: the outcome, then three quick toggles and a
 * tool check. They set the pointers shown in this goal's blocks on Today.
 */
export default function GoalForm({ category, info, goal, onSaved, onCancel, onDelete }: { category: Category; info?: CategoryInfo; goal?: Goal | null; onSaved: () => void; onCancel: () => void; onDelete?: () => void }) {
  const o = goal?.obstacle;
  const [title, setTitle] = useState(goal?.title || "");
  const [structure, setStructure] = useState<Structure | null>(o?.structure || null);
  const [nature, setNature] = useState<Nature | null>(o?.nature || null);
  const [time, setTime] = useState<Time | null>(o?.timeToResult || null);
  const [toolMissing, setToolMissing] = useState(o?.hasTool === false);
  const [start, setStart] = useState(goal?.windowStart || todayIso());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    const body = {
      title,
      obstacle: { ...(o || { text: "", kind: "single", bounded: null, parallel: null }), structure, nature, timeToResult: time, hasTool: !toolMissing },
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

  return (
    <form className="os-form" onSubmit={submit}>
      <label>
        Goal: the complete, specific outcome
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Close 5 to 10 facilities for WiserShifts" required maxLength={200} autoFocus />
      </label>
      {!goal && info && (
        <p className="os-small os-muted os-flat">
          Runs {info.months === 1 ? "1 month" : `${info.months} months`} from{" "}
          <input type="date" className="os-inline-date" value={start} onChange={(e) => setStart(e.target.value)} aria-label="Window starts" />
        </p>
      )}
      <Toggles<Structure>
        label="Obstacle structure"
        value={structure}
        onChange={setStructure}
        options={[
          ["single", "1 single obstacle", "One coupled target standing in the way"],
          ["multiple", "Multiple obstacles", "Breaks into prerequisite or incremental sub-goals"],
        ]}
      />
      <Toggles<Nature>
        label="Target nature"
        value={nature}
        onChange={setNature}
        options={[
          ["inanimate", "Inanimate", "A physical or technical system: no anticipation"],
          ["animate", "Animate", "A person, team or your own habit: use a setup and unpredictable start times"],
        ]}
      />
      <Toggles<Time>
        label="Longest time to result per obstacle"
        value={time}
        onChange={setTime}
        options={[
          ["short", "Minutes / hours"],
          ["medium", "1 to 2 weeks"],
          ["long", "1 to 6 months"],
          ["live", "Live event"],
        ]}
      />
      <Toggles<"ready" | "missing">
        label="Tool check"
        value={toolMissing ? "missing" : "ready"}
        onChange={(v) => setToolMissing(v === "missing")}
        options={[
          ["ready", "Tool ready"],
          ["missing", "Missing tool", "Blocks go to getting the tool first"],
        ]}
      />
      {error && <div className="os-error">{error}</div>}
      <div className="os-actions">
        <button type="submit" className="os-btn os-btn--primary" disabled={saving}>{goal ? "Save" : "Set goal"}</button>
        <button type="button" className="os-btn" onClick={onCancel}>Cancel</button>
        {goal && onDelete && <button type="button" className="os-btn os-btn--ghost" onClick={onDelete} style={{ marginLeft: "auto" }}>Delete goal</button>}
      </div>
    </form>
  );
}
