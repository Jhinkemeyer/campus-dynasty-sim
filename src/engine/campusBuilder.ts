import type { Team, LeagueTier } from "../types/team";
import type { Coach } from "../types/coach";

export interface TeamFacilities {
  arena: number; // 1-10 stars (Home court edge + booster pull)
  practice: number; // 1-10 stars (Offseason player development boost)
  campusNil: number; // 1-10 stars (Extra recruiting points & pitch pull)
}

export interface SecretAwardDef {
  id: string;
  title: string;
  description: string;
}

export const SECRET_AWARDS: SecretAwardDef[] = [
  {
    id: "four_tier_climber",
    title: "Four-Tier Climber",
    description: "Coached across JUCO, D3, D2, and D1 in a single career.",
  },
  {
    id: "loyalty_legend",
    title: "Loyalty Legend",
    description: "Led the same program for 10+ seasons.",
  },
  {
    id: "pro_factory",
    title: "Pro Factory",
    description: "Sent 10+ players to the NBA or overseas pro leagues.",
  },
  {
    id: "alma_mater_savior",
    title: "Alma Mater Savior",
    description: "Won a championship or 25+ games at your Alma Mater.",
  },
  {
    id: "century_club",
    title: "Century Club",
    description: "Reached 100 career head coaching victories.",
  },
  {
    id: "five_star_architect",
    title: "Campus Architect",
    description: "Upgraded any campus facility to your division's maximum.",
  },
  {
    id: "dynasty_compound",
    title: "Dynasty Compound",
    description: "Maxed all three D1 campus facilities to 10★.",
  },
];

/**
 * Maximum facility star level allowed by division tier.
 */
export function getMaxFacilityStars(tier: LeagueTier): number {
  if (tier === "JUCO") return 4;
  if (tier === "D3") return 5;
  if (tier === "D2") return 7;
  return 10;
}

/**
 * Returns true if a D1 program has maxed all 3 facilities to 10★.
 */
export function hasDynastyCompound(team: Team): boolean {
  const fac = getTeamFacilities(team);
  return (
    team.tier === "D1" &&
    fac.arena >= 10 &&
    fac.practice >= 10 &&
    fac.campusNil >= 10
  );
}

/**
 * Returns a team's 1-10 star facilities, clamped to its division cap.
 */
export function getTeamFacilities(team: Team): TeamFacilities {
  const cap = getMaxFacilityStars(team.tier);
  if (team.facilities) {
    return {
      arena: Math.min(cap, Math.max(1, team.facilities.arena)),
      practice: Math.min(cap, Math.max(1, team.facilities.practice)),
      campusNil: Math.min(cap, Math.max(1, team.facilities.campusNil)),
    };
  }
  const raw =
    team.prestige >= 85
      ? 7
      : team.prestige >= 70
        ? 5
        : team.prestige >= 55
          ? 3
          : team.prestige >= 40
            ? 2
            : 1;
  const base = Math.min(cap, raw);
  return { arena: base, practice: base, campusNil: base };
}

/**
 * Exponential cost in $K to upgrade a facility from currentStars to currentStars + 1.
 */
export function getFacilityUpgradeCost(currentStars: number): number {
  const costs: Record<number, number> = {
    1: 150,
    2: 275,
    3: 425,
    4: 625,
    5: 900,
    6: 1250,
    7: 1700,
    8: 2250,
    9: 3000,
  };
  return costs[currentStars] ?? 0;
}

/**
 * Calculates annual Booster & Alumni donations ($K) scaled by division & arena stars.
 */
export function calculateBoosterDonation(params: {
  team: Team;
  wins: number;
  wonConfTitle?: boolean;
  wonNatlTitle?: boolean;
  proAlumniThisYear: number;
}): number {
  const { team, wins, wonConfTitle, wonNatlTitle, proAlumniThisYear } = params;
  const fac = getTeamFacilities(team);
  const tierMult =
    team.tier === "D1"
      ? 1.0
      : team.tier === "D2"
        ? 0.6
        : team.tier === "D3"
          ? 0.4
          : 0.3;

  let funds = 60 + wins * 10 + fac.arena * 18;
  if (wonConfTitle) funds += 120;
  if (wonNatlTitle) funds += 300;
  funds += proAlumniThisYear * 50;

  return Math.round(funds * tierMult);
}

/**
 * Checks whether the coach has earned Court Naming Rights or a New Arena at their current school.
 */
/**
 * Prestige-weighted Court & Arena Naming Rights.
 * Blue Bloods demand Coach K / Dean Smith longevity and multiple titles.
 */
export function getNamingRightsStatus(
  coach: Coach,
  team: Team,
): {
  canNameCourt: boolean;
  canNameArena: boolean;
  yearsAtSchool: number;
  winsAtSchool: number;
  titlesAtSchool: number;
  courtRequirementText: string;
  arenaRequirementText: string;
} {
  const schoolHistory = coach.history.filter((h) => h.teamId === team.id);
  const yearsAtSchool = schoolHistory.length;
  const winsAtSchool = schoolHistory.reduce((s, h) => s + h.wins, 0);
  const titlesAtSchool = schoolHistory.filter((h) =>
    h.postseasonResult.toLowerCase().includes("champ"),
  ).length;
  const fac = getTeamFacilities(team);
  const maxStars = getMaxFacilityStars(team.tier);

  let reqYears = 10;
  let reqWins = 200;
  let reqTitles = 1;
  let arenaReqWins = 300;

  if (team.tier === "D1" && team.prestige >= 75) {
    // Blue Blood standard
    reqYears = 15;
    reqWins = 400;
    reqTitles = 3;
    arenaReqWins = 500;
  } else if (team.prestige >= 55) {
    // Mid-Major standard
    reqYears = 12;
    reqWins = 300;
    reqTitles = 2;
    arenaReqWins = 400;
  }

  const canNameCourt =
    yearsAtSchool >= reqYears &&
    winsAtSchool >= reqWins &&
    (titlesAtSchool >= reqTitles || coach.championships >= reqTitles);

  const canNameArena =
    canNameCourt && fac.arena >= maxStars && winsAtSchool >= arenaReqWins;

  return {
    canNameCourt,
    canNameArena,
    yearsAtSchool,
    winsAtSchool,
    titlesAtSchool,
    courtRequirementText: `${reqYears} yrs (${yearsAtSchool}/${reqYears}), ${reqWins} wins (${winsAtSchool}/${reqWins}) & ${reqTitles} title${reqTitles > 1 ? "s" : ""} at school`,
    arenaRequirementText: `Court Rights + ${maxStars}★ Arena (${fac.arena}/${maxStars}) + ${arenaReqWins} wins (${winsAtSchool}/${arenaReqWins})`,
  };
}

/**
 * Evaluates and returns any newly unlocked Secret Award IDs.
 */
export function evaluateSecretAwards(coach: Coach, team: Team): string[] {
  const unlocked = new Set(coach.secretAwards || []);
  const tiersCoached = new Set<LeagueTier>(coach.history.map((h) => h.tier));
  tiersCoached.add(team.tier);

  if (
    tiersCoached.has("JUCO") &&
    tiersCoached.has("D3") &&
    tiersCoached.has("D2") &&
    tiersCoached.has("D1")
  ) {
    unlocked.add("four_tier_climber");
  }

  const yearsAtCurrent = coach.history.filter(
    (h) => h.teamId === team.id,
  ).length;
  if (yearsAtCurrent >= 10) {
    unlocked.add("loyalty_legend");
  }

  const totalPros = (coach.playersDrafted || 0) + (coach.proAlumni || 0);
  if (totalPros >= 10) {
    unlocked.add("pro_factory");
  }

  const isAlmaMater =
    coach.almaMater &&
    coach.almaMater !== "Undecided" &&
    team.name.toLowerCase().includes(coach.almaMater.toLowerCase());
  if (isAlmaMater && (coach.championships >= 1 || team.wins >= 25)) {
    unlocked.add("alma_mater_savior");
  }

  if (coach.careerWins >= 100) {
    unlocked.add("century_club");
  }

  const fac = getTeamFacilities(team);
  const cap = getMaxFacilityStars(team.tier);
  if (fac.arena >= cap || fac.practice >= cap || fac.campusNil >= cap) {
    unlocked.add("five_star_architect");
  }

  if (hasDynastyCompound(team)) {
    unlocked.add("dynasty_compound");
  }

  return Array.from(unlocked);
}
