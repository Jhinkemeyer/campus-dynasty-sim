import type { Coach, RetiredCoachRecord } from "../types/coach";
import type { Team } from "../types/team";

export interface HofEvaluation {
  score: number;
  inducted: boolean;
  tier:
    | "First-Ballot Legend"
    | "Hall of Famer"
    | "Ring of Honor"
    | "Respected Veteran"
    | "Rising Coach";
  breakdown: { label: string; pts: number }[];
}

/**
 * Division-agnostic Hall of Fame Index.
 * A JUCO/D3/D2 lifer with sustained dominance can earn induction just like a D1 blue-blood coach.
 */
export function calculateHofIndex(coach: Coach): HofEvaluation {
  const totalGames = coach.careerWins + coach.careerLosses;
  const winPct = totalGames > 0 ? coach.careerWins / totalGames : 0;

  const winPts = Number((coach.careerWins * 0.08).toFixed(1));
  const winPctPts =
    totalGames >= 60 ? Math.max(0, Math.round((winPct - 0.5) * 40)) : 0;

  const natlTitles = coach.championships || 0;
  const confTourneyTitles = coach.confTourneyTitles || 0;
  const confRegTitles = coach.confRegTitles || 0;
  const nitTitles = coach.nitTitles || 0;

  const natlTitlePts = natlTitles * 18;
  const confTitlePts =
    confTourneyTitles * 4 + confRegTitles * 3 + nitTitles * 3;
  const finalFourPts = (coach.finalFours || 0) * 7;
  const cotyPts =
    ((coach.natlCoachOfYear || 0) + (coach.confCoachOfYear || 0)) * 8;

  // Granular Pro Alumni weights (with fallback for pre-v2.0 saves)
  const hasGranularPro =
    coach.nbaLotteryPicks !== undefined ||
    coach.nbaDraftees !== undefined ||
    coach.gLeagueAlumni !== undefined ||
    coach.euroLeagueAlumni !== undefined ||
    coach.otherProAlumni !== undefined;

  const nbaLottery = coach.nbaLotteryPicks || 0;
  const nbaOther = coach.nbaDraftees || 0;
  const gLeague = coach.gLeagueAlumni || 0;
  const euroLeague = coach.euroLeagueAlumni || 0;
  const otherPro = coach.otherProAlumni || 0;

  const rawProPts = hasGranularPro
    ? nbaLottery * 2.0 +
      nbaOther * 1.0 +
      gLeague * 0.75 +
      euroLeague * 0.5 +
      otherPro * 0.2
    : (coach.playersDrafted || 0) * 1.2 + (coach.proAlumni || 0) * 0.4;
  const proPts = Number(rawProPts.toFixed(1));

  const secretPts = (coach.secretAwards?.length || 0) * 4;
  const longevityPts = Number((coach.history.length * 0.6).toFixed(1));

  const score = Math.round(
    winPts +
      winPctPts +
      natlTitlePts +
      confTitlePts +
      finalFourPts +
      cotyPts +
      proPts +
      secretPts +
      longevityPts,
  );

  const tier: HofEvaluation["tier"] =
    score >= 95
      ? "First-Ballot Legend"
      : score >= 65
        ? "Hall of Famer"
        : score >= 40
          ? "Ring of Honor"
          : score >= 20
            ? "Respected Veteran"
            : "Rising Coach";

  return {
    score,
    inducted: score >= 65,
    tier,
    breakdown: [
      { label: `Career Wins (${coach.careerWins})`, pts: Math.round(winPts) },
      { label: `Win % Bonus (${(winPct * 100).toFixed(1)}%)`, pts: winPctPts },
      { label: `National Titles (${natlTitles})`, pts: natlTitlePts },
      {
        label: `Conf / NIT Titles (${confTourneyTitles + confRegTitles + nitTitles})`,
        pts: confTitlePts,
      },
      { label: `Coach of the Year`, pts: cotyPts },
      {
        label: `NBA Picks (${nbaLottery} Lot / ${nbaOther} Draft)`,
        pts: Number((nbaLottery * 2 + nbaOther * 1).toFixed(1)),
      },
      {
        label: `Pro Alumni (${gLeague} G / ${euroLeague} Euro / ${otherPro} Intl)`,
        pts: Number(
          (gLeague * 0.75 + euroLeague * 0.5 + otherPro * 0.2).toFixed(1),
        ),
      },
      {
        label: `Secret Awards (${coach.secretAwards?.length || 0})`,
        pts: secretPts,
      },
      {
        label: `Longevity (${coach.history.length} yrs)`,
        pts: Math.round(longevityPts),
      },
    ],
  };
}

/**
 * Finds the school where the retiring coach spent the most seasons.
 */
export function getPrimaryTeamName(coach: Coach, currentTeam: Team): string {
  if (coach.history.length === 0) return currentTeam.name;
  const counts = new Map<string, number>();
  coach.history.forEach((h) => {
    counts.set(h.teamName, (counts.get(h.teamName) || 0) + 1);
  });
  return (
    [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ||
    currentTeam.name
  );
}

/**
 * Archives the retiring coach and creates a Generation N+1 successor in the exact same universe.
 */
export function createLegacySuccessor(params: {
  prevCoach: Coach;
  prevTeam: Team;
  retiredYear: number;
  mode: "HEIR" | "FORMER_PLAYER";
  firstName: string;
  lastName: string;
  relationLabel: string;
  startingTeam: Team;
}): Coach {
  const {
    prevCoach,
    prevTeam,
    retiredYear,
    mode,
    firstName,
    lastName,
    relationLabel,
    startingTeam,
  } = params;

  const hof = calculateHofIndex(prevCoach);
  const archivedRecord: RetiredCoachRecord = {
    id: `legend-${prevCoach.id}-${retiredYear}`,
    name: `${prevCoach.firstName} ${prevCoach.lastName}`,
    generation: prevCoach.generation || 1,
    retiredYear,
    seasons: prevCoach.history.length,
    wins: prevCoach.careerWins,
    losses: prevCoach.careerLosses,
    championships: prevCoach.championships || 0,
    hofScore: hof.score,
    hofTier: hof.tier,
    inducted: hof.inducted,
    primaryTeam: getPrimaryTeamName(prevCoach, prevTeam),
  };

  const nextGen = (prevCoach.generation || 1) + 1;
  const lineageNote =
    mode === "HEIR"
      ? `${relationLabel} of Coach ${prevCoach.firstName} ${prevCoach.lastName} (Gen ${nextGen})`
      : `Former player under Coach ${prevCoach.firstName} ${prevCoach.lastName} at ${prevTeam.name}`;

  return {
    id: `coach-gen${nextGen}-${Date.now()}`,
    firstName: firstName.trim() || "Alex",
    lastName: lastName.trim() || prevCoach.lastName,
    age: mode === "HEIR" ? 28 : 30,
    almaMater: prevTeam.name,
    currentTeamId: startingTeam.id,
    prestige: 35,
    xpPoints: 0,
    offense: 50,
    defense: 50,
    recruit: 50,
    develop: 50,
    preferredOffense: prevCoach.preferredOffense,
    preferredDefense: prevCoach.preferredDefense,
    avatar: { ...prevCoach.avatar },
    badges: [],
    careerWins: 0,
    careerLosses: 0,
    confWins: 0,
    confLosses: 0,
    confTourneyWins: 0,
    confTourneyLosses: 0,
    ncaaTourneyWins: 0,
    ncaaTourneyLosses: 0,
    tournamentsMade: 0,
    finalFours: 0,
    championships: 0,
    playersDrafted: 0,
    proAlumni: 0,
    hallOfFamers: 0,
    natlCoachOfYear: 0,
    confCoachOfYear: 0,
    history: [],
    jobSecurity: 75,
    programFunds: 0,
    secretAwards: [],
    generation: nextGen,
    lineageNote,
    retiredLegends: [archivedRecord, ...(prevCoach.retiredLegends || [])],
  };
}
