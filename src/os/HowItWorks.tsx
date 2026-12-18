import { Link } from "react-router-dom";
import { Card } from "./Bits";

/**
 * What the goals and schedule are, in a few lines, so every page that uses
 * them makes sense on its own. `open` shows it expanded (Goals page);
 * otherwise it's a one-line summary you can expand.
 */
export default function HowItWorks({ open = false }: { open?: boolean }) {
  const body = (
    <div className="os-how">
      <p>
        <strong>Six goals at a time, one per category:</strong> Physical 1 and 2, Professional/Financial 1 and 2, Personal/Creative 1 and 2. Each has a window to finish it in (1 to 6 months, by category).
      </p>
      <p>
        <strong>Goal blocks every weekday, 6:30 AM to 11:30 PM:</strong> Physical 1 and Professional/Financial 1 are daily anchors, every weekday. The other four alternate: Professional/Financial 2 and Personal/Creative 1 on Monday, Wednesday and Friday; Physical 2 and Personal/Creative 2 on Tuesday and Thursday. Saturday is free. Sunday has a 30-minute weekly review at 2:00 PM.
      </p>
      <p>
        <strong>In each block:</strong> apply your chosen cause to the active obstacle, paced by the goal's boundary (set when you classify its obstacle). At the end, tap <em>Moved it forward today</em> or <em>Cleared the goal for this period</em>. That's the only check-in. The weekly review looks at where each goal stands.
      </p>
      <p className="os-small os-muted">
        Full framework and the schedules: <Link to="/framework">Framework</Link>.
      </p>
    </div>
  );
  if (open) return <Card title="How your goals and schedule work">{body}</Card>;
  return (
    <details className="os-how-box">
      <summary>
        <strong>Your goals and schedule:</strong> 6 goals in 6 categories: 2 daily anchors, 4 that alternate days, a free Saturday and a Sunday review. <span className="os-link">How it works</span>
      </summary>
      {body}
    </details>
  );
}
