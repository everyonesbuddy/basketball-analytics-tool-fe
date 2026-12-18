import os from "../api";
import { Card, CategoryTag, ErrorNote, Loading, PageHead } from "../Bits";
import { clock } from "../format";
import type { Framework } from "../types";
import { useLoad } from "../useLoad";

/** The field manual: the core rule, the causation quick-picker, the pacing boundaries, categories and the schedules. Printable. */
export default function FrameworkPage() {
  const { data, error } = useLoad<Framework>(() => os.get("/framework").then((r) => r.data));
  if (error) return <ErrorNote text={error} />;
  if (!data) return <Loading />;
  const f = data.framework;
  return (
    <div className="os-page">
      <PageHead
        title={f.title}
        sub={f.sub}
        right={
          <button className="os-btn no-print" onClick={() => window.print()}>
            Print
          </button>
        }
      />
      <Card title="The core rule">
        <p className="os-sequence">{f.sequence.join(" → ")}</p>
        <p>{f.coreRule}</p>
      </Card>

      <Card title="Causation quick-picker">
        <dl className="os-facts">
          {f.quickPicker.map((q) => (
            <div key={q.name}>
              <dt>{q.name}</dt>
              <dd>
                <strong>{q.path}:</strong> {q.text}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card title="The 4 pacing boundaries" sub={f.pacingNote}>
        <dl className="os-facts">
          {f.pacing.map((p) => (
            <div key={p.name}>
              <dt>
                {p.name}
                <div className="os-muted">{p.when}</div>
              </dt>
              <dd>{p.text}</dd>
            </div>
          ))}
        </dl>
      </Card>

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

      <div className="os-grid2">
        {(["v1", "v2", "saturday", "weekend"] as const).map((k) => (
          <Card key={k} title={data.schedules[k].name}>
            <table className="os-table">
              <tbody>
                {data.schedules[k].blocks.map((b) => (
                  <tr key={b.start}>
                    <td className="os-muted">{clock(b.start)}</td>
                    <td>
                      {b.goal ? <CategoryTag category={b.goal} /> : null} {b.goal ? <strong>{b.label}</strong> : b.label}
                      {b.note && <div className="os-muted os-small">{b.note}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        ))}
      </div>
    </div>
  );
}
