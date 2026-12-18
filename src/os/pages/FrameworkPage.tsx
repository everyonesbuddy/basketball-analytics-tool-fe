import os from "../api";
import { Card, CategoryTag, ErrorNote, Loading, PageHead } from "../Bits";
import { clock } from "../format";
import type { Framework, Mode } from "../types";
import { useLoad } from "../useLoad";

/** The cheat sheet: the goal framework and causation, the pacing boundaries, categories, the schedules and the quotes. Printable. */
export default function FrameworkPage() {
  const { data, error } = useLoad<Framework>(() => os.get("/framework").then((r) => r.data));
  if (error) return <ErrorNote text={error} />;
  if (!data) return <Loading />;
  const f = data.framework;
  const o = f.obstacles;
  const s = f.stimulus;
  const permName = (n: number) => data.permutations.find((p) => p.n === n)?.name || `Permutation ${n}`;
  return (
    <div className="os-page">
      <PageHead
        title="Framework"
        sub="Goals, obstacles and the principle of causation, and the schedule that runs them."
        right={
          <button className="os-btn no-print" onClick={() => window.print()}>
            Print
          </button>
        }
      />

      <Card title="Cause and effect">
        <p>{f.intro}</p>
        <p className="os-small">
          <strong>The sequence:</strong> {f.sequence.join(" → ")}
        </p>
        <dl className="os-facts">
          {f.terms.map((t) => (
            <div key={t.term}>
              <dt>{t.term}</dt>
              <dd>{t.text}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card title="Before a goal goes on the schedule">
        <ol>{f.setup.map((x) => <li key={x}>{x}</li>)}</ol>
        <p className="os-small"><strong>The daily win:</strong> {f.dailyWin}</p>
      </Card>

      <Card title="Classify the obstacle">
        <p className="os-small">{o.note}</p>
        <div className="os-grid2">
          <div>
            <h3 className="os-h3">Single obstacle</h3>
            <p className="os-small">{o.single.about}</p>
            <dl className="os-facts">
              {o.single.forms.map((x) => (
                <div key={x.key}>
                  <dt>{x.name}</dt>
                  <dd>{x.text} <span className="os-muted">({x.examples})</span></dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h3 className="os-h3">Multiple obstacles</h3>
            <p className="os-small">{o.multiple.about}</p>
            <dl className="os-facts">
              {o.multiple.arrangements.map((x) => (
                <div key={x.key}>
                  <dt>{x.name}</dt>
                  <dd>{x.text} <span className="os-muted">({x.examples}; {x.subGoal} sub-goals)</span></dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h3 className="os-h3">Animate</h3>
            <p className="os-small">{o.animate.about}</p>
            <dl className="os-facts">
              {o.animate.situations.map((x) => (
                <div key={x.key}>
                  <dt>{x.name}</dt>
                  <dd>{x.text} <span className="os-muted">({x.examples})</span></dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h3 className="os-h3">Inanimate, and yourself</h3>
            <p className="os-small">{o.inanimate}</p>
            <p className="os-small">{o.internal}</p>
          </div>
        </div>
        <p className="os-small">{o.multiple.subGoals}</p>
        <p className="os-small os-muted">Naming: {o.naming}</p>
      </Card>

      <Card title="Stimulus">
        <p>{s.definition}</p>
        <dl className="os-facts">
          <div><dt>Single</dt><dd>{s.single}</dd></div>
          <div><dt>Multiple</dt><dd>{s.multiple}</dd></div>
          {s.origin.map((x) => (
            <div key={x.name}><dt>{x.name}</dt><dd>{x.text}</dd></div>
          ))}
          {s.channels.map((x) => (
            <div key={x.name}><dt>{x.name}</dt><dd>{x.text}</dd></div>
          ))}
          {s.functions.map((x) => (
            <div key={x.name}><dt>{x.name}</dt><dd>{x.text}</dd></div>
          ))}
        </dl>
        <p className="os-small">{s.feigned}</p>
        <p className="os-small os-muted">{s.countNote}</p>
      </Card>

      <Card title="The principle of causation">
        <p>{f.causation.principle}</p>
        <ol>{f.causation.clauses.map((x) => <li key={x}>{x}</li>)}</ol>
        <p className="os-small">{f.causation.timing}</p>
        <p className="os-small">{f.causation.preference}</p>
      </Card>

      <Card title="The 5 permutations">
        <div className="os-scroll">
          <table className="os-table os-table--wide">
            <thead>
              <tr>
                <th>#</th>
                <th>Permutation</th>
                <th>Success</th>
                <th>Risk</th>
                <th>Time</th>
                <th>Cost</th>
              </tr>
            </thead>
            <tbody>
              {data.permutations.map((p) => (
                <tr key={p.n}>
                  <td>{p.n}</td>
                  <td>
                    <strong>{p.name}</strong> <span className="os-muted">· {p.tag}</span>
                    <div className="os-small">{p.what} {p.advice}</div>
                  </td>
                  <td>{p.profile.probability}</td>
                  <td>{p.profile.risk}</td>
                  <td>{p.profile.time}</td>
                  <td>{p.profile.cost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Causal rules by obstacle">
        <dl className="os-facts os-facts--wide">
          {f.rules.map((r) => (
            <div key={r.key}>
              <dt>{r.title}</dt>
              <dd>
                {r.core} <strong>Best: {r.best.map((n) => `${n} (${permName(n).toLowerCase()})`).join(", ")}.</strong> {r.tip}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card title="The 4 pacing boundaries">
        <dl className="os-facts os-facts--wide">
          {(Object.keys(data.pacing) as Mode[]).map((k) => (
            <div key={k}>
              <dt>
                {data.pacing[k].name}: {data.pacing[k].short}
                <div className="os-muted">{data.pacing[k].time}</div>
              </dt>
              <dd>
                {data.pacing[k].what} <strong>In the block:</strong> {data.pacing[k].execution} <strong>Today counts if:</strong> {data.pacing[k].expectation}
              </dd>
            </div>
          ))}
        </dl>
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
