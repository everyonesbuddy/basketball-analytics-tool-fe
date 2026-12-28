import { useState } from "react";
import os, { errorText } from "../api";
import { Card, ErrorNote, Loading } from "../Bits";
import { useLoad } from "../useLoad";

/**
 * NBA fantasy (head to head points, daily lineups): your league with every
 * roster (pasted from ESPN), standings, and the week's matchup report: the
 * best lineup each day, both teams' projections, streams for your empty
 * days, IR moves and 2-for-1 trade ideas.
 */

type Player = {
  playerId: number;
  name: string;
  team: string;
  positions: string[];
  avg: number | null;
  season: number | null;
  recent: number | null;
  minutes: number | null;
  injury: string | null;
  out: boolean;
  pts?: number;
  slot?: "ACTIVE" | "IR";
  gameDays?: string[];
  onTeam?: string | null;
  ownershipPct?: number | null;
};
type RosterPlayer = { playerId: number; name: string; position: string; proTeam: string; slot: "ACTIVE" | "IR" };
type Team = { _id: string; name: string; mine: boolean; wins: number; losses: number; ties: number; pointsFor: number; players: RosterPlayer[] };
type Week = { start: string; teamId: string; myScore: number | null; theirScore: number | null; addsUsed: number };
type League = {
  _id: string;
  name: string;
  platform: string;
  teamCount: number;
  slots: Record<string, number>;
  scoring: Record<string, number>;
  addsPerMatchup: number;
  regularSeasonMatchups: number;
  seasonStart: string;
  tradeDeadline: string | null;
  rules: string[];
  teams: Team[];
  weeks: Week[];
};
type StandingRow = { teamId: string; name: string; mine: boolean; rank: number; record: string; pointsFor: number };
type View = { league: League; values: Record<string, Player>; week: { start: string; end: string; number: number | null }; standings: StandingRow[]; stats: string[] };
type Day = { date: string; label: string; nbaGames: number; points: number; lineup: { slot: string; player: Player | null }[]; benched: Player[]; empty: number };
type Plan = { days: Day[]; total: number; sd: number; started: number; benchedGames: number; emptySlots: number };
type Stream = { add: Player; drop: Player; gain: number; keep: "season" | "stream"; why: string[] };
type Trade = { team: string; get: Player; give: Player[]; myGain: number; theirGain: number; why: string[] };
type Report = {
  week: { start: string; end: string; number: number | null; label: string; today: string; daysLeft: number; days: string[] };
  opponent: { teamId: string; name: string } | null;
  score: { have: boolean; mine: number | null; theirs: number | null; estMine: number; estTheirs: number | null };
  mine: { name: string; rest: Plan; final: number };
  theirs: { name: string; rest: Plan; final: number } | null;
  chance: number | null;
  plan: string[];
  today: Day | null;
  adds: { limit: number; used: number; left: number; streams: Stream[]; streamer: number };
  ir: { kind: "activate" | "to_ir"; player: Player; text: string }[];
  trades: { open: boolean; deadline: string | null; ideas: Trade[] };
  notes: string[];
};

const f1 = (n: number | null | undefined) => (n === null || n === undefined ? "–" : n.toFixed(1));

export default function NbaLeague() {
  const list = useLoad(() => os.get("/nba-leagues").then((r) => r.data as { leagues: { _id: string }[]; preset: string }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (list.error) return <ErrorNote text={list.error} />;
  if (!list.data) return <Loading />;
  const create = async (preset: boolean) => {
    setBusy(true);
    setError("");
    try {
      await os.post("/nba-leagues", preset ? { preset: true } : { name: "My NBA league" });
      list.reload();
    } catch (err) {
      setError(errorText(err, "Couldn't create the league."));
    } finally {
      setBusy(false);
    }
  };
  if (!list.data.leagues.length)
    return (
      <Card title="Set up your NBA league" sub="Every roster, the standings, and a report for each week: daily lineups, streams for your empty days, and trade ideas.">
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
          {list.data.preset}: 10 teams, head to head points with your scoring, daily lineups (PG, SG, SF, PF, C, G, F, 3 UTIL), 3 bench, 1 IR, 7 adds a week. The team names
          come filled in, with jo's Scary Team as yours; paste the rosters from ESPN.
        </p>
      </Card>
    );
  return <LeagueScreen id={list.data.leagues[0]._id} />;
}

function LeagueScreen({ id }: { id: string }) {
  const view = useLoad(() => os.get(`/nba-leagues/${id}`).then((r) => r.data as View), id);
  const [picked, setTab] = useState<"week" | "rosters" | "standings" | "settings" | null>(null);
  const v = view.data;
  if (view.error) return <ErrorNote text={view.error} />;
  if (!v) return <Loading />;
  const filled = v.league.teams.filter((t) => t.players.length).length;
  const tab = picked || (v.league.teams.find((t) => t.mine)?.players.length ? "week" : "rosters");
  return (
    <div className="os-fl">
      <div className="os-row os-fl-head">
        <div>
          <h2 className="os-card__title">{v.league.name}</h2>
          <span className="os-small os-muted">
            {v.league.platform} · {v.league.teamCount} teams · head to head points · {filled} of {v.league.teams.length} rosters in
            {v.week.number ? ` · matchup ${v.week.number}` : ""}
          </span>
        </div>
        <div className="os-seg">
          {(["week", "rosters", "standings", "settings"] as const).map((t) => (
            <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
              {t === "week" ? "This week" : t === "rosters" ? "Rosters" : t === "standings" ? "Standings" : "League settings"}
            </button>
          ))}
        </div>
      </div>
      {tab === "week" && <WeekTab v={v} />}
      {tab === "rosters" && <RostersTab v={v} reload={view.reload} />}
      {tab === "standings" && <StandingsTab v={v} reload={view.reload} />}
      {tab === "settings" && <SettingsTab v={v} reload={view.reload} />}
    </div>
  );
}

// ── This week ────────────────────────────────────────────────────────────

function WeekTab({ v }: { v: View }) {
  const id = v.league._id;
  const [opp, setOpp] = useState("");
  const rep = useLoad(() => os.get(`/nba-leagues/${id}/matchup`, { params: opp ? { opp } : {} }).then((r) => r.data.report as Report), `${id}:${opp}`);
  if (!v.league.teams.some((t) => t.mine)) return <ErrorNote text="Mark which team is yours on the Rosters tab first." />;
  if (rep.error) return <ErrorNote text={rep.error} />;
  if (!rep.data) return <Loading />;
  return <ReportView r={rep.data} v={v} reload={rep.reload} onOpp={setOpp} />;
}

function ReportView({ r, v, reload, onOpp }: { r: Report; v: View; reload: () => void; onOpp: (id: string) => void }) {
  const id = v.league._id;
  const saved = v.league.weeks.find((w) => w.start === r.week.start);
  const [mine, setMine] = useState(String(r.score.mine ?? ""));
  const [theirs, setTheirs] = useState(String(r.score.theirs ?? ""));
  const [adds, setAdds] = useState(String(r.adds.used));
  const [msg, setMsg] = useState("");
  const save = async (body: Record<string, unknown>) => {
    try {
      await os.put(`/nba-leagues/${id}/week`, { start: r.week.start, ...body });
      setMsg("");
      reload();
    } catch (err) {
      setMsg(errorText(err, "Couldn't save."));
    }
  };
  const chance = r.chance === null ? null : Math.round(r.chance * 100);
  return (
    <>
      <Card title={`Matchup${r.week.number ? ` ${r.week.number}` : ""}: ${r.week.label}`} sub={`${r.week.daysLeft} day${r.week.daysLeft === 1 ? "" : "s"} left. Lineups lock player by player at game time.`}>
        <div className="os-row" style={{ gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
          <label className="os-small" style={{ maxWidth: "100%" }}>
            Playing{" "}
            <select
              className="os-input"
              style={{ maxWidth: "100%" }}
              value={r.opponent?.teamId || ""}
              onChange={async (e) => {
                onOpp(e.target.value);
                await save({ teamId: e.target.value });
              }}
            >
              <option value="">Pick your opponent</option>
              {v.league.teams
                .filter((t) => !t.mine)
                .map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name}
                    {t.players.length ? "" : " (no roster yet)"}
                  </option>
                ))}
            </select>
          </label>
          <label className="os-small">
            Score so far (ESPN){" "}
            <input className="os-input" style={{ width: 80 }} inputMode="decimal" value={mine} onChange={(e) => setMine(e.target.value)} placeholder="You" />
            {" – "}
            <input className="os-input" style={{ width: 80 }} inputMode="decimal" value={theirs} onChange={(e) => setTheirs(e.target.value)} placeholder="Them" />
          </label>
          <label className="os-small">
            Adds used <input className="os-input" style={{ width: 54 }} inputMode="numeric" value={adds} onChange={(e) => setAdds(e.target.value)} /> of {r.adds.limit}
          </label>
          <button className="os-btn os-btn--small" onClick={() => save({ myScore: mine === "" ? null : Number(mine), theirScore: theirs === "" ? null : Number(theirs), addsUsed: Number(adds) || 0 })}>
            Save
          </button>
          {msg && <span className="os-bad os-small">{msg}</span>}
        </div>
        {r.theirs ? (
          <div className="os-fl-score">
            <div>
              <span className="os-small os-muted">{r.mine.name}</span>
              <strong>{f1(r.mine.final)}</strong>
              <span className="os-small os-muted">
                {f1(r.score.have ? r.score.mine : r.score.estMine)} so far{r.score.have ? "" : " (est.)"} + {f1(r.mine.rest.total)} left
              </span>
            </div>
            <div className="os-fl-score__mid">
              {chance !== null && <span className={chance >= 50 ? "os-tag os-tag--ok" : "os-tag os-tag--warn"}>{chance >= 50 ? `Favored · ${chance}%` : `Underdog · ${chance}%`}</span>}
              <span className="os-small os-muted">projected final</span>
            </div>
            <div style={{ textAlign: "right" }}>
              <span className="os-small os-muted">{r.theirs.name}</span>
              <strong>{f1(r.theirs.final)}</strong>
              <span className="os-small os-muted">
                {f1(r.score.have ? r.score.theirs : r.score.estTheirs)} so far{r.score.have ? "" : " (est.)"} + {f1(r.theirs.rest.total)} left
              </span>
            </div>
          </div>
        ) : (
          <p className="os-small">Pick your opponent to see the head-to-head. You're projected {f1(r.mine.rest.total)} more points this week.</p>
        )}
        {!saved?.myScore && !r.score.have && <p className="os-small os-muted">Without ESPN's score, "so far" is estimated from the games already played.</p>}
      </Card>

      <Card title="Game plan" accent="#1d5fd4">
        <ol className="os-fl-ideas">
          {r.plan.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ol>
      </Card>

      {r.today && <TodayCard d={r.today} />}

      <Card title="Day by day" sub="Your best lineup each day from the players with a game left. Empty spots are days you could stream into.">
        <div className="os-tr-tablewrap">
          <table className="os-table">
            <thead>
              <tr>
                <th>Day</th>
                <th className="os-num">NBA games</th>
                <th className="os-num">Your starters</th>
                <th className="os-num">Empty</th>
                <th className="os-num">On bench with a game</th>
                <th className="os-num">You</th>
                {r.theirs && <th className="os-num">Them</th>}
              </tr>
            </thead>
            <tbody>
              {r.mine.rest.days.map((d, i) => {
                const t = r.theirs?.rest.days[i];
                return (
                  <tr key={d.date}>
                    <td>{d.label}</td>
                    <td className="os-num">{d.nbaGames}</td>
                    <td className="os-num">{d.lineup.filter((l) => l.player).length}</td>
                    <td className={`os-num ${d.empty ? "os-bad" : ""}`}>{d.empty || ""}</td>
                    <td className="os-num">{d.benched.length ? d.benched.map((b) => b.name.split(" ").slice(-1)[0]).join(", ") : ""}</td>
                    <td className="os-num">{f1(d.points)}</td>
                    {r.theirs && <td className="os-num">{f1(t?.points)}</td>}
                  </tr>
                );
              })}
              <tr>
                <td>
                  <strong>Rest of week</strong>
                </td>
                <td />
                <td className="os-num">{r.mine.rest.started}</td>
                <td className="os-num">{r.mine.rest.emptySlots || ""}</td>
                <td className="os-num">{r.mine.rest.benchedGames || ""}</td>
                <td className="os-num">
                  <strong>{f1(r.mine.rest.total)}</strong>
                </td>
                {r.theirs && (
                  <td className="os-num">
                    <strong>{f1(r.theirs.rest.total)}</strong>
                  </td>
                )}
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <Card
        title={`Streams: ${r.adds.left} of ${r.adds.limit} adds left`}
        sub={`Free agents who play on your empty days, in order: each move is worked out on your roster after the one before, with its own drop. Only your 3 lowest-value players are ever dropped. A typical streamer is worth about ${f1(r.adds.streamer)} a game.`}
        accent="#15803d"
      >
        {!r.adds.left ? (
          <p className="os-small">No adds left this week.</p>
        ) : !r.adds.streams.length ? (
          <p className="os-small">No add gains enough this week. Keep your adds for injuries.</p>
        ) : (
          <ol className="os-fl-imp">
            {r.adds.streams.map((s) => (
              <li key={s.add.playerId}>
                <div className="os-row" style={{ justifyContent: "space-between", gap: 8 }}>
                  <span>
                    <strong>Add {s.add.name}</strong> <span className="os-muted os-small">{s.add.positions.join("/")} · {s.add.team}</span> · drop <strong>{s.drop.name}</strong>
                  </span>
                  <span>
                    <span className="os-tag os-tag--ok">+{f1(s.gain)} this week</span>{" "}
                    <span className={`os-fl-stance2 os-fl-stance2--${s.keep === "season" ? "upgrade" : "stream"}`}>{s.keep === "season" ? "Keep him" : "One-week stream"}</span>
                  </span>
                </div>
                <ul className="os-fl-flags">
                  {s.why.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </Card>

      {r.ir.length > 0 && (
        <Card title="IR" accent="#b45309">
          <ul className="os-fl-imp">
            {r.ir.map((m) => (
              <li key={m.player.playerId}>{m.text}</li>
            ))}
          </ul>
        </Card>
      )}

      <Card
        title="Trade ideas"
        sub={
          r.trades.open
            ? `2-for-1s: you get one better player and use the open spot for a streamer. Deadline ${r.trades.deadline ? new Date(r.trades.deadline).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "none set"}.`
            : "The trade deadline has passed."
        }
      >
        {!r.trades.open ? null : !r.trades.ideas.length ? (
          <p className="os-small">No fair 2-for-1 found right now. Ideas need the other rosters in; check again after injuries or hot streaks.</p>
        ) : (
          <ol className="os-fl-imp">
            {r.trades.ideas.map((t) => (
              <li key={t.get.playerId}>
                <strong>
                  Get {t.get.name} from {t.team}
                </strong>{" "}
                for {t.give.map((g) => g.name).join(" + ")} <span className="os-tag os-tag--ok">+{f1(t.myGain)} a day</span>
                <ul className="os-fl-flags">
                  {t.why.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <ul className="os-small os-muted" style={{ margin: 0, paddingLeft: 18 }}>
        {r.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </>
  );
}

function Who({ p }: { p: Player }) {
  return (
    <span>
      <strong>{p.name}</strong>{" "}
      <span className="os-muted os-small">
        {p.positions.join("/")}
        {p.team ? ` · ${p.team}` : ""}
      </span>
      {p.injury && (
        <span className={`os-tag ${p.out ? "os-tag--warn" : ""}`} style={{ marginLeft: 6 }}>
          {p.injury}
        </span>
      )}
    </span>
  );
}

function TodayCard({ d }: { d: Day }) {
  return (
    <Card title={`Today's lineup (${d.label})`} sub="Set this before the first game. Players whose game has started are already locked and not shown." accent="#0f766e">
      <ul className="os-fl-roster">
        {d.lineup.map((l, i) => (
          <li key={`${l.slot}-${i}`}>
            <span className="os-fl-roster__slot">{l.slot}</span>
            {l.player ? <Who p={l.player} /> : <span className="os-muted">Empty: nobody left with a game who fits</span>}
            <span className="os-num">{l.player ? f1(l.player.pts) : ""}</span>
          </li>
        ))}
        {d.benched.map((b) => (
          <li key={b.playerId}>
            <span className="os-fl-roster__slot">BE</span>
            <span>
              <Who p={b} /> <span className="os-small os-muted">has a game but sits: the starters score more</span>
            </span>
            <span className="os-num os-muted">{f1(b.pts)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ── Rosters ──────────────────────────────────────────────────────────────

function RostersTab({ v, reload }: { v: View; reload: () => void }) {
  const id = v.league._id;
  const [text, setText] = useState("");
  const [read, setRead] = useState<{ teams: { teamId: string; name: string; players: RosterPlayer[] }[]; skipped: string[] } | null>(null);
  const [forTeam, setForTeam] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saveTeam = async (teamId: string, body: Record<string, unknown>) => {
    try {
      await os.patch(`/nba-leagues/${id}/teams/${teamId}`, body);
      reload();
    } catch (err) {
      setError(errorText(err, "Couldn't save."));
    }
  };
  const doRead = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await os.post(`/nba-leagues/${id}/rosters/read`, { text, teamId: forTeam || undefined });
      setRead(r.data);
    } catch (err) {
      setError(errorText(err, "Couldn't read that."));
    } finally {
      setBusy(false);
    }
  };
  const saveRead = async () => {
    if (!read) return;
    setBusy(true);
    for (const t of read.teams) await os.patch(`/nba-leagues/${id}/teams/${t.teamId}`, { players: t.players });
    setBusy(false);
    setRead(null);
    setText("");
    reload();
  };
  return (
    <>
      <Card title="Paste rosters from ESPN" sub="On ESPN go to League → Rosters (every team) or one team's page, select all, copy, and paste here. Team names switch the team; players are matched by name; IR is kept.">
        {error && <ErrorNote text={error} />}
        <textarea className="os-input" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste here" style={{ width: "100%" }} />
        <div className="os-row" style={{ gap: 8, marginTop: 8 }}>
          <select className="os-input" value={forTeam} onChange={(e) => setForTeam(e.target.value)}>
            <option value="">Teams named in the paste</option>
            {v.league.teams.map((t) => (
              <option key={t._id} value={t._id}>
                All for {t.name}
              </option>
            ))}
          </select>
          <button className="os-btn" disabled={busy || !text.trim()} onClick={doRead}>
            Read it
          </button>
        </div>
        {read && (
          <div style={{ marginTop: 10 }}>
            {read.teams.length ? (
              <>
                <ul className="os-small">
                  {read.teams.map((t) => (
                    <li key={t.teamId}>
                      <strong>{t.name}</strong>: {t.players.length} players ({t.players.map((p) => p.name + (p.slot === "IR" ? " (IR)" : "")).join(", ")})
                    </li>
                  ))}
                </ul>
                <button className="os-btn os-btn--primary" disabled={busy} onClick={saveRead}>
                  Replace these rosters
                </button>
              </>
            ) : (
              <p className="os-small">No players found. Paste a page that has team names, or pick the team above.</p>
            )}
            {read.skipped.length > 0 && <p className="os-small os-muted">Players before any team name were skipped: {read.skipped.join("; ")}</p>}
          </div>
        )}
      </Card>
      <div className="os-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))" }}>
        {v.league.teams.map((t) => (
          <TeamCard key={t._id} t={t} v={v} save={(b) => saveTeam(t._id, b)} />
        ))}
      </div>
    </>
  );
}

function TeamCard({ t, v, save }: { t: Team; v: View; save: (b: Record<string, unknown>) => void }) {
  const [adding, setAdding] = useState(false);
  const rows = [...t.players].sort((a, b) => (a.slot === "IR" ? 1 : 0) - (b.slot === "IR" ? 1 : 0) || (v.values[b.playerId]?.avg ?? 0) - (v.values[a.playerId]?.avg ?? 0));
  return (
    <Card
      title={
        <span>
          {t.name} {t.mine && <span className="os-tag os-tag--ok">You</span>}
        </span>
      }
      sub={`${t.players.length} players`}
      right={
        !t.mine ? (
          <button className="os-link" onClick={() => save({ mine: true })}>
            This is me
          </button>
        ) : null
      }
    >
      <ul className="os-fl-roster">
        {rows.map((p) => {
          const val = v.values[p.playerId];
          return (
            <li key={p.playerId}>
              <span className="os-fl-roster__slot">{p.slot === "IR" ? "IR" : p.position}</span>
              <span>
                <strong>{p.name}</strong> <span className="os-muted os-small">{p.proTeam}</span>
                {val?.injury && (
                  <span className={`os-tag ${val.out ? "os-tag--warn" : ""}`} style={{ marginLeft: 6 }}>
                    {val.injury}
                  </span>
                )}
                <div className="os-small os-muted">
                  {val?.avg !== null && val?.avg !== undefined ? `${f1(val.avg)} a game (season ${f1(val.season)}, last 15 days ${f1(val.recent)})` : "No stats yet"}
                  {" · "}
                  <button className="os-link os-link--muted" onClick={() => save({ players: t.players.map((x) => (x.playerId === p.playerId ? { ...x, slot: x.slot === "IR" ? "ACTIVE" : "IR" } : x)) })}>
                    {p.slot === "IR" ? "Off IR" : "To IR"}
                  </button>
                  {" · "}
                  <button className="os-link os-link--muted" onClick={() => save({ players: t.players.filter((x) => x.playerId !== p.playerId) })}>
                    Remove
                  </button>
                </div>
              </span>
              <span className="os-num">{f1(val?.avg)}</span>
            </li>
          );
        })}
      </ul>
      {adding ? (
        <Search leagueId={v.league._id} onPick={(p) => save({ players: [...t.players, { playerId: p.playerId, name: p.name, position: p.positions.join("/"), proTeam: p.team, slot: "ACTIVE" }] })} onDone={() => setAdding(false)} />
      ) : (
        <button className="os-btn os-btn--small" style={{ marginTop: 8 }} onClick={() => setAdding(true)}>
          Add a player
        </button>
      )}
    </Card>
  );
}

function Search({ leagueId, onPick, onDone }: { leagueId: string; onPick: (p: Player) => void; onDone: () => void }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Player[] | null>(null);
  const go = async () => {
    const r = await os.get(`/nba-leagues/${leagueId}/players`, { params: { q, limit: 20 } });
    setFound(r.data.players);
  };
  return (
    <div style={{ marginTop: 8 }}>
      <div className="os-row" style={{ gap: 6 }}>
        <input className="os-input" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} placeholder="Player or team (e.g. DET)" />
        <button className="os-btn os-btn--small" onClick={go}>
          Find
        </button>
        <button className="os-link os-link--muted" onClick={onDone}>
          Done
        </button>
      </div>
      {found && (
        <ul className="os-fl-found">
          {found.map((p) => (
            <li key={p.playerId}>
              <span>
                <Who p={p} /> <span className="os-small os-muted">{f1(p.avg)} a game{p.onTeam ? ` · on ${p.onTeam}` : ""}</span>
              </span>
              <button className="os-btn os-btn--small" onClick={() => onPick(p)}>
                {p.onTeam ? "Move here" : "Add"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Standings ────────────────────────────────────────────────────────────

function StandingsTab({ v, reload }: { v: View; reload: () => void }) {
  const id = v.league._id;
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const byId = new Map(v.league.teams.map((t) => [t._id, t]));
  const readPaste = async () => {
    try {
      const r = await os.post(`/nba-leagues/${id}/standings/read`, { text });
      const rows = (r.data.rows || []) as { teamId: string; wins: number; losses: number; ties: number; pointsFor?: number }[];
      for (const row of rows) await os.patch(`/nba-leagues/${id}/teams/${row.teamId}`, { wins: row.wins, losses: row.losses, ties: row.ties, ...(row.pointsFor ? { pointsFor: row.pointsFor } : {}) });
      setMsg(`Updated ${rows.length} teams.`);
      setText("");
      reload();
    } catch (err) {
      setMsg(errorText(err, "Couldn't read that."));
    }
  };
  return (
    <>
      <Card title="Standings" sub={`${v.league.regularSeasonMatchups} matchups, no playoffs: best record wins. Points for breaks ties here.`}>
        <div className="os-tr-tablewrap">
          <table className="os-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Team</th>
                <th>Record</th>
                <th className="os-num">Points for</th>
              </tr>
            </thead>
            <tbody>
              {v.standings.map((s) => {
                const t = byId.get(s.teamId);
                return (
                  <tr key={s.teamId}>
                    <td>{s.rank}</td>
                    <td>
                      {s.name} {s.mine && <span className="os-tag os-tag--ok">You</span>}
                    </td>
                    <td>{s.record}</td>
                    <td className="os-num">{t ? Math.round(t.pointsFor).toLocaleString() : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Update from ESPN" sub="Copy the standings table on ESPN and paste it here. Records (and points for, when it's in the paste) are matched by team name.">
        <textarea className="os-input" rows={5} style={{ width: "100%" }} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste here" />
        <div className="os-row" style={{ marginTop: 8, gap: 8 }}>
          <button className="os-btn" disabled={!text.trim()} onClick={readPaste}>
            Update standings
          </button>
          {msg && <span className="os-small">{msg}</span>}
        </div>
      </Card>
    </>
  );
}

// ── Settings ─────────────────────────────────────────────────────────────

function SettingsTab({ v, reload }: { v: View; reload: () => void }) {
  const L = v.league;
  const [scoring, setScoring] = useState<Record<string, string>>(Object.fromEntries(v.stats.map((k) => [k, L.scoring[k] === undefined ? "" : String(L.scoring[k])])));
  const [adds, setAdds] = useState(String(L.addsPerMatchup));
  const [start, setStart] = useState(L.seasonStart);
  const [msg, setMsg] = useState("");
  const save = async () => {
    try {
      await os.patch(`/nba-leagues/${L._id}`, { scoring, addsPerMatchup: Number(adds), seasonStart: start });
      setMsg("Saved.");
      reload();
    } catch (err) {
      setMsg(errorText(err, "Couldn't save."));
    }
  };
  return (
    <>
      <Card title="Scoring" sub="Points for each stat, from ESPN's league settings. Every value and stream idea uses these.">
        <div className="os-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8 }}>
          {v.stats.map((k) => (
            <label key={k} className="os-small">
              {k}
              <input className="os-input" inputMode="decimal" value={scoring[k]} onChange={(e) => setScoring({ ...scoring, [k]: e.target.value })} style={{ width: "100%" }} />
            </label>
          ))}
        </div>
      </Card>
      <Card title="Rules">
        <div className="os-row" style={{ gap: 12, flexWrap: "wrap" }}>
          <label className="os-small">
            Adds per matchup <input className="os-input" style={{ width: 60 }} value={adds} onChange={(e) => setAdds(e.target.value)} />
          </label>
          <label className="os-small">
            Matchup 1 starts (a Monday) <input className="os-input" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <button className="os-btn os-btn--primary" onClick={save}>
            Save settings
          </button>
          {msg && <span className="os-small">{msg}</span>}
        </div>
        <p className="os-small os-muted">
          Lineup: {Object.entries(L.slots)
            .filter(([, n]) => n)
            .map(([k, n]) => (n > 1 ? `${n} ${k}` : k))
            .join(", ")}
          .
        </p>
        <ul className="os-small">
          {L.rules.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </Card>
    </>
  );
}
