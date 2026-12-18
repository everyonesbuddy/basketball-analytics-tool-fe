import { useState } from "react";
import type { FormEvent } from "react";
import os, { errorText } from "./api";
import { todayIso } from "./format";
import type { Arrangement, Category, CategoryInfo, Form, Goal, Nature, Situation, Structure, TimeToResult } from "./types";

const FORMS: [Form, string][] = [
  ["rigid", "Rigid body: one solid thing that moves as a whole"],
  ["articulated", "Articulated body: parts joined, like a door, a body, one person"],
  ["network", "Multi-agent network: several agents coordinating, like a defense or a team"],
];
const ARRANGEMENTS: [Arrangement, string][] = [
  ["series", "In series: one after another along the route (each unlocks the next)"],
  ["distributed", "Distributed: spread out, any order (customers, vendors)"],
  ["recurring-time", "Recurring across time: one, then another later (possessions)"],
  ["recurring-place", "Recurring across place: one in each location (stores)"],
  ["recurring-both", "Recurring across time and place (markets over weeks)"],
];
const SITUATIONS: [Situation, string][] = [
  ["zero-sum", "Zero-sum: their loss is my gain (an opponent)"],
  ["non-zero-sum", "Non-zero-sum: we can both win (a buyer, a supplier)"],
  ["mixed", "Mixed: shared and competing interests (a partner)"],
];
const TIMES: [TimeToResult, string][] = [
  ["short", "Minutes or hours per obstacle (Boundary 1: clear several per block)"],
  ["medium", "1 to 2 weeks per obstacle (Boundary 2: lock onto one, sprint)"],
  ["long", "1 to 6 months, one heavy obstacle (Boundary 3: sustain it every block)"],
  ["live", "A live event window (Boundary 4: attack in real time)"],
];
const PERMS: [number, string][] = [
  [1, "1. Single stimulus (fastest, high risk)"],
  [2, "2. Same type, one after another (safest)"],
  [3, "3. Same type, at the same time"],
  [4, "4. Different types, one after another (best overall)"],
  [5, "5. Different types, at the same time"],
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
 * Set or edit a goal. The window comes from the category. The rest follows
 * the framework's setup: what "done" looks like, then the obstacle,
 * classified (single or multiple, animate or inanimate, tool check), and its
 * time to result, which sets the pacing boundary. Everything past the name
 * is optional and can be filled in later.
 */
export default function GoalForm({ category, info, goal, onSaved, onCancel, onDelete }: { category: Category; info?: CategoryInfo; goal?: Goal | null; onSaved: () => void; onCancel: () => void; onDelete?: () => void }) {
  const o = goal?.obstacle;
  const [title, setTitle] = useState(goal?.title || "");
  const [outcome, setOutcome] = useState(goal?.outcome || "");
  const [obstacleText, setObstacleText] = useState(o?.text || "");
  const [internal, setInternal] = useState(Boolean(o?.internal));
  const [structure, setStructure] = useState<Structure | null>(o?.structure || (o?.kind === "tiered" ? "multiple" : null));
  const [form, setForm] = useState<Form | null>(o?.form || null);
  const [arrangement, setArrangement] = useState<Arrangement | null>(o?.arrangement || null);
  const [nature, setNature] = useState<Nature | null>(o?.nature || null);
  const [situation, setSituation] = useState<Situation | null>(o?.situation || null);
  const [hasTool, setHasTool] = useState<"yes" | "no" | null>(o?.hasTool === true ? "yes" : o?.hasTool === false ? "no" : null);
  const [time, setTime] = useState<TimeToResult | null>(o?.timeToResult || null);
  const [permutation, setPermutation] = useState<number | null>(o?.permutation || null);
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
      obstacle: {
        text: obstacleText,
        internal,
        structure,
        form,
        arrangement,
        nature,
        situation,
        hasTool: hasTool === null ? null : hasTool === "yes",
        timeToResult: time,
        permutation,
      },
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

  const classified = Boolean(o?.structure || o?.nature || o?.timeToResult || o?.internal);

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
        <summary>Setup: outcome, obstacle and pacing (optional)</summary>
        <div className="os-form" style={{ marginTop: 8 }}>
          <label>
            1. What "done" looks like (scoped to the window)
            <input value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="e.g. Visible abs and +20 lb on my main lifts" />
          </label>

          <fieldset className="os-fieldset">
            <legend>2. The obstacle</legend>
            <label>
              What stands in the way
              <input value={obstacleText} onChange={(e) => setObstacleText(e.target.value)} placeholder="e.g. Late-night snacking habit; 3 locked doors; 200 prospects" />
            </label>
            <label className="os-check">
              <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
              It's me: my own habits, energy, thoughts or missing skills
            </label>
            {internal ? (
              <p className="os-small os-muted os-flat">That's a single obstacle (articulated body) and animate (mixed situation): part of you wants it, part resists.</p>
            ) : (
              <>
                <Choice<Structure>
                  label="Single or multiple?"
                  value={structure}
                  onChange={setStructure}
                  options={[
                    ["single", "Single: one coupled system (changing one part changes the rest)"],
                    ["multiple", "Multiple: separate obstacles, not coupled to each other"],
                  ]}
                />
                {structure === "single" && <Choice<Form> label="Its form" value={form} onChange={setForm} options={FORMS} />}
                {structure === "multiple" && <Choice<Arrangement> label="How they're arranged" value={arrangement} onChange={setArrangement} options={ARRANGEMENTS} />}
                <Choice<Nature>
                  label="Animate or inanimate?"
                  value={nature}
                  onChange={setNature}
                  options={[
                    ["animate", "Animate: living agents that sense and respond"],
                    ["inanimate", "Inanimate: things or systems with no wants"],
                  ]}
                />
                {nature === "animate" && <Choice<Situation> label="Their goal relationship to yours" value={situation} onChange={setSituation} options={SITUATIONS} />}
              </>
            )}
            <Choice<"yes" | "no">
              label="Tool check: do you have the tool to attack it?"
              value={hasTool}
              onChange={setHasTool}
              options={[
                ["yes", "Yes"],
                ["no", "No: getting it is the first prerequisite sub-goal"],
              ]}
            />
          </fieldset>

          <fieldset className="os-fieldset">
            <legend>3. Time to result and pacing</legend>
            <Choice<TimeToResult> label="Time to result, per obstacle, for the longest causation option" value={time} onChange={setTime} options={TIMES} />
            <Choice<number> label="The permutation you plan to use" value={permutation} onChange={setPermutation} options={PERMS} />
            <p className="os-small os-muted os-flat">After you save, the goal shows the causal rule and best permutations for this obstacle.</p>
          </fieldset>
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
