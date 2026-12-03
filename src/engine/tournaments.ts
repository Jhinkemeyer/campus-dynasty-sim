import type { Team } from "../types/team";
import type { Player } from "../types/player";
import type { PostseasonBracket, BracketMatchup } from "../types/tournament";
import { initGameSession, simToEnd } from "./gameSim";

const TIER_TITLES: Record<string, string> = {
  D1: "Division I National Championship",
  D2: "Division II Elite Championship",
  D3: "Division III National Tournament",
  JUCO: "NJCAA JuCo Championship",
};

function buildStandardPairs(bracketSize: 4 | 8 | 16): [number, number][] {
  if (bracketSize === 4) {
    return [
      [0, 3],
      [1, 2],
    ];
  }
  if (bracketSize === 8) {
    return [
      [0, 7],
      [3, 4],
      [1, 6],
      [2, 5],
    ];
  }
  // 16-team bracket
  return [
    [0, 15],
    [7, 8],
    [3, 12],
    [4, 11],
    [1, 14],
    [6, 9],
    [2, 13],
    [5, 10],
  ];
}

export function createConferenceTournament(
  userTeam: Team,
  allTeams: Team[],
): PostseasonBracket {
  const confTeams = allTeams
    .filter(
      (t) =>
        t.tier === userTeam.tier && t.conferenceId === userTeam.conferenceId,
    )
    .sort(
      (a, b) => b.confWins - a.confWins || b.wins - a.wins || b.power - a.power,
    );

  const hasDivisions =
    confTeams.some((t) => t.division === "North") &&
    confTeams.some((t) => t.division === "South");

  if (hasDivisions) {
    // 8-team Division Championship: Top 4 North vs Top 4 South
    const north = confTeams.filter((t) => t.division === "North").slice(0, 4);
    const south = confTeams.filter((t) => t.division === "South").slice(0, 4);
    const qualified = [...north, ...south];
    const userQualified = qualified.some((t) => t.id === userTeam.id);

    const matchups: BracketMatchup[] = [
      // North Semifinals (Side A)
      {
        id: "r1-m1",
        round: 1,
        seedA: 1,
        seedB: 4,
        teamAId: north[0].id,
        teamBId: north[3].id,
      },
      {
        id: "r1-m2",
        round: 1,
        seedA: 2,
        seedB: 3,
        teamAId: north[1].id,
        teamBId: north[2].id,
      },
      // South Semifinals (Side B)
      {
        id: "r1-m3",
        round: 1,
        seedA: 1,
        seedB: 4,
        teamAId: south[0].id,
        teamBId: south[3].id,
      },
      {
        id: "r1-m4",
        round: 1,
        seedA: 2,
        seedB: 3,
        teamAId: south[1].id,
        teamBId: south[2].id,
      },
    ];

    return {
      tier: userTeam.tier,
      stage: "CONFERENCE",
      title: `${userTeam.conferenceId} Championship`,
      divisionNote:
        "North vs. South Division Tournament (Division winners meet in Final)",
      totalRounds: 3,
      currentRound: 1,
      userQualified,
      userEliminated: !userQualified,
      championId: null,
      matchups,
    };
  }

  // Adaptive size: 16 if >= 16 teams, 8 if >= 8 teams, else 4
  const bracketSize: 4 | 8 | 16 =
    confTeams.length >= 16 ? 16 : confTeams.length >= 8 ? 8 : 4;
  const qualified = confTeams.slice(0, bracketSize);
  const userQualified = qualified.some((t) => t.id === userTeam.id);
  const pairs = buildStandardPairs(bracketSize);

  const matchups: BracketMatchup[] = pairs.map(([a, b], idx) => ({
    id: `r1-m${idx + 1}`,
    round: 1,
    seedA: a + 1,
    seedB: b + 1,
    teamAId: qualified[a].id,
    teamBId: qualified[b].id,
  }));

  return {
    tier: userTeam.tier,
    stage: "CONFERENCE",
    title: `${userTeam.conferenceId} Tournament (${bracketSize}-Team)`,
    totalRounds: bracketSize === 16 ? 4 : bracketSize === 8 ? 3 : 2,
    currentRound: 1,
    userQualified,
    userEliminated: !userQualified,
    championId: null,
    matchups,
  };
}

export function createPostseasonBracket(
  userTeam: Team,
  allTeams: Team[],
  autoBidTeamId?: string | null,
): PostseasonBracket {
  const tierTeams = allTeams
    .filter((t) => t.tier === userTeam.tier)
    .sort((a, b) => b.wins - a.wins || b.power - a.power);

  const bracketSize: 4 | 8 = tierTeams.length >= 8 ? 8 : 4;
  const qualified = tierTeams.slice(0, bracketSize);

  // Guarantee the Conference Champion an Auto-Bid if they weren't already in the top seeds
  if (autoBidTeamId && !qualified.some((t) => t.id === autoBidTeamId)) {
    const autoTeam = tierTeams.find((t) => t.id === autoBidTeamId);
    if (autoTeam) {
      qualified[qualified.length - 1] = autoTeam;
    }
  }

  const userQualified = qualified.some((t) => t.id === userTeam.id);
  const pairs = buildStandardPairs(bracketSize);

  const matchups: BracketMatchup[] = pairs.map(([a, b], idx) => ({
    id: `r1-m${idx + 1}`,
    round: 1,
    seedA: a + 1,
    seedB: b + 1,
    teamAId: qualified[a].id,
    teamBId: qualified[b].id,
  }));

  return {
    tier: userTeam.tier,
    stage: "NATIONAL",
    title: TIER_TITLES[userTeam.tier] || "Championship Tournament",
    totalRounds: bracketSize === 8 ? 3 : 2,
    currentRound: 1,
    userQualified,
    userEliminated: !userQualified,
    championId: null,
    matchups,
  };
}

export function advanceBracketRound(
  bracket: PostseasonBracket,
  userTeamId: string,
  allTeams: Team[],
  allPlayers: Player[],
  userMatchResult?: { matchupId: string; scoreA: number; scoreB: number },
): PostseasonBracket {
  const updatedMatchups = bracket.matchups.map((m) => {
    if (m.round !== bracket.currentRound || m.winnerId) return m;

    if (userMatchResult && m.id === userMatchResult.matchupId) {
      const winnerId =
        userMatchResult.scoreA > userMatchResult.scoreB ? m.teamAId : m.teamBId;
      return {
        ...m,
        scoreA: userMatchResult.scoreA,
        scoreB: userMatchResult.scoreB,
        winnerId,
      };
    }

    const teamA = allTeams.find((t) => t.id === m.teamAId)!;
    const teamB = allTeams.find((t) => t.id === m.teamBId)!;
    const rosterA = allPlayers.filter((p) => p.teamId === teamA.id);
    const rosterB = allPlayers.filter((p) => p.teamId === teamB.id);

    const session = initGameSession(teamA, teamB, rosterA, rosterB, true);
    const final = simToEnd(session, {
      pace: "Normal",
      offensiveScheme: teamA.offensiveScheme,
      defensiveScheme: teamA.defensiveScheme,
      activePreset: "Standard Rotation",
      pressActive: false,
      intentionalFoul: false,
    });

    const winnerId = final.homeScore > final.awayScore ? m.teamAId : m.teamBId;
    return {
      ...m,
      scoreA: final.homeScore,
      scoreB: final.awayScore,
      winnerId,
    };
  });

  const currentRoundGames = updatedMatchups.filter(
    (m) => m.round === bracket.currentRound,
  );
  const userGame = currentRoundGames.find(
    (m) => m.teamAId === userTeamId || m.teamBId === userTeamId,
  );
  const userEliminated =
    bracket.userEliminated ||
    (userGame ? userGame.winnerId !== userTeamId : true);

  if (bracket.currentRound >= bracket.totalRounds) {
    return {
      ...bracket,
      matchups: updatedMatchups,
      userEliminated,
      championId: currentRoundGames[0]?.winnerId || null,
    };
  }

  const nextRound = bracket.currentRound + 1;
  const nextMatchups: BracketMatchup[] = [];
  for (let i = 0; i < currentRoundGames.length; i += 2) {
    const g1 = currentRoundGames[i];
    const g2 = currentRoundGames[i + 1];
    if (!g1 || !g2 || !g1.winnerId || !g2.winnerId) continue;

    const seedA = g1.winnerId === g1.teamAId ? g1.seedA : g1.seedB;
    const seedB = g2.winnerId === g2.teamAId ? g2.seedA : g2.seedB;

    nextMatchups.push({
      id: `r${nextRound}-m${i / 2 + 1}`,
      round: nextRound,
      seedA,
      seedB,
      teamAId: g1.winnerId,
      teamBId: g2.winnerId,
    });
  }

  return {
    ...bracket,
    currentRound: nextRound,
    userEliminated,
    matchups: [...updatedMatchups, ...nextMatchups],
  };
}
