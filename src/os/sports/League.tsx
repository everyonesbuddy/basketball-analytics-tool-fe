import { useState } from "react";
import os, { errorText } from "../api";
import { Card, ErrorNote, Loading } from "../Bits";
import { useLoad } from "../useLoad";
import { FLEX_OK, POSITIONS, SLOTS, STARTING } from "./leagueTypes";
import type { Brief, Claim, FoundPlayer, League, LeagueView, Status, StandingRow, Moves, PlanPlayer, Projection, Report, RosterPlan, RosterPlayer, Side, Slot, Team, WeekPlan } from "./leagueTypes";

/**
 * NFL fantasy: your league with every team's full roster (starters, bench,
 * IR), and the matchup report for the week: the best lineup for your slots,
 * the head-to-head slot by slot, where both teams rank in the league, free
 * agents worth adding, lineup changes, and trade ideas.
 */
export default function FantasyLeague() {
  const list = useLoad(() => os.get("/fantasy-leagues").then((r) => r.data as { leagues: { _id: string; name: string }[]; preset: string }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (list.error) return <ErrorNote text={list.error} />;
  if (!list.data) return <Loading />;
  const create = async (preset: boolean) => {
    setBusy(true);
    setError("");
    try {
      await os.post("/fantasy-leagues", preset ? { preset: true } : { name: "My league" });
      list.reload();
    } catch (err) {
      setError(errorText(err, "Couldn't create the league."));
    } finally {
      setBusy(false);
    }
  };
  if (!list.data.leagues.length)
    return (
      <Card title="Set up your league" sub="Your league's settings, every team's roster, and a report for each week's matchup.">
        {error && <ErrorNote text={error} />}
        <div className="os-row">
          <button className="os-btn os-btn--primary" disabled={busy} onClick={() => create(true)}>
            Set up {list.data.preset}
          </button>
          <button className="os-btn" disabled={busy} onClick={() => create(false)}>
            A different league
          </button>
        </div>
        <p className="os-small os-muted">
          {list.data.preset}: 8 teams, head to head points, PPR. QB, 2 RB, 2 WR, TE, FLEX, D/ST, K, 7 bench and 1 IR. The 8 team names come filled in; you add the players.
        </p>
      </Card>
    );
  return <LeagueScreen id={list.data.leagues[0]._id} />;
}

function LeagueScreen({ id }: { id: string }) {
  const view = useLoad(() => os.get(`/fantasy-leagues/${id}`).then((r) => r.data as LeagueView), id);
  const [picked, setTab] = useState<"matchup" | "standings" | "rosters" | "settings" | null>(null);
  const v = view.data;
  if (view.error) return <ErrorNote text={view.error} />;
  if (!v) return <Loading />;
  // No team marked as yours yet: start on the rosters.
  const tab = picked || (v.league.teams.some((t) => t.mine) ? "matchup" : "rosters");
  const filled = v.league.teams.filter((t) => t.players.length).length;
  return (
    <div className="os-fl">
      <div className="os-row os-fl-head">
        <div>
          <h2 className="os-card__title">{v.league.name}</h2>
          <span className="os-small os-muted">
            {v.league.platform} · {v.league.teamCount} teams · {v.league.scoringType || v.scoring[String(v.league.scoringId)]} · {filled} of {v.league.teams.length} rosters in
            {v.currentWeek ? ` · NFL week ${v.currentWeek}` : ""}
          </span>
        </div>
        <div className="os-seg">
          {(["matchup", "standings", "rosters", "settings"] as const).map((t) => (
            <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
              {t === "matchup" ? "This week's matchup" : t === "standings" ? "Standings" : t === "rosters" ? "Rosters" : "League settings"}
            </button>
          ))}
        </div>
      </div>
      {tab === "matchup" && <MatchupTab v={v} reload={view.reload} onStandings={() => setTab("standings")} />}
      {tab === "standings" && <StandingsTab v={v} reload={view.reload} />}
      {tab === "rosters" && <RostersTab v={v} reload={view.reload} />}
      {tab === "settings" && <SettingsTab v={v} reload={view.reload} />}
    </div>
  );
}

// ── Matchup ────────────────────────────────────────────────────────────────

const pts = (n: number | null | undefined) => (n === null || n === undefined ? "–" : n.toFixed(1));
const ord = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;
const POS_LABEL: Record<string, string> = { DST: "D/ST" };

function Who({ p }: { p: Brief | null }) {
  if (!p) return <span className="os-muted">Empty</span>;
  return (
    <span>
      <strong>{p.name}</strong> <span className="os-muted os-small">{POS_LABEL[p.position] || p.position}{p.team ? ` · ${p.team}` : ""}</span>
      {p.injury && <span className="os-tag os-tag--warn" style={{ marginLeft: 6 }}>{p.injury}</span>}
      {p.noGame ? (
        <span className="os-tag os-fl-bye" style={{ marginLeft: 6 }}>Bye</span>
      ) : p.byeWeeks?.length ? (
        <span className="os-tag os-fl-bye" style={{ marginLeft: 6 }}>Bye wk {p.byeWeeks.join(", ")}</span>
      ) : null}
      {p.source === "recent" && <span className="os-small os-muted"> (recent form)</span>}
    </span>
  );
}

function MatchupTab({ v, reload, onStandings }: { v: LeagueView; reload: () => void; onStandings: () => void }) {
  const mine = v.league.teams.find((t) => t.mine);
  const [week, setWeek] = useState<number>(v.currentWeek || 1);
  // Saved for this week, or for the other week of the same two-week playoff round.
  const saved = v.league.schedule.find((s) => s.week === week)?.teamId || v.league.schedule.find((s) => roundWeeks(v.league, week).includes(s.week))?.teamId || "";
  const [chosen, setChosen] = useState<Record<number, string>>({});
  const opp = chosen[week] ?? saved;
  const finalsKey = v.league.schedule.map((s) => `${s.week}=${s.myScore ?? ""}-${s.theirScore ?? ""}`).join(",");
  const key = `${week}:${opp}:${v.league.teams.map((t) => t.players.length).join(",")}:${finalsKey}`;
  const report = useLoad(() => (mine && opp ? os.get(`/fantasy-leagues/${v.league._id}/matchup`, { params: { week, opp } }).then((r) => r.data.report as Report) : Promise.resolve(null)), key);
  if (!mine) return <Card title="Which team is yours?">Open Rosters, pick your team and choose "This is my team".</Card>;
  const pickOpp = async (teamId: string) => {
    setChosen({ ...chosen, [week]: teamId });
    if (teamId) {
      await os.put(`/fantasy-leagues/${v.league._id}/schedule`, { week, teamId });
      reload();
    }
  };
  const r = report.data;
  return (
    <div className="os-fl-grid">
      <Card>
        <div className="os-row">
          <label className="os-small">
            NFL week{" "}
            <input className="os-input" type="number" min={1} max={18} value={week} onChange={(e) => setWeek(Math.max(1, Math.min(18, Number(e.target.value) || 1)))} style={{ width: 70 }} />
          </label>
          <label className="os-small">
            {mine.name} vs{" "}
            <select className="os-input" value={opp} onChange={(e) => pickOpp(e.target.value)}>
              <option value="">Pick your opponent</option>
              {v.league.teams.filter((t) => !t.mine).map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name}{t.players.length ? "" : " (no roster yet)"}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!opp && <p className="os-small os-muted">Pick who you play this week. It's saved for the week.</p>}
      </Card>
      {report.error && <ErrorNote text={report.error} />}
      {opp && !r && !report.error && <Loading />}
      {r?.standings?.stale && (
        <p className="os-fl-banner">
          {r.standings.week ? `Standings are from week ${r.standings.week}.` : "No standings yet."} Update them for better trade ideas (who's out and likely to sell, who's on the bubble).{" "}
          <button className="os-btn os-btn--small" onClick={onStandings}>Update standings</button>
        </p>
      )}
      {r && <ReportView key={`${r.week}:${r.weeks.join(",")}`} r={r} leagueId={v.league._id} reload={reload} />}
    </div>
  );
}

/** The NFL weeks of the matchup that includes `week` (both weeks of a two-week playoff round). */
function roundWeeks(lg: League, week: number): number[] {
  const reg = lg.regularSeasonWeeks || 13;
  if (week <= reg) return [week];
  let start = reg + 1;
  for (const len of lg.playoffRounds?.length ? lg.playoffRounds : [1, 1, 1]) {
    const n = Math.max(1, len || 1);
    if (week < start + n) return Array.from({ length: n }, (_, i) => start + i);
    start += n;
  }
  return [week];
}

/** A played week of a two-week round: enter its final score from ESPN (or change it). */
function FinalScore({ w, r, leagueId, reload }: { w: WeekPlan; r: Report; leagueId: string; reload: () => void }) {
  const [editing, setEditing] = useState(!w.final);
  const [mine, setMine] = useState(w.final ? String(w.final.mine) : "");
  const [theirs, setTheirs] = useState(w.final ? String(w.final.theirs) : "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const save = async (clear = false) => {
    setBusy(true);
    setErr("");
    try {
      await os.put(`/fantasy-leagues/${leagueId}/scores`, clear ? { week: w.week, mine: null, theirs: null } : { week: w.week, mine: Number(mine), theirs: Number(theirs) });
      reload();
    } catch (e) {
      setErr(errorText(e, "Couldn't save that score."));
      setBusy(false);
    }
  };
  if (w.final && !editing) {
    const lead = w.final.mine - w.final.theirs;
    return (
      <div className="os-row" style={{ alignItems: "center", gap: 8 }}>
        <span className="os-small">
          <strong>Week {w.week} final:</strong> {r.mine.name} <span className="os-num">{pts(w.final.mine)}</span>, {r.theirs.name} <span className="os-num">{pts(w.final.theirs)}</span>{" "}
          <span className={lead >= 0 ? "os-tag os-tag--ok" : "os-tag os-tag--warn"}>{lead > 0 ? `Up ${lead.toFixed(1)}` : lead < 0 ? `Down ${Math.abs(lead).toFixed(1)}` : "Tied"}</span>
        </span>
        <button className="os-btn os-btn--small" onClick={() => setEditing(true)}>Edit</button>
      </div>
    );
  }
  const ok = mine.trim() !== "" && theirs.trim() !== "" && Number.isFinite(Number(mine)) && Number.isFinite(Number(theirs));
  return (
    <div>
      <div className="os-row" style={{ alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <strong className="os-small">Week {w.week} final score</strong>
        <label className="os-small">
          {r.mine.name}{" "}
          <input className="os-input" type="number" inputMode="decimal" step="0.01" min={0} value={mine} onChange={(e) => setMine(e.target.value)} style={{ width: 84 }} />
        </label>
        <label className="os-small">
          {r.theirs.name}{" "}
          <input className="os-input" type="number" inputMode="decimal" step="0.01" min={0} value={theirs} onChange={(e) => setTheirs(e.target.value)} style={{ width: 84 }} />
        </label>
        <button className="os-btn os-btn--small" disabled={!ok || busy} onClick={() => save()}>{busy ? "Saving…" : "Save"}</button>
        {w.final && <button className="os-btn os-btn--small" disabled={busy} onClick={() => setEditing(false)}>Cancel</button>}
        {w.final && <button className="os-btn os-btn--small" disabled={busy} onClick={() => save(true)}>Clear</button>}
      </div>
      {!w.final && <p className="os-small os-muted" style={{ margin: "4px 0 0" }}>From ESPN's matchup page. It replaces week {w.week}'s projection, so week {r.weeks[r.weeks.length - 1]}'s plan starts from the real score.</p>}
      {err && <ErrorNote text={err} />}
    </div>
  );
}

function ReportView({ r, leagueId, reload }: { r: Report; leagueId: string; reload: () => void }) {
  const fav = r.chance >= 50;
  // A two-week round: pick the week to see its lineup (starts on the week you're in).
  const [wk, setWk] = useState<number>(() => r.byWeek?.find((w) => w.current)?.week ?? r.week);
  const plan = r.byWeek?.find((w) => w.week === wk) || null;
  return (
    <>
      <Card title={r.label} sub={`Projections: ${r.projectionsFrom}.`}>
        <div className="os-fl-score">
          <div>
            <span className="os-small os-muted">{r.mine.name}</span>
            <strong>{pts(r.mine.total)}</strong>
          </div>
          <div className="os-fl-score__mid">
            <span className={fav ? "os-tag os-tag--ok" : "os-tag os-tag--warn"}>{fav ? `Favored · ${r.chance}%` : `Underdog · ${r.chance}%`}</span>
            <span className="os-small os-muted">{r.margin >= 0 ? `+${r.margin.toFixed(1)}` : r.margin.toFixed(1)} projected</span>
          </div>
          <div style={{ textAlign: "right" }}>
            <span className="os-small os-muted">{r.theirs.name}</span>
            <strong>{pts(r.theirs.total)}</strong>
          </div>
        </div>
        {r.byWeek && (
          <p className="os-small" style={{ margin: "4px 0 0" }}>
            {r.byWeek.map((w, i) => (
              <span key={w.week}>
                {i > 0 && " · "}
                Week {w.week}{w.final ? " (final)" : w.played ? " (played, projected)" : w.current ? " (this week)" : ""}: <span className="os-num">{pts(w.final ? w.final.mine : w.mine.total)}</span> to <span className="os-num">{pts(w.final ? w.final.theirs : w.theirs.total)}</span>
              </span>
            ))}
            . The round is both weeks added up, and you set a new lineup each week.
          </p>
        )}
        {r.byWeek?.filter((w) => w.played || w.final).map((w) => (
          <div key={`final-${w.week}`} style={{ marginTop: 8 }}>
            <FinalScore w={w} r={r} leagueId={leagueId} reload={reload} />
          </div>
        ))}
        <p className="os-small os-muted">Win chance is rough: it assumes each starter can land about 40% above or below his projection.</p>
      </Card>

      <Card title="Game plan" accent="#1d5fd4">
        <ol className="os-fl-ideas">
          {r.ideas.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ol>
      </Card>

      {r.improve?.weekPlan && (
        <Card
          title={`Your moves${r.improve.weekPlan.week ? ` for week ${r.improve.weekPlan.week}` : ""}`}
          sub="Everything for this week in one list: each pickup has its own drop, and nobody who starts this week is dropped."
          accent="#b45309"
        >
          <ol className="os-fl-ideas">
            {r.improve.weekPlan.steps.map((st) => (
              <li key={st.text}>
                <span className={`os-tag${st.kind === "add" ? " os-tag--ok" : ""}`} style={{ marginRight: 6 }}>
                  {st.kind === "start" ? "Start" : st.kind === "add" ? "Pick up" : "Optional"}
                </span>
                {st.text}
              </li>
            ))}
          </ol>
          {r.improve.weekPlan.notes.length > 0 && (
            <ul className="os-fl-imp" style={{ marginTop: 8 }}>
              {r.improve.weekPlan.notes.map((n) => (
                <li key={n} className="os-small">{n}</li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {r.waivers && <Waivers w={r.waivers} />}

      {r.byWeek && plan ? (
        <Card title={`Your lineup: week ${plan.week}`} sub={movesSub(plan.moves, plan.played)}>
          <div className="os-seg" style={{ marginBottom: 10 }}>
            {r.byWeek.map((w) => (
              <button key={w.week} className={w.week === wk ? "on" : ""} onClick={() => setWk(w.week)}>
                Week {w.week}
                {w.played ? " · played" : w.current ? " · this week" : " · next week"}
              </button>
            ))}
          </div>
          {!plan.played && <MoveList moves={plan.moves} />}
          {plan.mine.flags.map((f) => (
            <p key={f.text} className="os-small" style={{ color: "#b45309", margin: "2px 0" }}>{f.text}</p>
          ))}
          <WeekTable r={r} w={plan} />
          {!plan.current && !plan.played && (
            <p className="os-small os-muted" style={{ marginTop: 8 }}>Set this one after this week's games: projections, byes and injuries can change by then.</p>
          )}
        </Card>
      ) : (
      <Card title="Your lineup" sub={r.moves.moves.length ? `The best lineup projects +${r.moves.gain.toFixed(1)} over the one you set.` : r.moves.note || "The lineup you set is your best one."}>
        {r.moves.moves.map((m) => (
          // Each player with his own projection, so the swap reads right: Jeanty (Bye) 0.0 out, Higgins 13.8 in.
          <div key={m.start.playerId} className="os-fl-move">
            <span className="os-tag os-tag--ok">Start</span> <Who p={m.start} /> <span className="os-small os-num">{pts(m.start.points)}</span>
            {m.sit && (
              <>
                {" "}
                <span className="os-muted os-small">instead of</span> <Who p={m.sit} /> <span className="os-small os-num">{pts(m.sit.points)}</span>
              </>
            )}
            {!m.sit && <span className="os-muted os-small"> in your empty {m.at === "DST" ? "D/ST" : m.at || "starting"} slot (on the roster saved here)</span>}
            <span className="os-small"> · +{m.gain.toFixed(1)} to your lineup</span>
          </div>
        ))}
        <SlotTable r={r} />
      </Card>
      )}

      <Improve r={r} />

      {r.improve?.plan && <KeepTradeCut plan={r.improve.plan} deadlinePassed={r.deadlinePassed} />}

      <div className="os-grid2">
        <RankCard side={r.mine} title={`${r.mine.name}: strengths and weaknesses`} />
        <RankCard side={r.theirs} title={`${r.theirs.name}: strengths and weaknesses`} />
      </div>

      <Card title="Potential pickups" sub="On nobody's roster in your league, projected above your starter, and likely worth a roster spot: each comes with a suggested drop. Waivers take 1 day.">
        {r.adds.length ? (
          <table className="os-table os-table--wide">
            <thead>
              <tr>
                <th>Position</th>
                <th>Add</th>
                <th>Instead of</th>
                <th>Drop</th>
                <th className="os-num">Gain</th>
              </tr>
            </thead>
            <tbody>
              {r.adds.flatMap((a) =>
                a.options.map((o, i) => (
                  <tr key={o.playerId}>
                    <td>{i === 0 ? POS_LABEL[a.position] || a.position : ""}</td>
                    <td>
                      <Who p={o} /> <span className="os-small os-muted">{pts(o.points)}{o.ownershipPct !== null ? ` · ${Math.round(o.ownershipPct)}% rostered on ESPN` : ""}</span>
                    </td>
                    <td>{a.replace ? <Who p={a.replace} /> : <span className="os-muted">Empty slot</span>}</td>
                    <td>{i === 0 ? a.drop?.none ? <span className="os-muted os-small">Open spot</span> : a.drop?.name ? <span>{a.drop.name} <span className="os-muted os-small">{a.drop.perGame}/game</span></span> : null : null}</td>
                    <td className="os-num">+{o.gain.toFixed(1)}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        ) : (
          <p className="os-small os-muted">No free agent projects above your starters this week. Add every team's roster so the list only shows who's really free.</p>
        )}
      </Card>

      <Card
        title="Trade ideas"
        sub={r.tradeDeadline ? (r.deadlinePassed ? "Trades are currently closed in your league. These are ideas for when they open." : `Trade deadline: ${new Date(r.tradeDeadline).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}. Trades take a 1-day review.`) : undefined}
      >
        {r.deadlinePassed && r.phase !== "regular" ? (
          <p className="os-small os-muted">Trades are closed: your league's trade deadline has passed. Improve through your lineup and free agents. If your league still allows trades, update the trade deadline in Settings.</p>
        ) : r.trades.length ? (
          <ul className="os-list">
            {r.trades.map((t) => (
              <li key={`${t.teamId}:${t.get.playerId}`} className="os-fl-trade">
                <div>
                  <strong>{t.team}</strong>
                  {t.note ? <span className={`os-tag${t.status === "out" ? " os-tag--ok" : ""}`} style={{ marginLeft: 6 }}>{t.note}</span> : null} has <Who p={t.get} /> on their bench ({pts(t.get.points)}), +{t.gain.toFixed(1)} over {t.replaces ? t.replaces.name : "your starter"}.
                </div>
                <div className="os-small os-muted">{t.give ? `They're thin at ${POS_LABEL[t.give.position] || t.give.position}: offer ${t.give.name} (${pts(t.give.points)}) from your bench.` : "Nothing on your bench fills a need of theirs; build the offer around what they're thin at."}</div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="os-small os-muted">No clear trade: no team has a bench player who'd start for you at your weak spots.</p>
        )}
      </Card>

      <div className="os-grid2">
        <BenchCard side={r.mine} />
        <BenchCard side={r.theirs} />
      </div>

      <Card title="The league this week" sub="Each team's best lineup, projected.">
        <table className="os-table os-table--wide">
          <tbody>
            {r.league.map((t, i) => (
              <tr key={t.teamId}>
                <td>
                  {i + 1}. {t.mine ? <strong>{t.name}</strong> : t.name} {t.teamId === r.theirs.teamId && <span className="os-tag">Opponent</span>}
                  {!t.players && <span className="os-small os-muted"> (no roster yet)</span>}
                </td>
                <td className="os-num">{pts(t.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}

/**
 * Your roster for the rest of the season, in tiers: upgrades on waivers,
 * don't touch, depth, depth / trade chips, and who to drop for a free agent.
 */
function KeepTradeCut({ plan, deadlinePassed }: { plan: RosterPlan; deadlinePassed: boolean }) {
  const swaps = plan.swaps || [];
  return (
    <Card
      title="Your roster"
      sub={`Starters and bench, each labeled with whether he is a trade asset and what to do with him, for your team in this league. These are suggestions, not rules. Value is per game for the rest of the season (this season's scoring, his last four games, a little of ESPN's projection); players on 90%+ of ESPN rosters don't move on a slump.${plan.openSpots ? ` You have ${plan.openSpots} open roster spot${plan.openSpots === 1 ? "" : "s"}.` : " Your roster is full: any pickup needs a drop."}`}
      accent="#7c3aed"
    >
      {deadlinePassed && <p className="os-fl-banner">Trades are currently closed in your league. Each player's label still says whether he's a trade asset, for when trades open; until then, a note under him says what to do for now.</p>}
      <p className="os-fl-sub os-fl-sub--fix">Potential upgrades on waivers</p>
      {swaps.length ? (
        <ul className="os-fl-imp">
          {swaps.map((x) => (
            <li key={x.add.playerId}>{x.text}</li>
          ))}
        </ul>
      ) : (
        <p className="os-small os-muted">No free agent looks clearly better (1.5+ a game) than anyone on your roster. Holding seems right.</p>
      )}
      {plan.groups ? (
        <>
          <RosterGroup title="Starters" rows={plan.groups.starters} starters />
          <RosterGroup title="Bench" rows={plan.groups.bench} />
          {plan.groups.ir.length > 0 && <RosterGroup title="IR" rows={plan.groups.ir} />}
        </>
      ) : null}
      <p className="os-small os-muted" style={{ marginTop: 10 }}>
        {deadlinePassed
          ? "Trades are currently closed. Until they open, when you need a roster spot, drop in this order: one-week pickups and players with a better free agent waiting, then trade assets marked drop him if no deal. Never anyone marked Keep. When trades open, offer the trade assets first."
          : "Trade asset means another team would want him and you can spare him. Not a trade asset means you'd keep him whatever the offer. If a trade asset doesn't bring a deal, the label says whether to keep him as a backup or drop him."}
      </p>
    </Card>
  );
}

/** One group of your roster (starters or bench): each player, his value, his trade stance, and why. */
function RosterGroup({ title, rows, starters }: { title: string; rows: PlanPlayer[]; starters?: boolean }) {
  return (
    <div style={{ marginTop: 14 }}>
      <p className="os-fl-sub">
        {title} <span className="os-muted">({rows.length})</span>
      </p>
      <ul className="os-fl-roster">
        {rows.map((p) => (
          <li key={p.playerId}>
            <span className="os-fl-roster__slot">{starters && p.lineupSlot ? (p.lineupSlot === "DST" ? "D/ST" : p.lineupSlot) : POS_LABEL[p.position] || p.position}</span>
            <div className="os-fl-roster__who">
              <strong>{p.name}</strong>{" "}
              <span className="os-muted os-small">
                {POS_LABEL[p.position] || p.position}
                {p.team ? ` · ${p.team}` : ""} · {p.perGame}/game
              </span>
              <div className="os-small os-muted">
                {p.why}
                {p.context ? ` ${p.context}.` : ""}
              </div>
              {p.tradeNote ? <div className="os-fl-tradenote">{p.tradeNote}</div> : null}
            </div>
            <span className={`os-fl-stance2 os-fl-stance2--${p.stance || "offers"}`}>{p.stanceLabel || p.trade}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const CHANCE: Record<Claim["chance"], { label: string; cls: string }> = {
  yours: { label: "Likely yours", cls: "os-tag--ok" },
  likely: { label: "Likely yours", cls: "os-tag--ok" },
  contested: { label: "Contested", cls: "os-tag--warn" },
  "long shot": { label: "Long shot", cls: "os-tag--warn" },
};

/** Waiver claims: your place in line, who ahead of you wants the same players, and the order to claim. */
function Waivers({ w }: { w: NonNullable<Report["waivers"]> }) {
  return (
    <Card
      title="Waiver claims"
      sub={w.myPriority ? `You're ${ord(w.myPriority)} of ${w.of} in waiver order this week (worst record claims first).` : undefined}
      accent="#7c3aed"
    >
      {w.needsStandings ? (
        <p className="os-small os-muted">{w.text}</p>
      ) : (
        <>
          <table className="os-table os-table--wide">
            <thead>
              <tr>
                <th>#</th>
                <th>Claim</th>
                <th>Drop</th>
                <th>Chance</th>
                <th>Who ahead of you wants him</th>
              </tr>
            </thead>
            <tbody>
              {w.claims.map((c) => (
                <tr key={`${c.order}-${c.add.playerId}`}>
                  <td>{c.order}</td>
                  <td>
                    {c.backup && <span className="os-small os-muted">Backup: </span>}
                    <strong>{c.add.name}</strong> <span className="os-muted os-small">{POS_LABEL[c.position] || c.position}{c.add.points !== null ? ` · ${pts(c.add.points)}` : ""}</span>
                  </td>
                  <td>{c.drop || <span className="os-muted os-small">Open spot</span>}</td>
                  <td>
                    <span className={`os-tag ${CHANCE[c.chance].cls}`}>{CHANCE[c.chance].label}</span>
                  </td>
                  <td className="os-small">
                    {c.rivals.length
                      ? c.rivals.map((rv) => `${rv.team} (${ord(rv.priority)}${rv.status === "out" ? ", out of the race" : ""}): ${rv.why}`).join("; ")
                      : <span className="os-muted">Nobody</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="os-fl-imp" style={{ marginTop: 8 }}>
            {w.tips.map((t) => (
              <li key={t} className="os-small">{t}</li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

/** Where to improve: this game (lineup, then pickups), then the rest of the season (weak positions and how to fix each). */
function Improve({ r }: { r: Report }) {
  const im = r.improve;
  if (!im) return null;
  return (
    <Card title="Where you're strong, where to improve" accent="#15803d">
      <h4 className="os-fl-h">For this game</h4>
      <p className="os-fl-sub os-fl-sub--ok">Strong: likely worth keeping as is</p>
      {im.gameStrong?.length ? (
        <ul className="os-fl-imp">
          {im.gameStrong.map((g) => (
            <li key={g.text}>{g.text}</li>
          ))}
        </ul>
      ) : (
        <p className="os-small os-muted">You're not ahead of {im.opponent || "them"} at any spot this week.</p>
      )}
      <p className="os-fl-sub os-fl-sub--fix">Could improve</p>
      {im.game.length ? (
        <ul className="os-fl-imp">
          {im.game.map((g) => (
            <li key={g.text}>
              {g.text}
              {g.options.length > 1 && (
                <div className="os-small os-muted">
                  Other options: {g.options.slice(1).map((o) => `${o.name} (${pts(o.points)}${o.ownershipPct !== null ? `, ${Math.round(o.ownershipPct)}% rostered` : ""})`).join(", ")}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="os-small os-muted">Your lineup is set and no free agent beats a starter this week.</p>
      )}
      <h4 className="os-fl-h">For the rest of the season</h4>
      <p className="os-fl-sub os-fl-sub--ok">Strong: probably best left alone</p>
      {im.strong?.length ? (
        <ul className="os-fl-imp">
          {im.strong.map((x) => (
            <li key={x.position}>{x.text}</li>
          ))}
        </ul>
      ) : (
        <p className="os-small os-muted">No position in the league's top half yet.</p>
      )}
      <p className="os-fl-sub os-fl-sub--fix">Could improve</p>
      {im.league.length ? (
        <ul className="os-fl-imp">
          {im.league.map((x) => (
            <li key={x.position}>
              {x.text}
              {(x.freeAgents.length > 0 || x.trades.length > 0) && (
                <div className="os-fl-opts">
                  {x.freeAgents.map((o) => (
                    <span key={o.playerId} className="os-fl-opt">
                      <span className="os-tag os-tag--ok">Add</span> {o.name} <span className="os-muted">{o.team} · {pts(o.perGame)}/game · +{o.gain.toFixed(1)}</span>
                    </span>
                  ))}
                  {x.trades.map((t) => (
                    <span key={t.player.playerId} className="os-fl-opt">
                      <span className="os-tag">Trade</span> {t.player.name} <span className="os-muted">{t.team} · {pts(t.player.perGame)}/game · +{t.gain.toFixed(1)}</span>
                    </span>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="os-small os-muted">You're in the top half of the league at every position, by per-game value.</p>
      )}
      {im.tradeNote && <p className="os-small os-muted">{im.tradeNote}</p>}
    </Card>
  );
}

function movesSub(m: Moves, played: boolean) {
  if (played) return "Already played. This is how the best lineup projected for it.";
  return m.moves.length ? `The best lineup this week projects +${m.gain.toFixed(1)} over the one you set.` : m.note || "The lineup you set is your best one for this week.";
}

/** The swaps for one week, each player with his own projection for that week. */
function MoveList({ moves }: { moves: Moves }) {
  return (
    <>
      {moves.moves.map((m) => (
        <div key={m.start.playerId} className="os-fl-move">
          <span className="os-tag os-tag--ok">Start</span> <Who p={m.start} /> <span className="os-small os-num">{pts(m.start.points)}</span>
          {m.sit && (
            <>
              {" "}
              <span className="os-muted os-small">instead of</span> <Who p={m.sit} /> <span className="os-small os-num">{pts(m.sit.points)}</span>
            </>
          )}
          {!m.sit && <span className="os-muted os-small"> in your empty {m.at === "DST" ? "D/ST" : m.at || "starting"} slot (on the roster saved here)</span>}
          <span className="os-small"> · +{m.gain.toFixed(1)} to your lineup</span>
        </div>
      ))}
    </>
  );
}

/** One week's best lineups side by side, slot by slot. */
function WeekTable({ r, w }: { r: Report; w: WeekPlan }) {
  return (
    <table className="os-table os-table--wide os-fl-slots">
      <thead>
        <tr>
          <th>Slot</th>
          <th>{r.mine.name}</th>
          <th className="os-num">Pts</th>
          <th className="os-num">Pts</th>
          <th>{r.theirs.name}</th>
        </tr>
      </thead>
      <tbody>
        {w.mine.starters.map((s, i) => {
          const t = w.theirs.starters[i]?.player || null;
          const diff = (s.player?.points || 0) - (t?.points || 0);
          const edge = Math.abs(diff) < 1 ? "even" : diff > 0 ? "mine" : "theirs";
          return (
            <tr key={`${s.slot}${i}`} className={`edge-${edge}`}>
              <td>{s.slot === "DST" ? "D/ST" : s.slot}</td>
              <td><Who p={s.player} /></td>
              <td className="os-num">{pts(s.player?.points)}</td>
              <td className="os-num">{pts(t?.points)}</td>
              <td><Who p={t} /></td>
            </tr>
          );
        })}
        <tr>
          <td><strong>Total</strong></td>
          <td />
          <td className="os-num"><strong>{pts(w.mine.total)}</strong></td>
          <td className="os-num"><strong>{pts(w.theirs.total)}</strong></td>
          <td />
        </tr>
      </tbody>
    </table>
  );
}

function SlotTable({ r }: { r: Report }) {
  return (
    <table className="os-table os-table--wide os-fl-slots">
      <thead>
        <tr>
          <th>Slot</th>
          <th>{r.mine.name}</th>
          <th className="os-num">Pts</th>
          <th className="os-num">Pts</th>
          <th>{r.theirs.name}</th>
        </tr>
      </thead>
      <tbody>
        {r.edges.map((e, i) => (
          <tr key={`${e.slot}${i}`} className={`edge-${e.edge}`}>
            <td>{e.slot === "DST" ? "D/ST" : e.slot}</td>
            <td><Who p={e.mine} /></td>
            <td className="os-num">{pts(e.mine?.points)}</td>
            <td className="os-num">{pts(e.theirs?.points)}</td>
            <td><Who p={e.theirs} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RankCard({ side, title }: { side: Side; title: string }) {
  return (
    <Card title={title} sub="League rank at each position (1 is best), by this week's projected starters.">
      <div className="os-row" style={{ marginBottom: 8 }}>
        {side.strong.map((s) => (
          <span key={s.position} className="os-tag os-tag--ok">{POS_LABEL[s.position] || s.position} {ord(s.rank)}</span>
        ))}
        {side.weak.map((s) => (
          <span key={s.position} className="os-tag os-tag--warn">{POS_LABEL[s.position] || s.position} {ord(s.rank)}</span>
        ))}
      </div>
      <table className="os-table os-table--wide">
        <tbody>
          {POSITIONS.map((p) => {
            const x = side.ranks[p];
            return x ? (
              <tr key={p}>
                <td>{POS_LABEL[p] || p}</td>
                <td>{ord(x.rank)} of {x.of}</td>
                <td className="os-num">{pts(x.points)} <span className="os-muted os-small">(avg {pts(x.avg)})</span></td>
              </tr>
            ) : null;
          })}
        </tbody>
      </table>
      {side.flags.length > 0 && (
        <ul className="os-fl-flags">
          {side.flags.map((f) => (
            <li key={f.text}>{f.text}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function BenchCard({ side }: { side: Side }) {
  return (
    <Card title={`${side.name}: bench`}>
      <ul className="os-fl-bench">
        {side.bench.map((p) => (
          <li key={p.playerId}>
            <Who p={p} /> <span className="os-num os-small">{pts(p.points)}</span>
          </li>
        ))}
        {side.ir.map((p) => (
          <li key={p.playerId}>
            <span className="os-tag">IR</span> <Who p={p} />
          </li>
        ))}
        {!side.bench.length && !side.ir.length && <li className="os-muted">Nobody on the bench.</li>}
      </ul>
    </Card>
  );
}

// ── Rosters ────────────────────────────────────────────────────────────────

/** This week's status next to a rostered player: Bye, or the injury (IR, Out, Questionable…). */
function WeekTag({ w }: { w?: Projection }) {
  if (!w) return null;
  if (w.source === "bye") return <span className="os-tag os-fl-bye" style={{ marginLeft: 6 }}>Bye</span>;
  if (w.injuryLabel) return <span className="os-tag os-tag--warn" style={{ marginLeft: 6 }}>{w.injuryLabel}</span>;
  return null;
}

const slotsFor = (position: string): Slot[] => [...(STARTING.includes(position as Slot) ? [position as Slot] : []), ...(FLEX_OK.includes(position) ? (["FLEX"] as Slot[]) : []), "BE", "IR"];

// ── Standings ──────────────────────────────────────────────────────────────

const STATUS_LABEL: Record<Status, string> = { in: "In", bubble: "Bubble", out: "Out" };
type Draft = { teamId: string; name: string; mine: boolean; wins: number; losses: number; ties: number; pointsFor: number; status: Status | null };

/** Same rules as the backend (utils/os/fantasyStandings.js), so the table updates as you type. */
function rank(rows: Draft[], spots: number, playoffs: boolean): StandingRow[] {
  const games = (t: Draft) => t.wins + t.losses + t.ties;
  const pct = (t: Draft) => (games(t) ? (t.wins + 0.5 * t.ties) / games(t) : 0);
  const behind = (a: Draft, b: Draft) => (b.wins - a.wins + (a.losses - b.losses)) / 2;
  const any = rows.some((t) => games(t) > 0);
  // Same record: more points scored ranks higher (your league's tiebreaker).
  const sorted = [...rows].sort((a, b) => pct(b) - pct(a) || b.wins - a.wins || a.losses - b.losses || b.pointsFor - a.pointsFor || a.name.localeCompare(b.name));
  const n = Math.min(spots, sorted.length);
  const lastIn = sorted[n - 1];
  const firstOut = sorted[n];
  return sorted.map((t, i) => {
    const r = i + 1;
    let auto: Status | null = null;
    if (any && n) {
      if (playoffs) auto = r <= n ? "in" : "out";
      else if (r <= n) auto = firstOut && behind(firstOut, t) < 1 ? "bubble" : "in";
      else auto = lastIn && behind(t, lastIn) <= 1 ? "bubble" : "out";
    }
    return { teamId: t.teamId, name: t.name, mine: t.mine, wins: t.wins, losses: t.losses, ties: t.ties, pointsFor: t.pointsFor, rank: r, record: `${t.wins}-${t.losses}${t.ties ? `-${t.ties}` : ""}`, auto, status: t.status || auto, gamesBehind: lastIn && r > n ? behind(t, lastIn) : 0 };
  });
}

function StandingsTab({ v, reload }: { v: LeagueView; reload: () => void }) {
  const lg = v.league;
  const fromTeams = (): Draft[] =>
    lg.teams.map((t) => ({ teamId: t._id, name: t.name, mine: t.mine, wins: t.wins || 0, losses: t.losses || 0, ties: t.ties || 0, pointsFor: t.pointsFor || 0, status: t.status || (t.eliminated ? "out" : null) }));
  const [rows, setRows] = useState<Draft[]>(fromTeams);
  // Standings after last week's games: in week 14, they're as of week 13.
  const [week, setWeek] = useState<number>(() => lg.standingsWeek ?? Math.max(1, (v.currentWeek || 2) - 1));
  const [paste, setPaste] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const playoffs = week >= lg.regularSeasonWeeks;
  const table = rank(rows, lg.playoffTeams, playoffs);
  const set = (id: string, patch: Partial<Draft>) => setRows((rs) => rs.map((r) => (r.teamId === id ? { ...r, ...patch } : r)));
  const bump = (id: string, key: "wins" | "losses", by: number) => setRows((rs) => rs.map((r) => (r.teamId === id ? { ...r, [key]: Math.max(0, r[key] + by) } : r)));
  const dirty = JSON.stringify(rows) !== JSON.stringify(fromTeams()) || week !== lg.standingsWeek;

  const read = async () => {
    setError("");
    setNote("");
    try {
      const res = await os.post(`/fantasy-leagues/${lg._id}/standings/read`, { text: paste });
      const got = res.data.rows as { teamId: string; wins: number; losses: number; ties: number; pointsFor?: number }[];
      setRows((rs) => rs.map((r) => {
        const g = got.find((x) => x.teamId === r.teamId);
        return g ? { ...r, wins: g.wins, losses: g.losses, ties: g.ties, pointsFor: g.pointsFor ?? r.pointsFor } : r;
      }));
      const missing = res.data.missing as string[];
      setNote(`Read ${got.length} of ${lg.teams.length} teams.${missing.length ? ` Not found: ${missing.join(", ")} (fix those by hand, or make the names match ESPN's).` : ""} Check them, then save.`);
      setPaste("");
    } catch (err) {
      setError(errorText(err, "Couldn't read that."));
    }
  };
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await os.put(`/fantasy-leagues/${lg._id}/standings`, { week, teams: rows.map((r) => ({ teamId: r.teamId, wins: r.wins, losses: r.losses, ties: r.ties, pointsFor: r.pointsFor, status: r.status })) });
      setNote("Saved. Trade ideas now use these standings.");
      reload();
    } catch (err) {
      setError(errorText(err, "Couldn't save the standings."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="os-fl-grid">
      <Card
        title="Standings"
        sub={`Top ${lg.playoffTeams} make the playoffs. Same record: more points scored (PF) ranks higher, which also sets the waiver order. Status is worked out from the records (Bubble: within a game of the cut); tap one to set it yourself, e.g. a team that lost in the playoffs. Teams that are out come first in trade ideas.`}
        right={
          <label className="os-small">
            As of week{" "}
            <input className="os-input" type="number" min={0} max={18} value={week} onChange={(e) => setWeek(Math.max(0, Math.min(18, Number(e.target.value) || 0)))} style={{ width: 64 }} />
          </label>
        }
      >
        {error && <ErrorNote text={error} />}
        <table className="os-table os-table--wide">
          <thead>
            <tr>
              <th>#</th>
              <th>Team</th>
              <th>W</th>
              <th>L</th>
              <th>T</th>
              <th title="Points scored: breaks ties">PF</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {table.map((t) => {
              const d = rows.find((r) => r.teamId === t.teamId)!;
              return (
                <tr key={t.teamId} style={t.rank === lg.playoffTeams ? { borderBottom: "2px solid #94a3b8" } : undefined}>
                  <td>{t.rank}</td>
                  <td>
                    {t.mine ? "★ " : ""}
                    {t.name}
                    {t.gamesBehind > 0 && <span className="os-small os-muted"> · {t.gamesBehind} GB</span>}
                  </td>
                  <td>
                    <span className="os-row" style={{ gap: 4, flexWrap: "nowrap" }}>
                      <input className="os-input" type="number" min={0} value={d.wins} onChange={(e) => set(t.teamId, { wins: Math.max(0, Number(e.target.value) || 0) })} style={{ width: 56 }} aria-label={`${t.name} wins`} />
                      <button className="os-btn os-btn--small" onClick={() => bump(t.teamId, "wins", 1)} aria-label={`${t.name}: add a win`}>+W</button>
                    </span>
                  </td>
                  <td>
                    <span className="os-row" style={{ gap: 4, flexWrap: "nowrap" }}>
                      <input className="os-input" type="number" min={0} value={d.losses} onChange={(e) => set(t.teamId, { losses: Math.max(0, Number(e.target.value) || 0) })} style={{ width: 56 }} aria-label={`${t.name} losses`} />
                      <button className="os-btn os-btn--small" onClick={() => bump(t.teamId, "losses", 1)} aria-label={`${t.name}: add a loss`}>+L</button>
                    </span>
                  </td>
                  <td>
                    <input className="os-input" type="number" min={0} value={d.ties} onChange={(e) => set(t.teamId, { ties: Math.max(0, Number(e.target.value) || 0) })} style={{ width: 50 }} aria-label={`${t.name} ties`} />
                  </td>
                  <td>
                    <input className="os-input" type="number" min={0} step="0.1" value={d.pointsFor || ""} placeholder="0" onChange={(e) => set(t.teamId, { pointsFor: Math.max(0, Number(e.target.value) || 0) })} style={{ width: 84 }} aria-label={`${t.name} points scored`} />
                  </td>
                  <td>
                    <select className="os-input" value={d.status || ""} onChange={(e) => set(t.teamId, { status: (e.target.value || null) as Status | null })} aria-label={`${t.name} status`}>
                      <option value="">{t.auto ? `Auto: ${STATUS_LABEL[t.auto]}` : "Auto"}</option>
                      <option value="in">In</option>
                      <option value="bubble">Bubble</option>
                      <option value="out">Out</option>
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="os-row" style={{ marginTop: 10 }}>
          <button className="os-btn os-btn--primary" disabled={busy || !dirty} onClick={save}>
            {busy ? "Saving…" : "Save standings"}
          </button>
          {note && <span className="os-small os-muted">{note}</span>}
        </div>
      </Card>
      <Card title="Paste from ESPN" sub="Fastest: on ESPN, open your league's Standings, select the table, copy, and paste it here. Team names need to match the ones in Rosters.">
        <textarea className="os-input" rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"1  Team Name  10  3  0  .769\n2  Another Team  9  4  0  .692\n..."} style={{ width: "100%" }} />
        <div className="os-row" style={{ marginTop: 8 }}>
          <button className="os-btn" disabled={!paste.trim()} onClick={read}>
            Read standings
          </button>
        </div>
      </Card>
    </div>
  );
}

function RostersTab({ v, reload }: { v: LeagueView; reload: () => void }) {
  const teams = v.league.teams;
  const [teamId, setTeamId] = useState((teams.find((t) => t.mine) || teams[0])?._id || "");
  const team = teams.find((t) => t._id === teamId) || teams[0];
  const [error, setError] = useState("");
  if (!team) return <Card title="No teams yet" />;
  const save = async (body: Partial<Team>) => {
    setError("");
    try {
      await os.patch(`/fantasy-leagues/${v.league._id}/teams/${team._id}`, body);
      reload();
    } catch (err) {
      setError(errorText(err, "Couldn't save the roster."));
    }
  };
  const setPlayers = (players: RosterPlayer[]) => save({ players });
  const order = (p: RosterPlayer) => SLOTS.indexOf(p.slot);
  const roster = [...team.players].sort((a, b) => order(a) - order(b));
  const size = Object.entries(v.league.slots).reduce((a, [, n]) => a + (n || 0), 0);
  const problems = v.problems[team._id] || [];
  return (
    <div className="os-fl-grid">
      <div className="os-seg os-fl-teams">
        {teams.map((t) => (
          <button key={t._id} className={t._id === team._id ? "on" : ""} onClick={() => setTeamId(t._id)}>
            {t.mine ? "★ " : ""}
            {t.name} <small>({t.players.length}{t.status === "out" || t.eliminated ? ", out" : ""})</small>
          </button>
        ))}
      </div>
      <div className="os-grid2 os-grid2--top">
        <Card
          title={
            <input className="os-input os-fl-name" defaultValue={team.name} key={team._id} onBlur={(e) => e.target.value.trim() && e.target.value !== team.name && save({ name: e.target.value.trim() })} />
          }
          sub={`${team.players.length} of ${size} players (including IR)${v.currentWeek ? ` · projections for week ${v.currentWeek}` : ""}`}
          right={
            team.mine ? (
              <span className="os-tag os-tag--ok">Your team</span>
            ) : (
              <button className="os-btn os-btn--small" onClick={() => save({ mine: true })}>This is my team</button>
            )
          }
        >
          {error && <ErrorNote text={error} />}
          {problems.map((p) => (
            <p key={p} className="os-small" style={{ color: "#b45309", margin: "2px 0" }}>{p}</p>
          ))}
          {roster.length ? (
            <table className="os-table os-table--wide">
              <tbody>
                {roster.map((p) => (
                  <tr key={p.playerId}>
                    <td>
                      <select className="os-input os-fl-slot" value={p.slot} onChange={(e) => setPlayers(team.players.map((x) => (x.playerId === p.playerId ? { ...x, slot: e.target.value as Slot } : x)))}>
                        {slotsFor(p.position).map((s) => (
                          <option key={s} value={s}>{s === "BE" ? "Bench" : s === "DST" ? "D/ST" : s}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <strong>{p.name}</strong> <span className="os-muted os-small">{POS_LABEL[p.position] || p.position}{p.proTeam ? ` · ${p.proTeam}` : ""}</span>
                      <WeekTag w={v.projections?.[p.playerId]} />
                    </td>
                    <td className="os-num os-small">{v.projections?.[p.playerId] ? pts(v.projections[p.playerId].points) : ""}</td>
                    <td className="os-num">
                      <button className="os-btn os-btn--ghost os-btn--small" onClick={() => setPlayers(team.players.filter((x) => x.playerId !== p.playerId))} aria-label={`Remove ${p.name}`}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="os-small os-muted">No players yet. Find them on the right and add each one; set his slot here (starters, bench or IR).</p>
          )}
        </Card>
        <PlayerSearch key={team._id} v={v} team={team} onAdd={(p) => setPlayers([...team.players, p])} />
      </div>
    </div>
  );
}

function PlayerSearch({ v, team, onAdd }: { v: LeagueView; team: Team; onAdd: (p: RosterPlayer) => void }) {
  const [q, setQ] = useState("");
  const [position, setPosition] = useState("");
  const [available, setAvailable] = useState(false);
  const [found, setFound] = useState<FoundPlayer[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const search = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await os.get(`/fantasy-leagues/${v.league._id}/players`, { params: { q, position, available: available ? 1 : 0, week: v.currentWeek || undefined } });
      setFound(r.data.players);
    } catch (err) {
      setError(errorText(err, "Couldn't search players."));
    } finally {
      setBusy(false);
    }
  };
  const have = new Set(team.players.map((p) => p.playerId));
  // A new player starts on the bench, or in an open starting slot for his position.
  const openSlot = (pos: string): Slot => {
    const n = (s: Slot) => team.players.filter((p) => p.slot === s).length;
    if (STARTING.includes(pos as Slot) && n(pos as Slot) < (v.league.slots[pos as Slot] || 0)) return pos as Slot;
    if (FLEX_OK.includes(pos) && n("FLEX") < (v.league.slots.FLEX || 0)) return "FLEX";
    return "BE";
  };
  return (
    <Card title={`Add players to ${team.name}`} sub="Search ESPN's players by name or NFL team (e.g. DET), or browse a position.">
      <form
        className="os-row"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <input className="os-input" placeholder="Name or team" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: "1 1 160px" }} />
        <select className="os-input" value={position} onChange={(e) => setPosition(e.target.value)}>
          <option value="">All positions</option>
          {POSITIONS.map((p) => (
            <option key={p} value={p}>{POS_LABEL[p] || p}</option>
          ))}
        </select>
        <label className="os-small">
          <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} /> Free agents only
        </label>
        <button className="os-btn os-btn--primary" disabled={busy}>
          {busy ? "Searching…" : "Search"}
        </button>
      </form>
      {error && <ErrorNote text={error} />}
      {found && (
        <ul className="os-fl-found">
          {found.map((p) => (
            <li key={p.playerId}>
              <div>
                <strong>{p.name}</strong> <span className="os-muted os-small">{POS_LABEL[p.position] || p.position}{p.proTeam ? ` · ${p.proTeam}` : ""}</span>
                <div className="os-small os-muted">
                  {p.week.source === "bye" ? "Bye this week" : p.week.source === "out" ? p.week.injuryLabel || "Out" : `${pts(p.week.points)} this week`}
                  {p.week.injuryLabel && p.week.source !== "out" ? ` · ${p.week.injuryLabel}` : ""}
                  {p.onTeam ? ` · on ${p.onTeam}` : " · free agent"}
                </div>
              </div>
              {have.has(p.playerId) ? (
                <span className="os-tag os-tag--ok">On this team</span>
              ) : (
                <button className="os-btn os-btn--small" onClick={() => onAdd({ playerId: p.playerId, name: p.name, position: p.position, proTeam: p.proTeam, slot: openSlot(p.position) })} title={p.onTeam ? `Moves him from ${p.onTeam}` : undefined}>
                  {p.onTeam ? "Move here" : "Add"}
                </button>
              )}
            </li>
          ))}
          {!found.length && <li className="os-muted">No players found.</li>}
        </ul>
      )}
    </Card>
  );
}

// ── Settings ───────────────────────────────────────────────────────────────

function SettingsTab({ v, reload }: { v: LeagueView; reload: () => void }) {
  const l = v.league;
  const [f, setF] = useState<League>(l);
  const [msg, setMsg] = useState("");
  const save = async () => {
    setMsg("");
    try {
      await os.patch(`/fantasy-leagues/${l._id}`, { name: f.name, platform: f.platform, teamCount: f.teamCount, scoringId: f.scoringId, scoringType: f.scoringType, slots: f.slots, maxes: f.maxes, regularSeasonWeeks: f.regularSeasonWeeks, playoffTeams: f.playoffTeams, playoffRounds: f.playoffRounds, tradeDeadline: f.tradeDeadline });
      setMsg("Saved.");
      reload();
    } catch (err) {
      setMsg(errorText(err, "Couldn't save."));
    }
  };
  const addTeam = async () => {
    await os.post(`/fantasy-leagues/${l._id}/teams`, { name: `Team ${l.teams.length + 1}` });
    reload();
  };
  const n = (v: string) => Math.max(0, Number(v) || 0);
  const deadline = f.tradeDeadline ? new Date(f.tradeDeadline) : null;
  const local = deadline ? new Date(deadline.getTime() - deadline.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
  return (
    <div className="os-grid2 os-grid2--top">
      <Card title="Basics">
        <div className="os-fl-form">
          <label>League name<input className="os-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label>Teams<input className="os-input" type="number" value={f.teamCount} onChange={(e) => setF({ ...f, teamCount: n(e.target.value) })} /></label>
          <label>
            Scoring (for projections)
            <select className="os-input" value={f.scoringId} onChange={(e) => setF({ ...f, scoringId: Number(e.target.value) as 1 | 3 | 4 })}>
              {Object.entries(v.scoring).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </label>
          <label>Scoring type<input className="os-input" value={f.scoringType} onChange={(e) => setF({ ...f, scoringType: e.target.value })} /></label>
          <label>Regular season weeks<input className="os-input" type="number" value={f.regularSeasonWeeks} onChange={(e) => setF({ ...f, regularSeasonWeeks: n(e.target.value) })} /></label>
          <label>Playoff teams<input className="os-input" type="number" value={f.playoffTeams} onChange={(e) => setF({ ...f, playoffTeams: n(e.target.value) })} /></label>
          <label>
            Weeks per playoff round
            <input className="os-input" value={f.playoffRounds.join(", ")} onChange={(e) => setF({ ...f, playoffRounds: e.target.value.split(",").map((x) => n(x)).filter(Boolean) })} />
          </label>
          <label>Trade deadline<input className="os-input" type="datetime-local" value={local} onChange={(e) => setF({ ...f, tradeDeadline: e.target.value ? new Date(e.target.value).toISOString() : null })} /></label>
        </div>
      </Card>
      <Card title="Roster slots" sub="Starters, bench and IR, and the most of each position one team can have.">
        <table className="os-table os-table--wide">
          <thead>
            <tr>
              <th>Slot</th>
              <th>Count</th>
              <th>Max on a roster</th>
            </tr>
          </thead>
          <tbody>
            {SLOTS.map((s) => (
              <tr key={s}>
                <td>{v.slotLabels[s]}</td>
                <td><input className="os-input" type="number" min={0} max={10} value={f.slots[s] ?? 0} onChange={(e) => setF({ ...f, slots: { ...f.slots, [s]: n(e.target.value) } })} style={{ width: 64 }} /></td>
                <td>{POSITIONS.includes(s as (typeof POSITIONS)[number]) ? <input className="os-input" type="number" min={0} max={10} value={f.maxes[s] ?? ""} onChange={(e) => setF({ ...f, maxes: { ...f.maxes, [s]: n(e.target.value) } })} style={{ width: 64 }} /> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="os-row" style={{ marginTop: 8 }}>
          <button className="os-btn os-btn--primary" onClick={save}>Save settings</button>
          <button className="os-btn" onClick={addTeam}>Add a team</button>
          {msg && <span className="os-small">{msg}</span>}
        </div>
      </Card>
      {l.rules.length > 0 && (
        <Card title="League rules">
          <ul className="os-fl-flags">
            {l.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <p className="os-small os-muted">Projections use ESPN's {v.scoring[String(l.scoringId)]} scoring, which matches yours apart from small kicker and D/ST differences.</p>
        </Card>
      )}
    </div>
  );
}
