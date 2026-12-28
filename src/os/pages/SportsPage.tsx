import { Navigate, Route, Routes } from "react-router-dom";
import { PageHead } from "../Bits";
import { SubNav } from "../gifting/SubNav";
import Dashboard from "../../components/Dashboard";
import BetsBoard from "../sports/BetsBoard";
import MyBets from "../sports/MyBets";
import HowItWorks from "../sports/HowItWorks";
import FantasyLeague from "../sports/League";
import NbaLeague from "../sports/NbaLeague";

/**
 * Sports in one place: bet ideas from the numbers, the bets you placed,
 * fantasy (NFL and NBA), and NBA stats.
 */
export default function SportsPage() {
  return (
    <div className="os-page">
      <PageHead title="Sports" sub="Bet ideas from the numbers, your bets and record, fantasy for the NFL and NBA, and NBA stats." />
      <SubNav
        items={[
          ["/sports", "Bets", true],
          ["/sports/my-bets", "My bets"],
          ["/sports/fantasy", "Fantasy"],
          ["/sports/nba", "NBA stats"],
          ["/sports/how", "How it decides"],
        ]}
      />
      <Routes>
        <Route index element={<BetsBoard />} />
        <Route path="my-bets" element={<MyBets />} />
        <Route path="fantasy/*" element={<Fantasy />} />
        <Route path="league" element={<Navigate to="/sports/fantasy" replace />} />
        <Route path="nba" element={<Dashboard key="nba" section="nba" />} />
        <Route path="how" element={<HowItWorks />} />
      </Routes>
    </div>
  );
}

/** Fantasy, by sport: your league first, then the other tools (NFL and NBA). */
function Fantasy() {
  return (
    <>
      <SubNav
        items={[
          ["/sports/fantasy", "NFL", true],
          ["/sports/fantasy/nba", "NBA"],
        ]}
      />
      <Routes>
        <Route
          index
          element={
            <Dashboard
              key="nfl-fantasy"
              section="nfl-fantasy"
              lead={{ label: "My league", hint: "Every team's roster in your league, and a report on this week's matchup.", node: <FantasyLeague /> }}
            />
          }
        />
        <Route
          path="nba"
          element={
            <Dashboard
              key="nba-fantasy"
              section="nba-fantasy"
              lead={{ label: "My league", hint: "Every roster in your league, the standings, and this week's matchup: daily lineups, streams and trade ideas.", node: <NbaLeague /> }}
            />
          }
        />
      </Routes>
    </>
  );
}
