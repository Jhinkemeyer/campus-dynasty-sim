import type { Team } from "../types/team";
import type { Player } from "../types/player";
import type { Coach } from "../types/coach";

export interface NewsArticle {
  id: string;
  seasonYear: number;
  tag: "PRESEASON" | "UPSET" | "THRILLER" | "RECAP" | "STREAK" | "TOURNAMENT" | "CHAMPIONSHIP";
  headline: string;
  subhead: string;
  byline: string;
  dateline: string;
  paragraphs: string[];
}

const PAPER_SUFFIXES = [
  "Chronicle",
  "Tribune",
  "Gazette",
  "Herald",
  "Daily",
  "Sun-Times",
];
const BEAT_WRITERS = [
  "Marcus Vance",
  "Elena Rostova",
  "Darnell Hayes",
  "Claire Callahan",
  "Samir Patel",
  "Toby Lindholm",
];

export function getLocalPaperName(team: Team): string {
  let hash = 0;
  for (let i = 0; i < team.name.length; i++)
    hash = (hash * 31 + team.name.charCodeAt(i)) >>> 0;
  const suffix = PAPER_SUFFIXES[hash % PAPER_SUFFIXES.length];
  return `The ${team.name} ${suffix}`;
}

function getBeatWriter(team: Team): string {
  let hash = 0;
  for (let i = 0; i < team.id.length; i++)
    hash = (hash * 17 + team.id.charCodeAt(i)) >>> 0;
  return `${BEAT_WRITERS[hash % BEAT_WRITERS.length]} · Campus Beat Writer`;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getMascotPhrase(team: Team): string {
  const m = (team.mascot || "").trim();
  if (!m || m.toLowerCase() === team.name.toLowerCase()) return team.name;
  if (/^the\s+/i.test(m)) return m;
  return `the ${m}`;
}

export function generatePreseasonArticle(
  seasonYear: number,
  userTeam: Team,
  roster: Player[],
  coach: Coach,
): NewsArticle {
  const star = [...roster].sort((a, b) => b.ratings.ovr - a.ratings.ovr)[0];
  const starName = star
    ? `${star.firstName} ${star.lastName}`
    : "the starting five";
  const starLine = star
    ? `${star.classYear} ${star.naturalPos} ${starName} (${star.ratings.ovr} OVR)`
    : "a hungry core";

  const expectations =
    userTeam.prestige >= 75
      ? "championship-or-bust expectations"
      : userTeam.prestige >= 55
        ? "hopes of making real noise in the conference race"
        : "an underdog mentality and something to prove";

  const headline = pick([
    `${seasonYear} Tip-Off: Can Coach ${coach.lastName} Spark a Run for ${userTeam.name}?`,
    `New Season, Fresh Slate: ${userTeam.name} Enters ${seasonYear} with ${star ? starName : "Eyes on the Crown"}`,
    `${userTeam.conferenceId} Preview: ${userTeam.name} Looks to Turn Heads Under ${coach.lastName}`,
  ]);

  return {
    id: `news-pre-${seasonYear}-${Date.now()}`,
    seasonYear,
    tag: "PRESEASON",
    headline,
    subhead: `${userTeam.tier} · ${userTeam.conferenceId} Preseason Outlook (PWR ${userTeam.power})`,
    byline: getBeatWriter(userTeam),
    dateline: `Preseason · ${seasonYear}`,
    paragraphs: [
      `Basketball is back on campus, and ${userTeam.name} enters the ${seasonYear} campaign carrying ${expectations}. With a ${userTeam.power} overall power rating in the ${userTeam.conferenceId}, ${getMascotPhrase(userTeam)} will lean heavily on ${starLine} to set the tone.`,
      `Head Coach ${coach.firstName} ${coach.lastName} has installed a ${coach.preferredOffense} offense paired with a ${coach.preferredDefense} defensive identity. "We're not worried about preseason polls," ${coach.lastName} told reporters at media day. "If we defend, share the ball, and stay disciplined for 40 minutes, we'll be right where we want to be in March."`,
    ],
  };
}

export function generateGameRecapArticle(params: {
  seasonYear: number;
  gameNumber: number;
  userTeam: Team;
  oppTeam: Team;
  userScore: number;
  oppScore: number;
  roster: Player[];
  coach: Coach;
  isTournament?: boolean;
}): NewsArticle {
  const {
    seasonYear,
    gameNumber,
    userTeam,
    oppTeam,
    userScore,
    oppScore,
    roster,
    coach,
    isTournament,
  } = params;

  const won = userScore > oppScore;
  const margin = Math.abs(userScore - oppScore);
  const prestigeGap = oppTeam.prestige - userTeam.prestige;
  const isUpset = won && (prestigeGap >= 12 || oppTeam.tier !== userTeam.tier);
  const isThriller = margin <= 4;
  const isBlowout = margin >= 18;
  const newWins = userTeam.wins + (won ? 1 : 0);
  const newLosses = userTeam.losses + (won ? 0 : 1);
  const nextStreak = won
    ? userTeam.streak > 0
      ? userTeam.streak + 1
      : 1
    : userTeam.streak < 0
      ? userTeam.streak - 1
      : -1;

  // Highlight the team's leading scorer or top-rated player
  const leader = [...roster].sort((a, b) => {
    const ppgA =
      a.seasonStats.gp > 0
        ? a.seasonStats.pts / a.seasonStats.gp
        : a.ratings.ovr;
    const ppgB =
      b.seasonStats.gp > 0
        ? b.seasonStats.pts / b.seasonStats.gp
        : b.ratings.ovr;
    return ppgB - ppgA;
  })[0];

  const leaderName = leader
    ? `${leader.firstName} ${leader.lastName}`
    : "the rotation";
  const leaderAvg =
    leader && leader.seasonStats.gp > 0
      ? `${(leader.seasonStats.pts / leader.seasonStats.gp).toFixed(1)} PPG`
      : leader
        ? `${leader.ratings.ovr} OVR`
        : "";

  let tag: NewsArticle["tag"] = "RECAP";
  let headline = "";

  if (isTournament) {
    tag = "TOURNAMENT";
    headline = won
      ? `SURVIVE AND ADVANCE: ${userTeam.name} Takes Down ${oppTeam.name}, ${userScore}-${oppScore}`
      : `HEARTBREAK IN MARCH: ${userTeam.name}'s Postseason Ends Against ${oppTeam.name}, ${userScore}-${oppScore}`;
  } else if (isUpset) {
    tag = "UPSET";
    headline = pick([
      `STUNNER! ${userTeam.name} Shocks ${oppTeam.name} in ${userScore}-${oppScore} Upset`,
      `GIANT KILLERS: ${userTeam.name} Knocks Off Heavyweight ${oppTeam.name}, ${userScore}-${oppScore}`,
    ]);
  } else if (isThriller) {
    tag = "THRILLER";
    headline = won
      ? `DOWN TO THE WIRE: ${userTeam.name} Edges ${oppTeam.name}, ${userScore}-${oppScore}`
      : `HEARTBREAKER: ${userTeam.name} Falls Just Short vs. ${oppTeam.name}, ${userScore}-${oppScore}`;
  } else if (nextStreak >= 4) {
    tag = "STREAK";
    headline = `MAKE IT ${nextStreak} STRAIGHT: Red-Hot ${userTeam.name} Rolls Past ${oppTeam.name}, ${userScore}-${oppScore}`;
  } else if (nextStreak <= -4) {
    tag = "STREAK";
    headline = `SKID REACHES ${Math.abs(nextStreak)}: ${userTeam.name} Searches for Answers After ${userScore}-${oppScore} Loss to ${oppTeam.name}`;
  } else if (isBlowout) {
    headline = won
      ? `DOMINATION: ${userTeam.name} Cruises Past ${oppTeam.name}, ${userScore}-${oppScore}`
      : `ROUGH NIGHT: ${oppTeam.name} Pulls Away From ${userTeam.name}, ${userScore}-${oppScore}`;
  } else {
    headline = won
      ? `${userTeam.name} Handles ${oppTeam.name}, ${userScore}-${oppScore}, Moves to ${newWins}-${newLosses}`
      : `${oppTeam.name} Outlasts ${userTeam.name}, ${oppScore}-${userScore}`;
  }

  const p1 = won
    ? `${userTeam.name} (${newWins}-${newLosses}) delivered a ${isUpset ? "statement" : isThriller ? "gritty" : "composed"} ${userScore}-${oppScore} victory over ${oppTeam.name} (${oppTeam.tier}). ${leaderName} (${leaderAvg}) continues to anchor the ${coach.preferredOffense} attack as ${getMascotPhrase(userTeam)} controlled the key stretches.`
    : `${userTeam.name} (${newWins}-${newLosses}) couldn't find enough stops down the stretch in a ${userScore}-${oppScore} setback against ${oppTeam.name}. Despite steady leadership from ${leaderName} (${leaderAvg}), ${getMascotPhrase(userTeam)} will have to regroup before the next tip.`;

  const quote = won
    ? `"Our ${coach.preferredDefense} defense traveled tonight," Coach ${coach.lastName} said postgame. "Credit to our guys—they trusted the game plan and made winning plays when it mattered."`
    : `"We beat ourselves in stretches," Coach ${coach.lastName} admitted afterward. "We'll watch the film, tighten up our ${coach.preferredDefense} rotations, and be ready to respond."`;

  return {
    id: `news-${seasonYear}-g${gameNumber}-${Date.now()}`,
    seasonYear,
    tag,
    headline,
    subhead: `${isTournament ? "Postseason" : `Game ${gameNumber}`} · Final: ${userTeam.abbreviation} ${userScore}, ${oppTeam.abbreviation} ${oppScore}`,
    byline: getBeatWriter(userTeam),
    dateline: `${isTournament ? "Postseason" : `Game ${gameNumber}`} · ${seasonYear}`,
    paragraphs: [p1, quote],
  };
}

export function generateChampionshipArticle(params: {
  seasonYear: number;
  stage: "CONFERENCE" | "NATIONAL" | "NIT";
  userTeam: Team;
  championTeam: Team;
  coach: Coach;
}): NewsArticle {
  const { seasonYear, stage, userTeam, championTeam, coach } = params;
  const userWon = championTeam.id === userTeam.id;

  const stageLabel =
    stage === "CONFERENCE"
      ? `${userTeam.conferenceId} Tournament`
      : stage === "NIT"
        ? "NIT"
        : `${userTeam.tier} National Championship`;

  const headline = userWon
    ? stage === "CONFERENCE"
      ? `CUT DOWN THE NETS! ${userTeam.name} Captures ${userTeam.conferenceId} Crown`
      : stage === "NIT"
        ? `NIT CHAMPIONS! ${userTeam.name} Finishes Season on Top in New York`
        : `NATIONAL CHAMPIONS! ${userTeam.name} & Coach ${coach.lastName} Make History`
    : `${championTeam.name} Claims ${seasonYear} ${stageLabel} Title`;

  const p1 = userWon
    ? `Confetti fell and ladders came out on the hardwood as ${userTeam.name} (${userTeam.wins}-${userTeam.losses}) hoisted the ${seasonYear} ${stageLabel} trophy. Under Head Coach ${coach.firstName} ${coach.lastName}, ${getMascotPhrase(userTeam)} capped off a memorable run that will hang in the rafters forever.`
    : `The ${seasonYear} ${stageLabel} belongs to ${championTeam.name} (${championTeam.wins}-${championTeam.losses}), who cut down the nets to close out the postseason. Meanwhile, ${userTeam.name} (${userTeam.wins}-${userTeam.losses}) turns its attention to the offseason and recruiting trail.`;

  const p2 = userWon
    ? `"You dream about moments like this when you take the job," Coach ${coach.lastName} said with a piece of the net draped around his neck. "This group bought in from day one, and nobody can ever take this banner away from them."`
    : `"Watching someone else cut down the nets is all the motivation we need," Coach ${coach.lastName} said. "We'll get back in the lab this summer and come back stronger."`;

  return {
    id: `news-champ-${stage}-${seasonYear}-${Date.now()}`,
    seasonYear,
    tag: "CHAMPIONSHIP",
    headline,
    subhead: `SPECIAL EDITION · ${seasonYear} ${stageLabel}`,
    byline: getBeatWriter(userTeam),
    dateline: `Postseason Final · ${seasonYear}`,
    paragraphs: [p1, p2],
  };
}