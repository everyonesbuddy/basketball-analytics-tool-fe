import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import os from "../api";
import { Card, CategoryTag, ErrorNote, Loading, PageHead } from "../Bits";
import { PointerList } from "../GoalBits";
import NowCard from "../NowCard";
import { CATEGORY_COLOR, clock, shortDate } from "../format";
import type { Today } from "../types";
import { useLoad } from "../useLoad";

const LONG_DAY: Record<string, string> = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };

const SIGNATURE =
  "Fear not… there is always a way, always an action to get your goal. If you execute the wrong action, you will be stopped, but now you know what the right action is not. Act now, act again. You're always one right move within the right range of time from a hit, and a hit from a hot streak. Don't miss your move. Don't miss your time. But if you do, go again. Keep moving. Never give up.";

/** "45 min", "3.5 hrs" */
const minutesText = (start: string, end: string) => {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const d = m(end) - m(start);
  return d % 30 !== 0 || d < 60 ? `${d} min` : `${d / 60} hr${d === 60 ? "" : "s"}`;
};

const ATTENTION_LABEL: Record<string, string> = {
  missing: "Set a goal",
  early: "Done early",
  "on-time": "Window over",
  rollover: "Roll over",
  review: "Weekly review",
  gift: "Gifting",
  event: "Events",
  food: "Food",
};

/** Today: what to do now (or what's next and when), what needs a decision, and the full day. */
export default function TodayPage() {
  const { data, error, reload } = useLoad<Today>(() => os.get("/today").then((r) => r.data));
  const [open, setOpen] = useState<string | null>(null);
  // Keep "now" current while the page stays open.
  useEffect(() => {
    const t = window.setInterval(reload, 60000);
    return () => window.clearInterval(t);
  }, [reload]);

  if (error) return <ErrorNote text={error} />;
  if (!data) return <Loading />;
  const goalBlocks = new Set(data.blocks.filter((b) => b.category).map((b) => b.category)).size;
  const attention = data.attention.filter((a) => !(a.kind === "review" && data.focus.state === "review"));
  return (
    <div className="os-page">
      <PageHead title={shortDate(data.date, true)} sub={`${data.scheduleName} schedule · ${goalBlocks === 0 ? "no goal blocks" : `${goalBlocks} goal block${goalBlocks === 1 ? "" : "s"}`}`} />
      <NowCard focus={data.focus} onChanged={reload} />

      {attention.length > 0 && (
        <Card title="Needs a decision">
          <ul className="os-list">
            {attention.map((a, i) => (
              <li key={i}>
                <span className="os-tag os-tag--warn">{ATTENTION_LABEL[a.kind]}</span> {a.text}{" "}
                {a.kind === "review" ? <Link to="/review">Open review</Link> : a.kind === "gift" ? <Link to={a.to || "/gifting"}>{a.to ? "See ideas" : "Open gifting"}</Link> : a.kind === "event" ? <Link to="/events/saved">Open events</Link> : a.kind === "food" ? <Link to="/food/week">Plan meals</Link> : <Link to="/goals">Open goals</Link>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title={`Today's schedule (${LONG_DAY[data.weekday] || data.weekday}, ${shortDate(data.date)})`}>
        {data.blocks.map((b) =>
          b.category ? (
            <div key={b.start}>
              <button
                type="button"
                className={`os-blockcard ${b.now ? "now" : ""} ${b.past ? "past" : ""}`}
                style={{ borderLeftColor: CATEGORY_COLOR[b.category] }}
                onClick={() => setOpen(open === b.start ? null : b.start)}
                aria-expanded={open === b.start}
              >
                <span className="os-timeline__time">{clock(b.start)}</span>
                <span>
                  <span className="os-row">
                    <CategoryTag category={b.category} />
                    <strong>{b.goalTitle || `${b.label}: no goal set`}</strong>
                  </span>
                  <span className="os-muted os-small">
                    {b.label} · {minutesText(b.start, b.end)}
                  </span>
                </span>
              </button>
              {open === b.start && <div className="os-blockpointers">{b.pointers ? <PointerList p={b.pointers} /> : <p className="os-small os-muted"><Link to="/goals">Set a {b.category} goal</Link></p>}</div>}
            </div>
          ) : (
            <div key={b.start} className={`os-divider ${b.past ? "past" : ""}`}>
              <span>{clock(b.start)}</span>
              <span>
                {b.label}
                {b.note ? ` · ${b.note}` : ""}
              </span>
            </div>
          ),
        )}
      </Card>

      <blockquote className="os-quote">{SIGNATURE}</blockquote>
    </div>
  );
}
