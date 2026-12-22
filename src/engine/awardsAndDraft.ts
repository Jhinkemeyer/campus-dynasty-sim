import type { Team, LeagueTier } from "../types/team";
import type { Player } from "../types/player";
import type { Coach } from "../types/coach";

export interface SeasonAwardWinner {
  award:
    | "Player of the Year"
    | "Defensive POY"
    | "Freshman of the Year"
    | "Coach of the Year";
  name: string;
  teamName: string;
  teamAbbr: string;
  teamColor: string;
  isUserTeam: boolean;
  statLine: string;
}

export interface DraftPick {
  pick: number;
  round: 1 | 2;
  playerId: string;
  playerName: string;
  pos: string;
  classYear: string;
  ovr: number;
  teamName: string;
  teamAbbr: string;
  tier: LeagueTier;
  isUserTeam: boolean;
  nbaTeam: string;
}

export interface DepartingOutcome {
  playerId: string;
  playerName: string;
  pos: string;
  classYear: string;
  ovr: number;
  reason: "Graduated" | "NBA Draft" | "Transferred";
  outcome: string;
  badge: "NBA" | "PRO" | "LIFE";
}

export interface SeasonRecapData {
  seasonYear: number;
  tier: LeagueTier;
  awards: SeasonAwardWinner[];
  draftBoard: DraftPick[];
  userDraftees: DraftPick[];
  departingOutcomes: DepartingOutcome[];
  proAlumniSummary: {
    nba: number;
    pro: number;
    total: number;
    nbaLottery: number;
    nbaOther: number;
    gLeague: number;
    euroLeague: number;
    otherPro: number;
  };
}

const NBA_TEAMS = [
  "Atlanta Hawks",
  "Boston Celtics",
  "Brooklyn Nets",
  "Charlotte Hornets",
  "Chicago Bulls",
  "Cleveland Cavaliers",
  "Dallas Mavericks",
  "Denver Nuggets",
  "Detroit Pistons",
  "Golden State Warriors",
  "Houston Rockets",
  "Indiana Pacers",
  "LA Clippers",
  "Los Angeles Lakers",
  "Memphis Grizzlies",
  "Miami Heat",
  "Milwaukee Bucks",
  "Minnesota Timberwolves",
  "New Orleans Pelicans",
  "New York Knicks",
  "Oklahoma City Thunder",
  "Orlando Magic",
  "Philadelphia 76ers",
  "Phoenix Suns",
  "Portland Trail Blazers",
  "Sacramento Kings",
  "San Antonio Spurs",
  "Toronto Raptors",
  "Utah Jazz",
  "Washington Wizards",
];

const EUROLEAGUE_DESTINATIONS = [
  "Signed a lucrative EuroLeague deal with Real Madrid (Spain)",
  "Signed a EuroLeague contract with Olympiacos (Greece)",
  "Joined Fenerbahçe Beko in the EuroLeague (Turkey)",
  "Signed with Panathinaikos in the EuroLeague (Greece)",
  "Signed with Virtus Bologna in Italy (EuroLeague)",
];

const OVERSEAS_LEAGUES = [
  "Signed pro contract in Spain (Liga ACB)",
  "Playing professionally in Australia (NBL)",
  "Signed with a club in Germany (BBL)",
  "Signed pro deal in France (LNB Pro A)",
  "Playing professionally in Japan (B.League)",
  "Signed with a club in Mexico (LNBP)",
];

const SEMI_PRO_LEAGUES = [
  "Signed with a team in the Canadian Elite Basketball League (CEBL)",
  "Playing semi-pro in The Basketball League (TBL)",
  "Joined a traveling 3x3 FIBA pro circuit squad",
  "Playing pro basketball in the British Basketball League (SLB)",
];

const POST_GRAD_JOBS = [
  "Accepted a corporate finance role back home",
  "Returned to campus as a Graduate Assistant coach",
  "Joined a regional sports marketing agency",
  "Enrolled in law school on an academic scholarship",
  "Teaching and coaching high school varsity basketball",
  "Hanging up the sneakers for a 9-to-5 in tech sales",
  "Working as a physical therapy & strength trainer",
  "Opened a surprisingly popular wood-fired pizza shop near campus",
  "Dominating the Tuesday night YMCA rec league (still calls his own fouls)",
  "Launched a niche college hoops podcast that actually has sponsors",
  "Became a D3 video coordinator surviving entirely on coffee and game film",
  "Signed on as a local high school color commentator",
  "Moved to the mountains to run a ski lodge and play pickup on Sundays",
];

const TIER_DRAFT_MODIFIER: Record<LeagueTier, number> = {
  D1: 0,
  D2: -4,
  JUCO: -6,
  D3: -8,
};

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Computes the 60-pick, 2-round NBA Draft across all 4 tiers.
 * Called BEFORE offseason roster progression so early entrants actually depart.
 */
export function computeNbaDraftBoard(
  allTeams: Team[],
  allPlayers: Player[],
  userTeamId: string,
): DraftPick[] {
  const teamMap = new Map<string, Team>();
  allTeams.forEach((t) => teamMap.set(t.id, t));

  const draftPool = allPlayers
    .filter((p) => {
      if (!p.teamId) return false;
      const t = teamMap.get(p.teamId);
      if (!t) return false;
      const isSenior =
        p.classYear === "SR" || (t.tier === "JUCO" && p.classYear === "SO");
      const isEarlyEntrant = !isSenior && p.ratings.ovr >= 82;
      return isSenior || isEarlyEntrant;
    })
    .map((p) => {
      const t = teamMap.get(p.teamId!)!;
      const g = Math.max(1, p.seasonStats.gp);
      const ppg = p.seasonStats.pts / g;
      const ageBonus =
        p.classYear === "FR"
          ? 6
          : p.classYear === "SO"
            ? 4
            : p.classYear === "JR"
              ? 2
              : 0;
      const tierMod = TIER_DRAFT_MODIFIER[t.tier] ?? 0;
      const draftStock =
        p.ratings.ovr * 1.15 +
        p.ratings.pot * 0.35 +
        ppg * 0.5 +
        ageBonus +
        tierMod;
      return { p, t, draftStock };
    })
    .sort((a, b) => b.draftStock - a.draftStock)
    .slice(0, 60);

  const shuffledNba = [...NBA_TEAMS].sort(() => Math.random() - 0.5);
  return draftPool.map(({ p, t }, idx) => {
    const pickNum = idx + 1;
    return {
      pick: pickNum,
      round: pickNum <= 30 ? 1 : 2,
      playerId: p.id,
      playerName: `${p.firstName} ${p.lastName}`,
      pos: p.naturalPos,
      classYear: p.classYear,
      ovr: p.ratings.ovr,
      teamName: t.name,
      teamAbbr: t.abbreviation,
      tier: t.tier,
      isUserTeam: t.id === userTeamId,
      nbaTeam: shuffledNba[idx % shuffledNba.length],
    };
  });
}

export function generateSeasonRecap(params: {
  seasonYear: number;
  userTeam: Team;
  allTeams: Team[];
  allPlayers: Player[];
  coach: Coach;
  departingUserPlayers: Player[];
  precomputedDraftBoard?: DraftPick[];
}): SeasonRecapData {
  const {
    seasonYear,
    userTeam,
    allTeams,
    allPlayers,
    coach,
    departingUserPlayers,
    precomputedDraftBoard,
  } = params;
  const teamMap = new Map<string, Team>();
  allTeams.forEach((t) => teamMap.set(t.id, t));

  const tierPlayers = allPlayers.filter((p) => {
    if (!p.teamId || p.seasonStats.gp === 0) return false;
    const t = teamMap.get(p.teamId);
    return t?.tier === userTeam.tier;
  });

  // 1. Awards
  const awards: SeasonAwardWinner[] = [];

  const poyScore = (p: Player) => {
    const g = Math.max(1, p.seasonStats.gp);
    const t = p.teamId ? teamMap.get(p.teamId) : undefined;
    const winBonus = t ? t.wins * 0.45 : 0;
    return (
      (p.seasonStats.pts / g) * 1.4 +
      (p.seasonStats.reb / g) * 0.8 +
      (p.seasonStats.ast / g) * 1.1 +
      winBonus
    );
  };

  const dpoyScore = (p: Player) => {
    const g = Math.max(1, p.seasonStats.gp);
    return (
      (p.seasonStats.stl / g) * 3.5 +
      (p.seasonStats.blk / g) * 3.5 +
      (p.seasonStats.drb / g) * 0.7 +
      (p.ratings.perD + p.ratings.intD) * 0.08
    );
  };

  const poy = [...tierPlayers].sort((a, b) => poyScore(b) - poyScore(a))[0];
  if (poy && poy.teamId) {
    const t = teamMap.get(poy.teamId)!;
    const g = Math.max(1, poy.seasonStats.gp);
    awards.push({
      award: "Player of the Year",
      name: `${poy.firstName} ${poy.lastName}`,
      teamName: t.name,
      teamAbbr: t.abbreviation,
      teamColor: t.primaryColor,
      isUserTeam: t.id === userTeam.id,
      statLine: `${(poy.seasonStats.pts / g).toFixed(1)} PPG · ${(poy.seasonStats.reb / g).toFixed(1)} RPG · ${(poy.seasonStats.ast / g).toFixed(1)} APG`,
    });
  }

  const dpoy = [...tierPlayers].sort((a, b) => dpoyScore(b) - dpoyScore(a))[0];
  if (dpoy && dpoy.teamId) {
    const t = teamMap.get(dpoy.teamId)!;
    const g = Math.max(1, dpoy.seasonStats.gp);
    awards.push({
      award: "Defensive POY",
      name: `${dpoy.firstName} ${dpoy.lastName}`,
      teamName: t.name,
      teamAbbr: t.abbreviation,
      teamColor: t.primaryColor,
      isUserTeam: t.id === userTeam.id,
      statLine: `${(dpoy.seasonStats.stl / g).toFixed(1)} SPG · ${(dpoy.seasonStats.blk / g).toFixed(1)} BPG · ${(dpoy.seasonStats.reb / g).toFixed(1)} RPG`,
    });
  }

  const foy = [...tierPlayers]
    .filter((p) => p.classYear === "FR")
    .sort((a, b) => poyScore(b) - poyScore(a))[0];
  if (foy && foy.teamId) {
    const t = teamMap.get(foy.teamId)!;
    const g = Math.max(1, foy.seasonStats.gp);
    awards.push({
      award: "Freshman of the Year",
      name: `${foy.firstName} ${foy.lastName}`,
      teamName: t.name,
      teamAbbr: t.abbreviation,
      teamColor: t.primaryColor,
      isUserTeam: t.id === userTeam.id,
      statLine: `${(foy.seasonStats.pts / g).toFixed(1)} PPG · ${(foy.seasonStats.ast / g).toFixed(1)} APG`,
    });
  }

  const tierTeams = allTeams.filter((t) => t.tier === userTeam.tier);
  const cotyTeam = [...tierTeams].sort(
    (a, b) =>
      b.wins - b.prestige * 0.25 - (a.wins - a.prestige * 0.25) ||
      b.wins - a.wins,
  )[0];
  if (cotyTeam) {
    const isUser = cotyTeam.id === userTeam.id;
    awards.push({
      award: "Coach of the Year",
      name: isUser
        ? `Coach ${coach.firstName} ${coach.lastName}`
        : `${cotyTeam.name} Coaching Staff`,
      teamName: cotyTeam.name,
      teamAbbr: cotyTeam.abbreviation,
      teamColor: cotyTeam.primaryColor,
      isUserTeam: isUser,
      statLine: `${cotyTeam.wins}-${cotyTeam.losses} Overall (${cotyTeam.confWins}-${cotyTeam.confLosses} Conf)`,
    });
  }

  // 2. 2-Round NBA Draft (60 Picks across all 4 tiers)
  const draftBoard =
    precomputedDraftBoard ||
    computeNbaDraftBoard(allTeams, allPlayers, userTeam.id);

  const draftByPlayerId = new Map<string, DraftPick>();
  draftBoard.forEach((d) => draftByPlayerId.set(d.playerId, d));

  const userDraftees = draftBoard.filter((d) => d.isUserTeam);

  // 3. "Where Are They Now?" for Departing User Players
  let nbaCount = 0;
  let proCount = 0;
  let nbaLottery = 0;
  let nbaOther = 0;
  let gLeague = 0;
  let euroLeague = 0;
  let otherPro = 0;

  const departingOutcomes: DepartingOutcome[] = departingUserPlayers.map(
    (p) => {
      const drafted = draftByPlayerId.get(p.id);
      if (drafted) {
        nbaCount += 1;
        if (drafted.pick <= 14) nbaLottery += 1;
        else nbaOther += 1;
        const tierLabel =
          drafted.pick <= 14
            ? `NBA Lottery Pick (#${drafted.pick} Overall)`
            : drafted.round === 1
              ? `NBA 1st Round Pick (#${drafted.pick} Overall)`
              : `NBA 2nd Round Pick (#${drafted.pick} Overall)`;
        return {
          playerId: p.id,
          playerName: `${p.firstName} ${p.lastName}`,
          pos: p.naturalPos,
          classYear: p.classYear,
          ovr: p.ratings.ovr,
          reason: "NBA Draft",
          outcome: `${tierLabel} — Selected by the ${drafted.nbaTeam}`,
          badge: "NBA",
        };
      }

      if (p.ratings.ovr >= 78) {
        proCount += 1;
        gLeague += 1;
        return {
          playerId: p.id,
          playerName: `${p.firstName} ${p.lastName}`,
          pos: p.naturalPos,
          classYear: p.classYear,
          ovr: p.ratings.ovr,
          reason: "Graduated",
          outcome: `Signed NBA G-League Two-Way contract (${pickRandom(NBA_TEAMS)} affiliate)`,
          badge: "PRO",
        };
      }

      if (p.ratings.ovr >= 73) {
        proCount += 1;
        euroLeague += 1;
        return {
          playerId: p.id,
          playerName: `${p.firstName} ${p.lastName}`,
          pos: p.naturalPos,
          classYear: p.classYear,
          ovr: p.ratings.ovr,
          reason: "Graduated",
          outcome: pickRandom(EUROLEAGUE_DESTINATIONS),
          badge: "PRO",
        };
      }

      if (p.ratings.ovr >= 68) {
        proCount += 1;
        otherPro += 1;
        return {
          playerId: p.id,
          playerName: `${p.firstName} ${p.lastName}`,
          pos: p.naturalPos,
          classYear: p.classYear,
          ovr: p.ratings.ovr,
          reason: "Graduated",
          outcome: pickRandom(OVERSEAS_LEAGUES),
          badge: "PRO",
        };
      }

      if (p.ratings.ovr >= 63) {
        proCount += 1;
        otherPro += 1;
        return {
          playerId: p.id,
          playerName: `${p.firstName} ${p.lastName}`,
          pos: p.naturalPos,
          classYear: p.classYear,
          ovr: p.ratings.ovr,
          reason: "Graduated",
          outcome: pickRandom(SEMI_PRO_LEAGUES),
          badge: "PRO",
        };
      }

      return {
        playerId: p.id,
        playerName: `${p.firstName} ${p.lastName}`,
        pos: p.naturalPos,
        classYear: p.classYear,
        ovr: p.ratings.ovr,
        reason: "Graduated",
        outcome: pickRandom(POST_GRAD_JOBS),
        badge: "LIFE",
      };
    },
  );

  return {
    seasonYear,
    tier: userTeam.tier,
    awards,
    draftBoard,
    userDraftees,
    departingOutcomes,
    proAlumniSummary: {
      nba: nbaCount,
      pro: proCount,
      total: nbaCount + proCount,
      nbaLottery,
      nbaOther,
      gLeague,
      euroLeague,
      otherPro,
    },
  };
}
