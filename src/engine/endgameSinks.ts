import type {
  Coach,
  CoachMasteryBadge,
  FocusCampId,
  AssistantStaff,
} from "../types/coach";

export interface MasteryBadgeDef {
  id: CoachMasteryBadge;
  name: string;
  tierEffects: [string, string, string]; // Bronze, Silver, Gold
}

export const MASTERY_BADGES: MasteryBadgeDef[] = [
  {
    id: "Diamond_Polisher",
    name: "Diamond Polisher",
    tierEffects: [
      "+2 offseason dev rating",
      "+4 offseason dev rating",
      "+7 offseason dev rating",
    ],
  },
  {
    id: "Positional_Guru",
    name: "Positional Guru",
    tierEffects: [
      "+1 effective coach offense",
      "+2 effective coach offense",
      "+4 effective coach offense",
    ],
  },
  {
    id: "Giant_Killer",
    name: "Giant Killer",
    tierEffects: [
      "+15 bonus XP on upsets",
      "+30 bonus XP on upsets",
      "+50 bonus XP on upsets",
    ],
  },
  {
    id: "Portal_Shark",
    name: "Portal Shark",
    tierEffects: [
      "+15 offseason recruiting pts",
      "+30 offseason recruiting pts",
      "+50 offseason recruiting pts",
    ],
  },
  {
    id: "Mentor_Discipline",
    name: "Mentor Discipline",
    tierEffects: [
      "+1 effective coach defense",
      "+2 effective coach defense",
      "+4 effective coach defense",
    ],
  },
];

export const BADGE_UPGRADE_COSTS: Record<number, number> = {
  0: 250, // Unlock Bronze
  1: 450, // Upgrade to Silver
  2: 700, // Upgrade to Gold
};

export function getBadgeTier(
  coach: Coach,
  badge: CoachMasteryBadge,
): 0 | 1 | 2 | 3 {
  if (coach.badgeTiers && coach.badgeTiers[badge]) {
    return coach.badgeTiers[badge]!;
  }
  return coach.badges.includes(badge) ? 1 : 0;
}

export function getBadgeTierLabel(tier: number): string {
  if (tier === 1) return "Bronze";
  if (tier === 2) return "Silver";
  if (tier === 3) return "Gold";
  return "Locked";
}

export interface FocusCampDef {
  id: FocusCampId;
  name: string;
  xpCost: number;
  effect: string;
}

export const FOCUS_CAMPS: FocusCampDef[] = [
  {
    id: "SHOOTING_CLINIC",
    name: "Summer Shooting Clinic",
    xpCost: 200,
    effect: "+3 effective coach offense for next season",
  },
  {
    id: "DEFENSIVE_BOOTCAMP",
    name: "Defensive Bootcamp",
    xpCost: 200,
    effect: "+3 effective coach defense for next season",
  },
  {
    id: "CONDITIONING_LAB",
    name: "Strength & Dev Lab",
    xpCost: 200,
    effect: "+5 offseason player development rating",
  },
  {
    id: "PORTAL_BLITZ",
    name: "Recruiting & Portal Blitz",
    xpCost: 200,
    effect: "+35 bonus recruiting points for next class",
  },
];

export function getAssistantStaff(coach: Coach): AssistantStaff {
  return (
    coach.assistantStaff || {
      offCoord: 0,
      defCoord: 0,
      recruitingAce: 0,
    }
  );
}

/**
 * Booster Fund ($K) cost to hire/upgrade an Assistant Coach from currentStars to currentStars + 1.
 */
export function getStaffUpgradeCost(currentStars: number): number {
  if (currentStars === 0) return 300;
  if (currentStars === 1) return 650;
  if (currentStars === 2) return 1200;
  return 0;
}

/**
 * Computes effective Coach Offense & Defense ratings including Mastery Badges, Focus Camps, and Assistants.
 */
export function getEffectiveCoachRatings(coach: Coach): {
  offense: number;
  defense: number;
} {
  const staff = getAssistantStaff(coach);
  const posTier = getBadgeTier(coach, "Positional_Guru");
  const mentorTier = getBadgeTier(coach, "Mentor_Discipline");

  const offBonus =
    (posTier === 3 ? 4 : posTier === 2 ? 2 : posTier === 1 ? 1 : 0) +
    staff.offCoord * 2 +
    (coach.activeFocusCamp === "SHOOTING_CLINIC" ? 3 : 0);

  const defBonus =
    (mentorTier === 3 ? 4 : mentorTier === 2 ? 2 : mentorTier === 1 ? 1 : 0) +
    staff.defCoord * 2 +
    (coach.activeFocusCamp === "DEFENSIVE_BOOTCAMP" ? 3 : 0);

  return {
    offense: Math.min(99, coach.offense + offBonus),
    defense: Math.min(99, coach.defense + defBonus),
  };
}

/**
 * Bonus offseason player development rating from Diamond Polisher & Conditioning Lab.
 */
export function getEndgameDevBonus(coach: Coach): number {
  const tier = getBadgeTier(coach, "Diamond_Polisher");
  const badgePts = tier === 3 ? 7 : tier === 2 ? 4 : tier === 1 ? 2 : 0;
  const campPts = coach.activeFocusCamp === "CONDITIONING_LAB" ? 5 : 0;
  return badgePts + campPts;
}

/**
 * Bonus recruiting points from Portal Shark, Recruiting Ace, Portal Blitz, and NIL War Chest.
 */
export function getEndgameRecruitBonus(coach: Coach): number {
  const tier = getBadgeTier(coach, "Portal_Shark");
  const badgePts = tier === 3 ? 50 : tier === 2 ? 30 : tier === 1 ? 15 : 0;
  const staffPts = getAssistantStaff(coach).recruitingAce * 15;
  const campPts = coach.activeFocusCamp === "PORTAL_BLITZ" ? 35 : 0;
  const nilPts = coach.nilWarChestPts || 0;
  return badgePts + staffPts + campPts + nilPts;
}
