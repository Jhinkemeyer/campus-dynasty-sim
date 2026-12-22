import type { Team, LeagueTier } from "../types/team";
import type { AdGoal } from "../types/schedule";

const TIER_ORDER: Record<LeagueTier, number> = {
  JUCO: 1,
  D3: 2,
  D2: 3,
  D1: 4,
};

export interface AdminPatienceProfile {
  label: "High" | "Medium" | "Low";
  description: string;
  lossPenaltyMult: number;
}

export interface JobSecurityResult {
  newSecurity: number;
  delta: number;
  status: "SAFE" | "WARM" | "HOT_SEAT" | "FIRED";
  summary: string;
}

export interface BuyGameInvite {
  id: string;
  oppTeam: Team;
  inviteType?: "ROAD_BUY" | "HOST_BUY" | "CLASSIC";
  isHome?: boolean;
  guaranteedXp: number;
  guaranteedFunds: number; // Negative when hosting a Buy Game
  upsetXpBonus: number;
  pitch: string;
}

/**
 * Rebuilding/low-prestige schools give you a longer runway; blue bloods demand immediate results.
 */
export function getAdminPatience(team: Team): AdminPatienceProfile {
  if (team.prestige < 45) {
    return {
      label: "High",
      description: "Rebuilding program — AD is patient with tough years.",
      lossPenaltyMult: 0.65,
    };
  }
  if (team.prestige <= 72) {
    return {
      label: "Medium",
      description: "Balanced expectations — steady progress keeps you safe.",
      lossPenaltyMult: 1.0,
    };
  }
  return {
    label: "Low",
    description: "Championship expectations — AD has a quick trigger.",
    lossPenaltyMult: 1.45,
  };
}

/**
 * Evaluates end-of-season Job Security (0-100) and determines if the coach is fired.
 */
export function evaluateJobSecurity(params: {
  currentSecurity?: number;
  team: Team;
  wins: number;
  losses: number;
  adGoals: AdGoal[];
  enableAdFiring: boolean;
  wonConfTitle?: boolean;
  wonNatlTitle?: boolean;
}): JobSecurityResult {
  const {
    currentSecurity = 75,
    team,
    wins,
    losses,
    adGoals,
    enableAdFiring,
    wonConfTitle,
    wonNatlTitle,
  } = params;

  const patience = getAdminPatience(team);
  const gp = Math.max(1, wins + losses);
  const winPct = wins / gp;
  const completedGoals = adGoals.filter((g) => g.completed).length;
  const totalGoals = adGoals.length;

  let delta = 0;

  // Win % impact
  if (winPct >= 0.7) delta += 14;
  else if (winPct >= 0.55) delta += 7;
  else if (winPct >= 0.45) delta += 0;
  else if (winPct >= 0.32) delta -= Math.round(14 * patience.lossPenaltyMult);
  else delta -= Math.round(24 * patience.lossPenaltyMult);

  // AD Goals impact
  if (totalGoals > 0) {
    if (completedGoals === totalGoals) delta += 10;
    else if (completedGoals === 0)
      delta -= Math.round(12 * patience.lossPenaltyMult);
    else delta += 2;
  }

  // Title immunity
  if (wonConfTitle) delta += 15;
  if (wonNatlTitle) delta += 30;

  const newSecurity = Math.max(0, Math.min(100, currentSecurity + delta));

  if (enableAdFiring && newSecurity <= 0) {
    return {
      newSecurity: 0,
      delta,
      status: "FIRED",
      summary: `The ${team.name} athletic department has decided to go in a new direction after a ${wins}-${losses} season.`,
    };
  }

  if (newSecurity <= 30) {
    return {
      newSecurity,
      delta,
      status: "HOT_SEAT",
      summary: `You are firmly on the Hot Seat (${newSecurity}/100). Next season is make-or-break.`,
    };
  }

  if (newSecurity <= 55) {
    return {
      newSecurity,
      delta,
      status: "WARM",
      summary: `Seat is warming up (${newSecurity}/100). The AD expects visible improvement next year.`,
    };
  }

  return {
    newSecurity,
    delta,
    status: "SAFE",
    summary: `Strong backing from the AD (${newSecurity}/100). Your job is secure.`,
  };
}

/**
 * Generates 1-2 offseason Buy Game (Guarantee Game) invites from higher-tier or powerhouse schools.
 */
export function generateBuyGameInvites(
  userTeam: Team,
  allTeams: Team[],
): BuyGameInvite[] {
  const userRank = TIER_ORDER[userTeam.tier];

  // High-prestige D1 programs get Marquee Invites (Host a Buy Game + Neutral-Site Classic)
  if (userTeam.tier === "D1" && userTeam.prestige >= 72) {
    const invites: BuyGameInvite[] = [];

    const hostTarget = allTeams
      .filter(
        (t) =>
          t.id !== userTeam.id &&
          t.conferenceId !== userTeam.conferenceId &&
          (t.tier === "D2" || (t.tier === "D1" && t.prestige <= 48)),
      )
      .sort(() => Math.random() - 0.5)[0];

    if (hostTarget) {
      invites.push({
        id: `host-buy-${hostTarget.id}`,
        oppTeam: hostTarget,
        inviteType: "HOST_BUY",
        isHome: true,
        guaranteedXp: 15,
        guaranteedFunds: -150,
        upsetXpBonus: 0,
        pitch: `Pay $150K from Treasury to host ${hostTarget.name} (${hostTarget.tier}, PRES ${hostTarget.prestige}) at home.`,
      });
    }

    const classicOpp = allTeams
      .filter(
        (t) =>
          t.id !== userTeam.id &&
          t.tier === "D1" &&
          t.conferenceId !== userTeam.conferenceId &&
          t.prestige >= 74,
      )
      .sort(() => Math.random() - 0.5)[0];

    if (classicOpp) {
      invites.push({
        id: `classic-${classicOpp.id}`,
        oppTeam: classicOpp,
        inviteType: "CLASSIC",
        isHome: false,
        guaranteedXp: 35,
        guaranteedFunds: 120,
        upsetXpBonus: 60,
        pitch: `Champions Classic vs. ${classicOpp.name} (PRES ${classicOpp.prestige}). National TV exposure (+$120K & +35 XP).`,
      });
    }

    return invites;
  }

  // Lower-tier & low/mid-major D1 programs receive realistic tier-scaled road Buy Games
  const pool = allTeams
    .filter((t) => {
      if (t.id === userTeam.id || t.conferenceId === userTeam.conferenceId) {
        return false;
      }
      const targetRank = TIER_ORDER[t.tier];
      return targetRank > userRank || t.prestige >= userTeam.prestige + 16;
    })
    .sort(() => Math.random() - 0.5)
    .slice(0, 2);

  const tierFundsRange: Record<LeagueTier, [number, number]> = {
    JUCO: [40, 75],
    D3: [50, 90],
    D2: [85, 150],
    D1: [150, 280],
  };
  const [minF, maxF] = tierFundsRange[userTeam.tier];

  return pool.map((opp, idx) => {
    const gap = Math.max(10, opp.prestige - userTeam.prestige);
    const tierJump = Math.max(0, TIER_ORDER[opp.tier] - userRank);
    const guaranteedXp = 18 + tierJump * 8;
    const rawFunds = minF + gap * 2 + tierJump * 25;
    const guaranteedFunds = Math.min(maxF, Math.round(rawFunds / 5) * 5);
    const upsetXpBonus = 45 + tierJump * 20;

    return {
      id: `buy-${opp.id}-${idx}`,
      oppTeam: opp,
      inviteType: "ROAD_BUY",
      isHome: false,
      guaranteedXp,
      guaranteedFunds,
      upsetXpBonus,
      pitch: `Travel to ${opp.name} (${opp.tier}, PRES ${opp.prestige}) for a Guarantee Game. Bank +${guaranteedXp} XP & $${guaranteedFunds}K win or lose.`,
    };
  });
}

/**
 * Picks 4 logical rival candidates (conference foes + same-tier regional/peer opponents).
 */
export function generateRivalCandidates(
  userTeam: Team,
  allTeams: Team[],
): Team[] {
  const confPeers = allTeams
    .filter(
      (t) =>
        t.id !== userTeam.id &&
        t.tier === userTeam.tier &&
        t.conferenceId === userTeam.conferenceId,
    )
    .sort(
      (a, b) =>
        Math.abs(a.prestige - userTeam.prestige) -
        Math.abs(b.prestige - userTeam.prestige),
    )
    .slice(0, 2);

  const nonConfPeers = allTeams
    .filter(
      (t) =>
        t.id !== userTeam.id &&
        t.tier === userTeam.tier &&
        t.conferenceId !== userTeam.conferenceId,
    )
    .sort(() => Math.random() - 0.5)
    .slice(0, 2);

  return [...confPeers, ...nonConfPeers];
}
