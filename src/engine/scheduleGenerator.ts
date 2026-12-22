import type { Team, LeagueTier } from "../types/team";
import type { ScheduledGame, AdGoal } from "../types/schedule";

const TIER_ORDER: Record<LeagueTier, number> = {
  JUCO: 1,
  D3: 2,
  D2: 3,
  D1: 4,
};

const MTE_NAMES = [
  "Heartland Tip-Off Classic",
  "Emerald Coast Invitational",
  "Legends Hall Classic",
  "Holiday Hardwood Showcase",
];

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

export function generateSeasonSchedule(
  userTeam: Team,
  allTeams: Team[],
  options?: {
    forcedBuyGameId?: string;
    rivalTeamId?: string;
  },
): ScheduledGame[] {
  const schedule: ScheduledGame[] = [];
  let gameNum = 1;

  const sameConf = allTeams.filter(
    (t) =>
      t.id !== userTeam.id &&
      t.conferenceId === userTeam.conferenceId &&
      t.tier === userTeam.tier,
  );
  const sameTierOtherConf = shuffle(
    allTeams.filter(
      (t) =>
        t.id !== userTeam.id &&
        t.tier === userTeam.tier &&
        t.conferenceId !== userTeam.conferenceId,
    ),
  );
  // Fallback pool if a tier only has 1 conference
  const sameTierAny = shuffle(
    allTeams.filter((t) => t.id !== userTeam.id && t.tier === userTeam.tier),
  );
  const nonConfPool =
    sameTierOtherConf.length >= 6 ? sameTierOtherConf : sameTierAny;

  /* 1. Optional Pay-to-Play Buy Game (Game 1) for JuCo/D3/D2 or Low-Prestige D1 */
  const userRank = TIER_ORDER[userTeam.tier];
  const buyCandidates = shuffle(
    allTeams.filter(
      (t) =>
        t.id !== userTeam.id &&
        (TIER_ORDER[t.tier] === userRank + 1 ||
          (t.tier === userTeam.tier && t.prestige >= userTeam.prestige + 16)),
    ),
  );

  let nonConfNeeded = 11;
  const forcedBuyOpp = options?.forcedBuyGameId
    ? allTeams.find((t) => t.id === options.forcedBuyGameId)
    : undefined;

  if (forcedBuyOpp) {
    const isHostedBuy =
      userTeam.tier === "D1" &&
      userTeam.prestige >= 72 &&
      (forcedBuyOpp.tier !== "D1" || forcedBuyOpp.prestige <= 55);
    const isClassic =
      userTeam.tier === "D1" &&
      forcedBuyOpp.tier === "D1" &&
      userTeam.prestige >= 72 &&
      forcedBuyOpp.prestige >= 70;

    schedule.push({
      id: `g-${gameNum}`,
      gameNumber: gameNum++,
      opponentId: forcedBuyOpp.id,
      isHome: isHostedBuy,
      isConference: false,
      gameType: "BUY_GAME",
      eventLabel: isHostedBuy
        ? `Hosted Buy Game vs ${forcedBuyOpp.tier}`
        : isClassic
          ? `Champions Classic vs ${forcedBuyOpp.abbreviation}`
          : `Accepted Buy Game @ ${forcedBuyOpp.tier}`,
      played: false,
    });
    nonConfNeeded -= 1;
  } else if (
    buyCandidates.length > 0 &&
    (userTeam.tier !== "D1" || userTeam.prestige <= 60)
  ) {
    const buyOpp = buyCandidates[0];
    schedule.push({
      id: `g-${gameNum}`,
      gameNumber: gameNum++,
      opponentId: buyOpp.id,
      isHome: false,
      isConference: false,
      gameType: "BUY_GAME",
      eventLabel: `Buy Game @ ${buyOpp.tier}`,
      played: false,
    });
    nonConfNeeded -= 1;
  }

  // Guarantee a Non-Conference Rival is on the schedule
  const nonConfRival = options?.rivalTeamId
    ? allTeams.find(
        (t) =>
          t.id === options.rivalTeamId &&
          t.conferenceId !== userTeam.conferenceId &&
          t.id !== forcedBuyOpp?.id,
      )
    : undefined;
  if (nonConfRival && nonConfNeeded > 0) {
    schedule.push({
      id: `g-${gameNum}`,
      gameNumber: gameNum++,
      opponentId: nonConfRival.id,
      isHome: true,
      isConference: false,
      gameType: "NON_CONF",
      eventLabel: "Rivalry Game",
      played: false,
    });
    nonConfNeeded -= 1;
  }

  /* 2. Standard Same-Tier Non-Conference Games (10 or 11 games) */
  for (let i = 0; i < nonConfNeeded; i++) {
    const opp = nonConfPool[i % nonConfPool.length];
    if (!opp) break;
    schedule.push({
      id: `g-${gameNum}`,
      gameNumber: gameNum++,
      opponentId: opp.id,
      isHome: i % 2 === 0,
      isConference: false,
      gameType: "NON_CONF",
      eventLabel: "Non-Conference",
      played: false,
    });
  }

  /* 3. 3-Game In-Season Tournament / MTE (Games 12-14) */
  const mteName = MTE_NAMES[Math.floor(Math.random() * MTE_NAMES.length)];
  const mtePool = shuffle(nonConfPool);
  const mteRounds = ["Opening Round", "Semifinal", "Championship / Placement"];
  for (let i = 0; i < 3; i++) {
    const opp = mtePool[i % mtePool.length];
    if (!opp) break;
    schedule.push({
      id: `g-${gameNum}`,
      gameNumber: gameNum++,
      opponentId: opp.id,
      isHome: false, // Neutral-site feel
      isConference: false,
      gameType: "MTE",
      eventLabel: `${mteName} · ${mteRounds[i]}`,
      played: false,
    });
  }

  /* 4. 18-Game Conference Slate (Home & Away vs 9 Conference Rivals) */
  const confRivals = shuffle(sameConf);
  const confGamesNeeded = 18;
  for (let i = 0; i < confGamesNeeded; i++) {
    const opp = confRivals[i % Math.max(1, confRivals.length)];
    if (!opp) break;
    const isSecondMeeting = i >= confRivals.length;
    schedule.push({
      id: `g-${gameNum}`,
      gameNumber: gameNum++,
      opponentId: opp.id,
      isHome: isSecondMeeting ? i % 2 === 1 : i % 2 === 0,
      isConference: true,
      gameType: "CONFERENCE",
      eventLabel: `${userTeam.conferenceId} Play`,
      played: false,
    });
  }

  return schedule;
}

export function generateAdGoals(userTeam: Team): AdGoal[] {
  const blend = Math.round(userTeam.prestige * 0.6 + userTeam.power * 0.4);
  const targetWins =
    blend >= 78 ? 23 : blend >= 65 ? 20 : blend >= 52 ? 17 : 13;
  const targetConfWins =
    blend >= 78 ? 14 : blend >= 65 ? 11 : blend >= 52 ? 9 : 7;

  return [
    {
      id: "goal-wins",
      type: "WINS",
      description: `Win at least ${targetWins} regular-season games`,
      targetValue: targetWins,
      rewardXp: 80,
      completed: false,
    },
    {
      id: "goal-conf",
      type: "CONF_WINS",
      description: `Win ${targetConfWins}+ games in ${userTeam.conferenceId} play`,
      targetValue: targetConfWins,
      rewardXp: 70,
      completed: false,
    },
    {
      id: "goal-upset",
      type: "PRESTIGE_UPSET",
      description:
        userTeam.prestige >= 75
          ? "Defeat a fellow powerhouse opponent"
          : "Pull off an upset over a higher-prestige opponent",
      targetValue: 1,
      rewardXp: 50,
      completed: false,
    },
  ];
}
