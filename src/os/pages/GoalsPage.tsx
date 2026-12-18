import { useState } from "react";
import os from "../api";
import { Card, CategoryTag, ErrorNote, Loading, PageHead } from "../Bits";
import GoalForm from "../GoalForm";
import { WindowEndChoices } from "../GoalBits";
import { CATEGORY_COLOR, shortDate } from "../format";
import type { CategoryInfo, Framework, Goal, Today, TodayGoal } from "../types";
import { useLoad } from "../useLoad";

type Data = { today: Today; framework: Framework; history: Goal[] };

const load = (): Promise<Data> =>
  Promise.all([os.get("/today"), os.get("/framework"), os.get("/goals")]).then(([t, f, g]) => ({
    today: t.data,
    framework: f.data,
    history: (g.data.goals as Goal[]).filter((x) => x.status !== "active"),
  }));

/** One slot: the goal, its window countdown, its obstacle and pacing tag, and two actions. */
function GoalCard({ info, row, onChanged }: { info: CategoryInfo; row: TodayGoal; onChanged: () => void }) {
  const [view, setView] = useState<"" | "edit" | "close" | "new">("");
  const g = row.goal;
  const done = () => {
    setView("");
    onChanged();
  };

  return (
    <Card accent={CATEGORY_COLOR[info.key]}>
      <div className="os-row os-goalhead">
        <CategoryTag category={info.key} />
        <strong>{info.name}</strong>
        <span className="os-muted os-small">
          {row.days} · {info.months}-month window
        </span>
      </div>

      {!g && view !== "new" && (
        <div>
          <p className="os-muted">No active goal.</p>
          <button className="os-btn os-btn--primary" onClick={() => setView("new")}>Set a goal</button>
        </div>
      )}
      {!g && view === "new" && <GoalForm category={info.key} info={info} onSaved={done} onCancel={() => setView("")} />}

      {g && view === "edit" && (
        <GoalForm
          category={info.key}
          goal={g}
          onSaved={done}
          onCancel={() => setView("")}
          onDelete={async () => {
            if (!window.confirm(`Delete "${g.title}"? This can't be undone. (To finish it instead, use Complete window.)`)) return;
            await os.delete(`/goals/${g._id}`);
            done();
          }}
        />
      )}
      {g && view !== "edit" && (
        <>
          <span className="os-pill">
            {shortDate(g.windowStart)} to {shortDate(g.windowEnd)} · {row.window?.ended ? "window ended" : `${row.window?.daysLeft} days left`}
          </span>
          <h3 className="os-goal-title">{g.title}</h3>
          {row.pointers?.tag ? <span className="os-dna">{row.pointers.tag}</span> : <span className="os-muted os-small">No obstacle or pacing set. Edit to add them.</span>}
          {row.window?.next && <div className="os-note">{row.window.next.text}</div>}
          {view === "close" ? (
            <WindowEndChoices goalId={g._id} onDone={done} onCancel={() => setView("")} />
          ) : (
            <div className="os-actions">
              <button className="os-btn" onClick={() => setView("edit")}>Edit / reclassify</button>
              <button className="os-btn" onClick={() => setView("close")}>Complete window</button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

/** The 6-slot board: one active goal per category, grouped by pillar. */
export default function GoalsPage() {
  const { data, error, reload } = useLoad<Data>(load);
  if (error) return <ErrorNote text={error} />;
  if (!data) return <Loading />;
  const rows = new Map(data.today.goals.map((g) => [g.category, g]));
  const groups = [...new Set(data.framework.categories.map((c) => c.group))];

  return (
    <div className="os-page">
      <PageHead title="Active goals" sub="6 categories, 1 active goal each. 2 daily anchors and 4 that alternate every other day." />
      {groups.map((group) => (
        <div key={group} className="os-group">
          <h2 className="os-group__title">{group}</h2>
          <div className="os-grid2">
            {data.framework.categories
              .filter((c) => c.group === group)
              .map((c) => (
                <GoalCard key={c.key} info={c} row={rows.get(c.key)!} onChanged={reload} />
              ))}
          </div>
        </div>
      ))}
      {data.history.length > 0 && (
        <Card title="Past goals">
          <ul className="os-list">
            {data.history.map((g) => (
              <li key={g._id}>
                <CategoryTag category={g.category} /> {g.title} <span className="os-muted">· {g.status === "rolled" ? "rolled over" : g.status} · {shortDate(g.windowStart)} to {shortDate(g.windowEnd)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
