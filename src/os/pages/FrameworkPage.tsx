import os from "../api";
import { Card, CategoryTag, ErrorNote, Loading, PageHead } from "../Bits";
import { clock } from "../format";
import { ExecutionReminder } from "../QuickLog";
import type { Framework } from "../types";
import { useLoad } from "../useLoad";

/** The cheat sheet: how to execute, the categories and windows, window ends, the weekly review, the schedules and the quotes. Printable. */
export default function FrameworkPage() {
  const { data, error } = useLoad<Framework>(() => os.get("/framework").then((r) => r.data));
  if (error) return <ErrorNote text={error} />;
  if (!data) return <Loading />;
  const f = data.framework;
  return (
    <div className="os-page">
      <PageHead
        title="Framework"
        sub="Your goals, their windows, and the schedule that runs them."
        right={
          <button className="os-btn no-print" onClick={() => window.print()}>
            Print
          </button>
        }
      />
      <Card>
        <p>{f.intro}</p>
        <ExecutionReminder />
        <p className="os-small">{f.dailyWin}</p>
      </Card>
      <div className="os-grid2">
        <Card title="Categories and windows">
          <ul className="os-list">
            {data.categories.map((c) => (
              <li key={c.key}>
                <CategoryTag category={c.key} /> {c.name} · {c.months} month{c.months > 1 ? "s" : ""}
                <div className="os-small os-muted">{c.about}</div>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="When a window ends">
          <dl className="os-facts">
            {f.windowEnd.map((w) => (
              <div key={w.when}>
                <dt>{w.when}</dt>
                <dd>{w.then}</dd>
              </div>
            ))}
          </dl>
          <h3 className="os-h3">Sunday weekly review</h3>
          <ol>{f.weeklyReview.map((x) => <li key={x}>{x}</li>)}</ol>
        </Card>
      </div>
      <div className="os-grid2">
        {(["v1", "v2", "saturday", "weekend"] as const).map((k) => (
          <Card key={k} title={data.schedules[k].name}>
            <table className="os-table">
              <tbody>
                {data.schedules[k].blocks.map((b) => (
                  <tr key={b.start}>
                    <td className="os-muted">{clock(b.start)}</td>
                    <td>
                      {b.goal ? <CategoryTag category={b.goal} /> : null} {b.label}
                      {b.note && <div className="os-muted os-small">{b.note}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        ))}
      </div>
      {data.quotes.map((q) => (
        <blockquote key={q} className="os-quote">{q}</blockquote>
      ))}
    </div>
  );
}
