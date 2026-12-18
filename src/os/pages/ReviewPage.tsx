import { useState } from "react";
import os, { errorText } from "../api";
import { Card, CategoryTag, ErrorNote, Loading, PageHead } from "../Bits";
import { WindowEndChoices } from "../GoalBits";
import { CATEGORY_COLOR, shortDate } from "../format";
import type { ReviewGoal, ReviewStatus } from "../types";
import { useLoad } from "../useLoad";

type Data = {
  week: { start: string; end: string };
  goals: ReviewGoal[];
  saved: { notes: string; entries?: { goal: string; status?: ReviewStatus | null }[] } | null;
};

const STATUS: [ReviewStatus, string][] = [
  ["on-track", "Moving smoothly"],
  ["stalled", "Stalled / past expected time"],
  ["cleared", "Goal cleared"],
];

const STALLED =
  "Tool ceiling alert: stop repeating the same stimulus. Upgrade your tool, switch to a setup and primary strike (different stimuli, one after another), or vary your start time.";

/** One goal: a status tap, and what that status calls for. */
function GoalRow({ g, status, onStatus, onClosed }: { g: ReviewGoal; status: ReviewStatus | null; onStatus: (s: ReviewStatus | null) => void; onClosed: () => void }) {
  const ending = !g.window.ended && g.window.daysLeft <= 3;
  return (
    <Card accent={CATEGORY_COLOR[g.category]}>
      <div className="os-row os-goalhead">
        <CategoryTag category={g.category} />
        <strong>{g.title}</strong>
        <span className="os-pill">{g.window.ended ? "window ended" : `${g.window.daysLeft} days left`}</span>
      </div>
      <div className="os-toggles" role="group" aria-label="Status">
        {STATUS.map(([v, text]) => (
          <button key={v} type="button" aria-pressed={status === v} onClick={() => onStatus(status === v ? null : v)}>
            {text}
          </button>
        ))}
      </div>
      {status === "on-track" && <p className="os-small os-flat">Keep your current causation pathway and pacing.</p>}
      {status === "stalled" && <div className="os-note">{STALLED}</div>}
      {(status === "cleared" || ending || g.window.ended) && (
        <>
          {status !== "cleared" && <p className="os-small os-flat">{g.window.ended ? "The window has ended." : "The window ends this week."}</p>}
          <WindowEndChoices goalId={g.goalId} onDone={onClosed} />
        </>
      )}
    </Card>
  );
}

function ResetForm({ data, onSaved }: { data: Data; onSaved: () => void }) {
  const savedStatus = new Map((data.saved?.entries || []).map((e) => [String(e.goal), e.status || null]));
  const [status, setStatus] = useState<Record<string, ReviewStatus | null>>(() => Object.fromEntries(data.goals.map((g) => [g.goalId, savedStatus.get(g.goalId) || null])));
  const [notes, setNotes] = useState(data.saved?.notes || "");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const save = async () => {
    setError("");
    setMsg("");
    try {
      await os.post("/review", { date: data.week.start, notes, entries: data.goals.map((g) => ({ goal: g.goalId, status: status[g.goalId] })) });
      setMsg("Weekly reset done.");
      onSaved();
    } catch (err) {
      setError(errorText(err, "Couldn't save the reset."));
    }
  };

  return (
    <>
      {data.goals.length === 0 && <Card><p className="os-muted">No active goals yet. Set them under Goals.</p></Card>}
      {data.goals.map((g) => (
        <GoalRow key={g.goalId} g={g} status={status[g.goalId]} onStatus={(s) => setStatus((x) => ({ ...x, [g.goalId]: s }))} onClosed={onSaved} />
      ))}
      <Card title="Next week's focus / adjustments">
        <textarea className="os-textarea" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Note any tool upgrades, schedule swaps, or new goals for Monday…" />
        {error && <ErrorNote text={error} />}
        {msg && <p className="os-ok">{msg}</p>}
        <div className="os-actions">
          <button className="os-btn os-btn--primary" onClick={save}>Complete weekly reset</button>
        </div>
      </Card>
    </>
  );
}

/** Sunday's 5-minute reset: one status tap per goal, what to do if stalled or cleared, and a note for Monday. */
export default function ReviewPage() {
  const { data, error, reload } = useLoad<Data>(() => os.get("/review").then((r) => r.data));
  if (error) return <ErrorNote text={error} />;
  if (!data) return <Loading />;
  return (
    <div className="os-page">
      <PageHead title="Weekly reset" sub={`Sunday · 2:00 to 2:30 PM · Week of ${shortDate(data.week.start)}. Check resistance, spot tool ceilings, set next targets.`} />
      <ResetForm key={data.week.start + (data.saved ? "s" : "")} data={data} onSaved={reload} />
    </div>
  );
}
