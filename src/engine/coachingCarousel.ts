import type { Team, LeagueTier } from "../types/team";
import type { Coach } from "../types/coach";

export interface JobOpening {
  team: Team;
  interestPct: number; // 5 to 99
  isDirectOffer: boolean; // True only if >= 90%
  isPromotion: boolean;
  isAlmaMater: boolean;
  pitch: string;
}

const TIER_RANK: Record<LeagueTier, number> = {
  JUCO: 1,
  D3: 2,
  D2: 3,
  D1: 4,
};

export function generateJobMarket(
  coach: Coach,
  currentTeam: Team,
  allTeams: Team[],
  seasonWins: number,
  seasonLosses: number,
  accolades?: {
    wonCoty?: boolean;
    wonConfTitle?: boolean;
    wonNatlTitle?: boolean;
  },
): JobOpening[] {
  const currentRank = TIER_RANK[currentTeam.tier];
  const totalGames = Math.max(1, seasonWins + seasonLosses);
  const winPct = seasonWins / totalGames;
  const yearsCoached = coach.history.length; // Includes the season just finished

  const candidates = allTeams
    .filter((t) => t.id !== currentTeam.id)
    .sort(() => Math.random() - 0.5);

  // Pick up to 8 open jobs across the universe
  const isHotCoach =
    winPct >= 0.65 ||
    Boolean(accolades?.wonCoty) ||
    Boolean(accolades?.wonConfTitle) ||
    Boolean(accolades?.wonNatlTitle);

  let openTeams: Team[];
  if (isHotCoach) {
    const stepUps = candidates
      .filter(
        (t) =>
          TIER_RANK[t.tier] === currentRank + 1 ||
          (TIER_RANK[t.tier] === currentRank &&
            t.prestige > currentTeam.prestige),
      )
      .slice(0, 4);
    const rest = candidates
      .filter((t) => !stepUps.some((s) => s.id === t.id))
      .slice(0, 8 - stepUps.length);
    openTeams = [...stepUps, ...rest];
  } else {
    openTeams = candidates.slice(0, 8);
  }

  // Ensure Alma Mater has a small chance to be in the open pool if not already
  if (
    coach.almaMater &&
    coach.almaMater !== "Undecided" &&
    Math.random() < 0.35
  ) {
    const alma = candidates.find(
      (t) =>
        t.name.toLowerCase().includes(coach.almaMater.toLowerCase()) &&
        !openTeams.some((o) => o.id === t.id),
    );
    if (alma) {
      openTeams[openTeams.length - 1] = alma;
    }
  }

  const openings: JobOpening[] = openTeams.map((team) => {
    const targetRank = TIER_RANK[team.tier];
    const tierDiff = targetRank - currentRank;
    const isAlmaMater =
      coach.almaMater !== "Undecided" &&
      team.name.toLowerCase().includes(coach.almaMater.toLowerCase());
    const isPromotion =
      tierDiff > 0 || team.prestige > currentTeam.prestige + 5;

    // Base interest from Coach Prestige vs School Prestige
    let interest = 55 + (coach.prestige - team.prestige) * 2.2;

    // Season record impact (7-11 = .388 -> big penalty; 14-4 = .777 -> strong boost)
    interest += (winPct - 0.55) * 65;

    // Tier jump penalty (hard to jump tiers without proving yourself)
    if (tierDiff === 1) {
      interest -= 24;
      if (yearsCoached < 2) interest -= 15; // Tough to jump after just 1 year
    } else if (tierDiff >= 2) {
      interest -= 55;
    } else if (tierDiff < 0) {
      interest += 18; // Stepping down a tier is much easier
    }

    // Experience & Championship resume bonuses
    interest += Math.min(12, yearsCoached * 2.5);
    interest += coach.championships * 12;
    if (isAlmaMater) interest += 15;
    if (accolades?.wonCoty) interest += 22;
    if (accolades?.wonConfTitle) interest += 12;
    if (accolades?.wonNatlTitle) interest += 25;
    if (
      tierDiff === 1 &&
      (accolades?.wonCoty || accolades?.wonNatlTitle)
    ) {
      interest += 14; // Offset tier-jump penalty after a marquee season
    }

    // Losing season hard cap: nobody is crawling to you after a losing year
    if (winPct < 0.5) {
      interest = Math.min(interest, isPromotion ? 35 : 75);
    }

    const clampedInterest = Math.max(5, Math.min(99, Math.round(interest)));
    const isDirectOffer = clampedInterest >= 90;

    let pitch = `Opening in ${team.tier} (${team.conferenceId}).`;
    if (isAlmaMater) pitch = "Your Alma Mater has an opening.";
    else if (isDirectOffer) pitch = "Their AD is actively pursuing you.";
    else if (isPromotion)
      pitch = `Step-up opportunity in ${team.tier} (${team.conferenceId}).`;

    return {
      team,
      interestPct: clampedInterest,
      isDirectOffer,
      isPromotion,
      isAlmaMater,
      pitch,
    };
  });

  // Sort highest interest first
  return openings.sort((a, b) => b.interestPct - a.interestPct);
}
