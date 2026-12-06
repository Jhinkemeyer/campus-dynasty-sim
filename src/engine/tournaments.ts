import type { Team } from "../types/team";
import type { Player } from "../types/player";
import type { PostseasonBracket, BracketMatchup } from "../types/tournament";
import { initGameSession, simToEnd } from "./gameSim";
import { getRankedTierTeams } from "./rankings";

const TIER_TITLES: Record<string, string> = {
  D1: "Division I National Championship",
  D2: "Division II Elite Championship",
  D3: "Division III National Tournament",
  JUCO: "NJCAA JuCo Championship",
};

function buildStandardPairs(bracketSize: number): [number, number][] {
  let order = [0, 1];
  while (order.length < bracketSize) {
    const nextSize = order.length * 2;
    const next: number[] = [];
    for (const seed of order) {
      next.push(seed, nextSize - 1 - seed);
    }
    order = next;
  }

  const pairs: [number, number][] = [];
  for (let i = 0; i < order.length; i += 2) {
    pairs.push([order[i], order[i + 1]]);
  }
  return pairs;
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

const REGIONS = ["East", "West", "South", "Midwest"] as const;

export function createPostseasonBracket(
  userTeam: Team,
  allTeams: Team[],
  autoBidTeamId?: string | null,
): PostseasonBracket {
  const tierTeams = getRankedTierTeams(allTeams, userTeam.tier);

  const targetSize = userTeam.tier === "JUCO" ? 32 : 64;
  const bracketSize =
    tierTeams.length >= targetSize
      ? targetSize
      : tierTeams.length >= 32
        ? 32
        : tierTeams.length >= 16
          ? 16
          : tierTeams.length >= 8
            ? 8
            : 4;

  const selectedMap = new Map<string, Team>();

  // 1. Guarantee the user's conference tournament champion an Auto-Bid
  if (autoBidTeamId) {
    const autoTeam = tierTeams.find((t) => t.id === autoBidTeamId);
    if (autoTeam) selectedMap.set(autoTeam.id, autoTeam);
  }

  // 2. Award 1 Auto-Bid to each conference's regular-season leader (leaving room for at-large bids)
  const maxAutoBids = Math.max(1, bracketSize - Math.floor(bracketSize * 0.25));
  const confLeaders = new Map<string, Team>();
  for (const t of tierTeams) {
    const current = confLeaders.get(t.conferenceId);
    if (
      !current ||
      t.confWins > current.confWins ||
      (t.confWins === current.confWins && t.wins > current.wins)
    ) {
      confLeaders.set(t.conferenceId, t);
    }
  }
  for (const leader of confLeaders.values()) {
    if (selectedMap.size >= maxAutoBids) break;
    if (!selectedMap.has(leader.id)) selectedMap.set(leader.id, leader);
  }

  // 3. Fill all remaining spots with the highest-ranked At-Large teams (by NET/Resume)
  for (const t of tierTeams) {
    if (selectedMap.size >= bracketSize) break;
    if (!selectedMap.has(t.id)) selectedMap.set(t.id, t);
  }

  // Order qualified teams by their NET/Resume rank
  const qualified = tierTeams.filter((t) => selectedMap.has(t.id));
  const userQualified = qualified.some((t) => t.id === userTeam.id);

  // 4-Region NCAA-style seeding (four #1-#16 seeds) for 64-team brackets
  if (bracketSize === 64) {
    const regionBuckets: Record<(typeof REGIONS)[number], Team[]> = {
      East: [],
      West: [],
      South: [],
      Midwest: [],
    };

    // S-Curve distribution across the 4 regions
    qualified.forEach((team, idx) => {
      const seedLine = Math.floor(idx / 4);
      const offset = idx % 4;
      const regionIdx = seedLine % 2 === 0 ? offset : 3 - offset;
      regionBuckets[REGIONS[regionIdx]].push(team);
    });

    const regionPairs = buildStandardPairs(16);
    const matchups: BracketMatchup[] = [];
    let matchCounter = 1;

    for (const region of REGIONS) {
      const regionTeams = regionBuckets[region];
      for (const [a, b] of regionPairs) {
        matchups.push({
          id: `r1-m${matchCounter++}`,
          round: 1,
          region,
          seedA: a + 1,
          seedB: b + 1,
          teamAId: regionTeams[a].id,
          teamBId: regionTeams[b].id,
        });
      }
    }

    return {
      tier: userTeam.tier,
      stage: "NATIONAL",
      hasRegions: true,
      title: `${TIER_TITLES[userTeam.tier] || "Championship Tournament"} (64-Team)`,
      totalRounds: 6,
      currentRound: 1,
      userQualified,
      userEliminated: !userQualified,
      championId: null,
      matchups,
    };
  }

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
    title: `${TIER_TITLES[userTeam.tier] || "Championship Tournament"} (${bracketSize}-Team)`,
    totalRounds: Math.log2(bracketSize),
    currentRound: 1,
    userQualified,
    userEliminated: !userQualified,
    championId: null,
    matchups,
  };
}

export function createNitBracket(
  userTeam: Team,
  allTeams: Team[],
  ncaaBracket: PostseasonBracket,
): PostseasonBracket {
  const ncaaTeamIds = new Set<string>();
  ncaaBracket.matchups.forEach((m) => {
    ncaaTeamIds.add(m.teamAId);
    ncaaTeamIds.add(m.teamBId);
  });

  const remainingD1 = getRankedTierTeams(allTeams, "D1").filter(
    (t) => !ncaaTeamIds.has(t.id),
  );
  const bracketSize =
    remainingD1.length >= 32
      ? 32
      : remainingD1.length >= 16
        ? 16
        : remainingD1.length >= 8
          ? 8
          : 4;
  const qualified = remainingD1.slice(0, bracketSize);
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
    tier: "D1",
    stage: "NIT",
    title: `National Invitation Tournament — NIT (${bracketSize}-Team)`,
    totalRounds: Math.log2(bracketSize),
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
      region: g1.region && g1.region === g2.region ? g1.region : undefined,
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
