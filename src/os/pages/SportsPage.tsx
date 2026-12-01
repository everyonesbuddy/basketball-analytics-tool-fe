import { Route, Routes } from "react-router-dom";
import { PageHead } from "../Bits";
import { SubNav } from "../gifting/SubNav";
import Dashboard from "../../components/Dashboard";
import BetsBoard from "../sports/BetsBoard";
import MyBets from "../sports/MyBets";
import HowItWorks from "../sports/HowItWorks";
import FantasyLeague from "../sports/League";

/**
 * Sports in one place: bet ideas from the numbers, the bets you placed, and
 * the fantasy and NBA tools worth keeping (the rest are retired from view).
 */
export default function SportsPage() {
  return (
    <div className="os-page">
      <PageHead
        title="Sports"
        sub="Bet ideas from the numbers, your bets and record, and the fantasy and NBA tools you actually use."
      />
      <SubNav
        items={[
          ["/sports", "Bets", true],
          ["/sports/my-bets", "My bets"],
          ["/sports/league", "My league"],
          ["/sports/fantasy", "Fantasy tools"],
          ["/sports/nba", "NBA"],
          ["/sports/how", "How it decides"],
        ]}
      />
      <Routes>
        <Route index element={<BetsBoard />} />
        <Route path="my-bets" element={<MyBets />} />
        <Route path="league" element={<FantasyLeague />} />
        <Route
          path="fantasy"
          element={<Dashboard key="fantasy" section="fantasy" />}
        />
        <Route path="nba" element={<Dashboard key="nba" section="nba" />} />
        <Route path="how" element={<HowItWorks />} />
      </Routes>
    </div>
  );
}
