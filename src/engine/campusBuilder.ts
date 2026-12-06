import type { Team, LeagueTier } from "../types/team";
import type { Coach } from "../types/coach";

export interface TeamFacilities {
  arena: number; // 1-5 stars (Home court edge + booster pull)
  practice: number; // 1-5 stars (Offseason player development boost)
  campusNil: number; // 1-5 stars (Extra recruiting points & pitch pull)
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
    description: "Upgraded any campus facility to 5 stars.",
  },
];

/**
 * Returns a team's 1-5 star facilities, deriving sensible defaults from prestige for existing saves.
 */
export function getTeamFacilities(team: Team): TeamFacilities {
  if (team.facilities) return team.facilities;
  const base =
    team.prestige >= 80
      ? 4
      : team.prestige >= 62
        ? 3
        : team.prestige >= 45
          ? 2
          : 1;
  return { arena: base, practice: base, campusNil: base };
}

/**
 * Cost in $K to upgrade a facility from currentStars to currentStars + 1.
 */
export function getFacilityUpgradeCost(currentStars: number): number {
  if (currentStars <= 1) return 250;
  if (currentStars === 2) return 500;
  if (currentStars === 3) return 900;
  if (currentStars === 4) return 1500;
  return 0;
}

/**
 * Calculates annual Booster & Alumni donations ($K) at the end of a season.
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

  let funds = 80 + wins * 12 + fac.arena * 25;
  if (wonConfTitle) funds += 150;
  if (wonNatlTitle) funds += 350;
  funds += proAlumniThisYear * 60;

  return Math.round(funds);
}

/**
 * Checks whether the coach has earned Court Naming Rights or a New Arena at their current school.
 */
export function getNamingRightsStatus(coach: Coach, team: Team): {
  canNameCourt: boolean;
  canNameArena: boolean;
  yearsAtSchool: number;
} {
  const yearsAtSchool = coach.history.filter(
    (h) => h.teamId === team.id,
  ).length;
  const fac = getTeamFacilities(team);

  return {
    canNameCourt: yearsAtSchool >= 6 || coach.championships >= 1,
    canNameArena: fac.arena >= 5,
    yearsAtSchool,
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
  if (fac.arena >= 5 || fac.practice >= 5 || fac.campusNil >= 5) {
    unlocked.add("five_star_architect");
  }

  return Array.from(unlocked);
}