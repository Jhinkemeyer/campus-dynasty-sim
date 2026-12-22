import type { Team } from "../types/team";
import type { Player } from "../types/player";
import type { Coach } from "../types/coach";
import type { PlayerBoxLine } from "../types/game";

export interface NewsArticle {
  id: string;
  seasonYear: number;
  tag:
    | "PRESEASON"
    | "UPSET"
    | "THRILLER"
    | "RECAP"
    | "STREAK"
    | "TOURNAMENT"
    | "CHAMPIONSHIP";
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
  "Dispatch",
  "Ledger",
];
const BEAT_WRITERS = [
  "Marcus Vance",
  "Elena Rostova",
  "Darnell Hayes",
  "Claire Callahan",
  "Samir Patel",
  "Toby Lindholm",
  "Nadia Okafor",
  "Grant Kowalski",
];

export function getLocalPaperName(team: Team): string {
  let hash = 0;
  for (let i = 0; i < team.name.length; i++)
    hash = (hash * 31 + team.name.charCodeAt(i)) >>> 0;
  const suffix = PAPER_SUFFIXES[hash % PAPER_SUFFIXES.length];
  return `The ${team.name} ${suffix}`;
}

function getBeatWriter(team: Team, role = "Campus Beat Writer"): string {
  let hash = 0;
  for (let i = 0; i < team.id.length; i++)
    hash = (hash * 17 + team.id.charCodeAt(i)) >>> 0;
  return `${BEAT_WRITERS[hash % BEAT_WRITERS.length]} · ${role}`;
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
  const sorted = [...roster].sort((a, b) => b.ratings.ovr - a.ratings.ovr);
  const star = sorted[0];
  const coStar = sorted[1];
  const starName = star
    ? `${star.firstName} ${star.lastName}`
    : "the starting five";
  const starLine = star
    ? `${star.classYear} ${star.naturalPos} ${starName} (${star.ratings.ovr} OVR)`
    : "a hungry core";
  const coStarLine = coStar
    ? ` alongside ${coStar.classYear} ${coStar.naturalPos} ${coStar.firstName} ${coStar.lastName}`
    : "";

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
    `Midnight Madness Recap: ${getMascotPhrase(userTeam)} Ready to Roll in ${userTeam.conferenceId}`,
    `Scouting Report: Inside ${userTeam.name}'s ${userTeam.offensiveScheme} Blueprint for ${seasonYear}`,
  ]);

  const venueLine = userTeam.arenaName
    ? ` inside ${userTeam.arenaName}`
    : userTeam.courtName
      ? ` on ${userTeam.courtName}`
      : "";

  return {
    id: `news-pre-${seasonYear}-${Date.now()}`,
    seasonYear,
    tag: "PRESEASON",
    headline,
    subhead: `${userTeam.tier} · ${userTeam.conferenceId} Preseason Outlook (PWR ${userTeam.power})`,
    byline: getBeatWriter(userTeam),
    dateline: `Preseason · ${seasonYear}`,
    paragraphs: [
      `Basketball is back on campus${venueLine}, and ${userTeam.name} enters the ${seasonYear} campaign carrying ${expectations}. With a ${userTeam.power} overall power rating in the ${userTeam.conferenceId}, ${getMascotPhrase(userTeam)} will lean heavily on ${starLine}${coStarLine} to set the tone.`,
      `Head Coach ${coach.firstName} ${coach.lastName} has installed a ${userTeam.offensiveScheme} offense paired with a ${userTeam.defensiveScheme} defensive identity. "We're not worried about preseason polls," ${coach.lastName} told reporters at media day. "If we defend, share the ball, and stay disciplined for 40 minutes, we'll be right where we want to be in March."`,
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
  boxScore?: Record<string, PlayerBoxLine>;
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
    boxScore,
  } = params;

  const won = userScore > oppScore;
  const margin = Math.abs(userScore - oppScore);
  const prestigeGap = oppTeam.prestige - userTeam.prestige;
  const isUpset = won && (prestigeGap >= 12 || oppTeam.tier !== userTeam.tier);
  const isThriller = margin <= 4;
  const isBlowout = margin >= 18;
  const isRivalry = coach.rivalTeamId === oppTeam.id;
  const newWins = userTeam.wins + (won ? 1 : 0);
  const newLosses = userTeam.losses + (won ? 0 : 1);
  const nextStreak = won
    ? userTeam.streak > 0
      ? userTeam.streak + 1
      : 1
    : userTeam.streak < 0
      ? userTeam.streak - 1
      : -1;

  // Pull real box-score stars if available
  const userBoxLines = boxScore
    ? roster
        .map((p) => ({ p, line: boxScore[p.id] }))
        .filter((x) => x.line && x.line.min > 0)
        .sort((a, b) => b.line.pts - a.line.pts)
    : [];

  const topBox = userBoxLines[0];
  const secondBox = userBoxLines[1];

  const starText = topBox
    ? `${topBox.p.firstName} ${topBox.p.lastName} erupted for ${topBox.line.pts} points (${topBox.line.fgm}-${topBox.line.fga} FG${
        topBox.line.tpm >= 3
          ? `, ${topBox.line.tpm}-${topBox.line.tpa} 3PT`
          : ""
      })${topBox.line.reb >= 7 ? ` and ${topBox.line.reb} rebounds` : topBox.line.ast >= 6 ? ` and ${topBox.line.ast} assists` : ""}`
    : (() => {
        const leader = [...roster].sort(
          (a, b) => b.ratings.ovr - a.ratings.ovr,
        )[0];
        return leader
          ? `${leader.firstName} ${leader.lastName} anchored the ${userTeam.offensiveScheme} attack`
          : `the rotation anchored the ${userTeam.offensiveScheme} attack`;
      })();

  const supportText = secondBox
    ? ` ${secondBox.p.firstName} ${secondBox.p.lastName} chipped in ${secondBox.line.pts} points and ${secondBox.line.reb} boards.`
    : "";

  let tag: NewsArticle["tag"] = "RECAP";
  let headline = "";

  if (isTournament) {
    tag = "TOURNAMENT";
    headline = won
      ? pick([
          `SURVIVE AND ADVANCE: ${userTeam.name} Takes Down ${oppTeam.name}, ${userScore}-${oppScore}`,
          `MARCH MAGIC: ${topBox ? topBox.p.lastName : userTeam.name} Powers ${userTeam.name} Past ${oppTeam.name}, ${userScore}-${oppScore}`,
          `DANCING ON: ${userTeam.name} Punches Next-Round Ticket Over ${oppTeam.name}`,
        ])
      : pick([
          `HEARTBREAK IN MARCH: ${userTeam.name}'s Postseason Ends Against ${oppTeam.name}, ${userScore}-${oppScore}`,
          `FINAL BUZZER: ${oppTeam.name} Eliminates ${userTeam.name} in ${oppScore}-${userScore} Postseason Clash`,
        ]);
  } else if (isRivalry) {
    tag = "THRILLER";
    headline = won
      ? pick([
          `BRAGGING RIGHTS SECURED: ${userTeam.name} Takes Down Rival ${oppTeam.name}, ${userScore}-${oppScore}`,
          `RIVALRY STATEMENT: ${getMascotPhrase(userTeam)} Outlast ${oppTeam.name} in Heated Battle`,
        ])
      : `RIVALRY STING: ${oppTeam.name} Claims ${oppScore}-${userScore} Edge Over ${userTeam.name}`;
  } else if (isUpset) {
    tag = "UPSET";
    headline = pick([
      `STUNNER! ${userTeam.name} Shocks ${oppTeam.name} in ${userScore}-${oppScore} Upset`,
      `GIANT KILLERS: ${userTeam.name} Knocks Off Heavyweight ${oppTeam.name}, ${userScore}-${oppScore}`,
      `COURT STORM ALERT: ${userTeam.name} Pulls Off Signature Win Over ${oppTeam.name}`,
    ]);
  } else if (isThriller) {
    tag = "THRILLER";
    headline = won
      ? pick([
          `DOWN TO THE WIRE: ${userTeam.name} Edges ${oppTeam.name}, ${userScore}-${oppScore}`,
          `CLUTCH GENE: ${userTeam.name} Survives Nail-Biter Against ${oppTeam.name}, ${userScore}-${oppScore}`,
          `ICE IN THEIR VEINS: ${userTeam.name} Escapes ${oppTeam.name} in Final Minute`,
        ])
      : pick([
          `HEARTBREAKER: ${userTeam.name} Falls Just Short vs. ${oppTeam.name}, ${userScore}-${oppScore}`,
          `SLIPPED AWAY: ${oppTeam.name} Snatches ${oppScore}-${userScore} Thriller From ${userTeam.name}`,
        ]);
  } else if (nextStreak >= 5) {
    tag = "STREAK";
    headline = pick([
      `MAKE IT ${nextStreak} STRAIGHT: Red-Hot ${userTeam.name} Rolls Past ${oppTeam.name}, ${userScore}-${oppScore}`,
      `UNSTOPPABLE? ${userTeam.name} Extends Win Streak to ${nextStreak} Against ${oppTeam.name}`,
    ]);
  } else if (nextStreak <= -4) {
    tag = "STREAK";
    headline = `SKID REACHES ${Math.abs(nextStreak)}: ${userTeam.name} Searches for Answers After ${userScore}-${oppScore} Loss to ${oppTeam.name}`;
  } else if (isBlowout) {
    headline = won
      ? pick([
          `DOMINATION: ${userTeam.name} Cruises Past ${oppTeam.name}, ${userScore}-${oppScore}`,
          `WIRE-TO-WIRE: ${userTeam.name} Routs ${oppTeam.name} by ${margin}`,
        ])
      : `ROUGH NIGHT: ${oppTeam.name} Pulls Away From ${userTeam.name}, ${oppScore}-${userScore}`;
  } else {
    headline = won
      ? pick([
          `${userTeam.name} Handles ${oppTeam.name}, ${userScore}-${oppScore}, Moves to ${newWins}-${newLosses}`,
          `BUSINESS AS USUAL: ${userTeam.name} Tops ${oppTeam.name} Behind ${topBox ? topBox.p.lastName : "Balanced Effort"}`,
          `${getMascotPhrase(userTeam)} Take Care of ${oppTeam.name}, ${userScore}-${oppScore}`,
        ])
      : pick([
          `${oppTeam.name} Outlasts ${userTeam.name}, ${oppScore}-${userScore}`,
          `${userTeam.name} Drops ${userScore}-${oppScore} Decision to ${oppTeam.name}`,
        ]);
  }

  const p1 = won
    ? `${userTeam.name} (${newWins}-${newLosses}) delivered a ${isUpset ? "statement" : isThriller ? "gritty" : "composed"} ${userScore}-${oppScore} victory over ${oppTeam.name} (${oppTeam.tier}). ${starText}.${supportText}`
    : `${userTeam.name} (${newWins}-${newLosses}) couldn't find enough stops down the stretch in a ${userScore}-${oppScore} setback against ${oppTeam.name}. ${starText} in the loss, while ${getMascotPhrase(userTeam)} will look to regroup before the next tip.${supportText}`;

  const winQuotes = [
    `"Our ${userTeam.defensiveScheme} defense traveled tonight," Coach ${coach.lastName} said postgame. "Credit to our guys—they trusted the game plan and made winning plays when it mattered."`,
    `"That's the blueprint for ${userTeam.offensiveScheme} basketball," ${coach.lastName} smiled in the locker room. "When we share it and guard the glass, we can play with anybody."`,
    `"We talked all week about poise," ${coach.lastName} noted. "They punched us, we didn't blink, and we closed it out."`,
  ];
  const lossQuotes = [
    `"We beat ourselves in stretches," Coach ${coach.lastName} admitted afterward. "We'll watch the film, tighten up our ${userTeam.defensiveScheme} rotations, and be ready to respond."`,
    `"Credit to ${oppTeam.name}—they dictated tempo," ${coach.lastName} said. "You can't have empty possessions like that and expect to steal one."`,
    `"Nobody is hanging their head in this locker room," ${coach.lastName} told reporters. "We'll own the mistakes and get back to work tomorrow morning."`,
  ];

  return {
    id: `news-${seasonYear}-g${gameNumber}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    seasonYear,
    tag,
    headline,
    subhead: `${isTournament ? "Postseason" : `Game ${gameNumber}`} · Final: ${userTeam.abbreviation} ${userScore}, ${oppTeam.abbreviation} ${oppScore}`,
    byline: getBeatWriter(userTeam),
    dateline: `${isTournament ? "Postseason" : `Game ${gameNumber}`} · ${seasonYear}`,
    paragraphs: [p1, won ? pick(winQuotes) : pick(lossQuotes)],
  };
}

/**
 * Generates rotating narrative columns (Bubble Watch, Streak Watch, Hot Seat, Draft Night Grades).
 */
export function generateNarrativeColumn(params: {
  kind: "BUBBLE_WATCH" | "HOT_SEAT" | "DRAFT_GRADES";
  seasonYear: number;
  userTeam: Team;
  coach: Coach;
  extraDetail?: string;
}): NewsArticle {
  const { kind, seasonYear, userTeam, coach, extraDetail } = params;

  if (kind === "BUBBLE_WATCH") {
    const gp = Math.max(1, userTeam.wins + userTeam.losses);
    const winPct = userTeam.wins / gp;
    const status =
      winPct >= 0.72
        ? "comfortably projected as a high seed"
        : winPct >= 0.58
          ? "firmly on the right side of the bubble"
          : "needing a late-season surge or conference tournament run";

    return {
      id: `news-col-bubble-${seasonYear}-${Date.now()}`,
      seasonYear,
      tag: "TOURNAMENT",
      headline: `BRACKETOLOGY WATCH: Where Does ${userTeam.name} (${userTeam.wins}-${userTeam.losses}) Stand?`,
      subhead: `COLUMN · ${userTeam.tier} Postseason Picture`,
      byline: getBeatWriter(userTeam, "National Bracketologist"),
      dateline: `Late Season · ${seasonYear}`,
      paragraphs: [
        `With the regular-season stretch run heating up, ${userTeam.name} (${userTeam.wins}-${userTeam.losses}, ${userTeam.confWins}-${userTeam.confLosses} in ${userTeam.conferenceId}) is ${status}.`,
        `Selection committees have taken notice of Coach ${coach.lastName}'s ${userTeam.offensiveScheme} attack (PWR ${userTeam.power}). Every quadrant opportunity from here on out will decide seeding—and whether ${getMascotPhrase(userTeam)} avoid a dangerous opening-round trap.`,
      ],
    };
  }

  if (kind === "HOT_SEAT") {
    return {
      id: `news-col-hotseat-${seasonYear}-${Date.now()}`,
      seasonYear,
      tag: "RECAP",
      headline: `PRESSURE MOUNTING? Boosters Watching ${userTeam.name} Closely Down the Stretch`,
      subhead: `COLUMN · Program Temperature Check`,
      byline: getBeatWriter(userTeam, "Senior Columnist"),
      dateline: `Midseason · ${seasonYear}`,
      paragraphs: [
        `At ${userTeam.wins}-${userTeam.losses}, whispers are beginning to circulate around the ${userTeam.name} athletic department. Expectations in ${userTeam.conferenceId} don't leave much room for prolonged slumps.`,
        `Coach ${coach.lastName} still has time to flip the narrative before postseason play, but a strong finish over the next few weeks would go a long way toward quieting the noise.`,
      ],
    };
  }

  return {
    id: `news-col-draft-${seasonYear}-${Date.now()}`,
    seasonYear,
    tag: "PRESEASON",
    headline: `DRAFT NIGHT GRADES: ${userTeam.name} Sends Talent to the Next Level`,
    subhead: `COLUMN · ${seasonYear} Pro Pipeline Report`,
    byline: getBeatWriter(userTeam, "NBA Draft Analyst"),
    dateline: `Offseason · ${seasonYear}`,
    paragraphs: [
      `Another offseason, another stamp on Coach ${coach.lastName}'s player development resume. ${extraDetail || `${userTeam.name} saw its graduating class make waves across the NBA and international pro circuits.`}`,
      `Recruits around the country notice when a program consistently turns raw prospects into pros—expect that pipeline to pay dividends in the upcoming recruiting war room.`,
    ],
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
